// Access to the Orca desktop app on this Mac.
//
// Primary: Orca's local runtime socket, the same one the `orca` CLI uses. Its address and a per-launch
// token are in ~/Library/Application Support/orca/orca-runtime.json (readable by this user only).
// NDJSON, one request per connection: {id, authToken, method, params} -> {id, ok, result | error}.
// Fallback: the `orca` CLI (slower, ~200 ms a call).
//
// Neither is a documented public API: every caller must fail soft when a method is missing.

'use strict';
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');

const HOME = os.homedir();
const ORCA_SUPPORT = path.join(HOME, 'Library/Application Support/orca');
const RUNTIME_FILE = path.join(ORCA_SUPPORT, 'orca-runtime.json');
const ORCA_BUNDLE_ID = 'com.stablyai.orca';
const ORCA_BIN_CANDIDATES = [
  process.env.ORCA_BIN,
  '/Applications/Orca.app/Contents/Resources/bin/orca',
  path.join(HOME, 'Applications/Orca.app/Contents/Resources/bin/orca'),
  '/usr/local/bin/orca',
  '/opt/homebrew/bin/orca',
].filter(Boolean);

function orcaBin() {
  for (const p of ORCA_BIN_CANDIDATES) {
    try { fs.accessSync(p, fs.constants.X_OK); return p; } catch {}
  }
  return null;
}

function readMeta() {
  try {
    const st = fs.lstatSync(RUNTIME_FILE);
    // The file holds Orca's auth token: use it only when it is a private regular file of this user.
    if (!st.isFile() || st.uid !== process.getuid() || (st.mode & 0o077) !== 0) return null;
    const j = JSON.parse(fs.readFileSync(RUNTIME_FILE, 'utf8'));
    const t = (j.transports || []).find((x) => x.kind === 'unix');
    return t && typeof j.authToken === 'string' ? { endpoint: t.endpoint, authToken: j.authToken } : null;
  } catch {
    return null;
  }
}

const running = () => readMeta() !== null;

function rpc(method, params = {}, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const meta = readMeta();
    if (!meta) return reject(Object.assign(new Error('orca not running'), { code: 'orca_off' }));
    const sock = net.createConnection(meta.endpoint);
    let buf = '';
    let done = false;
    const finish = (fn) => { if (!done) { done = true; clearTimeout(timer); sock.destroy(); fn(); } };
    const timer = setTimeout(() => finish(() => reject(new Error(`${method} timeout`))), timeoutMs);
    sock.setEncoding('utf8');
    sock.on('connect', () => sock.write(JSON.stringify({ id: crypto.randomUUID(), authToken: meta.authToken, method, params }) + '\n'));
    sock.on('data', (chunk) => {
      buf += chunk;
      if (buf.length > 8_000_000) return finish(() => reject(new Error('frame too large')));
      for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        let f;
        try { f = JSON.parse(line); } catch { continue; }
        if (f._keepalive) continue;
        return finish(() => (f.ok ? resolve(f.result) : reject(Object.assign(new Error((f.error && f.error.code) || 'orca error'), { code: f.error && f.error.code }))));
      }
    });
    sock.on('error', (e) => finish(() => reject(e)));
    sock.on('close', () => finish(() => reject(new Error('closed before reply'))));
  });
}

// The CLI prints one JSON envelope, pretty-printed over many lines, sometimes after other output.
function parseCliJson(stdout) {
  const text = String(stdout || '');
  try { return JSON.parse(text); } catch {}
  const i = text.indexOf('{');
  const k = text.lastIndexOf('}');
  if (i < 0 || k <= i) return null;
  try { return JSON.parse(text.slice(i, k + 1)); } catch { return null; }
}

function cli(args, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const bin = orcaBin();
    if (!bin) return reject(Object.assign(new Error('orca CLI not found'), { code: 'no_cli' }));
    execFile(bin, [...args, '--json'], { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 }, (err, stdout) => {
      const j = parseCliJson(stdout);
      if (j && j.ok) return resolve(j.result);
      if (j && j.error) return reject(Object.assign(new Error(j.error.code || 'orca error'), { code: j.error.code }));
      reject(err || new Error('orca CLI gave no answer'));
    });
  });
}

// Runtime first, CLI if the runtime refuses or is unreachable.
async function call(method, params, cliArgs, timeoutMs) {
  try {
    return await rpc(method, params, timeoutMs);
  } catch (e) {
    if (!cliArgs) throw e;
    return cli(cliArgs, (timeoutMs || 4000) + 6000);
  }
}

function raise() {
  return new Promise((resolve) => execFile('/usr/bin/open', ['-b', ORCA_BUNDLE_ID], { timeout: 5000 }, (err) => resolve(!err)));
}

function openUrl(url) {
  return new Promise((resolve) => execFile('/usr/bin/open', [url], { timeout: 5000 }, (err) => resolve(!err)));
}

module.exports = { HOME, ORCA_SUPPORT, readMeta, running, rpc, cli, call, raise, openUrl, parseCliJson };
