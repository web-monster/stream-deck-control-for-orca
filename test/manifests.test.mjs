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

test('every ready-made profile is in the manifest, for a known device', async () => {
  const { PROFILES, manifestEntries, profileManifest } = await import('../scripts/profiles.mjs')
  const m = json(path.join(root, 'streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/manifest.json'))
  assert.deepEqual(m.Profiles, manifestEntries())
  const uuids = new Set(m.Actions.map((a) => a.UUID))
  for (const p of PROFILES) {
    const pm = profileManifest(p)
    for (const a of Object.values(pm.Actions)) assert.ok(uuids.has(a.UUID), `${p.file}: ${a.UUID}`)
  }
  // The plugin maps device types to these names: keep both in step.
  const src = fs.readFileSync(path.join(root, 'streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/plugin.js'), 'utf8')
  for (const p of PROFILES) assert.ok(src.includes(`${p.deviceType}: 'profiles/${p.file}'`), p.file)
})

test('the panel and the worker agree on request names', () => {
  const worker = fs.readFileSync(path.join(root, 'orca/worker.mjs'), 'utf8')
  const panel = fs.readFileSync(path.join(root, 'orca/panel/panel.js'), 'utf8')
  const handled = new Set([...worker.matchAll(/panels\.handle\('([^']+)'/g)].map((x) => x[1]))
  const asked = new Set([...panel.matchAll(/ask\('([^']+)'/g)].map((x) => x[1]))
  for (const n of asked) assert.ok(handled.has(n), n)
})
