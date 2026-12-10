// Builds dist/stream-deck-control-for-orca-<version>.streamDeckPlugin and dist/SHA256SUMS.
// The plugin folder is staged in dist/stage with the ready-made profiles built in (archives, so
// they exist only in the package: the repository holds none). CI validates the staged folder.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { PROFILES, profileManifest } from './profiles.mjs'

const root = path.resolve(import.meta.dirname, '..')
const uuid = 'io.github.web-monster.stream-deck-control'
const folder = `${uuid}.sdPlugin`
const dist = path.join(root, 'dist')
const stage = path.join(dist, 'stage')
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version
const out = path.join(dist, `stream-deck-control-for-orca-${version}.streamDeckPlugin`)

fs.rmSync(stage, { recursive: true, force: true })
fs.mkdirSync(stage, { recursive: true })
fs.cpSync(path.join(root, 'streamdeck', folder), path.join(stage, folder), {
  recursive: true,
  filter: (src) => !/[/\\](logs|\.DS_Store)$/.test(src),
})

// Profiles: <name>.streamDeckProfile = zip of <ID>.sdProfile/manifest.json
const profDir = path.join(stage, folder, 'profiles')
fs.mkdirSync(profDir, { recursive: true })
for (const p of PROFILES) {
  const id = createHash('sha256').update(`${uuid}/${p.file}`).digest('hex').toUpperCase()
  const pid = `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20, 32)}.sdProfile`
  const tmp = path.join(dist, 'profile-tmp')
  fs.rmSync(tmp, { recursive: true, force: true })
  fs.mkdirSync(path.join(tmp, pid), { recursive: true })
  fs.writeFileSync(path.join(tmp, pid, 'manifest.json'), JSON.stringify(profileManifest(p)))
  execFileSync('zip', ['-qr', '-X', path.join(profDir, `${p.file}.streamDeckProfile`), pid], { cwd: tmp })
  fs.rmSync(tmp, { recursive: true, force: true })
}

fs.rmSync(out, { force: true })
execFileSync('zip', ['-qr', '-X', out, folder], { cwd: stage, stdio: 'inherit' })

const sums = fs.readdirSync(dist)
  .filter((f) => f.endsWith('.streamDeckPlugin'))
  .map((f) => `${createHash('sha256').update(fs.readFileSync(path.join(dist, f))).digest('hex')}  ${f}`)
fs.writeFileSync(path.join(dist, 'SHA256SUMS'), sums.join('\n') + '\n')
console.log(`${path.relative(root, out)} (${fs.statSync(out).size} bytes), staged in ${path.relative(root, stage)}`)
