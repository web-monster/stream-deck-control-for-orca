// Stream Deck Control for Orca: AI limits, agents & bots on your Stream Deck.
// Plain Node 24 (bundled with the Elgato app 7.1+): global WebSocket, node:sqlite, no dependencies.
// macOS only.
//
//   node plugin.js --render <outdir> [--demo] [--lang xx]   writes every key as SVG and exits

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const PLUGIN_VERSION = (() => { try { return require('../manifest.json').Version; } catch { return '0'; } })();
const DATA_DIR = path.join(os.homedir(), 'Library/Application Support/stream-deck-control-for-orca');
const LOG_DIR = path.join(__dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'plugin.log');
const PREFS_FILE = path.join(DATA_DIR, 'prefs.json');
const EVENTS_FILE = 'orca-events.json'; // written by the Orca plugin on every agent status change
const HEARTBEAT_FILE = path.join(DATA_DIR, 'streamdeck.json'); // read by the Orca plugin's status command

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const RENDER_DIR = flag('--render');
const DEMO = argv.includes('--demo') || process.env.SDCO_DEMO === '1';

// ---------- logging (never log tokens, message texts or names) ----------
function log(msg) {
  if (RENDER_DIR) return;
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    try { if (fs.statSync(LOG_FILE).size > 1024 * 1024) fs.renameSync(LOG_FILE, LOG_FILE + '.1'); } catch {}
    fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${msg}\n`);
  } catch {}
}
process.on('uncaughtException', (e) => log(`uncaughtException: ${(e && e.stack) || e}`));
process.on('unhandledRejection', (e) => log(`unhandledRejection: ${(e && e.stack) || e}`));

// ---------- prefs (plugin-wide; mirrored in Stream Deck global settings) ----------
fs.mkdirSync(DATA_DIR, { recursive: true });
let prefs = { limitsMode: 'left', language: 'auto' };
try { if (!DEMO) prefs = { ...prefs, ...JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8')) }; } catch {}
const savePrefs = () => { try { if (!DEMO) fs.writeFileSync(PREFS_FILE, JSON.stringify(prefs)); } catch {} };

const { resolveLanguage, makeT, LANGUAGES, LANGUAGE_NAMES } = require('./i18n.js');
let appLanguage = flag('--lang') || 'en';
const t = makeT(() => resolveLanguage(flag('--lang') || prefs.language, appLanguage));

// ---------- modules ----------
const demo = DEMO ? require('./demo.js').makeDemo() : null;
const agents = require('./agents.js').makeAgents({ log, ackFile: path.join(DATA_DIR, 'acks.json'), demo });
const limits = require('./limits.js').makeLimits({ log, demo });
const health = require('./health.js').makeHealth({ log, demo });
const commands = require('./commands.js').makeCommands({ log, agents, demo });
const render = require('./render.js');

// ---------- keys ----------
const KINDS = ['agents', 'limits', 'health', 'message', 'launch'];
const keys = new Map(); // context -> { kind, action, settings }
const DEFAULT_SOURCE = 'claude:active';
let optionCache = { targets: [], agents: [], worktrees: [] };

function keySvg(k) {
  const st = k.settings || {};
  switch (k.kind) {
    case 'agents': return render.agentsKey({ t, s: agents.summary() });
    case 'limits': return render.limitsKey({ t, entry: limits.get(st.source || DEFAULT_SOURCE), mode: prefs.limitsMode, fetchError: limits.error(), hasData: limits.hasData() });
    case 'health': return render.healthKey({ t, h: health.state() });
    case 'message': {
      const target = st.target === commands.NEXT_TARGET ? t('next_agent') : (optionCache.targets.find((x) => x.id === st.target) || {}).label || st.targetLabel;
      return render.messageKey({ t, settings: st, targetName: target, busy: k.busy });
    }
    case 'launch': {
      const ag = optionCache.agents.find((x) => x.id === st.agent);
      const wt = optionCache.worktrees.find((x) => x.id === st.worktree);
      return render.launchKey({ t, settings: st, agentName: (ag && ag.name) || st.agentName || st.agent, worktreeName: (wt && wt.name) || st.worktreeName, busy: k.busy });
    }
  }
  return '';
}

// ---------- render mode ----------
if (RENDER_DIR) {
  (async () => {
    fs.mkdirSync(RENDER_DIR, { recursive: true });
    await Promise.all([agents.refresh(), limits.fetchAll(true), health.refresh()]);
    const write = (name, k) => fs.writeFileSync(path.join(RENDER_DIR, `${name}.svg`), keySvg(k));
    write('agents', { kind: 'agents' });
    write('health', { kind: 'health' });
    for (const e of limits.list()) write(`limits-${e.id.replace(/[^a-z0-9-]+/gi, '_')}`, { kind: 'limits', settings: { source: e.id } });
    optionCache = { targets: [{ id: 'demo-chat-1', label: 'acme-web · Release notes' }], ...(await commands.launchOptions()) };
    write('message', { kind: 'message', settings: { label: '', text: 'Run the tests again and fix what fails', target: 'demo-chat-1' } });
    write('launch', { kind: 'launch', settings: { agent: 'claude', worktree: 'demo::/repo/acme-web', prompt: 'Review my diff for bugs' } });
    console.log(`rendered into ${RENDER_DIR}`);
  })();
  return;
}

// ---------- Stream Deck connection ----------
const args = {};
for (let i = 0; i < argv.length - 1; i += 2) args[argv[i].replace(/^-+/, '')] = argv[i + 1];
try { appLanguage = JSON.parse(args.info || '{}').application.language || 'en'; } catch {}

let ws;
// Ready-made profiles (built into the package by scripts/pack.mjs), by Elgato device type.
const PROFILE_BY_TYPE = { 0: 'profiles/Orca', 1: 'profiles/Orca Mini', 2: 'profiles/Orca XL', 7: 'profiles/Orca Plus' };
const devices = new Map(); // device id -> device type
try { for (const d of JSON.parse(args.info || '{}').devices || []) devices.set(d.id, d.type); } catch {}
const send = (obj) => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); } catch (e) { log(`send failed: ${e.message}`); } };
const draw = (ctx) => {
  const k = keys.get(ctx);
  if (k) send({ event: 'setImage', context: ctx, payload: { image: `data:image/svg+xml,${encodeURIComponent(keySvg(k))}`, target: 0 } });
};
const drawAll = (kind) => { for (const [ctx, k] of keys) if (!kind || k.kind === kind) draw(ctx); };
const has = (kind) => [...keys.values()].some((k) => k.kind === kind);

// ---------- refresh loops (only for kinds on the deck) ----------
let agentsBusy = false;
async function tickAgents() {
  if (!(has('agents') || has('message')) || agentsBusy) return;
  agentsBusy = true;
  try { await agents.refresh(); drawAll('agents'); } finally { agentsBusy = false; }
}
async function tickLimits(force) {
  if (!has('limits')) return;
  await limits.fetchAll(force);
  drawAll('limits');
  pushOptions('limits');
}
async function tickHealth() {
  if (!has('health')) return;
  await health.refresh();
  drawAll('health');
}

// Instant agent updates from the Orca plugin (optional: polling covers everything without it).
function watchOrcaEvents() {
  try {
    let pending = null;
    fs.watch(DATA_DIR, (ev, file) => {
      if (file !== EVENTS_FILE || pending) return;
      pending = setTimeout(() => { pending = null; tickAgents(); }, 150);
    });
  } catch (e) { log(`watch failed: ${e.message}`); }
}

function heartbeat() {
  try {
    fs.writeFileSync(HEARTBEAT_FILE, JSON.stringify({ version: PLUGIN_VERSION, at: Date.now(), keys: [...keys.values()].map((k) => k.kind) }));
  } catch {}
}

// ---------- settings ----------
function applyGlobal(st) {
  if (!st || typeof st !== 'object') return;
  let changed = false;
  if ((st.language === 'auto' || LANGUAGES.includes(st.language)) && st.language !== prefs.language) { prefs.language = st.language; changed = true; }
  if (['left', 'used'].includes(st.limitsMode) && st.limitsMode !== prefs.limitsMode) { prefs.limitsMode = st.limitsMode; changed = true; }
  if (changed) { savePrefs(); pushGlobal(); log(`settings: language=${prefs.language} limitsMode=${prefs.limitsMode}`); drawAll(); pushOptions(); }
}
const pushGlobal = () => send({ event: 'setGlobalSettings', context: args.pluginUUID, payload: { language: prefs.language, limitsMode: prefs.limitsMode } });

const inspectors = new Map(); // context -> action uuid of an open key settings window
async function pushOptions(onlyKind) {
  for (const [ctx, action] of inspectors) {
    const k = keys.get(ctx);
    if (!k || (onlyKind && k.kind !== onlyKind)) continue;
    const payload = { kind: k.kind, settings: k.settings || {}, languages: LANGUAGES.map((id) => ({ id, label: LANGUAGE_NAMES[id] })) };
    if (k.kind === 'limits') {
      payload.sources = limits.list().map((e) => ({ id: e.id, label: `${e.name}${e.account ? ` · ${e.account}` : ''}${e.active ? ` (${t('active')})` : ''}${e.error ? ` — ${t(e.error)}` : ''}` }));
    }
    if (k.kind === 'message') payload.targets = optionCache.targets;
    if (k.kind === 'launch') { payload.agents = optionCache.agents; payload.worktrees = optionCache.worktrees; }
    send({ event: 'sendToPropertyInspector', action, context: ctx, payload });
  }
}
async function loadOptions(kind) {
  try {
    if (kind === 'message') optionCache.targets = await commands.messageTargets();
    if (kind === 'launch') Object.assign(optionCache, await commands.launchOptions());
  } catch (e) { log(`options failed: ${e.message}`); }
}

function setKeySettings(ctx, patch) {
  const k = keys.get(ctx);
  if (!k) return;
  k.settings = { ...(k.settings || {}), ...patch };
  // Remember display names so the key reads well before options load after a restart.
  if (k.kind === 'message') {
    const tg = optionCache.targets.find((x) => x.id === k.settings.target);
    if (tg) k.settings.targetLabel = tg.label;
  }
  if (k.kind === 'launch') {
    const ag = optionCache.agents.find((x) => x.id === k.settings.agent);
    const wt = optionCache.worktrees.find((x) => x.id === k.settings.worktree);
    if (ag) k.settings.agentName = ag.name;
    if (wt) k.settings.worktreeName = wt.name;
  }
  send({ event: 'setSettings', context: ctx, payload: k.settings });
  draw(ctx);
}

// ---------- presses ----------
const HOLD_MS = 600;
const holds = new Map();

async function withBusy(ctx, fn) {
  const k = keys.get(ctx);
  if (!k || k.busy) return;
  k.busy = true; draw(ctx);
  try { return await fn(); } finally { k.busy = false; draw(ctx); }
}

async function onTap(k, ctx) {
  const ok = (v) => send({ event: v ? 'showOk' : 'showAlert', context: ctx });
  switch (k.kind) {
    case 'agents': ok(await agents.press()); tickAgents(); break;
    case 'limits': await tickLimits(true); ok(true); break;
    case 'health': await tickHealth(); ok(true); break;
    case 'message': ok(await withBusy(ctx, () => commands.sendMessage(k.settings || {}))); break;
    case 'launch': ok(await withBusy(ctx, () => commands.launch(k.settings || {}))); break;
  }
}

async function onHold(k, ctx) {
  const ok = (v) => send({ event: v ? 'showOk' : 'showAlert', context: ctx });
  switch (k.kind) {
    case 'agents': ok(await agents.latest()); break;
    case 'limits':
      prefs.limitsMode = prefs.limitsMode === 'used' ? 'left' : 'used';
      savePrefs(); pushGlobal(); drawAll('limits');
      break;
    case 'health': {
      // Resume paused apps if there are any, otherwise open Activity Monitor.
      if ((health.state().stopped || []).length) ok((await health.resumeStopped()) > 0);
      else health.openActivityMonitor();
      drawAll('health');
      break;
    }
    case 'message': ok(await withBusy(ctx, () => commands.sendMessage({ ...(k.settings || {}), now: true }))); break;
    case 'launch': ok(await withBusy(ctx, () => commands.launch({ ...(k.settings || {}), surface: (k.settings || {}).surface === 'chat' ? 'terminal' : 'chat' }))); break;
  }
}

function connect() {
  ws = new WebSocket(`ws://127.0.0.1:${args.port}`);
  ws.onopen = () => {
    send({ event: args.registerEvent, uuid: args.pluginUUID });
    send({ event: 'getGlobalSettings', context: args.pluginUUID });
    log(`registered, v${PLUGIN_VERSION}, node ${process.version}, app language ${appLanguage}`);
  };
  // Installs the profile for this key's device on first use (Elgato does that on switchToProfile), and shows it.
  function applyProfile(context) {
    const k = keys.get(context);
    const type = k ? devices.get(k.device) : undefined;
    const profile = PROFILE_BY_TYPE[type];
    if (!k || !profile) { log(`no ready-made layout for device type ${type}`); send({ event: 'showAlert', context }); return; }
    // Elgato's own SDK sends the plugin's registration UUID as the context of this plugin-level command.
    send({ event: 'switchToProfile', context: args.pluginUUID, device: k.device, payload: { profile } });
    log(`layout: ${profile}`);
  }
  ws.onmessage = async (m) => {
    let msg;
    try { msg = JSON.parse(m.data); } catch { return; }
    const kind = msg.action ? msg.action.split('.').pop() : '';
    const known = KINDS.includes(kind);
    try {
      switch (msg.event) {
        case 'willAppear': {
          if (!known) return;
          keys.set(msg.context, { kind, action: msg.action, device: msg.device, settings: (msg.payload && msg.payload.settings) || {} });
          draw(msg.context);
          heartbeat();
          if (kind === 'agents' || kind === 'message') tickAgents();
          if (kind === 'limits') tickLimits(!limits.hasData());
          if (kind === 'health') tickHealth();
          if (kind === 'message' || kind === 'launch') loadOptions(kind).then(() => draw(msg.context));
          break;
        }
        case 'willDisappear':
          keys.delete(msg.context); inspectors.delete(msg.context); heartbeat();
          break;
        case 'didReceiveSettings':
          if (keys.has(msg.context)) { keys.get(msg.context).settings = (msg.payload && msg.payload.settings) || {}; draw(msg.context); }
          break;
        case 'didReceiveGlobalSettings': {
          const st = msg.payload && msg.payload.settings;
          if (!st || !Object.keys(st).length) pushGlobal(); else applyGlobal(st);
          break;
        }
        case 'propertyInspectorDidAppear':
          if (!known) break;
          inspectors.set(msg.context, msg.action);
          await loadOptions(kind);
          if (kind === 'limits') await limits.fetchAll(!limits.hasData());
          pushOptions();
          break;
        case 'propertyInspectorDidDisappear':
          inspectors.delete(msg.context);
          break;
        case 'sendToPlugin': {
          const p = msg.payload || {};
          if (p.global) applyGlobal(p.global);
          if (p.key && keys.has(msg.context)) setKeySettings(msg.context, p.key);
          if (p.refreshOptions) { await loadOptions(kind); pushOptions(); }
          if (p.applyProfile) applyProfile(msg.context);
          break;
        }
        case 'deviceDidConnect':
          if (msg.deviceInfo) devices.set(msg.device, msg.deviceInfo.type);
          break;
        case 'keyDown': {
          if (!known) break;
          const h = { fired: false, timer: null };
          h.timer = setTimeout(() => { h.fired = true; const k = keys.get(msg.context); if (k) onHold(k, msg.context).catch((e) => log(`hold failed: ${e.message}`)); }, HOLD_MS);
          holds.set(msg.context, h);
          break;
        }
        case 'keyUp': {
          const h = holds.get(msg.context);
          holds.delete(msg.context);
          if (h) clearTimeout(h.timer);
          const k = keys.get(msg.context);
          if (!k || (h && h.fired)) break;
          await onTap(k, msg.context);
          break;
        }
        case 'systemDidWakeUp':
          setTimeout(() => { tickLimits(true); tickHealth(); tickAgents(); }, 15000);
          break;
      }
    } catch (e) {
      log(`${msg.event} failed: ${e.message}`);
    }
  };
  ws.onclose = () => { log('websocket closed, exiting'); process.exit(0); };
  ws.onerror = (e) => log(`websocket error: ${e.message || e}`);
}

connect();
watchOrcaEvents();
setInterval(tickAgents, 1500);
setInterval(() => tickLimits(false), 3 * 60 * 1000);
setInterval(tickHealth, 5000);
setInterval(() => drawAll(), 30 * 1000);
setInterval(heartbeat, 60 * 1000);
