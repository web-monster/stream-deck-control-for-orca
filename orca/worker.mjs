// The Orca side of Stream Deck Control for Orca.
//
// The Stream Deck plugin works on its own (it reads Orca over its local runtime socket). This worker
// makes it faster and easier to set up:
//   - on every agent status change it touches a small file the Stream Deck plugin watches, so keys
//     update at once instead of on the next poll;
//   - "Install the Stream Deck plugin" opens the latest release;
//   - "Show status" says whether the Stream Deck plugin is running and which keys it shows.
// It reads and writes only ~/Library/Application Support/stream-deck-control-for-orca/.

import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DIR = path.join(os.homedir(), 'Library', 'Application Support', 'stream-deck-control-for-orca')
const EVENTS = path.join(DIR, 'orca-events.json')
const HEARTBEAT = path.join(DIR, 'streamdeck.json')
const RELEASES = 'https://github.com/web-monster/stream-deck-control-for-orca/releases/latest'

function touchEvents(orca, payload) {
  try {
    fs.mkdirSync(DIR, { recursive: true })
    // Only what is needed to wake the deck: no titles, prompts or paths.
    fs.writeFileSync(EVENTS, JSON.stringify({ at: Date.now(), state: payload && payload.state }))
  } catch (e) {
    orca.log(`could not write ${EVENTS}: ${e.message}`)
  }
}

function deckStatus() {
  try {
    const hb = JSON.parse(fs.readFileSync(HEARTBEAT, 'utf8'))
    const ageMin = Math.round((Date.now() - hb.at) / 60000)
    if (ageMin > 3) return `The Stream Deck plugin last reported ${ageMin} min ago: is the Elgato Stream Deck app running?`
    const keys = (hb.keys || []).length
    return `Stream Deck plugin ${hb.version} is running with ${keys} key${keys === 1 ? '' : 's'} on the deck.`
  } catch {
    return 'The Stream Deck plugin has not reported yet. Install it with "Stream Deck Control: Install the Stream Deck plugin", then add its keys in the Elgato Stream Deck app.'
  }
}

export default function activate(orca) {
  orca.events.on('agent.status.changed', (payload) => touchEvents(orca, payload))

  orca.commands.register('deck.install', async () => {
    const opened = await new Promise((resolve) => execFile('/usr/bin/open', [RELEASES], { timeout: 5000 }, (err) => resolve(!err)))
    return opened
      ? 'Opened the latest release in your browser: download the .streamDeckPlugin file and double-click it.'
      : `Open ${RELEASES} and download the .streamDeckPlugin file.`
  })

  orca.commands.register('deck.status', () => deckStatus())
}
