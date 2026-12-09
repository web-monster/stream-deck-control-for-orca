import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const root = path.resolve(import.meta.dirname, '..')
const sd = path.join(root, 'streamdeck/io.github.web-monster.stream-deck-control.sdPlugin')
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))

test('one version everywhere', () => {
  const v = json(path.join(root, 'package.json')).version
  assert.equal(json(path.join(root, 'orca-plugin.json')).version, v)
  assert.equal(json(path.join(sd, 'manifest.json')).Version, `${v}.0`)
})

test('Stream Deck manifest points at files that exist', () => {
  const m = json(path.join(sd, 'manifest.json'))
  const img = (p) => ['.svg', '.png'].some((e) => fs.existsSync(path.join(sd, p + e)))
  assert.ok(img(m.Icon) && img(m.CategoryIcon))
  assert.ok(fs.existsSync(path.join(sd, m.CodePath)))
  for (const a of m.Actions) {
    assert.ok(a.UUID.startsWith(`${m.UUID}.`), a.UUID)
    assert.ok(img(a.Icon), a.Icon)
    for (const s of a.States) assert.ok(img(s.Image), s.Image)
    assert.ok(fs.existsSync(path.join(sd, a.PropertyInspectorPath)))
  }
})

test('localization files cover every action and nothing else', () => {
  const m = json(path.join(sd, 'manifest.json'))
  const uuids = m.Actions.map((a) => a.UUID).sort()
  for (const f of fs.readdirSync(sd).filter((f) => /^[a-z]{2}(_[A-Z]{2})?\.json$/.test(f))) {
    const l = json(path.join(sd, f))
    assert.deepEqual(Object.keys(l).filter((k) => k.includes('.')).sort(), uuids, f)
    for (const k of Object.keys(l)) assert.ok(['Name', 'Description'].includes(k) || uuids.includes(k), `${f}: ${k}`)
  }
})

test('Orca manifest images exist', () => {
  const o = json(path.join(root, 'orca-plugin.json'))
  for (const p of [o.icon, o.cover.path, ...o.screenshots.map((s) => s.path), o.main]) assert.ok(fs.existsSync(path.join(root, p)), p)
})
