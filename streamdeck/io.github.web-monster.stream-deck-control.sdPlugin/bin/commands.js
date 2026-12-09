// Quick message: send a saved message to an Orca chat (an agent chat or a bot's chat) without switching
// windows. Launch agent: start an agent in a workspace with a saved prompt.
// Both go through the `orca` CLI (`agent send`, `agent launch`), which Orca documents for automation.

'use strict';
const orca = require('./orca.js');

const NEXT_TARGET = 'next'; // the agent chat Attention would open next

function makeCommands({ log, agents, demo }) {
  let installed = [];
  let installedAt = 0;
  let worktrees = [];

  async function loadInstalled() {
    if (demo) return (installed = demo.installed());
    if (Date.now() - installedAt < 10 * 60 * 1000 && installed.length) return installed;
    try {
      const r = await orca.cli(['agent', 'installed']);
      installed = (r.agents || []).map((a) => ({ id: String(a.id), name: String(a.name || a.id) }));
      installedAt = Date.now();
    } catch (e) { log(`agent list failed: ${e.message}`); }
    return installed;
  }

  async function loadWorktrees() {
    if (demo) return (worktrees = demo.worktrees());
    try {
      const r = await orca.call('worktree.ps', {}, ['worktree', 'ps']);
      worktrees = (r.worktrees || [])
        .filter((w) => !w.isArchived)
        .map((w) => ({ id: w.worktreeId, name: `${w.repo || ''}${w.displayName && w.displayName !== w.repo ? ` · ${w.displayName}` : ''}` || w.worktreeId }));
    } catch (e) { log(`workspace list failed: ${e.message}`); }
    return worktrees;
  }

  // Options for the key settings.
  async function messageTargets() {
    await agents.refresh();
    return agents.chats().map((a) => ({ id: a.orcaSessionId || a.address, label: `${a.workspace ? `${a.workspace} · ` : ''}${a.title}`.slice(0, 80) }));
  }
  async function launchOptions() {
    const [ags, wts] = await Promise.all([loadInstalled(), loadWorktrees()]);
    return { agents: ags, worktrees: wts };
  }

  function resolveTarget(target) {
    if (target !== NEXT_TARGET) return target;
    const s = agents.summary();
    const n = s.next;
    return n && n.kind === 'agent' ? n.orcaSessionId || n.address || null : null;
  }

  // Chats take `orca agent send`; terminal agents refuse it, so the message is typed into their
  // terminal and submitted (`orca terminal send --enter`), as the person at the keyboard would.
  async function sendMessage({ target, text, now }) {
    const id = resolveTarget(target);
    if (!id || !text || !text.trim()) return false;
    if (demo) return true;
    await agents.refresh();
    const a = agents.findAgent(id);
    const terminal = a && a.address.startsWith('term_') ? a.address : id.startsWith('term_') ? id : null;
    try {
      if (terminal) {
        await orca.cli(['terminal', 'send', '--terminal', terminal, '--text', text, '--enter'], 20000);
      } else {
        await orca.cli(['agent', 'send', id.startsWith('orca_session_id:') ? id : `orca_session_id:${id}`, text, ...(now ? ['--now'] : [])], 20000);
      }
      log(`message sent to a ${terminal ? 'terminal' : 'chat'} agent (${text.length} chars)`);
      return true;
    } catch (e) {
      log(`message failed: ${e.code || e.message}`);
      return false;
    }
  }

  async function launch({ agent, worktree, prompt, surface }) {
    if (!agent) return false;
    if (demo) return true;
    const args = ['agent', 'launch', '--agent', agent, '--focus'];
    if (worktree) args.push('--worktree', worktree.startsWith('folder:') ? worktree : `id:${worktree}`);
    if (prompt && prompt.trim()) args.push('--prompt', prompt);
    if (surface === 'chat' || surface === 'terminal') args.push('--surface', surface);
    try {
      await orca.cli(args, 60000);
      orca.raise();
      log(`launched ${agent}`);
      return true;
    } catch (e) {
      log(`launch failed: ${e.message}`);
      return false;
    }
  }

  return { messageTargets, launchOptions, sendMessage, launch, NEXT_TARGET };
}

module.exports = { makeCommands };
