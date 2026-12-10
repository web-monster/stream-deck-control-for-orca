// Builds the demo video from real key renders on demo data: a Stream Deck Mini going through a short
// story (agents finish, a bot asks, a press, limits, Mac health, a message), with captions.
//   dist/demo.mp4 (1920x1080, for the release and social posts)
//   dist/demo.gif (960x540, for the README)
// Both are published on the `media` branch, never on main: the Orca catalog takes only text and static images.
// macOS only: headless Google Chrome draws each scene, ffmpeg cross-fades them.
//
//   node scripts/build-video.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const root = path.resolve(import.meta.dirname, '..')
const require = createRequire(import.meta.url)
const B = path.join(root, 'streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/')
const render = require(B + 'render.js')
const { makeT } = require(B + 'i18n.js')
const { normalize } = require(B + 'limits.js')
const { makeDemo } = require(B + 'demo.js')

const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find((p) => fs.existsSync(p))
if (!CHROME) throw new Error('needs Google Chrome or Chromium')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdco-video-'))
const t = makeT(() => 'en')
const demo = makeDemo(Date.now())
const acc = normalize(demo.accounts())
const b64 = (s) => Buffer.from(s).toString('base64')
const bg = fs.readFileSync(path.join(root, 'images/art/bg-shot.jpg')).toString('base64')
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const FONT = '-apple-system, Helvetica Neue, Helvetica, Arial, sans-serif'

// ---------- keys ----------
const agentsKey = (o) => render.agentsKey({ t, s: { ok: true, working: 2, waiting: 0, errors: 0, done: 0, total: 4, tier: 3, next: { title: 'Checkout redesign' }, ...o } })
const limits = (id, mode = 'left') => render.limitsKey({ t, entry: acc.get(id), mode, hasData: true })
const health = (o) => render.healthKey({ t, h: { ...demo.health(), ...o } })
const message = render.messageKey({ t, settings: { text: 'Run the tests again and fix what fails', target: 'x' }, targetName: 'acme-web · Release notes' })

const calm = agentsKey({})
const done = agentsKey({ working: 1, done: 1, tier: 2, next: { title: 'Release notes' } })
const asks = agentsKey({ working: 1, waiting: 1, done: 1, tier: 1, next: { title: '#12 Approve the deploy window' } })
const opened = agentsKey({ working: 1, waiting: 0, done: 1, tier: 2, next: { title: 'Release notes' } })

// ---------- scenes ----------
// keys: 6 SVGs of a 3x2 Mini; hi: index of a highlighted key; act: 'press' | 'hold'; pill: what happens.
const base = [calm, limits('claude:active'), limits('gemini:selected'), health({}), limits('codex:active'), message]
const with_ = (i, svg, arr = base) => arr.map((s, k) => (k === i ? svg : s))
const scenes = [
  { dur: 3.2, title: 'Your Orca setup on one Stream Deck', sub: 'Agents, AI limits for every account, your Mac — live on every key', keys: base },
  { dur: 2.6, title: 'An agent finishes', sub: '“done” goes up, and the key shows which one', keys: with_(0, done) },
  { dur: 2.6, title: 'A bot needs your answer', sub: 'The key turns amber: something waits for you', keys: with_(0, asks) },
  { dur: 2.4, title: 'One press', sub: 'Jumps to exactly that task in Orca', keys: with_(0, asks), hi: 0, act: 'press', pill: '→  Orca opens task #12' },
  { dur: 2.2, title: 'Handled', sub: 'The amber is gone; the next one is already lined up', keys: with_(0, opened) },
  { dur: 2.8, title: 'Every AI subscription at a glance', sub: '5-hour and weekly windows, with the time to reset', keys: with_(0, opened), hi: 1, act: 'show' },
  { dur: 2.6, title: 'Hold: remaining ↔ used', sub: 'For every limits key at once', keys: with_(4, limits('codex:active', 'used'), with_(2, limits('gemini:selected', 'used'), with_(1, limits('claude:active', 'used'), with_(0, opened)))), hi: 1, act: 'hold' },
  { dur: 2.8, title: 'Your Mac under an agent swarm', sub: 'Memory pressure and MCP servers; red before it freezes', keys: with_(3, health({ pressure: 91, stopped: [1, 2], mcp: 212, mcpRssMb: 9400, swap: { usedMb: 7300 } }), with_(0, opened)), hi: 3, act: 'show' },
  { dur: 2.4, title: 'Hold: resume paused apps', sub: 'No restart, nothing killed', keys: with_(3, health({ pressure: 58 }), with_(0, opened)), hi: 3, act: 'hold', pill: '✓  2 apps resumed' },
  { dur: 2.6, title: 'Quick Message', sub: 'One press sends your saved text to any agent or bot', keys: with_(0, opened), hi: 5, act: 'press', pill: '✓  Sent to acme-web · Release notes' },
  { dur: 3.6, outro: true },
]

// ---------- drawing ----------
const W = 1920, H = 1080
const K = 236, G = 34, P = 46
const DW = 3 * K + 2 * G + 2 * P, DH = 2 * K + G + 2 * P
const DX = (W - DW) / 2, DY = 330

function key(svg, i, hi, act) {
  const x = DX + P + (i % 3) * (K + G), y = DY + P + Math.floor(i / 3) * (K + G)
  const r = 30
  const pressed = hi === i && (act === 'press' || act === 'hold')
  const s = pressed ? 0.93 : 1
  const kx = x + (K * (1 - s)) / 2, ky = y + (K * (1 - s)) / 2, kk = K * s
  let out = `<clipPath id="k${i}"><rect x="${kx}" y="${ky}" width="${kk}" height="${kk}" rx="${r * s}"/></clipPath>`
  out += `<rect x="${x - 4}" y="${y - 4}" width="${K + 8}" height="${K + 8}" rx="${r + 4}" fill="#05060a"/>`
  out += `<image x="${kx}" y="${ky}" width="${kk}" height="${kk}" clip-path="url(#k${i})" href="data:image/svg+xml;base64,${b64(svg)}"/>`
  if (hi === i) {
    const c = act === 'hold' ? '#38bdf8' : act === 'press' ? '#ffffff' : '#a78bfa'
    out += `<rect x="${x - 12}" y="${y - 12}" width="${K + 24}" height="${K + 24}" rx="${r + 12}" fill="none" stroke="${c}" stroke-width="6" opacity="0.95"/>`
    if (act === 'press' || act === 'hold') {
      const label = act === 'hold' ? 'HOLD' : 'PRESS'
      out += `<rect x="${x + K / 2 - 62}" y="${y - 54}" width="124" height="40" rx="20" fill="${c}"/>` +
        `<text x="${x + K / 2}" y="${y - 26}" font-family="${FONT}" font-size="22" font-weight="800" fill="#0b0b12" text-anchor="middle" letter-spacing="2">${label}</text>`
    }
  }
  return out
}

function frame(sc) {
  let body = `<image width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${bg}"/>`
  if (sc.outro) {
    body += `<text x="${W / 2}" y="420" font-family="${FONT}" font-size="96" font-weight="800" fill="#fff" text-anchor="middle">Stream Deck Control</text>` +
      `<text x="${W / 2}" y="530" font-family="${FONT}" font-size="96" font-weight="800" fill="#a78bfa" text-anchor="middle">for Orca</text>` +
      `<text x="${W / 2}" y="630" font-family="${FONT}" font-size="38" font-weight="500" fill="#cbd5e1" text-anchor="middle">AI limits, agents &amp; bots — one glance, one press</text>` +
      `<text x="${W / 2}" y="760" font-family="${FONT}" font-size="34" font-weight="600" fill="#94a3b8" text-anchor="middle">Free &amp; open source · github.com/web-monster/stream-deck-control-for-orca</text>` +
      `<text x="${W / 2}" y="820" font-family="${FONT}" font-size="28" font-weight="500" fill="#64748b" text-anchor="middle">In Orca: Settings → Plugins → Stream Deck Control for Orca</text>`
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`
  }
  body += `<text x="${W / 2}" y="150" font-family="${FONT}" font-size="68" font-weight="800" fill="#fff" text-anchor="middle">${esc(sc.title)}</text>`
  body += `<text x="${W / 2}" y="214" font-family="${FONT}" font-size="34" font-weight="500" fill="#94a3b8" text-anchor="middle">${esc(sc.sub)}</text>`
  // the device: a Mini-sized slab with a soft glow
  body += `<rect x="${DX - 2}" y="${DY + 10}" width="${DW + 4}" height="${DH}" rx="58" fill="#000" opacity="0.55"/>`
  body += `<rect x="${DX}" y="${DY}" width="${DW}" height="${DH}" rx="56" fill="#15161d" stroke="#2c2f3d" stroke-width="3"/>`
  sc.keys.forEach((s, i) => { body += key(s, i, sc.hi, sc.act) })
  if (sc.pill) {
    const w = 40 + sc.pill.length * 17
    body += `<rect x="${(W - w) / 2}" y="${DY + DH + 44}" width="${w}" height="64" rx="32" fill="#a78bfa" opacity="0.18" stroke="#a78bfa" stroke-width="2"/>`
    body += `<text x="${W / 2}" y="${DY + DH + 87}" font-family="${FONT}" font-size="30" font-weight="700" fill="#e9e5ff" text-anchor="middle">${esc(sc.pill)}</text>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`
}

// ---------- stills ----------
const stills = scenes.map((sc, i) => {
  const base = path.join(tmp, `s${String(i).padStart(2, '0')}`)
  fs.writeFileSync(`${base}.html`, `<!doctype html><html><body style="margin:0;background:#000">${frame(sc)}</body></html>`)
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${W},${H}`, `--screenshot=${base}.png`, `file://${base}.html`], { stdio: 'ignore' })
  return { png: `${base}.png`, dur: sc.dur }
})

// ---------- video: cross-fade the stills ----------
const FADE = 0.4
const inputs = stills.flatMap((s) => ['-loop', '1', '-t', String(s.dur), '-i', s.png])
let chain = ''
let prev = '[0:v]'
let offset = 0
for (let i = 1; i < stills.length; i++) {
  offset += stills[i - 1].dur - FADE
  const out = i === stills.length - 1 ? '[v]' : `[x${i}]`
  chain += `${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(2)}${out};`
  prev = `[x${i}]`
}
fs.mkdirSync(path.join(root, 'dist'), { recursive: true })
const mp4 = path.join(root, 'dist/demo.mp4')
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', chain.replace(/;$/, ''), '-map', '[v]', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', mp4], { stdio: 'inherit' })

const gif = path.join(root, 'dist/demo.gif')
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', 'fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', gif], { stdio: 'inherit' })

for (const f of [mp4, gif]) console.log(`${path.relative(root, f)} ${(fs.statSync(f).size / 1024 / 1024).toFixed(1)} MB`)
fs.rmSync(tmp, { recursive: true, force: true })
