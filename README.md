# Stream Deck Control for Orca

**AI limits, agents & bots on your Stream Deck.** See how much of every AI subscription is left, which [Orca](https://www.onorca.dev) agents are working or waiting for you, which bot tasks need an answer, how your Mac copes with an agent swarm, and send a message or launch an agent with one press.

![Stream Deck Control for Orca in action: a bot asks, one press opens the task, every AI account's limits, Mac health, a quick message, the Orca panel and ready-made layouts](images/demo.gif)

[![Watch the 1:29 tour with narration](images/video.jpg)](https://github.com/web-monster/stream-deck-control-for-orca/releases/latest/download/stream-deck-control-for-orca-tour.mp4)

The keys in the GIF and the video are the plugin's own drawing on demo data; the panel is the plugin's real Orca panel.

## Keys

| Key | Shows | Press | Hold |
|---|---|---|---|
| **Agents & Bots** | Agents working · waiting for you · done and unread. Bot tasks that wait for you ("Waiting for you" on a bot's Home) and pending orchestration decisions count as waiting. The key turns amber when something waits, red on an error. | Jump to the next thing that needs you: errors, permission prompts, decisions, bot tasks, then finished agents you have not read, then every agent by recency. Again: the next one. | The agent that was active last. |
| **AI Limits** | What is left of one AI account: the 5-hour window, the weekly window and when each resets. Any account Orca tracks: every Claude account, Codex, Gemini (via Antigravity), Cursor, Copilot and more. | Refresh. | Switch every limits key between *remaining* and *used*. |
| **Mac Health** | Memory pressure, swap, and how many MCP server processes your agents keep running and how much memory they use. Turns red when memory runs out or apps are paused. | Refresh. | Resume apps macOS paused (SIGCONT), or open Activity Monitor. |
| **Quick Message** | A saved message and where it goes. | Send it to an agent or bot chat, queued after the current turn. | Send it now, steering the running turn. |
| **Launch Agent** | An agent, a workspace and a saved prompt. | Start the agent with that prompt and focus it. | Start it the other way (chat ↔ terminal). |

Each key is set up in its settings in the Elgato Stream Deck app: the account for a limits key, the chat and text for a message, the agent, workspace and prompt for a launch. Put as many as you like on a deck, for example one limits key per account.

**Ready-made layouts.** Drag any key onto your deck, open its settings and press **Set up the ready-made layout**: the plugin adds a *Stream Deck Control for Orca* profile for your device (Mini, Stream Deck / MK.2, XL or Stream Deck +) with every key in place, and switches to it. Your own profiles stay as they are. The layouts are new: if one looks wrong on your device, please open an issue.

![Every key](images/screenshots/keys.jpg)
![Attention](images/screenshots/attention.jpg)

## In Orca: the Stream Deck panel

No Stream Deck at hand? The Orca plugin shows the same things in Orca itself:

- a **Stream Deck** panel in the right sidebar: what needs you (agents, bot tasks, decisions), one click to open each; every AI account's limits with reset times; memory pressure, swap and MCP servers, with *Resume* for paused apps; and whether the deck is connected;
- a **status bar item**, “2 need you”, shown only while something waits; click it to open the next one;
- **Cmd+Alt+N** (*Open the next agent that needs you*) from anywhere in Orca, the same as pressing the Agents key.

![The panel in Orca](images/screenshots/panel.jpg)

## Languages

English, Deutsch, Español, Français, 日本語, 한국어, 简体中文, 繁體中文 and Русский. The keys follow the Elgato app's language, or pick one in any key's settings. Translations other than English were machine-made: corrections are welcome.

![Languages](images/screenshots/languages.jpg)

## Install

You need macOS 13 or newer and [Orca](https://www.onorca.dev) 1.4.248 or newer; for the keys, the Elgato Stream Deck app 7.1 or newer with a Stream Deck (any model, a Mini works).

The project has two parts, and each works without the other: the **Stream Deck plugin** for the keys, and the **Orca plugin** for the panel, the status bar item and instant key updates.

1. **Stream Deck plugin.** Download `stream-deck-control-for-orca-<version>.streamDeckPlugin` from the [latest release](https://github.com/web-monster/stream-deck-control-for-orca/releases/latest) and double-click it. In the Stream Deck app, drag keys from the **Stream Deck Control for Orca** category onto your deck.
2. **Orca plugin.** In Orca open Settings → Plugins and find **Stream Deck Control for Orca**, or install from Git with `https://github.com/web-monster/stream-deck-control-for-orca`. It adds the **Stream Deck** panel, the status bar item and Cmd+Alt+N, makes agent keys update the moment an agent changes state, and has the commands *Install the Stream Deck plugin* and *Show status*.

Check a download: `shasum -a 256 -c SHA256SUMS`, or with the GitHub CLI `gh attestation verify <file> --repo web-monster/stream-deck-control-for-orca` (every release is built and signed by GitHub Actions from this repository).

## How it works

The Stream Deck plugin runs in the Elgato app's own Node.js and has no dependencies; the Orca plugin's worker runs the same code in Orca's plugin host for the panel. Both read Orca the same way the `orca` command line does:

- **Agents** from Orca's local runtime socket (`worktree.ps`), every 1.5 s, or at once when the Orca plugin reports a change.
- **Limits** from Orca's own usage tracker (`accounts.list`, the same numbers Orca shows), every 3 minutes. The plugin never reads or stores any provider's token.
- **Bot tasks** read-only from Orca's `bot-items.sqlite`; a press opens the task with Orca's `orca://bot/…?botItem=N` link.
- **Decisions** from `orchestration.gateList`.
- **Messages and launches** through `orca agent send` and `orca agent launch`.
- **Mac health** from `memory_pressure`, `sysctl vm.swapusage` and `ps`.

Inside Orca the plugin uses these only to read. Opening an agent from the panel, the status bar or Cmd+Alt+N goes through Orca's Host API (`terminal.focus`, `workspace.open`), which is why the Orca plugin asks for *workspace* access next to *agent status*.

Several of these are not documented public APIs of Orca and may change with an Orca update. Every one fails soft: the key says *no data* or *no link* and the others keep working. See [docs/how-it-works.md](docs/how-it-works.md).

## Privacy

Nothing leaves your Mac. No analytics, no network calls of its own: the limits come from Orca. The plugin stores only your key settings, its language and what you have read, in `~/Library/Application Support/stream-deck-control-for-orca/`. Its log (`…/Plugins/io.github.web-monster.stream-deck-control.sdPlugin/logs/plugin.log`) holds no message texts, task titles, account names or tokens. Details: [docs/privacy.md](docs/privacy.md).

## Troubleshooting

See [docs/troubleshooting.md](docs/troubleshooting.md).

## Development

```sh
npm test                 # unit tests (node:test, no dependencies)
npm run render           # every key from demo data, as SVG, into dist/keys
npm run images           # cover and screenshots (macOS, needs Google Chrome)
npm run pack             # dist/*.streamDeckPlugin (with the ready-made profiles) and SHA256SUMS
npm run validate:streamdeck
orca plugin validate .
```

Link the plugin folder into the Elgato app while developing: `ln -s "$PWD/streamdeck/io.github.web-monster.stream-deck-control.sdPlugin" ~/Library/Application\ Support/com.elgato.StreamDeck/Plugins/` and restart the app. A release is a `vX.Y.Z` tag: the Release workflow attaches the Stream Deck package, and Orca's catalog lists the tag.

## Credits and trademarks

The Attention walk follows [Agent Deck for Orca](https://github.com/1am/orca-agent-deck) by 1am (MIT), see [NOTICE.md](NOTICE.md). This is an independent project, not affiliated with or endorsed by Stably (Orca), Elgato/Corsair (Stream Deck), Anthropic, OpenAI or Google.

MIT License.
