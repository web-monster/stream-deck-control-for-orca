// Key images as 144x144 SVG (the Elgato app scales them for every device). Plain SVG only: the app
// renders with Qt, so no <style>, filters or dominant-baseline.

'use strict';

const FONT = '-apple-system, Helvetica Neue, Helvetica, Arial, Apple Symbols, PingFang SC, Hiragino Sans, Apple SD Gothic Neo, sans-serif';
const C = {
  bg: '#111111', text: '#e5e7eb', dim: '#9ca3af', faint: '#4b5563', track: '#2a2a2a',
  green: '#4ade80', amber: '#fbbf24', red: '#f87171', blue: '#60a5fa', violet: '#a78bfa', teal: '#2dd4bf', sky: '#38bdf8',
  floodAmber: '#b45309', floodRed: '#991b1b',
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wide = (ch) => /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(ch);

// Approximate rendered width: Latin ~0.56 em (bold ~0.62), CJK 1 em. On the safe side on purpose;
// `tight` is closer to Helvetica's real average, for lines with room to spare.
function width(s, size, bold, tight) {
  let w = 0;
  for (const ch of String(s)) w += wide(ch) ? size : size * (bold ? 0.62 : tight ? 0.5 : 0.56);
  return w;
}

function fit(s, size, max, bold, tight) {
  s = String(s);
  if (width(s, size, bold, tight) <= max) return s;
  let out = '';
  for (const ch of s) {
    if (width(out + ch + '…', size, bold, tight) > max) break;
    out += ch;
  }
  return out.replace(/\s+$/, '') + '…';
}

// Largest size from `sizes` at which `s` fits `max`, else the smallest, truncated.
function fitSize(s, sizes, max, bold) {
  for (const z of sizes) if (width(s, z, bold) <= max) return { s, size: z };
  const z = sizes[sizes.length - 1];
  return { s: fit(s, z, max, bold), size: z };
}

function wrap(s, size, max, lines) {
  const words = String(s).replace(/\s+/g, ' ').trim().split(' ');
  const out = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (width(next, size) <= max) { cur = next; continue; }
    if (cur) out.push(cur);
    cur = width(w, size) <= max ? w : fit(w, size, max);
    if (out.length === lines) break;
  }
  if (cur && out.length < lines) out.push(cur);
  if (out.length === lines && words.join(' ').length > out.join(' ').length) out[lines - 1] = fit(out[lines - 1] + '…', size, max);
  return out.slice(0, lines);
}

function text(x, y, size, fill, s, anchor = 'middle', weight = 'bold') {
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
}

const svg = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" fill="${bg}"/>${body}</svg>`;
const levelColor = (pctLeft) => (pctLeft > 50 ? C.green : pctLeft > 20 ? C.amber : C.red);

// Header: name on the left, a small marker on the right in whatever room is left.
function header(name, accent, marker, markerFill = C.dim) {
  const n = fitSize(name, [19, 17, 15], marker ? 92 : 124, true);
  let out = text(10, 26, n.size, accent, n.s, 'start');
  if (marker) {
    const room = 124 - width(n.s, n.size, true) - 8;
    if (room > 18) out += text(134, 26, 14, markerFill, fit(marker, 14, room), 'end', 'normal');
  }
  return out;
}

function message(msg, fill = C.red) {
  const lines = wrap(msg, 17, 124, 2);
  return lines.map((l, i) => text(72, (lines.length === 1 ? 86 : 78) + i * 22, 17, fill, l)).join('');
}

// ---------- fmt helpers ----------
function fmt(t) {
  const windowLabel = (minutes) => {
    if (!minutes) return '';
    if (minutes === 10080) return t('week');
    if (minutes % 1440 === 0) return `${minutes / 1440}${t('unit_d')}`;
    if (minutes % 60 === 0) return `${minutes / 60}${t('unit_h')}`;
    return `${minutes}${t('unit_m')}`;
  };
  const left = (ms) => {
    if (ms == null || !isFinite(ms)) return '';
    const [um, uh, ud] = [t('unit_m'), t('unit_h'), t('unit_d')];
    if (ms <= 0) return `0${um}`;
    const m = Math.round(ms / 60000);
    if (m < 60) return `${m}${um}`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}${uh}${String(m % 60).padStart(2, '0')}`;
    return `${Math.floor(h / 24)}${ud}${h % 24}${uh}`;
  };
  const gb = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)}G` : `${Math.round(mb)}M`);
  return { windowLabel, left, gb };
}

// A clockwise "resets in" arrow, drawn as a path so it looks the same with every font.
// Designed in a 12x12 box: a 270° arc from 3 o'clock round to 12, arrowhead pointing on clockwise.
function resetIcon(x, top, size, color) {
  const k = size / 12;
  const P = (px, py) => `${(x + px * k).toFixed(1)} ${(top + py * k).toFixed(1)}`;
  const sw = Math.max(1.4, 1.6 * k).toFixed(1);
  return `<path d="M${P(10.5, 6)} A${(4.5 * k).toFixed(1)} ${(4.5 * k).toFixed(1)} 0 1 1 ${P(6, 1.5)}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>` +
    `<path d="M${P(4.4, -0.4)} L${P(6.5, 1.5)} L${P(4.4, 3.4)}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// "5h left" on the left, reset icon + "1h42" on the right: no reliance on measuring the label.
function windowLine(label, time, y, color, size) {
  if (!time) return text(72, y, size, color, fit(label, size, 128), 'middle', 'normal');
  const icon = Math.round(size * 0.8);
  const tw = width(time, size, false, true);
  const room = 124 - tw - icon - 5;
  return text(12, y, size, color, fit(label, size, room, false, true), 'start', 'normal') +
    resetIcon(132 - tw - icon - 3, y - size * 0.78, icon, color) +
    text(132, y, size, color, time, 'end', 'normal');
}

const remaining = (w, now) => (w.resetsAt && w.resetsAt <= now ? 100 : Math.max(0, Math.min(100, Math.round(100 - w.usedPct))));

// ---------- keys ----------
function limitsKey({ t, entry, mode, fetchError, hasData }) {
  const f = fmt(t);
  if (!entry) return svg(C.bg, header(t('limits'), '#a3a3a3') + message(t(hasData ? 'no_account' : fetchError || 'no_data')));
  let body = header(entry.name, entry.accent, entry.account);
  if (!entry.windows.length) return svg(C.bg, body + message(t(entry.error || 'no_data')));
  const now = Date.now();
  const used = mode === 'used';
  const mw = used ? t('used') : t('left');
  const stale = !!(entry.stale || fetchError);
  const main = entry.windows[0];
  const pct = remaining(main, now);
  body += text(72, 82, 50, stale ? C.dim : levelColor(pct), `${used ? 100 - pct : pct}%`);
  const reset = main.resetsAt && main.resetsAt > now ? f.left(main.resetsAt - now) : '';
  body += windowLine(`${f.windowLabel(main.minutes)} ${mw}`, reset, 106, '#d1d5db', 16);
  const second = entry.windows[1];
  if (second) {
    const p2 = remaining(second, now);
    const shown = used ? 100 - p2 : p2;
    body += text(72, 126, 15, C.text, fit(`${f.windowLabel(second.minutes)} ${mw} ${shown}%`, 15, 128), 'middle', 'normal');
    body += `<rect x="12" y="132" width="120" height="6" rx="3" fill="${C.track}"/>`;
    body += `<rect x="12" y="132" width="${Math.max(2, Math.round(120 * shown / 100))}" height="6" rx="3" fill="${stale ? '#6b7280' : levelColor(p2)}"/>`;
  } else if (entry.plan) {
    body += text(72, 132, 15, '#6b7280', fit(entry.plan.replace(/_/g, ' '), 15, 124), 'middle', 'normal');
  }
  if (entry.error || fetchError) body += `<circle cx="134" cy="40" r="5" fill="#f59e0b"/>`;
  return svg(C.bg, body);
}

function agentsKey({ t, s }) {
  const hot = s.errors || s.waiting;
  const bg = s.errors ? C.floodRed : s.waiting ? C.floodAmber : C.bg;
  let body = header(t('agents'), hot ? '#ffffff' : C.violet);
  if (!s.ok) return svg(bg, body + message(t(s.error), C.dim));
  if (!s.total) return svg(bg, body + message(t('no_agents'), C.dim));
  const cols = [
    { x: 26, n: s.working, label: t('col_working'), color: C.blue },
    { x: 72, n: s.errors + s.waiting, label: s.errors ? t('col_error') : t('col_waiting'), color: s.errors ? C.red : C.amber },
    { x: 118, n: s.done, label: t('col_done'), color: C.green },
  ];
  for (const c of cols) {
    const dim = !c.n;
    body += text(c.x, 76, 38, hot ? (dim ? '#d6c3a8' : '#ffffff') : dim ? C.faint : c.color, String(c.n));
    const l = fitSize(c.label, [13, 11, 10], 46);
    body += text(c.x, 96, l.size, hot ? '#f5f5f4' : C.dim, l.s, 'middle', 'normal');
  }
  if (s.next) {
    const arrow = s.tier === 3 ? '↻ ' : '→ ';
    body += text(72, 128, 16, hot ? '#ffffff' : C.text, fit(arrow + String(s.next.title).replace(/\s+/g, ' ').trim(), 16, 128), 'middle', 'normal');
  }
  return svg(bg, body);
}

function healthKey({ t, h }) {
  const f = fmt(t);
  if (!h || !h.ok) return svg(C.bg, header(t('mac'), C.teal) + message('…', C.dim));
  const p = h.pressure == null ? null : h.pressure;
  const paused = (h.stopped || []).length;
  const danger = paused > 0 || (p != null && p >= 85);
  const bg = danger ? C.floodRed : C.bg;
  let body = header(t('mac'), danger ? '#ffffff' : C.teal, paused ? `⏸ ${paused} ${t('paused')}` : '', danger ? '#ffffff' : C.dim);
  const color = danger ? '#ffffff' : p == null ? C.dim : p < 60 ? C.green : p < 80 ? C.amber : C.red;
  body += text(72, 80, 46, color, p == null ? '—' : `${p}%`);
  const swapLine = `${t('swap')} ${f.gb(h.swap ? h.swap.usedMb : 0)}`;
  body += text(72, 104, 16, danger ? '#ffffff' : '#d1d5db', fit(swapLine, 16, 128), 'middle', 'normal');
  const procLine = `${t('mcp')} ${h.mcp} · ${f.gb(h.mcpRssMb || 0)}`;
  body += text(72, 128, 16, danger ? '#ffffff' : C.text, fit(procLine, 16, 128), 'middle', 'normal');
  return svg(bg, body);
}

function messageKey({ t, settings, targetName, busy }) {
  const label = (settings && settings.label) || t('message');
  let body = header(label, C.sky, '✉', C.sky);
  if (!settings || !settings.text || !settings.target) return svg(C.bg, body + message(t('set_up'), C.dim));
  const lines = wrap(settings.text, 15, 124, 3);
  lines.forEach((l, i) => { body += text(72, 56 + i * 20, 15, busy ? C.dim : C.text, l, 'middle', 'normal'); });
  body += text(72, 130, 13, C.dim, fit(`→ ${targetName || t('next_agent')}`, 13, 128), 'middle', 'normal');
  return svg(C.bg, body);
}

function launchKey({ t, settings, agentName, worktreeName, busy }) {
  const label = (settings && settings.label) || agentName || t('launch');
  let body = header(label, C.green, '▶', C.green);
  if (!settings || !settings.agent) return svg(C.bg, body + message(t('set_up'), C.dim));
  const lines = settings.prompt ? wrap(settings.prompt, 15, 124, 3) : [agentName || settings.agent];
  lines.forEach((l, i) => { body += text(72, 56 + i * 20, 15, busy ? C.dim : C.text, l, 'middle', 'normal'); });
  if (worktreeName) body += text(72, 130, 13, C.dim, fit(worktreeName, 13, 128), 'middle', 'normal');
  return svg(C.bg, body);
}

module.exports = { limitsKey, agentsKey, healthKey, messageKey, launchKey, width, fit, wrap, fitSize };
