# How it works

## Two plugins

- **Stream Deck plugin** (`streamdeck/io.github.web-monster.stream-deck-control.sdPlugin`): plain JavaScript run by the Elgato app's bundled Node.js 24 (`"Nodejs": {"Version": "24"}`, app 7.1+). No dependencies, no build step. It talks to the Elgato app over its WebSocket and draws every key as SVG.
- **Orca plugin** (`orca-plugin.json`, `orca/worker.mjs`, `orca/panel/`): a `trusted-worker` plugin. Its worker loads the Stream Deck plugin's own modules (`agents.js`, `limits.js`, `health.js`) and:
  - answers the **Stream Deck panel** (`orca/panel/index.html`, plain HTML and JavaScript in Orca's isolated plugin frame, no network) through `plugin.request`: `snapshot` (what it already knows, drawn at once), `state` (fresh), `open`, `resume` and others;
  - keeps the **status bar item** `needs-you` current with `statusBar.update`, polling agents every 4 s; Orca keeps a worker with status bar items running while the plugin is enabled;
  - registers **Cmd+Alt+N**, *Open the next agent that needs you*, the same walk as the Agents key;
  - on every `agent.status.changed` event writes `~/Library/Application Support/stream-deck-control-for-orca/orca-events.json` (a timestamp and the new state, nothing else). The Stream Deck plugin watches that folder and refreshes its agent keys at once.

  The two plugins share `acks.json` (finished agents you have opened): each re-reads it when the other wrote, so an agent opened in the panel is read on the deck too.

## Ready-made layouts

`scripts/profiles.mjs` describes one profile per device (Mini, Stream Deck / MK.2, XL, Stream Deck +). `scripts/pack.mjs` builds them into the package as `profiles/*.streamDeckProfile`: they are archives, so they exist only in the release, never in the repository. *Set up the ready-made layout* in a key's settings sends `switchToProfile` for that key's device; the Elgato app asks to install the profile the first time, then shows it.

## What the Stream Deck plugin reads

| What | From | How often | Documented? |
|---|---|---|---|
| Agents and their state | Orca runtime socket `worktree.ps` (fallback: `orca worktree ps --json`) | 1.5 s, or on an Orca event | The CLI is; the socket is Orca's internal transport |
| AI limits | runtime `accounts.list` (fallback: `orca account list --json`) → `rateLimits` | 3 min, and on a press (at most every 30 s) | No |
| Bot tasks waiting for you | `~/Library/Application Support/orca/bot-items.sqlite`, table `items`, `status = 'needs_you'`, opened read-only | 1.5 s | No |
| Orchestration decisions | runtime `orchestration.runList` + `orchestration.gateList`, `status = 'pending'` | 10 s | The CLI (`orca orchestration gate-list`) is |
| Mac health | `/usr/bin/memory_pressure -Q`, `sysctl -n vm.swapusage`, `ps -axo pid,ppid,uid,stat,rss,args` | 5 s | macOS tools |

The runtime socket's address and per-launch token are in `~/Library/Application Support/orca/orca-runtime.json`. The plugin uses that file only when it belongs to the current user and is not readable by anyone else.

Inside Orca, the Orca plugin's worker runs this same code but uses the runtime socket (or the CLI) only for the read-only lookups above that have no Host API yet: `worktree.ps`, `accounts.list`, `orchestration.runList` and `orchestration.gateList`. A test (`test/worker-readonly.test.mjs`) runs the worker against a fake Orca and fails on any other runtime call.

Each `accounts.list` call makes Orca fetch fresh usage from every provider, which is why limits are polled rarely.

## What it does

| Action | From a Stream Deck key | From Orca (panel, status bar, Cmd+Alt+N) |
|---|---|---|
| Focus an agent | runtime `terminal.focus` (terminal agents) or `terminal.reveal` (chats), then `open -b com.stablyai.orca` | Host API `terminal.focus`, or `workspace.open` for a chat (capability `workspace:write`) |
| Open a bot task | `open orca://bot/<bot id>?botItem=<number>` (Orca's own link) | the same link |
| Mark a finished agent read | `orca worktree set --worktree id:<id> --read`, plus a local list of what you opened (`acks.json`), because Orca keeps a per-agent unread flag of its own | only `acks.json` (no Host API marks a workspace read) |
| Send a message | `orca agent send orca_session_id:<id> <text> [--now]` |
| Launch an agent | `orca agent launch --agent <id> [--worktree id:<id>] [--prompt <text>] [--surface chat\|terminal] --focus` |
| Resume paused apps | `kill -CONT` on this user's processes in state `T`. It never kills or stops anything. |

## When Orca changes

The undocumented sources can change with any Orca release. Every reader catches its own errors, logs one line when it starts failing and one when it recovers, and the key shows *no data* or *no link* instead of crashing the plugin.
