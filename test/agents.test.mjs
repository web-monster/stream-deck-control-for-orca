import { test } from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { makeAgents } = require('../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/agents.js')
const { makeDemo } = require('../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/demo.js')

const make = (snapshot) => makeAgents({ log: () => {}, ackFile: path.join(os.tmpdir(), `sdco-acks-${process.pid}.json`), demo: { agents: () => snapshot } })

test('summary counts and the first item that needs you', async () => {
  const a = make(makeDemo(1_000_000).agents())
  await a.refresh()
  const s = a.summary()
  assert.equal(s.working, 2)
  assert.equal(s.waiting, 2) // one permission prompt + one bot task
  assert.equal(s.done, 1)
  assert.equal(s.tier, 1)
  assert.equal(s.next.title, 'DB migration') // permission prompts come before bot tasks
})

test('presses walk the tier and wrap', async () => {
  const a = make(makeDemo(1_000_000).agents())
  const upNext = []
  for (let i = 0; i < 3; i++) { await a.press(); upNext.push(a.summary().next.paneKey) }
  assert.deepEqual(upNext, ['bot:1', 'a:4', 'bot:1'])
})

test('nothing urgent: finished unread, then every agent by recency', async () => {
  const snap = makeDemo(1_000_000).agents()
  snap.botItems = []
  snap.agents = snap.agents.filter((x) => x.state !== 'needs_input')
  const a = make(snap)
  await a.refresh()
  assert.equal(a.summary().tier, 2)
  snap.agents.forEach((x) => { x.unread = false })
  await a.refresh()
  assert.equal(a.summary().tier, 3)
})
