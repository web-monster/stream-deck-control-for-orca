// Builds dist/<uuid>.streamDeckPlugin (a zip of the .sdPlugin folder) and dist/SHA256SUMS.
// The package is a release asset only: the repository holds no archives.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const uuid = 'io.github.web-monster.stream-deck-control'
const folder = `${uuid}.sdPlugin`
const dist = path.join(root, 'dist')
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version
const out = path.join(dist, `stream-deck-control-for-orca-${version}.streamDeckPlugin`)

fs.mkdirSync(dist, { recursive: true })
fs.rmSync(out, { force: true })
execFileSync('zip', ['-qr', '-X', out, folder, '-x', '*/logs/*', '*/.DS_Store'], { cwd: path.join(root, 'streamdeck'), stdio: 'inherit' })

const sums = fs.readdirSync(dist)
  .filter((f) => f.endsWith('.streamDeckPlugin'))
  .map((f) => `${createHash('sha256').update(fs.readFileSync(path.join(dist, f))).digest('hex')}  ${f}`)
fs.writeFileSync(path.join(dist, 'SHA256SUMS'), sums.join('\n') + '\n')
console.log(`${path.relative(root, out)} (${fs.statSync(out).size} bytes)`)
