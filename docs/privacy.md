# Privacy

- **No network.** The plugin opens no connection of its own beyond the Elgato app's local WebSocket and Orca's local socket. AI usage numbers come from Orca, which fetches them as it does for its own UI.
- **No tokens.** The plugin never reads, stores or sends any provider's credentials. The only secret it touches is Orca's per-launch runtime token, read from Orca's own file to talk to Orca, never written anywhere.
- **What it stores**, in `~/Library/Application Support/stream-deck-control-for-orca/`:
  - `prefs.json`: language and remaining/used mode;
  - `acks.json`: which finished agents you opened from the deck (pane ids and times, pruned after 7 days);
  - `streamdeck.json`: plugin version and which key types are on the deck, for the Orca plugin's *Show status*;
  - `orca-events.json`: written by the Orca plugin, a timestamp and an agent state.
- **Key settings** (message texts, prompts, chosen accounts) are stored by the Elgato app with your profile, like any Stream Deck key.
- **The log** (`~/Library/Application Support/com.elgato.StreamDeck/Plugins/io.github.web-monster.stream-deck-control.sdPlugin/logs/plugin.log`, at most 2 MB) records errors and counts, never message texts, task titles, account names, e-mail addresses or tokens.
- **No analytics, no tracking.**
