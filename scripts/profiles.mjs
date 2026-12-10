// Ready-made Stream Deck profiles, one per device, installed with the plugin (never switched to on
// their own). They are built into the package as .streamDeckProfile archives by scripts/pack.mjs:
// the repository holds only this description, since the Orca catalog takes no archives.
//
// Keys are "column,row". Limits keys read `source`; the others start unconfigured and say so.
const A = 'io.github.web-monster.stream-deck-control'
const agents = { uuid: `${A}.agents`, name: 'Agents & Bots' }
const limits = (source, name) => ({ uuid: `${A}.limits`, name, settings: { source } })
const claude = limits('claude:active', 'Claude')
const codex = limits('codex:active', 'Codex')
const gemini = limits('gemini:selected', 'Gemini')
const health = { uuid: `${A}.health`, name: 'Mac Health' }
const message = { uuid: `${A}.message`, name: 'Quick Message' }
const launch = { uuid: `${A}.launch`, name: 'Launch Agent' }

export const PROFILES = [
  { file: 'Orca Mini', deviceType: 1, model: '20GAI9901', keys: { '0,0': agents, '1,0': claude, '2,0': codex, '0,1': health, '1,1': gemini, '2,1': message } },
  { file: 'Orca', deviceType: 0, model: '20GBA9901', keys: { '0,0': agents, '1,0': claude, '2,0': codex, '3,0': gemini, '4,0': health, '0,1': message, '1,1': launch } },
  { file: 'Orca XL', deviceType: 2, model: '20GAT9901', keys: { '0,0': agents, '1,0': claude, '2,0': codex, '3,0': gemini, '4,0': health, '0,1': message, '1,1': launch } },
  { file: 'Orca Plus', deviceType: 7, model: '20GBD9901', keys: { '0,0': agents, '1,0': claude, '2,0': codex, '3,0': health, '0,1': gemini, '1,1': message, '2,1': launch } },
]

// The profile manifest, in the format Elgato's own bundled profiles use.
export function profileManifest(p) {
  const Actions = {}
  for (const [pos, k] of Object.entries(p.keys)) {
    Actions[pos] = {
      Name: k.name,
      Settings: k.settings || {},
      State: 0,
      States: [{ FFamily: '', FSize: '', FStyle: '', FUnderline: '', Image: '', Title: '', TitleAlignment: '', TitleColor: '', TitleShow: '' }],
      UUID: k.uuid,
    }
  }
  return { Actions, DeviceModel: p.model, Name: 'Stream Deck Control for Orca', Version: '1.0' }
}

// The manifest.json "Profiles" entries these files need.
export const manifestEntries = () => PROFILES.map((p) => ({ Name: `profiles/${p.file}`, DeviceType: p.deviceType, DontAutoSwitchWhenInstalled: true, Readonly: false }))
