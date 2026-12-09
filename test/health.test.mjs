import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { parseSwap, parsePressure, parsePs } = require('../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/health.js')

test('swap, with either decimal mark', () => {
  assert.deepEqual(parseSwap('total = 2048.00M  used = 983.50M  free = 1064.50M  (encrypted)'), { totalMb: 2048, usedMb: 983.5 })
  assert.deepEqual(parseSwap('total = 2,00G  used = 1,50G  free = 0,50G'), { totalMb: 2048, usedMb: 1536 })
})

test('memory pressure', () => {
  assert.equal(parsePressure('System-wide memory free percentage: 66%'), 34)
  assert.equal(parsePressure('nonsense'), null)
})

test('processes: node, MCP servers, orphans, paused', () => {
  const ps = [
    '  10   1 501 Ss   1000 /usr/local/bin/node /x/mcp-server-postgres pg://',
    '  11  50 501 S    2048 npm exec @modelcontextprotocol/server-sequential-thinking',
    '  12  50 501 T    4096 /Applications/Some.app/Contents/MacOS/Some',
    '  13  50 0   S    4096 /usr/local/bin/node /root/thing.js',
    '  14  50 501 S    512  /usr/local/bin/node /x/app.js',
  ].join('\n')
  const r = parsePs(ps, 501)
  assert.equal(r.node, 2)
  assert.equal(r.mcp, 2)
  assert.equal(r.mcpOrphans, 1)
  assert.deepEqual(r.stopped, [12])
  assert.equal(r.mcpRssMb, 3)
})
