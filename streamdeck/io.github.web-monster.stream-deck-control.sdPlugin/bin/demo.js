// Made-up data for screenshots, covers and tests (`--demo`), so nothing real ends up in images.

'use strict';

function makeDemo(now = Date.now()) {
  const min = 60 * 1000;
  const agent = (o) => ({ kind: 'agent', address: 'term_demo', orcaSessionId: '', worktreeId: 'demo::/repo', unread: false, startedAt: now - 5 * min, activeAt: now - min, ...o });
  return {
    agents: () => ({
      ok: true,
      error: '',
      agents: [
        agent({ paneKey: 'a:1', title: 'Checkout redesign', workspace: 'acme-web', state: 'working' }),
        agent({ paneKey: 'a:2', title: 'Fix flaky tests', workspace: 'billing-api', state: 'working' }),
        agent({ paneKey: 'a:3', title: 'Release notes', workspace: 'acme-web', state: 'completed', unread: true, orcaSessionId: 'demo-chat-1' }),
        agent({ paneKey: 'a:4', title: 'DB migration', workspace: 'billing-api', state: 'needs_input', startedAt: now - 12 * min }),
      ],
      botItems: [{ kind: 'bot', paneKey: 'bot:1', botId: 'demo', number: 12, title: '#12 Approve the deploy window', state: 'needs_you', startedAt: now - 20 * min, activeAt: now - 20 * min }],
      gates: [],
    }),
    accounts: () => ({
      claude: { accounts: [{ id: 'c1', email: 'work@example.com' }], activeAccountId: 'c1' },
      codex: { accounts: [], systemDefault: { email: 'dev@example.com' } },
      rateLimits: {
        claude: { status: 'ok', planType: 'max_5x', session: { usedPercent: 38, windowMinutes: 300, resetsAt: now + 102 * min }, weekly: { usedPercent: 27, windowMinutes: 10080, resetsAt: now + 3 * 1440 * min } },
        inactiveClaudeAccounts: [{ accountId: 'claude-system-default', rateLimits: { status: 'ok', planType: 'max_20x', weekly: { usedPercent: 64, windowMinutes: 10080, resetsAt: now + 2 * 1440 * min } } }],
        codex: { status: 'ok', planType: 'pro', weekly: { usedPercent: 41, windowMinutes: 10080, resetsAt: now + 4 * 1440 * min } },
        antigravity: { status: 'ok', buckets: [
          { id: 'gemini-5h', usedPercent: 12, windowMinutes: 300, resetsAt: now + 3 * 60 * min },
          { id: 'gemini-weekly', usedPercent: 35, windowMinutes: 10080, resetsAt: now + 5 * 1440 * min },
        ] },
        antigravityAccounts: [{ accountId: 'g1', email: 'me@example.com', selected: true }],
      },
    }),
    health: () => ({ ok: true, pressure: 41, swap: { totalMb: 2048, usedMb: 612 }, node: 64, mcp: 38, mcpRssMb: 2150, mcpOrphans: 0, stopped: [], at: now }),
    installed: () => [{ id: 'claude', name: 'Claude' }, { id: 'codex', name: 'Codex' }],
    worktrees: () => [{ id: 'demo::/repo/acme-web', name: 'acme-web' }, { id: 'demo::/repo/billing-api', name: 'billing-api' }],
  };
}

module.exports = { makeDemo };
