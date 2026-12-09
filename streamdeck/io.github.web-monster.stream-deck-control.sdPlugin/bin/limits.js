// AI limits: subscription limits of every AI account Orca tracks (Claude, Codex, Gemini via Antigravity,
// Cursor, Copilot, ...), from Orca's own usage tracker: `accounts.list` on the runtime socket, or
// `orca account list --json`. This plugin never touches provider tokens itself.
// Each call makes Orca fetch fresh usage from every provider, so it is polled rarely.

'use strict';
const orca = require('./orca.js');

const NAMES = {
  claude: 'Claude', codex: 'Codex', gemini: 'Gemini',
  'p:gemini': 'Gemini CLI', 'p:opencodeGo': 'OpenCode', 'p:kimi': 'Kimi', 'p:minimax': 'MiniMax', 'p:grok': 'Grok',
  'p:cursor': 'Cursor', 'p:copilot': 'Copilot', 'p:zcode': 'ZCode', 'p:muse': 'Muse', 'p:deepseek': 'DeepSeek',
};
const ACCENTS = { claude: '#d97757', codex: '#10a37f', gemini: '#4f8ff7' };
const OTHER_PROVIDERS = ['gemini', 'opencodeGo', 'kimi', 'minimax', 'grok', 'cursor', 'copilot', 'zcode', 'muse', 'deepseek'];

const local = (email) => String(email || '').split('@')[0];

function windowsOf(rl) {
  if (!rl) return [];
  // Antigravity (Gemini) reports buckets; the Gemini ones are what Gemini usage means.
  const buckets = Array.isArray(rl.buckets) ? rl.buckets : [];
  const g5 = buckets.find((b) => b.id === 'gemini-5h');
  const gw = buckets.find((b) => b.id === 'gemini-weekly');
  const src = g5 || gw ? [g5, gw] : [rl.session, rl.weekly, rl.monthly];
  return src
    .filter((w) => w && typeof w.usedPercent === 'number')
    .map((w) => ({ minutes: w.windowMinutes || 0, usedPct: w.usedPercent, resetsAt: w.resetsAt || null }))
    .slice(0, 2);
}

function errorCode(rl) {
  if (!rl) return 'no_data';
  if (rl.status === 'ok') return '';
  const kind = rl.usageMetadata && rl.usageMetadata.failureKind;
  return kind === 'stale-token' ? 'token_expired' : 'no_data';
}

function normalize(result) {
  const r = (result && result.rateLimits) || {};
  const out = new Map();
  const add = (id, provider, account, accountFull, rl, extra = {}) => {
    out.set(id, {
      id, provider,
      name: NAMES[provider] || provider,
      accent: ACCENTS[provider] || '#a3a3a3',
      account, accountFull,
      windows: windowsOf(rl),
      error: errorCode(rl),
      plan: (rl && rl.planType) || '',
      updatedAt: (rl && rl.updatedAt) || 0,
      ...extra,
    });
  };

  const cl = result.claude || {};
  const clAcc = (id) => (cl.accounts || []).find((a) => a.id === id);
  const activeCl = clAcc(cl.activeAccountId);
  if (r.claude) add('claude:active', 'claude', local(activeCl && activeCl.email), (activeCl && activeCl.email) || '', r.claude, { active: true });
  for (const x of r.inactiveClaudeAccounts || []) {
    const a = clAcc(x.accountId);
    const system = x.accountId === 'claude-system-default';
    add(`claude:${x.accountId}`, 'claude', system ? 'system' : local(a && a.email), system ? 'system default' : (a && a.email) || x.accountId, x.rateLimits);
  }

  const cx = result.codex || {};
  const activeCx = (cx.accounts || []).find((a) => a.id === cx.activeAccountId);
  const cxEmail = (activeCx && activeCx.email) || (cx.systemDefault && cx.systemDefault.email) || '';
  if (r.codex) add('codex:active', 'codex', local(cxEmail), cxEmail, r.codex, { active: true });
  for (const x of r.inactiveCodexAccounts || []) {
    const a = (cx.accounts || []).find((y) => y.id === x.accountId);
    add(`codex:${x.accountId}`, 'codex', local(a && a.email), (a && a.email) || x.accountId, x.rateLimits);
  }

  const agy = r.antigravityAccounts || [];
  const sel = agy.find((x) => x.selected) || agy[0];
  if (r.antigravity) add('gemini:selected', 'gemini', local(sel && sel.email), (sel && sel.email) || '', r.antigravity, { active: true });
  for (const x of agy) {
    if (r.antigravity && x === sel) continue; // already listed as the selected account
    add(`gemini:${x.accountId}`, 'gemini', local(x.email), x.email || x.accountId, x.rateLimits);
  }

  for (const k of OTHER_PROVIDERS) {
    const v = r[k];
    if (v && typeof v === 'object' && v.status === 'ok') add(`p:${k}`, `p:${k}`, '', '', v);
  }
  return out;
}

function makeLimits({ log, demo }) {
  const POLL_MS = 3 * 60 * 1000;
  const MIN_GAP_MS = 30 * 1000;
  let sources = new Map();
  let fetchError = 'no_data';
  let lastTry = 0;
  let busy = null;

  async function fetchAll(force = false) {
    const now = Date.now();
    if (busy) return busy;
    if (now - lastTry < (force ? MIN_GAP_MS : POLL_MS - 5000)) return;
    lastTry = now;
    busy = (async () => {
      let result;
      if (demo) {
        result = demo.accounts();
      } else {
        if (!orca.running()) { fetchError = 'orca_off'; return; }
        try {
          result = await orca.call('accounts.list', {}, ['account', 'list'], 15000);
        } catch (e) {
          fetchError = 'no_link';
          log(`limits fetch failed: ${e.message}`);
          return;
        }
      }
      const next = normalize(result || {});
      // An account whose fresh read failed keeps its last numbers, marked stale.
      for (const [id, e] of next) {
        const prev = sources.get(id);
        if (e.error && !e.windows.length && prev && prev.windows.length) {
          e.windows = prev.windows; e.plan = e.plan || prev.plan; e.stale = true;
        }
      }
      sources = next;
      fetchError = '';
      log(`limits ok: ${next.size} accounts, ${[...next.values()].filter((e) => e.error).length} without data`);
    })().finally(() => { busy = null; });
    return busy;
  }

  // For the key settings: every account Orca reports, active ones first.
  function list() {
    return [...sources.values()].map((e) => ({ id: e.id, name: e.name, account: e.accountFull || e.account, active: !!e.active, error: e.error }));
  }

  return { fetchAll, list, get: (id) => sources.get(id) || null, error: () => fetchError, hasData: () => sources.size > 0 };
}

module.exports = { makeLimits, normalize };
