// Agents & Bots: what every Orca agent is doing, plus the bot tasks and orchestration decisions that wait
// for you, and an Attention walk over them.
//
// Attention is modelled on Agent Deck for Orca (github.com/1am/orca-agent-deck, MIT, see NOTICE.md):
//   tier 1 "needs you": errors (until read), permission prompts (waiting/blocked), pending orchestration
//          decisions, bot tasks waiting on you; the one waiting longest first.
//   tier 2 "done, unread": finished turns not looked at yet, the one that finished first first.
//   tier 3 "nothing new": every agent, most recently active first, frozen for a walk; a walk starts over
//          after 10 s without a press.
// A press focuses the first item of the current tier, again = next (wraps). A new tier or a new item at
// its top starts again from the top.
//
// Sources (none is a documented public API; each fails soft):
//   - `worktree.ps` on Orca's runtime socket: agents and their state.
//   - Orca's bot-items.sqlite (read-only): bot tasks with status needs_you ("Waiting for you" on a bot's Home).
//   - `orchestration.runList` + `orchestration.gateList`: pending decision gates.

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const orca = require('./orca.js');

const BOT_ITEMS_DB = path.join(orca.ORCA_SUPPORT, 'bot-items.sqlite');
const RECENT_WALK_IDLE_MS = 10_000;
const ACK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const GATES_EVERY_MS = 10_000;

// How a picked item is shown in Orca. The Stream Deck app (outside Orca) uses Orca's local runtime
// socket and CLI; Orca's own plugin worker passes `nav` built on Orca's Host API instead.
function runtimeNav(log) {
  return {
    raise: () => orca.raise(),
    openBot: (botId, number) => orca.openUrl(`orca://bot/${botId}?botItem=${number}`),
    focusTerminal: async (terminalId) => { await orca.rpc('terminal.focus', { terminal: terminalId }); return true; },
    async focusAgent(a) {
      const i = a.paneKey.indexOf(':');
      const reveal = async () => {
        const r = await orca.rpc('terminal.reveal', { worktreeId: a.worktreeId, tabId: a.paneKey.slice(0, i), leafId: a.paneKey.slice(i + 1) });
        if (r && r.reveal && r.reveal.navigated === false) throw new Error('not navigated');
      };
      try {
        if (a.address.startsWith('term_')) {
          const r = await orca.rpc('terminal.focus', { terminal: a.address });
          if (r && r.focus && r.focus.navigated === false) await reveal();
        } else {
          await reveal();
        }
        return true;
      } catch (e) {
        log(`focus via runtime failed (${e.message}), trying the CLI`);
        if (!a.address.startsWith('term_')) return false;
        try { await orca.cli(['terminal', 'switch', '--terminal', a.address]); return true; } catch (e2) {
          log(`focus via CLI failed: ${e2.message}`);
          return false;
        }
      }
    },
    markRead(worktreeId) {
      orca.cli(['worktree', 'set', '--worktree', `id:${worktreeId}`, '--read'])
        .catch(() => orca.cli(['worktree', 'set', '--worktree', worktreeId, '--read']))
        .catch((e) => log(`mark read failed: ${e.message}`));
    },
  };
}

// Orca's workspace id, the one its Host API takes (workspace.open): `identity:<key>` for a worktree, the
// worktree id itself for a folder. The CLI prints it as address.worktree; the runtime gives identity.key.
function workspaceIdOf(w) {
  if (w.address && w.address.worktree) return w.address.worktree;
  if (w.identity && w.identity.key) return `identity:${w.identity.key}`;
  return String(w.worktreeId || '').startsWith('folder:') ? w.worktreeId : '';
}

function makeAgents({ log, ackFile, demo, nav }) {
  nav = nav || runtimeNav(log);
  // ---------- acks: finished agents read through the deck, persisted ----------
  // The Stream Deck plugin and the Orca plugin's worker share this file: each re-reads it when the
  // other has written, and merges before writing, so an agent opened on one side is read on both.
  let acks = {};
  let ackMtime = 0;
  function loadAcks() {
    try {
      const m = fs.statSync(ackFile).mtimeMs;
      if (m === ackMtime) return;
      acks = { ...(JSON.parse(fs.readFileSync(ackFile, 'utf8')) || {}), ...acks };
      ackMtime = m;
    } catch {}
  }
  loadAcks();
  function saveAcks() {
    loadAcks();
    const now = Date.now();
    for (const [k, t] of Object.entries(acks)) if (now - t > ACK_TTL_MS) delete acks[k];
    try { fs.writeFileSync(ackFile, JSON.stringify(acks)); ackMtime = fs.statSync(ackFile).mtimeMs; } catch (e) { log(`ack save failed: ${e.message}`); }
  }
  const episode = (a) => `${a.paneKey}@${a.startedAt}`;

  // Orca agent -> working | needs_input | error | completed | cancelled | idle
  function deriveState(a) {
    const outcome = a.outcome || (a.mainAgent && a.mainAgent.outcome) || null;
    switch (a.state) {
      case 'working': return 'working';
      case 'waiting':
      case 'blocked': return 'needs_input';
      case 'done':
        if (a.interrupted || ['cancellation', 'interruption', 'superseded'].includes(outcome)) return 'cancelled';
        if (outcome === 'failure') return 'error';
        return 'completed';
      default: return 'idle';
    }
  }

  // ---------- sources ----------
  let botDbError = '';
  function readBotItems() {
    try {
      fs.accessSync(BOT_ITEMS_DB, fs.constants.R_OK);
    } catch { return []; } // no bots on this Mac
    try {
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(BOT_ITEMS_DB, { readOnly: true, timeout: 500 });
      try {
        const rows = db.prepare("select uid, number, owner_bot_id, title, last_activity_at from items where status = 'needs_you'").all();
        if (botDbError) { log('bot tasks readable again'); botDbError = ''; }
        return rows.map((r) => ({
          kind: 'bot',
          paneKey: `bot:${r.uid}`,
          botId: String(r.owner_bot_id),
          number: Number(r.number),
          title: `#${r.number} ${r.title}`,
          state: 'needs_you',
          startedAt: Number(r.last_activity_at) || 0,
          activeAt: Number(r.last_activity_at) || 0,
        }));
      } finally { db.close(); }
    } catch (e) {
      if (e.message !== botDbError) log(`bot tasks unreadable (Orca changed its schema?): ${e.message}`);
      botDbError = e.message;
      return [];
    }
  }

  let gates = [];
  let gatesAt = 0;
  let gatesError = '';
  async function readGates() {
    if (Date.now() - gatesAt < GATES_EVERY_MS) return gates;
    gatesAt = Date.now();
    try {
      const { runs = [] } = await orca.rpc('orchestration.runList', {});
      const out = [];
      for (const run of runs.filter((r) => !r.legacy)) {
        const { gates: list = [] } = await orca.rpc('orchestration.gateList', { run: run.id });
        for (const g of list.filter((x) => x.status === 'pending')) {
          const created = Date.parse(String(g.created_at || '').replace(' ', 'T') + (String(g.created_at || '').includes('Z') ? '' : 'Z')) || 0;
          out.push({
            kind: 'gate',
            paneKey: `gate:${g.id}`,
            coordinator: run.coordinator_handle || null,
            title: String(g.question || run.objective || 'decision'),
            state: 'needs_you',
            startedAt: created,
            activeAt: created,
          });
        }
      }
      gatesError = '';
      gates = out;
    } catch (e) {
      if (e.message !== gatesError) log(`decision gates unavailable: ${e.message}`);
      gatesError = e.message;
      gates = [];
    }
    return gates;
  }

  let snapshot = { ok: false, error: 'no_data', agents: [], botItems: [], gates: [] };
  let lastError = '';

  async function refresh() {
    if (demo) { snapshot = demo.agents(); return snapshot; }
    if (!orca.running()) {
      snapshot = { ok: false, error: 'orca_off', agents: [], botItems: [], gates: [] };
      return snapshot;
    }
    loadAcks();
    try {
      const r = await orca.call('worktree.ps', {}, ['worktree', 'ps']);
      const agents = [];
      for (const w of r.worktrees || []) {
        for (const a of w.agents || []) {
          if (a.activity && a.activity.listed === false) continue;
          const startedAt = a.stateStartedAt || (a.mainAgent && a.mainAgent.stateStartedAt) || 0;
          const item = {
            kind: 'agent',
            paneKey: a.paneKey,
            address: a.address || '',
            orcaSessionId: a.orcaSessionId || '',
            worktreeId: w.worktreeId,
            workspaceId: workspaceIdOf(w),
            title: a.taskTitle || a.conversationName || a.displayName || w.displayName || w.repo || '?',
            workspace: w.displayName || w.repo || '',
            agentType: a.agentType || '',
            state: deriveState(a),
            startedAt,
            activeAt: Math.max(a.updatedAt || 0, startedAt),
          };
          item.unread = !!(a.activity && a.activity.unread) && !acks[episode(item)];
          agents.push(item);
        }
      }
      snapshot = { ok: true, error: '', agents, botItems: readBotItems(), gates: await readGates() };
      if (lastError) { log('agents readable again'); lastError = ''; }
    } catch (e) {
      snapshot = { ok: false, error: 'no_link', agents: [], botItems: [], gates: [] };
      if (e.message !== lastError) log(`agents refresh failed: ${e.message}`);
      lastError = e.message;
    }
    return snapshot;
  }

  const ORDER = ['error', 'needs_input', 'needs_you'];
  function tiers() {
    const urgent = snapshot.agents
      .filter((a) => a.state === 'needs_input' || (a.state === 'error' && a.unread))
      .concat(snapshot.gates, snapshot.botItems)
      .sort((x, y) => ORDER.indexOf(x.state) - ORDER.indexOf(y.state) || x.startedAt - y.startedAt);
    if (urgent.length) return { tier: 1, list: urgent };
    const done = snapshot.agents.filter((a) => a.state === 'completed' && a.unread).sort((x, y) => x.startedAt - y.startedAt);
    if (done.length) return { tier: 2, list: done };
    const recent = [...snapshot.agents].sort((x, y) => y.activeAt - x.activeAt);
    return recent.length ? { tier: 3, list: recent } : { tier: 0, list: [] };
  }

  function summary() {
    const s = { ok: snapshot.ok, error: snapshot.error, working: 0, waiting: 0, errors: 0, done: 0, total: snapshot.agents.length };
    for (const a of snapshot.agents) {
      if (a.state === 'working') s.working++;
      if (a.state === 'needs_input') s.waiting++;
      if (a.state === 'error' && a.unread) s.errors++;
      if (a.state === 'completed' && a.unread) s.done++;
    }
    s.waiting += snapshot.botItems.length + snapshot.gates.length;
    s.total += snapshot.botItems.length + snapshot.gates.length;
    const t = tiers();
    s.tier = t.tier;
    s.next = !t.list.length ? null : t.tier === 3 ? pickRecent(t.list, true) : pickInTier(t, true);
    return s;
  }

  // ---------- walking ----------
  let cursor = 0;
  let head = '';
  let recentWalk = null;

  function pickInTier(t, peek) {
    const h = `${t.tier} ${t.list[0].paneKey}`;
    const c = (h === head ? cursor : 0) % t.list.length;
    if (!peek) { recentWalk = null; head = h; cursor = c + 1; }
    return t.list[c];
  }

  function pickRecent(list, peek) {
    const now = Date.now();
    const byKey = new Map(list.map((a) => [a.paneKey, a]));
    let w = recentWalk;
    if (!w || now - w.pressedAt > RECENT_WALK_IDLE_MS || !w.ids.some((id) => byKey.has(id))) {
      w = { ids: list.map((a) => a.paneKey), next: 0, pressedAt: now };
    }
    for (let i = 0; i < w.ids.length; i++) {
      const at = (w.next + i) % w.ids.length;
      const a = byKey.get(w.ids[at]);
      if (a) {
        if (!peek) { w.next = at + 1; w.pressedAt = now; recentWalk = w; head = '3'; }
        return a;
      }
    }
    return undefined;
  }

  // ---------- focusing ----------
  async function focus(a) {
    if (demo) return true;
    if (nav.raise) nav.raise();
    if (a.kind === 'bot') {
      // Orca's own deep link to a bot task: opens the task card with its question.
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(a.botId) || !(a.number > 0)) return false;
      return nav.openBot(a.botId, a.number);
    }
    if (a.kind === 'gate') {
      if (a.coordinator && a.coordinator.startsWith('term_')) {
        try { await nav.focusTerminal(a.coordinator); } catch {}
      }
      return true;
    }
    return nav.focusAgent(a);
  }

  function markWorktreeReadIfClear(worktreeId) {
    if (demo || !nav.markRead || snapshot.agents.some((x) => x.worktreeId === worktreeId && x.unread)) return;
    nav.markRead(worktreeId);
  }

  function ack(a) {
    acks[episode(a)] = Date.now();
    a.unread = false;
    saveAcks();
    markWorktreeReadIfClear(a.worktreeId);
  }

  async function press() {
    await refresh();
    const t = tiers();
    if (!t.list.length) return false;
    const a = t.tier === 3 ? pickRecent(t.list, false) : pickInTier(t, false);
    if (!a) return false;
    const ok = await focus(a);
    log(`press tier=${t.tier} -> ${a.kind}/${a.state} ${ok ? 'ok' : 'FAILED'}`);
    if (ok && a.kind === 'agent' && (a.state === 'completed' || a.state === 'error' || a.state === 'cancelled')) ack(a);
    return ok;
  }

  // One item picked in Orca's panel: open it, and mark a finished agent read.
  async function focusItem(a) {
    const ok = await focus(a);
    if (ok && a.kind === 'agent' && (a.state === 'completed' || a.state === 'error' || a.state === 'cancelled')) ack(a);
    return ok;
  }

  // Hold: straight to the agent that was active last.
  async function latest() {
    await refresh();
    const a = [...snapshot.agents].sort((x, y) => y.activeAt - x.activeAt)[0];
    if (!a) return false;
    const ok = await focus(a);
    log(`hold -> latest ${a.state} ${ok ? 'ok' : 'FAILED'}`);
    if (ok && (a.state === 'completed' || a.state === 'error')) ack(a);
    recentWalk = null;
    return ok;
  }

  // For the Quick message settings: every agent a message can reach (chats and terminal agents).
  const chats = () => snapshot.agents.filter((a) => a.orcaSessionId || a.address.startsWith('term_'));
  const findAgent = (id) => snapshot.agents.find((a) => a.orcaSessionId === id || a.address === id) || null;

  return { refresh, summary, press, latest, focusItem, chats, findAgent, snapshot: () => snapshot };
}

module.exports = { makeAgents };
