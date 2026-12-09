import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const B = '../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/'
const render = require(B + 'render.js')
const { LANGUAGES, makeT } = require(B + 'i18n.js')
const { normalize } = require(B + 'limits.js')
const { makeDemo } = require(B + 'demo.js')

const wellFormed = (svg) => {
  assert.match(svg, /^<svg [^>]*>.*<\/svg>$/s)
  assert.equal((svg.match(/<text /g) || []).length, (svg.match(/<\/text>/g) || []).length)
}

test('every key renders in every language', () => {
  const demo = makeDemo(0)
  const accounts = [...normalize(demo.accounts()).values()]
  for (const lang of LANGUAGES) {
    const t = makeT(() => lang)
    for (const entry of [...accounts, null]) wellFormed(render.limitsKey({ t, entry, mode: 'left', hasData: true }))
    wellFormed(render.agentsKey({ t, s: { ok: true, working: 2, waiting: 1, errors: 0, done: 3, total: 6, tier: 1, next: { title: 'A very long task title that will not fit' } } }))
    wellFormed(render.agentsKey({ t, s: { ok: false, error: 'orca_off' } }))
    wellFormed(render.healthKey({ t, h: demo.health() }))
    wellFormed(render.healthKey({ t, h: { ...demo.health(), stopped: [1, 2] } }))
    wellFormed(render.messageKey({ t, settings: { text: 'Run the tests <again> & fix', target: 'x' }, targetName: 'acme' }))
    wellFormed(render.launchKey({ t, settings: { agent: 'claude', prompt: 'Review' }, agentName: 'Claude' }))
  }
})

test('text is escaped', () => {
  const svg = render.messageKey({ t: makeT(() => 'en'), settings: { text: '<script>&', target: 'x' } })
  assert.ok(!svg.includes('<script>'))
})

test('fit never exceeds the width it is given', () => {
  for (const s of ['short', 'a much longer line of text than fits', '日本語のとても長いタイトルです']) {
    const out = render.fit(s, 16, 100)
    assert.ok(render.width(out, 16) <= 100 + 16, out)
  }
})
