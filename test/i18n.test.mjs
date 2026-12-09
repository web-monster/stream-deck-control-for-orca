import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { STRINGS, LANGUAGES, resolveLanguage, makeT } = require('../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/i18n.js')

test('every language has every key', () => {
  const keys = Object.keys(STRINGS.en).sort()
  for (const l of LANGUAGES) assert.deepEqual(Object.keys(STRINGS[l]).sort(), keys, l)
})

test('language resolution', () => {
  assert.equal(resolveLanguage('auto', 'de'), 'de')
  assert.equal(resolveLanguage('auto', 'zh_TW'), 'zh_TW')
  assert.equal(resolveLanguage('auto', 'zh-Hant'), 'zh_TW')
  assert.equal(resolveLanguage('auto', 'pt'), 'en')
  assert.equal(resolveLanguage('ru', 'en'), 'ru')
})

test('unknown keys pass through', () => {
  assert.equal(makeT(() => 'en')('HTTP 500'), 'HTTP 500')
})
