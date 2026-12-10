// The "Stream Deck" panel in Orca's right sidebar. Everything comes from this plugin's worker
// (orca/worker.mjs) through orca.plugin.request; the page itself makes no connections.
(() => {
  const S = {
    en: { needs: 'Needs you', open_next: 'Open next', working: 'working', waiting: 'waiting', done: 'done', nothing: 'Nothing needs you right now.', done_unread: 'Finished, not seen yet',
      limits: 'AI limits', refresh: 'Refresh', mac: 'Mac', left: 'left', resets: 'resets in', week: 'week', no_accounts: 'Orca reports no AI accounts yet.', stale: 'last known', token_expired: 'Sign in again in Orca', no_data: 'No data yet',
      pressure: 'memory pressure', swap: 'swap', mcp: 'MCP servers', node: 'node processes', paused: (n) => `${n} paused app${n === 1 ? '' : 's'}`, resume: 'Resume', activity: 'Activity Monitor',
      deck_on: (k) => `Deck · ${k} key${k === 1 ? '' : 's'}`, deck_off: 'Deck offline', deck_none: 'Get the Stream Deck plugin', orca_off: 'Orca runtime not reachable.',
      bot: 'bot task', gate: 'decision', error: 'failed', footer: 'Cmd+Alt+N opens the next one that needs you, from anywhere in Orca.' },
    ru: { needs: 'Ждут вас', open_next: 'Открыть', working: 'работают', waiting: 'ждут', done: 'готово', nothing: 'Сейчас вас никто не ждёт.', done_unread: 'Закончили, ещё не смотрели',
      limits: 'Лимиты AI', refresh: 'Обновить', mac: 'Mac', left: 'осталось', resets: 'сброс через', week: 'неделя', no_accounts: 'Orca пока не видит AI-аккаунтов.', stale: 'последнее известное', token_expired: 'Войдите заново в Orca', no_data: 'Пока нет данных',
      pressure: 'нагрузка на память', swap: 'своп', mcp: 'MCP-серверов', node: 'процессов node', paused: (n) => `приостановлено приложений: ${n}`, resume: 'Возобновить', activity: 'Мониторинг системы',
      deck_on: (k) => `Дека · кнопок: ${k}`, deck_off: 'Дека не на связи', deck_none: 'Поставить плагин для Stream Deck', orca_off: 'Нет связи с Orca.',
      bot: 'задача бота', gate: 'решение', error: 'ошибка', footer: 'Cmd+Alt+N из любого места Orca открывает следующий, кто ждёт вас.' },
    de: { needs: 'Wartet auf dich', open_next: 'Nächsten öffnen', working: 'arbeiten', waiting: 'warten', done: 'fertig', nothing: 'Gerade wartet nichts auf dich.', done_unread: 'Fertig, noch nicht gesehen',
      limits: 'KI-Limits', refresh: 'Aktualisieren', mac: 'Mac', left: 'übrig', resets: 'zurück in', week: 'Woche', no_accounts: 'Orca meldet noch keine KI-Konten.', stale: 'zuletzt bekannt', token_expired: 'In Orca neu anmelden', no_data: 'Noch keine Daten',
      pressure: 'Speicherdruck', swap: 'Swap', mcp: 'MCP-Server', node: 'node-Prozesse', paused: (n) => `${n} pausierte Apps`, resume: 'Fortsetzen', activity: 'Aktivitätsanzeige',
      deck_on: (k) => `Deck · ${k} Tasten`, deck_off: 'Deck offline', deck_none: 'Stream-Deck-Plugin holen', orca_off: 'Orca nicht erreichbar.',
      bot: 'Bot-Aufgabe', gate: 'Entscheidung', error: 'fehlgeschlagen', footer: 'Cmd+Alt+N öffnet überall in Orca den nächsten, der auf dich wartet.' },
    es: { needs: 'Te esperan', open_next: 'Abrir siguiente', working: 'trabajando', waiting: 'esperando', done: 'listos', nothing: 'Ahora nada te espera.', done_unread: 'Terminados, sin ver',
      limits: 'Límites de IA', refresh: 'Actualizar', mac: 'Mac', left: 'queda', resets: 'se renueva en', week: 'semana', no_accounts: 'Orca aún no muestra cuentas de IA.', stale: 'último dato', token_expired: 'Vuelve a iniciar sesión en Orca', no_data: 'Sin datos aún',
      pressure: 'presión de memoria', swap: 'swap', mcp: 'servidores MCP', node: 'procesos node', paused: (n) => `${n} apps en pausa`, resume: 'Reanudar', activity: 'Monitor de Actividad',
      deck_on: (k) => `Deck · ${k} teclas`, deck_off: 'Deck sin conexión', deck_none: 'Obtener el plugin de Stream Deck', orca_off: 'No se puede contactar con Orca.',
      bot: 'tarea del bot', gate: 'decisión', error: 'falló', footer: 'Cmd+Alt+N abre desde cualquier parte de Orca el siguiente que te espera.' },
    fr: { needs: 'Vous attendent', open_next: 'Ouvrir le suivant', working: 'actifs', waiting: 'en attente', done: 'terminés', nothing: 'Rien ne vous attend pour le moment.', done_unread: 'Terminés, pas encore vus',
      limits: 'Limites IA', refresh: 'Actualiser', mac: 'Mac', left: 'restant', resets: 'réinit. dans', week: 'semaine', no_accounts: 'Orca n’a pas encore de comptes IA.', stale: 'dernière valeur', token_expired: 'Reconnectez-vous dans Orca', no_data: 'Pas encore de données',
      pressure: 'pression mémoire', swap: 'swap', mcp: 'serveurs MCP', node: 'processus node', paused: (n) => `${n} apps en pause`, resume: 'Reprendre', activity: 'Moniteur d’activité',
      deck_on: (k) => `Deck · ${k} touches`, deck_off: 'Deck hors ligne', deck_none: 'Obtenir le plugin Stream Deck', orca_off: 'Orca injoignable.',
      bot: 'tâche du bot', gate: 'décision', error: 'échec', footer: 'Cmd+Alt+N ouvre, depuis tout Orca, le suivant qui vous attend.' },
    ja: { needs: '対応待ち', open_next: '次を開く', working: '作業中', waiting: '待機', done: '完了', nothing: '今は対応待ちはありません。', done_unread: '完了・未確認',
      limits: 'AI の上限', refresh: '更新', mac: 'Mac', left: '残り', resets: 'リセットまで', week: '週', no_accounts: 'Orca に AI アカウントがまだありません。', stale: '最後の値', token_expired: 'Orca で再ログイン', no_data: 'データなし',
      pressure: 'メモリ圧迫', swap: 'スワップ', mcp: 'MCP サーバー', node: 'node プロセス', paused: (n) => `一時停止中のアプリ ${n}`, resume: '再開', activity: 'アクティビティモニタ',
      deck_on: (k) => `Deck · ${k} キー`, deck_off: 'Deck 未接続', deck_none: 'Stream Deck プラグインを入手', orca_off: 'Orca に接続できません。',
      bot: 'ボットのタスク', gate: '判断', error: '失敗', footer: 'Cmd+Alt+N で Orca のどこからでも次の対応待ちを開けます。' },
    ko: { needs: '대기 중', open_next: '다음 열기', working: '작업 중', waiting: '대기', done: '완료', nothing: '지금은 기다리는 항목이 없습니다.', done_unread: '완료, 아직 안 봄',
      limits: 'AI 한도', refresh: '새로 고침', mac: 'Mac', left: '남음', resets: '초기화까지', week: '주간', no_accounts: 'Orca에 아직 AI 계정이 없습니다.', stale: '마지막 값', token_expired: 'Orca에서 다시 로그인', no_data: '데이터 없음',
      pressure: '메모리 압박', swap: '스왑', mcp: 'MCP 서버', node: 'node 프로세스', paused: (n) => `일시 정지된 앱 ${n}개`, resume: '재개', activity: '활성 상태 보기',
      deck_on: (k) => `Deck · 키 ${k}개`, deck_off: 'Deck 오프라인', deck_none: 'Stream Deck 플러그인 받기', orca_off: 'Orca에 연결할 수 없습니다.',
      bot: '봇 작업', gate: '결정', error: '실패', footer: 'Cmd+Alt+N을 누르면 Orca 어디서든 다음 대기 항목이 열립니다.' },
    zh_CN: { needs: '等你处理', open_next: '打开下一个', working: '运行中', waiting: '等待', done: '完成', nothing: '现在没有等你处理的事项。', done_unread: '已完成，未查看',
      limits: 'AI 额度', refresh: '刷新', mac: 'Mac', left: '剩余', resets: '重置于', week: '每周', no_accounts: 'Orca 还没有 AI 账户。', stale: '最后已知', token_expired: '请在 Orca 中重新登录', no_data: '暂无数据',
      pressure: '内存压力', swap: '交换', mcp: 'MCP 服务', node: 'node 进程', paused: (n) => `${n} 个应用已暂停`, resume: '恢复', activity: '活动监视器',
      deck_on: (k) => `Deck · ${k} 个按键`, deck_off: 'Deck 离线', deck_none: '获取 Stream Deck 插件', orca_off: '无法连接 Orca。',
      bot: '机器人任务', gate: '决策', error: '失败', footer: '在 Orca 任意位置按 Cmd+Alt+N 打开下一个等你处理的事项。' },
    zh_TW: { needs: '等你處理', open_next: '開啟下一個', working: '執行中', waiting: '等待', done: '完成', nothing: '現在沒有等你處理的事項。', done_unread: '已完成，未查看',
      limits: 'AI 額度', refresh: '重新整理', mac: 'Mac', left: '剩餘', resets: '重設於', week: '每週', no_accounts: 'Orca 還沒有 AI 帳戶。', stale: '最後已知', token_expired: '請在 Orca 中重新登入', no_data: '尚無資料',
      pressure: '記憶體壓力', swap: '交換', mcp: 'MCP 伺服器', node: 'node 程序', paused: (n) => `${n} 個 App 已暫停`, resume: '恢復', activity: '活動監視器',
      deck_on: (k) => `Deck · ${k} 個按鍵`, deck_off: 'Deck 離線', deck_none: '取得 Stream Deck 外掛', orca_off: '無法連線 Orca。',
      bot: '機器人任務', gate: '決策', error: '失敗', footer: '在 Orca 任何地方按 Cmd+Alt+N 開啟下一個等你處理的事項。' },
  }
  const locale = (window.orca && orca.locale) || navigator.language || 'en'
  const L = (() => {
    const t = locale.replace('-', '_')
    if (/^zh_(TW|HK|MO)|^zh_Hant/i.test(t)) return 'zh_TW'
    if (/^zh/i.test(t)) return 'zh_CN'
    return S[t.slice(0, 2).toLowerCase()] ? t.slice(0, 2).toLowerCase() : 'en'
  })()
  const T = (k, ...a) => { const v = S[L][k] ?? S.en[k]; return typeof v === 'function' ? v(...a) : v }
  const $ = (id) => document.getElementById(id)
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
  const ask = (name, input = {}, timeoutMs = 20000) => orca.plugin.request(name, input, { timeoutMs })
  const RELEASES = 'https://github.com/web-monster/stream-deck-control-for-orca/releases/latest'

  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = T(e.dataset.t) })

  function dur(ms) {
    if (!(ms > 0)) return ''
    const m = Math.round(ms / 60000)
    if (m < 60) return `${m}m`
    const h = Math.floor(m / 60)
    if (h < 48) return `${h}h${String(m % 60).padStart(2, '0')}`
    return `${Math.floor(h / 24)}d${h % 24}h`
  }
  const ago = (t) => (t ? dur(Date.now() - t) : '')

  // ----- agents -----
  function itemRow(it) {
    const li = el('li')
    const icon = it.kind === 'bot' ? '◆' : it.kind === 'gate' ? '⑂' : it.state === 'error' ? '✕' : it.state === 'completed' ? '✓' : '●'
    const ic = el('span', 'ic', icon)
    ic.style.color = it.state === 'error' ? '#ef4444' : it.state === 'completed' ? '#16a34a' : '#f59e0b'
    const body = el('span', 't', it.title || '—')
    const sub = [it.workspace, it.kind === 'bot' ? T('bot') : it.kind === 'gate' ? T('gate') : it.state === 'error' ? T('error') : ''].filter(Boolean).join(' · ')
    if (sub) body.appendChild(el('span', 'w', sub))
    li.append(ic, body, el('span', 'age', ago(it.startedAt)))
    li.title = it.title || ''
    li.onclick = async () => { li.style.opacity = '.5'; try { await ask('open', { id: it.id }) } finally { li.style.opacity = '' } }
    return li
  }
  function drawAgents(v) {
    if (!v) return
    const need = v.waiting + v.errors
    $('needCount').textContent = need ? String(need) : ''
    $('needCount').className = 'badge' + (v.errors ? ' red' : '')
    const count = (id, n, k) => { const e = $(id); e.textContent = ''; e.append(el('b', '', String(n)), ` ${T(k)}`) }
    count('cWorking', v.working, 'working'); count('cWaiting', v.waiting, 'waiting'); count('cDone', v.done, 'done')
    const ul = $('urgent'); ul.textContent = ''
    if (!v.ok && v.error) ul.appendChild(el('li', 'empty', T('orca_off')))
    else if (!v.urgent.length) ul.appendChild(el('li', 'empty', T('nothing')))
    v.urgent.forEach((it) => ul.appendChild(itemRow(it)))
    $('next').disabled = !v.next
    const fin = $('finished'); fin.textContent = ''
    v.finished.forEach((it) => fin.appendChild(itemRow(it)))
    $('doneBox').hidden = !v.finished.length
  }

  // ----- limits -----
  function barColor(left) { return left <= 10 ? '#ef4444' : left <= 30 ? '#f59e0b' : '#16a34a' }
  function drawLimits(l) {
    const box = $('limits'); box.textContent = ''
    if (!l || !l.list || !l.list.length) { box.appendChild(el('div', 'empty', l && l.error === 'orca_off' ? T('orca_off') : T('no_accounts'))); return }
    for (const a of l.list) {
      const card = el('div', 'acct')
      const top = el('div', 'top')
      const dot = el('span', 'dot'); dot.style.background = a.accent || 'var(--orca-primary)'
      top.append(dot, el('span', 'name', a.name), el('span', 'who', a.accountFull || a.account || ''))
      const tag = [a.plan, a.stale ? T('stale') : ''].filter(Boolean).join(' · ')
      if (tag) top.appendChild(el('span', 'tag', tag))
      card.appendChild(top)
      if (a.windows && a.windows.length) {
        for (const w of a.windows) {
          const left = Math.max(0, Math.min(100, 100 - Math.round(w.usedPct)))
          const row = el('div', 'win')
          const label = w.minutes >= 10000 ? T('week') : w.minutes >= 60 ? `${Math.round(w.minutes / 60)}h` : `${w.minutes}m`
          const bar = el('div', 'bar'); const fill = el('i'); fill.style.width = `${left}%`; fill.style.background = barColor(left); bar.appendChild(fill)
          const num = el('span', 'num', `${left}% `)
          const reset = w.resetsAt ? dur(w.resetsAt - Date.now()) : ''
          if (reset) num.appendChild(el('small', '', `↻${reset}`))
          num.title = `${left}% ${T('left')}${reset ? ` · ${T('resets')} ${reset}` : ''}`
          row.append(el('span', 'lbl', label), bar, num)
          card.appendChild(row)
        }
      } else {
        card.appendChild(el('div', 'err', a.error === 'token_expired' ? T('token_expired') : T('no_data')))
      }
      box.appendChild(card)
    }
  }

  // ----- Mac -----
  function drawHealth(h) {
    const box = $('health'); box.textContent = ''
    if (!h || !h.ok) { box.appendChild(el('div', 'empty', T('no_data'))); return }
    const grid = el('div', 'grid')
    const stat = (v, k, color) => { const s = el('div', 'stat'); const b = el('div', 'v', v); if (color) b.style.color = color; s.append(b, el('div', 'k', T(k))); grid.appendChild(s) }
    const p = h.pressure
    stat(p == null ? '—' : `${p}%`, 'pressure', p >= 85 ? '#ef4444' : p >= 60 ? '#f59e0b' : '#16a34a')
    const sw = h.swap && h.swap.usedMb != null ? (h.swap.usedMb >= 1024 ? `${(h.swap.usedMb / 1024).toFixed(1)}G` : `${Math.round(h.swap.usedMb)}M`) : '—'
    stat(sw, 'swap')
    stat(`${h.mcp ?? 0}${h.mcpRssMb ? ` · ${(h.mcpRssMb / 1024).toFixed(1)}G` : ''}`, 'mcp')
    stat(String(h.node ?? 0), 'node')
    box.appendChild(grid)
    const stopped = (h.stopped || []).length
    if (stopped) {
      const w = el('div', 'warn'); w.appendChild(el('span', '', T('paused', stopped)))
      const b = el('button', 'primary', T('resume'))
      b.onclick = async () => { b.disabled = true; try { await ask('resume'); drawHealth(await ask('health.refresh')) } finally { b.disabled = false } }
      w.appendChild(b); box.appendChild(w)
    }
    const row = el('div', 'row'); const am = el('button', 'ghost', T('activity')); am.onclick = () => ask('activityMonitor'); row.appendChild(am); box.appendChild(row)
  }

  // ----- deck -----
  function drawDeck(d) {
    const c = $('deck'); c.textContent = ''; c.className = 'chip'
    if (d && d.seen && d.ageMin <= 3) { c.textContent = T('deck_on', d.keys); c.classList.add('on'); return }
    const a = el('a', '', d && d.seen ? T('deck_off') : T('deck_none')); a.href = '#'
    // Opened from the click itself: Orca's shell.openExternal needs the user's gesture.
    a.onclick = (e) => { e.preventDefault(); orca.shell.openExternal(RELEASES).catch(() => {}) }
    c.appendChild(a)
  }

  // ----- wiring -----
  const drawAll = (s) => { drawAgents(s.agents); drawLimits(s.limits); drawHealth(s.health); drawDeck(s.deck) }
  async function load(first) {
    if (first) { try { drawAll(await ask('snapshot', {}, 5000)) } catch {} }
    try {
      drawAll(await ask('state', { locale }, 30000))
    } catch (e) {
      if (first) return
      $('urgent').textContent = ''
      $('urgent').appendChild(el('li', 'empty', `${T('orca_off')} (${e.code || e.message})`))
    }
  }
  $('next').onclick = async () => { $('next').disabled = true; try { await ask('open', { id: 'next' }) } finally { $('next').disabled = false } }
  $('refreshLimits').onclick = async () => { const b = $('refreshLimits'); b.disabled = true; try { drawLimits(await ask('limits.refresh', {}, 30000)) } finally { b.disabled = false } }
  $('refreshHealth').onclick = async () => { const b = $('refreshHealth'); b.disabled = true; try { drawHealth(await ask('health.refresh')) } finally { b.disabled = false } }
  orca.plugin.on('agents.changed', drawAgents)
  // Limits and the Mac change slowly; refresh them while the panel is open.
  setInterval(async () => { try { drawHealth(await ask('health.refresh')) } catch {} }, 15000)
  setInterval(() => load(false), 3 * 60 * 1000)
  load(true)
})()
