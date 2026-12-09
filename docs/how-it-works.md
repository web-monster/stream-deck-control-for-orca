# How it works

## Two plugins

- **Stream Deck plugin** (`streamdeck/io.github.web-monster.stream-deck-control.sdPlugin`): plain JavaScript run by the Elgato app's bundled Node.js 24 (`"Nodejs": {"Version": "24"}`, app 7.1+). No dependencies, no build step. It talks to the Elgato app over its WebSocket and draws every key as SVG.
- **Orca plugin** (`orca-plugin.json`, `orca/worker.mjs`): optional. On every `agent.status.changed` event it writes `~/Library/Application Support/stream-deck-control-for-orca/orca-events.json` (a timestamp and the new state, nothing else). The Stream Deck plugin watches that folder and refreshes its agent keys at once. Orca stops idle plugin workers after a while; the Stream Deck plugin keeps polling, so nothing depends on the worker.

## What the Stream Deck plugin reads

| What | From | How often | Documented? |
|---|---|---|---|
| Agents and their state | Orca runtime socket `worktree.ps` (fallback: `orca worktree ps --json`) | 1.5 s, or on an Orca event | The CLI is; the socket is Orca's internal transport |
| AI limits | runtime `accounts.list` (fallback: `orca account list --json`) → `rateLimits` | 3 min, and on a press (at most every 30 s) | No |
| Bot tasks waiting for you | `~/Library/Application Support/orca/bot-items.sqlite`, table `items`, `status = 'needs_you'`, opened read-only | 1.5 s | No |
| Orchestration decisions | runtime `orchestration.runList` + `orchestration.gateList`, `status = 'pending'` | 10 s | The CLI (`orca orchestration gate-list`) is |
| Mac health | `/usr/bin/memory_pressure -Q`, `sysctl -n vm.swapusage`, `ps -axo pid,ppid,uid,stat,rss,args` | 5 s | macOS tools |

The runtime socket's address and per-launch token are in `~/Library/Application Support/orca/orca-runtime.json`. The plugin uses that file only when it belongs to the current user and is not readable by anyone else.

Each `accounts.list` call makes Orca fetch fresh usage from every provider, which is why limits are polled rarely.

## What it does

| Action | How |
|---|---|
| Focus an agent | runtime `terminal.focus` (terminal agents) or `terminal.reveal` (chats), then `open -b com.stablyai.orca` |
| Open a bot task | `open orca://bot/<bot id>?botItem=<number>` (Orca's own link) |
| Mark a finished agent read | `orca worktree set --worktree id:<id> --read`, plus a local list of what you opened from the deck (`acks.json`), because Orca keeps a per-agent unread flag of its own |
| Send a message | `orca agent send orca_session_id:<id> <text> [--now]` |
| Launch an agent | `orca agent launch --agent <id> [--worktree id:<id>] [--prompt <text>] [--surface chat\|terminal] --focus` |
| Resume paused apps | `kill -CONT` on this user's processes in state `T`. It never kills or stops anything. |

## When Orca changes

The undocumented sources can change with any Orca release. Every reader catches its own errors, logs one line when it starts failing and one when it recovers, and the key shows *no data* or *no link* instead of crashing the plugin.
