// The Orca side of Stream Deck Control for Orca. Works with or without a Stream Deck:
//   - a "Stream Deck" panel in the right sidebar: what needs you (agents, bot tasks, decisions),
//     every AI account's limits, your Mac under the agent swarm, and the deck's state;
//   - a status bar item, "2 need you", shown only while something waits; pressing it opens the next;
//   - "Open the next agent that needs you" (Cmd+Alt+N), the same as pressing the deck's Agents key;
//   - on every agent status change it touches a small file the Stream Deck plugin watches, so keys
//     update at once instead of on the next poll.
// The data comes from the same code the Stream Deck plugin runs (streamdeck/…/bin). Inside Orca that
// code only reads: Orca's local runtime socket (or `orca` command line) is used for `worktree.ps`,
// `accounts.list`, `orchestration.runList` and `orchestration.gateList`, which have no Host API yet,
// and bot-items.sqlite is opened read-only. Everything that changes what Orca shows goes through the
// Host API with the capabilities the manifest declares: `terminal.focus` and `workspace.open`
// (workspace:write). The one exception is a bot task, opened with Orca's own orca://bot deep link.
// The worker writes only ~/Library/Application Support/stream-deck-control-for-orca/.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const BIN = '../streamdeck/io.github.web-monster.stream-deck-control.sdPlugin/bin/'
const DIR = path.join(os.homedir(), 'Library', 'Application Support', 'stream-deck-control-for-orca')
const EVENTS = path.join(DIR, 'orca-events.json')
const HEARTBEAT = path.join(DIR, 'streamdeck.json')
const RELEASES = 'https://github.com/web-monster/stream-deck-control-for-orca/releases/latest'
const POLL_MS = 4000

const STATUS = {
  en: (n) => `${n} need you`, ru: (n) => `${n} ждут вас`, de: (n) => `${n} warten auf dich`, es: (n) => `${n} te esperan`,
  fr: (n) => `${n} vous attendent`, ja: (n) => `${n} 件が待機中`, ko: (n) => `${n}개 대기 중`, zh_CN: (n) => `${n} 个等你处理`, zh_TW: (n) => `${n} 個等你處理`,
}
const STATUS_TIP = {
  en: 'Open the next one (Cmd+Alt+N)', ru: 'Открыть следующий (Cmd+Alt+N)', de: 'Den nächsten öffnen (Cmd+Alt+N)', es: 'Abrir el siguiente (Cmd+Alt+N)',
  fr: 'Ouvrir le suivant (Cmd+Alt+N)', ja: '次を開く (Cmd+Alt+N)', ko: '다음 항목 열기 (Cmd+Alt+N)', zh_CN: '打开下一个 (Cmd+Alt+N)', zh_TW: '開啟下一個 (Cmd+Alt+N)',
}
const lang = (tag) => {
  const t = String(tag || 'en').replace('-', '_')
  if (/^zh_(TW|HK|MO)|^zh_Hant/i.test(t)) return 'zh_TW'
  if (/^zh/i.test(t)) return 'zh_CN'
  const two = t.slice(0, 2).toLowerCase()
  return STATUS[two] ? two : 'en'
}

function deck() {
  try {
    const hb = JSON.parse(fs.readFileSync(HEARTBEAT, 'utf8'))
    return { seen: true, version: hb.version, keys: (hb.keys || []).length, ageMin: Math.round((Date.now() - hb.at) / 60000) }
  } catch {
    return { seen: false }
  }
}

function deckStatus() {
  const d = deck()
  if (!d.seen) return 'The Stream Deck plugin has not reported yet. Install it with "Stream Deck Control: Install the Stream Deck plugin", then add its keys or press "Set up the ready-made layout" in any key\'s settings.'
  if (d.ageMin > 3) return `The Stream Deck plugin last reported ${d.ageMin} min ago: is the Elgato Stream Deck app running?`
  return `Stream Deck plugin ${d.version} is running with ${d.keys} key${d.keys === 1 ? '' : 's'} on the deck.`
}

export default function activate(orca) {
  const log = (m) => orca.log(m)
  fs.mkdirSync(DIR, { recursive: true })
  const runtime = require(BIN + 'orca.js')
  // Showing an item in Orca: Host API only (no runtime token for anything that moves the window).
  const host = orca.host
  const nav = {
    raise: null, // terminal.focus and workspace.open bring Orca's window forward themselves
    openBot: (botId, number) => runtime.openUrl(`orca://bot/${botId}?botItem=${number}`),
    async focusTerminal(terminalId) {
      if (!host.has('terminal.focus')) return false
      return (await host.call('terminal.focus', { terminalId })).focused
    },
    async focusAgent(a) {
      if (a.address.startsWith('term_') && host.has('terminal.focus')) {
        try { if ((await host.call('terminal.focus', { terminalId: a.address })).focused) return true } catch (e) { log(`terminal.focus failed: ${e.code || e.message}`) }
      }
      if (a.workspaceId && host.has('workspace.open')) {
        try { await host.call('workspace.open', { workspaceId: a.workspaceId }); return true } catch (e) { log(`workspace.open failed: ${e.code || e.message}`) }
      }
      return false
    },
    markRead: null, // no Host API marks a workspace read; acks.json still keeps it off the deck
  }
  const agents = require(BIN + 'agents.js').makeAgents({ log, ackFile: path.join(DIR, 'acks.json'), demo: null, nav })
  const limits = require(BIN + 'limits.js').makeLimits({ log, demo: null })
  const health = require(BIN + 'health.js').makeHealth({ log, demo: null })
  // Orca's UI language: panels know it (orca.locale) and tell the worker, which keeps it for the status bar.
  const LOCALE = path.join(DIR, 'orca-locale.json')
  let locale = 'en'
  try { locale = JSON.parse(fs.readFileSync(LOCALE, 'utf8')).locale || 'en' } catch {}
  let lastKey = ''
  let statusFailed = false

  // ----- agents: poll, keep the status bar item and open panels current -----
  const publicItem = (a) => ({
    id: a.kind === 'bot' ? `bot:${a.botId}:${a.number}` : a.kind === 'gate' ? `gate:${a.id}` : `agent:${a.paneKey}`,
    kind: a.kind, state: a.state, title: a.title || a.question || '', workspace: a.workspace || a.botName || '', startedAt: a.startedAt || 0,
  })
  function agentView() {
    const snap = agents.snapshot()
    const s = agents.summary()
    const urgent = snap.agents.filter((a) => a.state === 'needs_input' || (a.state === 'error' && a.unread)).concat(snap.gates, snap.botItems)
    const done = snap.agents.filter((a) => a.state === 'completed' && a.unread)
    return {
      ok: s.ok, error: s.error, working: s.working, waiting: s.waiting, errors: s.errors, done: s.done, total: s.total,
      urgent: urgent.map(publicItem), finished: done.map(publicItem),
      next: s.next ? publicItem(s.next) : null,
    }
  }
  async function tick() {
    try { await agents.refresh() } catch (e) { log(`refresh failed: ${e.message}`) }
    const v = agentView()
    const need = v.waiting + v.errors
    const key = `${need}|${v.done}|${v.working}|${v.urgent.map((u) => u.id).join(',')}|${v.finished.map((u) => u.id).join(',')}`
    if (key === lastKey) return
    lastKey = key
    const l = lang(locale)
    const tip = [STATUS_TIP[l], ...v.urgent.slice(0, 5).map((u) => `• ${u.workspace ? `${u.workspace}: ` : ''}${u.title}`)].join('\n')
    orca.host.call('statusBar.update', need > 0
      ? { id: 'needs-you', visible: true, text: STATUS[l](need), tone: v.errors ? 'danger' : 'warning', tooltip: tip }
      : { id: 'needs-you', visible: false }).catch((e) => { if (!statusFailed) log(`status bar update failed: ${e.code || e.message}`); statusFailed = true })
    orca.panels.post('agents.changed', v)
  }
  const timer = setInterval(tick, POLL_MS)
  tick()
  health.refresh().catch(() => {})

  orca.events.on('agent.status.changed', (payload) => {
    try {
      // Only what is needed to wake the deck: no titles, prompts or paths.
      fs.writeFileSync(EVENTS, JSON.stringify({ at: Date.now(), state: payload && payload.state }))
    } catch (e) {
      log(`could not write ${EVENTS}: ${e.message}`)
    }
    setTimeout(tick, 300)
  })

  // ----- panel requests -----
  orca.panels.handle('state', async (input) => {
    if (input && input.locale && input.locale !== locale) {
      locale = input.locale
      lastKey = ''
      try { fs.writeFileSync(LOCALE, JSON.stringify({ locale })) } catch {}
    }
    await agents.refresh()
    await Promise.all([limits.fetchAll(!limits.hasData()), health.refresh()]).catch(() => {})
    return {
      agents: agentView(),
      limits: { error: limits.error(), list: limits.list().map((x) => limits.get(x.id)).filter(Boolean) },
      health: health.state(),
      deck: deck(),
    }
  })
  // What the worker already knows, at once: the panel draws this first, then asks for 'state'.
  orca.panels.handle('snapshot', async () => ({
    agents: agentView(),
    limits: { error: limits.error(), list: limits.list().map((x) => limits.get(x.id)).filter(Boolean) },
    health: health.state(),
    deck: deck(),
  }))
  orca.panels.handle('limits.refresh', async () => {
    await limits.fetchAll(true)
    return { error: limits.error(), list: limits.list().map((x) => limits.get(x.id)).filter(Boolean) }
  })
  orca.panels.handle('health.refresh', async () => health.refresh())
  orca.panels.handle('open', async ({ id }) => {
    const snap = agents.snapshot()
    const all = [...snap.agents, ...snap.gates, ...snap.botItems]
    const item = id === 'next' ? null : all.find((a) => publicItem(a).id === id)
    const ok = item ? await agents.focusItem(item) : await agents.press()
    setTimeout(tick, 300)
    return { ok }
  })
  orca.panels.handle('resume', async () => ({ resumed: await health.resumeStopped() }))
  orca.panels.handle('activityMonitor', async () => { health.openActivityMonitor(); return { ok: true } })

  // ----- commands -----
  orca.commands.register('deck.next', async () => {
    const ok = await agents.press()
    setTimeout(tick, 300)
    return ok ? undefined : 'Nothing needs you right now.'
  })
  orca.commands.register('deck.install', () => `Download the .streamDeckPlugin file from ${RELEASES} and double-click it. The Stream Deck panel's link opens that page for you.`)
  orca.commands.register('deck.status', () => deckStatus())

  return () => clearInterval(timer)
}

export function deactivate() {}
