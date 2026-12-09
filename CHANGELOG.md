# Changelog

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
