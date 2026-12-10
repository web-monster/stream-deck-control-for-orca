# Changelog

## 1.1.1

- **Inside Orca, agents open through Orca's Host API.** The panel, the status bar item and Cmd+Alt+N now call `terminal.focus` (or `workspace.open` for a chat) instead of Orca's private runtime socket, so Orca checks them against the plugin's capabilities and records them in its audit log. The Orca plugin now asks for the `workspace:write` capability; Orca will ask you to approve it once. Inside Orca the runtime socket is used only to read agents, limits and decisions.
- The panel's *Install the Stream Deck plugin* link opens the releases page through Orca (`shell.openExternal`); the command of that name shows the address.
- The Stream Deck keys work as before.
- Smaller download: screenshots are JPEG and the README demo GIF is 640 px wide (the plugin folder went from 10.7 MB to 5.7 MB).

## 1.1.0

- **Stream Deck panel in Orca.** The Orca plugin adds a panel to the right sidebar: what needs you (agents, bot tasks, decisions) with one click to open each, every AI account's limits with reset times, your Mac's memory pressure, swap and MCP servers (with *Resume* for paused apps), and whether the deck is connected. Works without a Stream Deck.
- **Status bar item.** “2 need you” appears in Orca's status bar only while something waits; click it to open the next one.
- **Cmd+Alt+N** opens the next agent that needs you from anywhere in Orca.
- **Ready-made layouts.** *Set up the ready-made layout* in any key's settings adds a profile with every key in place for a Mini, Stream Deck / MK.2, XL or Stream Deck +, and switches to it (new: please report a layout that looks wrong on your device).
- A 26-second demo video in the README.

## 1.0.1

- **Launch Agent** now lists your agents and workspaces, and launching works: answers of the `orca` command line printed over several lines were not read.
- **Quick Message** reaches terminal agents too: they refuse `orca agent send`, so the message is now typed into their terminal and submitted. Chats still get `orca agent send`.
- Marking finished agents read through the deck works again (same command-line fix).

## 1.0.0

First release.

- **Agents & Bots** key: working · waiting · done counts, with bot tasks waiting for you and pending orchestration decisions; press for the next thing that needs you, hold for the agent active last.
- **AI Limits** key: any account Orca tracks (Claude, Codex, Gemini via Antigravity and more), 5-hour and weekly windows with reset times; hold switches remaining / used.
- **Mac Health** key: memory pressure, swap and MCP server processes; hold resumes paused apps.
- **Quick Message** and **Launch Agent** keys.
- Nine languages: English, German, Spanish, French, Japanese, Korean, Simplified and Traditional Chinese, Russian.
- Optional Orca plugin: instant agent updates, *Install the Stream Deck plugin* and *Show status* commands.
