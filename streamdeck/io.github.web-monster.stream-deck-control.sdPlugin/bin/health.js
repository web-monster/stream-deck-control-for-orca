// Mac health under an agent swarm: memory pressure, swap, and the processes agents leave behind.
//
// Many agents at once can spawn hundreds of node / MCP server processes; when memory runs out macOS may
// pause (SIGSTOP) apps, which then look frozen. This key shows it before it happens and can resume
// paused apps of this user (SIGCONT, harmless to a running process). It never kills anything.

'use strict';
const { execFile } = require('node:child_process');

function run(file, args, timeoutMs = 5000) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, LC_ALL: 'C' } },
      (err, stdout) => resolve(err ? '' : String(stdout)));
  });
}

// "total = 2048.00M  used = 983.50M  free = 1064.50M" (the decimal mark may be a comma).
function parseSwap(text) {
  const num = (k) => {
    const m = new RegExp(`${k} = ([\\d.,]+)([KMGT])`).exec(text);
    if (!m) return 0;
    const v = parseFloat(m[1].replace(',', '.'));
    return v * { K: 1 / 1024, M: 1, G: 1024, T: 1024 * 1024 }[m[2]];
  };
  return { totalMb: num('total'), usedMb: num('used') };
}

// "System-wide memory free percentage: 66%"
function parsePressure(text) {
  const m = /free percentage:\s*(\d+)%/.exec(text);
  return m ? 100 - Number(m[1]) : null;
}

const MCP_RE = /(^|[\/\s@_-])(mcp|modelcontextprotocol)([\/\s@_.-]|$)|mcp-server|server-[a-z-]+mcp/i;

// `ps -axo pid=,ppid=,uid=,stat=,rss=,args=`
function parsePs(text, uid) {
  const procs = [];
  for (const line of text.split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\d+)\s+(.*)$/.exec(line);
    if (!m) continue;
    procs.push({ pid: +m[1], ppid: +m[2], uid: +m[3], stat: m[4], rssKb: +m[5], args: m[6] });
  }
  const mine = procs.filter((p) => p.uid === uid);
  const isNode = (p) => /(^|\/)node(\s|$)/.test(p.args.split(' ')[0]) || /\/node\s/.test(p.args.slice(0, 200));
  const mcp = mine.filter((p) => MCP_RE.test(p.args));
  return {
    node: mine.filter(isNode).length,
    mcp: mcp.length,
    mcpRssMb: Math.round(mcp.reduce((s, p) => s + p.rssKb, 0) / 1024),
    // Orphans: MCP servers whose parent agent is gone (re-parented to launchd).
    mcpOrphans: mcp.filter((p) => p.ppid === 1).length,
    stopped: mine.filter((p) => p.stat.startsWith('T')).map((p) => p.pid),
  };
}

function makeHealth({ log, demo }) {
  let state = { ok: false };
  let busy = null;

  async function refresh() {
    if (demo) { state = demo.health(); return state; }
    if (busy) return busy;
    busy = (async () => {
      const [pressure, swap, ps] = await Promise.all([
        run('/usr/bin/memory_pressure', ['-Q']),
        run('/usr/sbin/sysctl', ['-n', 'vm.swapusage']),
        run('/bin/ps', ['-axo', 'pid=,ppid=,uid=,stat=,rss=,args=']),
      ]);
      state = { ok: true, pressure: parsePressure(pressure), swap: parseSwap(swap), ...parsePs(ps, process.getuid()), at: Date.now() };
      return state;
    })().finally(() => { busy = null; });
    return busy;
  }

  // Resume this user's paused (stopped) processes. SIGCONT never harms a running process.
  async function resumeStopped() {
    if (demo) return 0;
    await refresh();
    let n = 0;
    for (const pid of state.stopped || []) {
      try { process.kill(pid, 'SIGCONT'); n++; } catch {}
    }
    log(`resumed ${n} paused processes`);
    await refresh();
    return n;
  }

  function openActivityMonitor() {
    if (demo) return;
    execFile('/usr/bin/open', ['-b', 'com.apple.ActivityMonitor'], () => {});
  }

  return { refresh, state: () => state, resumeStopped, openActivityMonitor };
}

module.exports = { makeHealth, parseSwap, parsePressure, parsePs };
