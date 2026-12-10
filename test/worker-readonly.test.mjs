// Inside Orca the worker may use Orca's runtime socket and CLI only for read-only lookups that have no
// Host API yet; anything that changes what Orca shows must go through orca.host.call with a declared
// capability. This runs the real worker against a fake Orca and checks exactly that.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const READ_ONLY_RPC = new Set(['worktree.ps', 'accounts.list', 'orchestration.runList', 'orchestration.gateList'])
const READ_ONLY_CLI = new Set(['worktree ps', 'account list'])

const root = path.resolve(import.meta.dirname, '..')
const bin = path.join(root, 'streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin')
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sdco-worker-'))
process.env.HOME = home

const runtime = { rpc: [], cli: [], raise: 0, openUrl: [] }
const worktrees = {
  worktrees: [{
    worktreeId: 'repo::/tmp/demo', displayName: 'demo', repo: 'demo',
    identity: { key: 'wt2:local:demo' }, // the runtime's shape; the CLI adds address.worktree
    agents: [
      { paneKey: 'tab1:leaf1', address: 'term_waiting', agentType: 'claude', state: 'waiting', stateStartedAt: 1, activity: { unread: true } },
      { paneKey: 'tab2:leaf2', address: 'orca_session_id:chat', orcaSessionId: 'chat', agentType: 'claude', state: 'done', stateStartedAt: 2, activity: { unread: true } },
    ],
  }],
}
const answer = (method) => {
  if (method === 'worktree.ps') return worktrees
  if (method === 'orchestration.runList') return { runs: [] }
  if (method === 'accounts.list') return { accounts: [] }
  return {}
}
const require = createRequire(import.meta.url)
const fakeOrcaJs = {
  HOME: home,
  ORCA_SUPPORT: path.join(home, 'orca'),
  readMeta: () => ({ endpoint: '/nowhere', authToken: 'x' }),
  running: () => true,
  rpc: async (method) => { runtime.rpc.push(method); return answer(method) },
  cli: async (args) => { runtime.cli.push(args.join(' ')); return answer(args.join(' ') === 'worktree ps' ? 'worktree.ps' : '') },
  call: async (method) => { runtime.rpc.push(method); return answer(method) },
  raise: () => { runtime.raise++ },
  openUrl: async (url) => { runtime.openUrl.push(url); return true },
  parseCliJson: () => null,
}
const orcaJs = path.join(bin, 'orca.js')
require.cache[orcaJs] = { id: orcaJs, filename: orcaJs, loaded: true, exports: fakeOrcaJs }

function fakeOrca() {
  const handlers = {}
  const registered = {}
  const hostCalls = []
  return {
    handlers, registered, hostCalls,
    log: () => {},
    host: {
      has: () => true,
      call: async (method, params) => {
        hostCalls.push([method, params])
        if (method === 'terminal.focus') return { focused: params.terminalId === 'term_waiting' }
        if (method === 'workspace.open') return { opened: true }
        return {}
      },
    },
    panels: { handle: (name, fn) => { handlers[name] = fn }, post: () => {} },
    commands: { register: (name, fn) => { registered[name] = fn } },
    events: { on: () => ({ dispose() {} }) },
  }
}

test('the Orca worker reads through the runtime and shows things through the Host API only', async () => {
  const { default: activate } = await import(path.join(root, 'orca/worker.mjs'))
  const orca = fakeOrca()
  const stop = activate(orca)
  try {
    // The deck's "next" (Cmd+Alt+N) and a click on each row of the panel.
    await orca.registered['deck.next']()
    const s = await orca.handlers.snapshot()
    for (const item of [...s.agents.urgent, ...s.agents.finished]) await orca.handlers.open({ id: item.id })
    await orca.handlers['limits.refresh']()
    await orca.registered['deck.install']()

    const shown = orca.hostCalls.map(([m, p]) => `${m} ${p.terminalId || p.workspaceId || ''}`.trim())
    assert.ok(shown.includes('terminal.focus term_waiting'), shown.join(', '))
    assert.ok(shown.includes('workspace.open identity:wt2:local:demo'), shown.join(', ')) // the chat agent has no terminal
    for (const m of runtime.rpc) assert.ok(READ_ONLY_RPC.has(m), `runtime call ${m} is not a read-only lookup`)
    for (const c of runtime.cli) assert.ok(READ_ONLY_CLI.has(c), `CLI call "orca ${c}" is not a read-only lookup`)
    assert.equal(runtime.raise, 0)
    assert.deepEqual(runtime.openUrl, [])
    assert.ok(!('install' in orca.handlers), 'the panel opens the releases page itself with orca.shell.openExternal')
  } finally {
    if (typeof stop === 'function') stop()
    fs.rmSync(home, { recursive: true, force: true })
  }
})
