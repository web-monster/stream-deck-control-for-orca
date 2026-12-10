# Troubleshooting

Look at the log first: `~/Library/Application Support/com.elgato.StreamDeck/Plugins/io.github.web-monster.stream-deck-control.sdPlugin/logs/plugin.log`.

| The key says | Why | Fix |
|---|---|---|
| **Orca off** | Orca is not running, or its runtime file is not readable by you only. | Start Orca. The key recovers by itself. |
| **no link** | Orca runs but did not answer. | Restart Orca; check that the `orca` command works in a terminal (Orca → Settings → register CLI). |
| **no data** on a limits key | Orca has no usage for that account yet. | Use the account once in Orca; Orca refreshes usage when it runs. |
| **token expired** on a limits key | Orca's last read of that account failed with a stale sign-in. | Run an agent with that account in Orca, or sign in again in Orca. |
| **no account** | The account picked for this key is gone from Orca. | Pick another in the key's settings. |
| **set up** | The key has no target yet. | Open the key's settings in the Stream Deck app. |

**Bot tasks are not counted.** Orca stores them in a database whose layout may change; the log then says `bot tasks unreadable`. Please open an issue with the Orca version.

**Keys update slowly.** Install the Orca plugin: it wakes the deck on every agent status change. Run *Stream Deck Control: Show status* in Orca to see whether the two plugins see each other.

**A press does nothing.** The key flashes a warning when an action fails, and the log has one line per press.

**“Set up the ready-made layout” does nothing.** The Elgato app shows a ready-made profile only for a Mini, a Stream Deck / MK.2, an XL or a Stream Deck +; other devices get a warning on the key. Otherwise the app asks to install the profile: accept, and it appears in the profile list as *Stream Deck Control for Orca*.

**The Stream Deck panel is empty in Orca.** It needs the Orca plugin enabled (Settings → Plugins). Open the plugin's logs there, or run `orca plugin logs web-monster.stream-deck-control`.

**Cmd+Alt+N does nothing.** Another plugin or app may use the same shortcut. Run *Stream Deck Control: Open the next agent that needs you* from the command palette instead.
