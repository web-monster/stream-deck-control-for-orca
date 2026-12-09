import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { normalize } = require('../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/limits.js')
const { makeDemo } = require('../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/demo.js')

test('normalizes every account Orca reports', () => {
  const m = normalize(makeDemo(0).accounts())
  assert.deepEqual([...m.keys()], ['claude:active', 'claude:claude-system-default', 'codex:active', 'gemini:selected'])
  const c = m.get('claude:active')
  assert.equal(c.account, 'work')
  assert.deepEqual(c.windows.map((w) => w.minutes), [300, 10080])
  assert.deepEqual(m.get('gemini:selected').windows.map((w) => w.usedPct), [12, 35])
})

test('an account that failed to read reports an error code', () => {
  const m = normalize({ rateLimits: { inactiveClaudeAccounts: [{ accountId: 'x', rateLimits: { status: 'error', usageMetadata: { failureKind: 'stale-token' } } }] }, claude: { accounts: [{ id: 'x', email: 'a@b.c' }] } })
  assert.equal(m.get('claude:x').error, 'token_expired')
  assert.equal(m.get('claude:x').windows.length, 0)
})

test('copes with an empty or odd answer', () => {
  assert.equal(normalize({}).size, 0)
  assert.equal(normalize({ rateLimits: { cursor: { status: 'unavailable' } } }).size, 0)
})

test('reads the CLI envelope however it is printed', () => {
  const { parseCliJson } = require('../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/orca.js')
  const env = { ok: true, result: { agents: [{ id: 'claude' }] } }
  assert.deepEqual(parseCliJson(JSON.stringify(env, null, 2)), env)
  assert.deepEqual(parseCliJson(`warning: something\n${JSON.stringify(env, null, 2)}\n`), env)
  assert.equal(parseCliJson('not json'), null)
})
