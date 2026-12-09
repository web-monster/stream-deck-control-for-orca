// Key texts. English is the source; the other languages are machine translations (corrections welcome).
// Keep them short: a Stream Deck Mini key fits about 12 characters a line.
// Languages: the ones the Elgato app ships in, plus Russian (selectable in the key settings).

'use strict';

const STRINGS = {
  en: {
    agents: 'Agents', limits: 'Limits', mac: 'Mac',
    col_working: 'busy', col_waiting: 'wait', col_error: 'error', col_done: 'done',
    no_agents: 'no agents', orca_off: 'Orca off', no_link: 'no link', no_data: 'no data', no_account: 'no account',
    token_expired: 'token expired', error: 'error', left: 'left', used: 'used', week: 'wk',
    unit_m: 'm', unit_h: 'h', unit_d: 'd', active: 'active',
    swap: 'swap', paused: 'paused', mcp: 'MCP', node: 'node',
    message: 'Message', launch: 'Launch', set_up: 'set up', next_agent: 'next agent',
  },
  de: {
    agents: 'Agenten', limits: 'Limits', mac: 'Mac',
    col_working: 'aktiv', col_waiting: 'warten', col_error: 'Fehler', col_done: 'fertig',
    no_agents: 'keine Agenten', orca_off: 'Orca aus', no_link: 'keine Verb.', no_data: 'keine Daten', no_account: 'kein Konto',
    token_expired: 'Token abgel.', error: 'Fehler', left: 'frei', used: 'genutzt', week: 'Wo',
    unit_m: 'm', unit_h: 'h', unit_d: 'T', active: 'aktiv',
    swap: 'Swap', paused: 'pausiert', mcp: 'MCP', node: 'node',
    message: 'Nachricht', launch: 'Starten', set_up: 'einrichten', next_agent: 'nächster',
  },
  es: {
    agents: 'Agentes', limits: 'Límites', mac: 'Mac',
    col_working: 'activos', col_waiting: 'espera', col_error: 'error', col_done: 'listo',
    no_agents: 'sin agentes', orca_off: 'Orca off', no_link: 'sin enlace', no_data: 'sin datos', no_account: 'sin cuenta',
    token_expired: 'token caducó', error: 'error', left: 'quedan', used: 'usado', week: 'sem',
    unit_m: 'm', unit_h: 'h', unit_d: 'd', active: 'activa',
    swap: 'swap', paused: 'pausados', mcp: 'MCP', node: 'node',
    message: 'Mensaje', launch: 'Lanzar', set_up: 'configurar', next_agent: 'siguiente',
  },
  fr: {
    agents: 'Agents', limits: 'Limites', mac: 'Mac',
    col_working: 'actifs', col_waiting: 'attente', col_error: 'erreur', col_done: 'finis',
    no_agents: 'aucun agent', orca_off: 'Orca éteint', no_link: 'pas de lien', no_data: 'sans données', no_account: 'aucun compte',
    token_expired: 'jeton expiré', error: 'erreur', left: 'reste', used: 'utilisé', week: 'sem',
    unit_m: 'm', unit_h: 'h', unit_d: 'j', active: 'actif',
    swap: 'swap', paused: 'en pause', mcp: 'MCP', node: 'node',
    message: 'Message', launch: 'Lancer', set_up: 'configurer', next_agent: 'suivant',
  },
  ja: {
    agents: 'エージェント', limits: '上限', mac: 'Mac',
    col_working: '実行中', col_waiting: '待機', col_error: 'エラー', col_done: '完了',
    no_agents: 'なし', orca_off: 'Orca停止', no_link: '未接続', no_data: 'データなし', no_account: 'アカウントなし',
    token_expired: 'トークン期限', error: 'エラー', left: '残り', used: '使用', week: '週',
    unit_m: '分', unit_h: '時', unit_d: '日', active: '使用中',
    swap: 'スワップ', paused: '停止中', mcp: 'MCP', node: 'node',
    message: 'メッセージ', launch: '起動', set_up: '設定', next_agent: '次へ',
  },
  ko: {
    agents: '에이전트', limits: '한도', mac: 'Mac',
    col_working: '작업', col_waiting: '대기', col_error: '오류', col_done: '완료',
    no_agents: '없음', orca_off: 'Orca 꺼짐', no_link: '연결 없음', no_data: '데이터 없음', no_account: '계정 없음',
    token_expired: '토큰 만료', error: '오류', left: '남음', used: '사용', week: '주',
    unit_m: '분', unit_h: '시', unit_d: '일', active: '활성',
    swap: '스왑', paused: '일시정지', mcp: 'MCP', node: 'node',
    message: '메시지', launch: '실행', set_up: '설정', next_agent: '다음',
  },
  zh_CN: {
    agents: '代理', limits: '额度', mac: 'Mac',
    col_working: '运行', col_waiting: '等待', col_error: '错误', col_done: '完成',
    no_agents: '无代理', orca_off: 'Orca 未开', no_link: '未连接', no_data: '无数据', no_account: '无账户',
    token_expired: '令牌过期', error: '错误', left: '剩余', used: '已用', week: '周',
    unit_m: '分', unit_h: '时', unit_d: '天', active: '当前',
    swap: '交换', paused: '已暂停', mcp: 'MCP', node: 'node',
    message: '消息', launch: '启动', set_up: '去设置', next_agent: '下一个',
  },
  zh_TW: {
    agents: '代理', limits: '額度', mac: 'Mac',
    col_working: '執行', col_waiting: '等待', col_error: '錯誤', col_done: '完成',
    no_agents: '無代理', orca_off: 'Orca 未開', no_link: '未連線', no_data: '無資料', no_account: '無帳戶',
    token_expired: '權杖過期', error: '錯誤', left: '剩餘', used: '已用', week: '週',
    unit_m: '分', unit_h: '時', unit_d: '天', active: '目前',
    swap: '交換', paused: '已暫停', mcp: 'MCP', node: 'node',
    message: '訊息', launch: '啟動', set_up: '去設定', next_agent: '下一個',
  },
  ru: {
    agents: 'Агенты', limits: 'Лимиты', mac: 'Mac',
    col_working: 'идут', col_waiting: 'ждут', col_error: 'ошибка', col_done: 'готово',
    no_agents: 'нет агентов', orca_off: 'Orca выкл', no_link: 'нет связи', no_data: 'нет данных', no_account: 'нет аккаунта',
    token_expired: 'токен истёк', error: 'ошибка', left: 'ост', used: 'исп', week: 'нед',
    unit_m: 'м', unit_h: 'ч', unit_d: 'д', active: 'активный',
    swap: 'swap', paused: 'на паузе', mcp: 'MCP', node: 'node',
    message: 'Сообщение', launch: 'Запуск', set_up: 'настроить', next_agent: 'следующий',
  },
};

const LANGUAGES = Object.keys(STRINGS);
const LANGUAGE_NAMES = {
  en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français', ja: '日本語', ko: '한국어',
  zh_CN: '简体中文', zh_TW: '繁體中文', ru: 'Русский',
};

// setting: 'auto' or a language code; appLanguage: the Elgato app's language ("en", "zh_CN", ...).
function resolveLanguage(setting, appLanguage) {
  if (setting && STRINGS[setting]) return setting;
  const app = String(appLanguage || '').replace('-', '_');
  if (STRINGS[app]) return app;
  const two = app.slice(0, 2).toLowerCase();
  if (two === 'zh') return /tw|hk|hant/i.test(app) ? 'zh_TW' : 'zh_CN';
  return STRINGS[two] ? two : 'en';
}

function makeT(getLang) {
  return (key) => {
    const table = STRINGS[getLang()] || STRINGS.en;
    const v = key in table ? table[key] : STRINGS.en[key];
    return v === undefined ? key : v; // unknown keys (e.g. "HTTP 500") pass through
  };
}

module.exports = { STRINGS, LANGUAGES, LANGUAGE_NAMES, resolveLanguage, makeT };
