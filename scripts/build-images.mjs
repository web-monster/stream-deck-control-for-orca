// Builds the listing images (Orca catalog and README) from real key renders on demo data, laid over
// background art in images/art/ (generated once with an image model; no logos, no text).
// macOS only: rasterizes with headless Google Chrome and converts with sips.
//
//   node scripts/build-images.mjs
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

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdco-images-'))
const demo = makeDemo(Date.now())
const accounts = normalize(demo.accounts())
const b64 = (s) => Buffer.from(s).toString('base64')
const jpg64 = (p) => fs.readFileSync(path.join(root, p)).toString('base64')
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const FONT = '-apple-system, Helvetica Neue, Helvetica, Arial, PingFang SC, Hiragino Sans, sans-serif'

function keys(lang) {
  const t = makeT(() => lang)
  const s = (o) => ({ ok: true, working: 2, waiting: 0, errors: 0, done: 1, total: 4, tier: 3, next: { title: 'Checkout redesign' }, ...o })
  return {
    agents: render.agentsKey({ t, s: s({ waiting: 2, tier: 1, next: { title: '#12 Approve the deploy window' } }) }),
    agentsCalm: render.agentsKey({ t, s: s({}) }),
    agentsDone: render.agentsKey({ t, s: s({ done: 3, tier: 2, next: { title: 'Release notes' } }) }),
    agentsError: render.agentsKey({ t, s: s({ errors: 1, tier: 1, next: { title: 'Fix flaky tests' } }) }),
    claude: render.limitsKey({ t, entry: accounts.get('claude:active'), mode: 'left', hasData: true }),
    claude2: render.limitsKey({ t, entry: accounts.get('claude:claude-system-default'), mode: 'left', hasData: true }),
    codex: render.limitsKey({ t, entry: accounts.get('codex:active'), mode: 'left', hasData: true }),
    gemini: render.limitsKey({ t, entry: accounts.get('gemini:selected'), mode: 'left', hasData: true }),
    health: render.healthKey({ t, h: demo.health() }),
    message: render.messageKey({ t, settings: { text: 'Run the tests again and fix what fails', target: 'x' }, targetName: 'acme-web · Release notes' }),
    launch: render.launchKey({ t, settings: { agent: 'claude', prompt: 'Review my diff for bugs' }, agentName: 'Claude', worktreeName: 'acme-web' }),
  }
}

// A key as a rounded LCD tile with a soft shadow.
function tile(svgKey, x, y, size) {
  const r = Math.round(size * 0.14)
  const id = `c${x}_${y}`
  return `<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}"/></clipPath></defs>
<rect x="${x - 6}" y="${y - 6}" width="${size + 12}" height="${size + 12}" rx="${r + 6}" fill="#05060c" stroke="#262a3a" stroke-width="2"/>
<image x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#${id})" href="data:image/svg+xml;base64,${b64(svgKey)}"/>`
}
const txt = (x, y, size, fill, s, weight = 700, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`

const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find((p) => fs.existsSync(p))
if (!CHROME) throw new Error('needs Google Chrome or Chromium to rasterize the SVGs')

function rasterize(name, svg, w, h, format) {
  const base = path.join(tmp, name.replace(/\//g, '-'))
  fs.writeFileSync(`${base}.html`, `<!doctype html><html><body style="margin:0;background:#000">${svg}</body></html>`)
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, `--screenshot=${base}.png`, `file://${base}.html`], { stdio: 'ignore' })
  const out = path.join(root, 'images', format === 'jpeg' ? `${name}.jpg` : `${name}.png`)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  execFileSync('sips', ['-s', 'format', format, ...(format === 'jpeg' ? ['-s', 'formatOptions', '86'] : []), `${base}.png`, '--out', out], { stdio: 'ignore' })
  console.log(`${path.relative(root, out)} ${(fs.statSync(out).size / 1024).toFixed(0)} KB`)
}

// ---------- cover, 1600x1000 ----------
{
  const k = keys('en')
  const size = 196, gap = 34, x0 = 760, y0 = 360
  const grid = [k.agents, k.claude, k.gemini, k.health, k.codex, k.message]
    .map((s, i) => tile(s, x0 + (i % 3) * (size + gap), y0 + Math.floor(i / 3) * (size + gap), size)).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
<image width="1600" height="1000" href="data:image/jpeg;base64,${jpg64('images/art/bg-cover.jpg')}"/>
${txt(760, 190, 76, '#ffffff', 'Stream Deck Control')}
${txt(760, 262, 76, '#a78bfa', 'for Orca')}
${txt(762, 318, 30, '#cbd5e1', 'AI limits, agents & bots — one glance, one press', 500)}
${grid}
</svg>`
  rasterize('cover', svg, 1600, 1000, 'jpeg')
}

// ---------- screenshot 1: every key, 1920x1200 ----------
{
  const k = keys('en')
  const items = [
    [k.agents, 'Agents & Bots', 'who needs you'],
    [k.claude, 'AI Limits', 'Claude, 5 h + week'],
    [k.codex, 'AI Limits', 'Codex'],
    [k.gemini, 'AI Limits', 'Gemini'],
    [k.health, 'Mac Health', 'memory & MCP'],
    [k.message, 'Quick Message', 'to any agent or bot'],
    [k.launch, 'Launch Agent', 'with a saved prompt'],
    [k.claude2, 'AI Limits', 'any account Orca tracks'],
  ]
  const size = 250, gapX = 150, x0 = (1920 - (4 * size + 3 * gapX)) / 2, y0 = 290
  const body = items.map(([s, title, sub], i) => {
    const x = x0 + (i % 4) * (size + gapX), y = y0 + Math.floor(i / 4) * (size + 170)
    return tile(s, x, y, size) + txt(x + size / 2, y + size + 52, 30, '#ffffff', title, 700, 'middle') + txt(x + size / 2, y + size + 90, 24, '#94a3b8', sub, 500, 'middle')
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1200" viewBox="0 0 1920 1200">
<image width="1920" height="1200" href="data:image/jpeg;base64,${jpg64('images/art/bg-shot.jpg')}"/>
${txt(960, 150, 64, '#ffffff', 'Your whole Orca setup on one Stream Deck', 700, 'middle')}
${txt(960, 210, 30, '#94a3b8', 'Every key updates live and does something when you press or hold it', 500, 'middle')}
${body}
</svg>`
  rasterize('screenshots/keys', svg, 1920, 1200, 'jpeg')
}

// ---------- screenshot 2: attention, 1920x1200 ----------
{
  const k = keys('en')
  const states = [
    [k.agentsCalm, 'All working', 'calm, nothing to do'],
    [k.agents, 'Waiting for you', 'a prompt or a bot task'],
    [k.agentsError, 'Something failed', 'errors come first'],
    [k.agentsDone, 'Done, unread', 'finished while you were away'],
  ]
  const size = 300, gap = 110, x0 = (1920 - (4 * size + 3 * gap)) / 2, y0 = 440
  const body = states.map(([s, title, sub], i) => {
    const x = x0 + i * (size + gap)
    return tile(s, x, y0, size) + txt(x + size / 2, y0 + size + 60, 34, '#ffffff', title, 700, 'middle') + txt(x + size / 2, y0 + size + 102, 26, '#94a3b8', sub, 500, 'middle')
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1200" viewBox="0 0 1920 1200">
<image width="1920" height="1200" href="data:image/jpeg;base64,${jpg64('images/art/bg-shot.jpg')}"/>
${txt(960, 150, 64, '#ffffff', 'Something needs you? The key lights up.', 700, 'middle')}
${txt(960, 212, 32, '#94a3b8', 'Press: jump to the next agent, bot task or decision that waits for you. Hold: the agent active last.', 500, 'middle')}
${body}
</svg>`
  rasterize('screenshots/attention', svg, 1920, 1200, 'jpeg')
}

// ---------- screenshot 3: languages, 1920x1200 ----------
{
  const langs = [['en', 'English'], ['de', 'Deutsch'], ['ja', '日本語'], ['zh_CN', '简体中文'], ['ru', 'Русский']]
  const size = 138, gapX = 56, step = 176
  const colX0 = 760, y0 = 268
  const rows = langs.map(([l, name], r) => {
    const k = keys(l)
    const y = y0 + r * step
    return txt(colX0 - 50, y + size / 2 + 13, 36, '#ffffff', name, 700, 'end') +
      [k.agents, k.claude, k.health, k.message].map((s, c) => tile(s, colX0 + c * (size + gapX), y, size)).join('')
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1200" viewBox="0 0 1920 1200">
<image width="1920" height="1200" href="data:image/jpeg;base64,${jpg64('images/art/bg-shot.jpg')}"/>
${txt(960, 150, 64, '#ffffff', 'Nine languages', 700, 'middle')}
${txt(960, 212, 32, '#94a3b8', 'English, Deutsch, Español, Français, 日本語, 한국어, 简体中文, 繁體中文 and Русский', 500, 'middle')}
${rows}
</svg>`
  rasterize('screenshots/languages', svg, 1920, 1200, 'jpeg')
}

// ---------- screenshot 4: the panel in Orca, 1920x1200 ----------
// The real panel page (orca/panel) in headless Chrome, with a stand-in for window.orca that answers
// with demo data, in Orca's dark colors.
{
  const now = Date.now()
  const data = {
    agents: {
      ok: true, working: 2, waiting: 2, errors: 0, done: 1, total: 5,
      urgent: [
        { id: 'bot:release:12', kind: 'bot', state: 'needs_you', title: '#12 Approve the deploy window', workspace: 'ReleaseBot', startedAt: now - 6 * 60000 },
        { id: 'agent:a', kind: 'agent', state: 'needs_input', title: 'Checkout redesign', workspace: 'acme-web', startedAt: now - 3 * 60000 },
      ],
      finished: [{ id: 'agent:b', kind: 'agent', state: 'completed', title: 'Release notes', workspace: 'acme-web', startedAt: now - 14 * 60000 }],
      next: { id: 'bot:release:12', kind: 'bot' },
    },
    limits: { error: '', list: [...accounts.values()] },
    health: { ...demo.health(), pressure: 72, stopped: [101, 102] },
    deck: { seen: true, keys: 6, ageMin: 0 },
  }
  const dir = path.join(tmp, 'panel')
  fs.mkdirSync(dir, { recursive: true })
  for (const f of ['panel.css', 'panel.js']) fs.copyFileSync(path.join(root, 'orca/panel', f), path.join(dir, f))
  const vars = '--orca-background:#141416;--orca-foreground:#ececee;--orca-muted:#26262b;--orca-muted-foreground:#9a9aa3;--orca-border:#2e2e34;' +
    '--orca-primary:#ececee;--orca-primary-foreground:#141416;--orca-secondary:#26262b;--orca-secondary-foreground:#ececee;--orca-radius:7px;' +
    '--orca-font-sans:-apple-system,Helvetica Neue,sans-serif'
  const stub = `<script>window.orca={locale:'en',plugin:{on(){},request:async(n)=>n==='health.refresh'?D.health:n==='limits.refresh'?D.limits:D}};const D=${JSON.stringify(data)};</script>`
  const html = fs.readFileSync(path.join(root, 'orca/panel/index.html'), 'utf8')
    .replace('<head>', `<head><style>:root{${vars}} html{zoom:2} body{width:380px}</style>`)
    .replace('<script src="panel.js">', `${stub}<script src="panel.js">`)
  fs.writeFileSync(path.join(dir, 'index.html'), html)
  const shot = path.join(dir, 'panel.png')
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--virtual-time-budget=3000', '--window-size=760,1830', `--screenshot=${shot}`, `file://${path.join(dir, 'index.html')}`], { stdio: 'ignore' })
  const png64 = fs.readFileSync(shot).toString('base64')
  const pw = 380 * 1.12, ph = 915 * 1.12, px = 1920 - pw - 170, py = (1200 - ph) / 2 + 10
  const bullets = [
    ['Needs you', 'agents, bot tasks and decisions, one click to open'],
    ['AI limits', 'every account Orca tracks, with the time to reset'],
    ['Your Mac', 'memory pressure, MCP servers, resume paused apps'],
    ['Status bar', '“2 need you” appears only when something waits'],
    ['Cmd+Alt+N', 'jumps to the next one from anywhere in Orca'],
  ].map(([b, t], i) => txt(170, 470 + i * 92, 36, '#ffffff', b) + txt(170, 470 + i * 92 + 40, 27, '#94a3b8', t, 500)).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1200" viewBox="0 0 1920 1200">
<image width="1920" height="1200" href="data:image/jpeg;base64,${jpg64('images/art/bg-shot.jpg')}"/>
${txt(170, 230, 58, '#ffffff', 'No Stream Deck? Same view in Orca.')}
${txt(170, 296, 32, '#94a3b8', 'A panel in the right sidebar, and a nudge in the status bar.', 500)}
${bullets}
<rect x="${px - 14}" y="${py - 14}" width="${pw + 28}" height="${ph + 28}" rx="22" fill="#0b0b0e" stroke="#2e2e34" stroke-width="2"/>
<image x="${px}" y="${py}" width="${pw}" height="${ph}" href="data:image/png;base64,${png64}"/>
</svg>`
  rasterize('screenshots/panel', svg, 1920, 1200, 'jpeg')
}

fs.rmSync(tmp, { recursive: true, force: true })
