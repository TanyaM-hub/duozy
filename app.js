(() => {
  'use strict';

  const DEF_CFG = window.DUOZY_DEFAULTS || {};
  const PACK = window.DUOZY_I18N;
  const FX = window.DUOZY_FX || { sound() {}, confetti() {}, hearts() {}, hashPin: (s) => s };
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTg = !!(tg && tg.initData);
  const native = window.DUOZY_NATIVE || null;
  const inNative = !!(native && native.isNative);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true || inNative;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  // ---------- языки (настройка конкретного телефона, не синхронизируется) ----------
  const LANG_KEY = 'duozy_lang';
  function detectLang() {
    try { const s = localStorage.getItem(LANG_KEY); if (s && PACK.STR[s]) return s; } catch (e) {}
    const code = String((inTg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) || navigator.language || 'ru').toLowerCase();
    return code.startsWith('uk') ? 'uk' : code.startsWith('en') ? 'en' : 'ru';
  }
  let lang = detectLang();

  function T(k, p) {
    let s = PACK.STR[lang] && PACK.STR[lang][k];
    if (s == null) s = PACK.STR.ru[k];
    if (s == null) return k;
    if (Array.isArray(s)) {
      const n = Math.abs(Number(p && p.n) || 0);
      const i = lang === 'en' ? (n === 1 ? 0 : 1) : ((n % 100 >= 11 && n % 100 <= 19) ? 2 : n % 10 === 1 ? 0 : (n % 10 >= 2 && n % 10 <= 4) ? 1 : 2);
      s = s[Math.min(i, s.length - 1)];
    }
    return p ? String(s).replace(/\{(\w+)\}/g, (_, x) => (p[x] ?? '')) : s;
  }
  const tx = (prefix, v) => ((PACK.STR[lang] && PACK.STR[lang][prefix + v] != null) || PACK.STR.ru[prefix + v] != null) ? T(prefix + v) : v;
  function applyLang(v, persist) {
    if (!PACK.STR[v]) return;
    lang = v;
    if (persist) { try { localStorage.setItem(LANG_KEY, v); } catch (e) {} }
    document.documentElement.lang = v;
    document.title = T('app');
  }
  applyLang(lang, false);

  // ---------- утилиты ----------
  const hap = (k) => {
    try {
      if (inNative) { native.haptic(k); return; }
      if (inTg && tg.HapticFeedback) {
        if (k === 'ok') tg.HapticFeedback.notificationOccurred('success');
        else if (k === 'err') tg.HapticFeedback.notificationOccurred('error');
        else tg.HapticFeedback.selectionChanged();
        return;
      }
      if (navigator.vibrate) navigator.vibrate(k === 'err' ? [25, 40, 25] : k === 'ok' ? 18 : 8);
    } catch (e) {}
  };
  const sfx = (k) => FX.sound(k, cfg.sound !== false);
  const uid = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);
  const toArr = (v) => Array.isArray(v) ? v.filter(Boolean) : (v && typeof v === 'object' ? Object.values(v).filter(Boolean) : []);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cleanRoom = (r) => String(r || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
  const cleanUrl = (u) => String(u || '').trim().replace(/\/+$/, '');
  const cleanId = (s) => String(s || '').replace(/\D/g, '').slice(0, 20);
  const safeHref = (u) => {
    const s = String(u || '').trim(); if (!s) return '';
    try { const p = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); return (p.protocol === 'http:' || p.protocol === 'https:') ? p.href : ''; }
    catch (e) { return ''; }
  };
  const isImgData = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
  const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const localMonth = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const yesterdayDay = () => { const d = new Date(); d.setDate(d.getDate() - 1); return localDay(d); };
  const weekKey = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return localDay(d); };
  const relTime = (ts) => {
    if (!ts) return '';
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return T('time.now');
    if (m < 60) return T('time.min', { n: m });
    const h = Math.floor(m / 60);
    if (h < 24) return T('time.h', { n: h });
    const d = Math.floor(h / 24);
    return d === 1 ? T('time.yday') : T('time.d', { n: d });
  };
  const fmtTsDay = (ts) => {
    if (!ts) return '';
    const d = new Date(ts), ms = PACK.MONTHS[lang] || PACK.MONTHS.ru;
    return `${d.getDate()} ${ms[d.getMonth()] || ''}`;
  };
  const daysUntil = (iso, annual) => {
    if (!iso) return null;
    const p = iso.split('-').map(Number); if (p.length !== 3 || p.some(isNaN)) return null;
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let target = new Date(annual ? now.getFullYear() : p[0], p[1] - 1, p[2]);
    if (annual && target < today) target = new Date(now.getFullYear() + 1, p[1] - 1, p[2]);
    return Math.round((target - today) / 86400000);
  };
  const fmtDateShort = (iso) => {
    const p = String(iso || '').split('-'); if (p.length !== 3) return '';
    return `${Number(p[2])} ${(PACK.MONTHS[lang] || PACK.MONTHS.ru)[Number(p[1]) - 1] || ''} ${p[0]}`;
  };

  // ---------- справочники и экономика ----------
  const THEMES = {
    lavender: { bg: '#F6F2FF', bot: '#F6F2FF', dot: 'linear-gradient(135deg,#8B65FA,#E9DEFF)' },
    rose:     { bg: '#FFF3F7', bot: '#FFF3F7', dot: 'linear-gradient(135deg,#EA5E92,#FFD9E7)' },
    mint:     { bg: '#F0FAF6', bot: '#F0FAF6', dot: 'linear-gradient(135deg,#2AB582,#CBF2E2)' },
    peach:    { bg: '#FFF6F0', bot: '#FFF6F0', dot: 'linear-gradient(135deg,#EB7638,#FFE0C9)' },
    dark:     { bg: '#151221', bot: '#151221', dot: 'linear-gradient(135deg,#2B2344,#A98BFF)' }
  };
  const P = { hearts: { g: '♥︎', c: '#E14B82' }, coins: { g: '◉', c: '#B87100' }, stars: { g: '★', c: '#7D56F5' }, flowers: { g: '✿', c: '#CE5C20' } };
  const COLORS = ['#FBE6D8', '#E9E0FA', '#FCE2EA', '#DCF1E6', '#FAF0CE', '#E0ECFC'];
  const WHEEL_COLORS = ['#F8BFD2', '#D9C4FA', '#FBE2AE', '#BFEAD4', '#FBD0B8', '#C6E0FA', '#F2C6E6', '#DCF0BC'];
  const CAT = { 'Кухня': ['#FCE8DA', '#9A4210', 'kitchen'], 'Дом': ['#ECE3FA', '#5E2CA5', 'house'], 'Забота': ['#FCE2EA', '#A32B57', 'care'], 'Штрафы': ['#FCDCE5', '#A32346', 'bolt'] };
  const CURRENCIES = ['₽', '₴', '€', '$', 'zł'];
  const EXP_CATS = ['c1', 'c2', 'c3', 'c4', 'c5'];
  const AV_EMOJIS = ['', '👩', '👨', '🐱', '🦊', '🐻', '🐰', '🌸', '⚡', '👑', '💖', '🐼'];
  const DATE_ICONS = ['💍', '🎂', '☕', '❤️', '✈️', '🏠', '🎉', '🌹'];
  const BONUS7 = [
    { d: 1, type: 'pts', v: 10 },
    { d: 2, type: 'pts', v: 15 },
    { d: 3, type: 'pts', v: 20 },
    { d: 4, type: 'x2', v: 24 },
    { d: 5, type: 'pts', v: 30 },
    { d: 6, type: 'pts', v: 40 },
    { d: 7, type: 'box', v: 50 }
  ];
  const GAME_CAP = 30;
  const GAME_WIN_PTS = 10;
  const MOVIE_MATCH_PTS = 10;
  const QOD_PTS = 5;
  const BAL_TASKS = { 1: 8, 2: 15, 3: 20, 4: 5, 5: 15, 6: 18, 7: 5, 8: 15, 9: 15 };
  const BAL_REWARDS = { 1: 300, 2: 350, 3: 450, 4: 140, 5: 180, 6: 60 };
  const BAL_SBOX = 220;

  const sample = () => PACK.SAMPLE[lang] || PACK.SAMPLE.ru;
  const defWheel = () => PACK.DEF_WHEEL[lang] || PACK.DEF_WHEEL.ru;
  const defBottle = () => PACK.BOTTLE[lang] || PACK.BOTTLE.ru;
  const moodsList = () => PACK.MOODS[lang] || PACK.MOODS.ru;
  const emptyDaily = () => ({ lastChest: '', loginStreak: 0, lastClaim: '', boostUntil: 0, gameDay: '', gamePts: 0 });
  const emptyGame = () => ({ rps: { a: null, b: null, round: 1, last: null }, ttt: { b: Array(9).fill(''), turn: 'a', win: null } });

  const makeDef = () => {
    const sp = sample();
    return {
      meta: {
        nameA: sp.names[0], nameB: sp.names[1], avA: '', avB: '', couplePhoto: '', startDate: '',
        style: 'hearts', currency: '', confirmTasks: false, sboxPrice: BAL_SBOX,
        lastDaily: localDay(), lastWeekly: weekKey(), chatA: '', chatB: '', v: 7
      },
      pts: { a: 30, b: 30 },
      streak: { count: 0, best: 0, lastBoth: '', daysA: '', daysB: '' },
      wstats: { week: weekKey(), a: { k: 0, h: 0, c: 0, t: 0 }, b: { k: 0, h: 0, c: 0, t: 0 } },
      daily: { a: emptyDaily(), b: emptyDaily() },
      mood: { a: null, b: null },
      note: { a: null, b: null },
      hug: null,
      qod: { day: localDay(), a: '', b: '', rewarded: false },
      items: sp.items.map((text, i) => ({ id: i + 1, text, done: i === 2 })),
      shopHist: [],
      tasks: [
        { id: 1, title: sp.tasks[0], cat: 'Кухня', reward: 8, kind: 'task', repeat: 'daily', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 2, title: sp.tasks[1], cat: 'Дом', reward: 15, kind: 'task', repeat: 'weekly', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 3, title: sp.tasks[2], cat: 'Кухня', reward: 20, kind: 'task', repeat: 'daily', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 4, title: sp.tasks[3], cat: 'Дом', reward: 5, kind: 'task', repeat: 'daily', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 5, title: sp.tasks[4], cat: 'Дом', reward: 15, kind: 'task', repeat: 'weekly', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 6, title: sp.tasks[5], cat: 'Забота', reward: 18, kind: 'task', repeat: 'none', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 7, title: sp.tasks[6], cat: 'Дом', reward: 5, kind: 'task', repeat: 'weekly', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 8, title: sp.tasks[7], cat: 'Штрафы', reward: 15, kind: 'penalty', repeat: 'none', assignedTo: '', by: null, pendingBy: null, doneAt: null },
        { id: 9, title: sp.tasks[8], cat: 'Штрафы', reward: 15, kind: 'penalty', repeat: 'none', assignedTo: '', by: null, pendingBy: null, doneAt: null }
      ],
      rewards: [
        { id: 1, title: sp.rewards[0], price: 300, bg: '#FFE3D3', kind: 'reward' },
        { id: 2, title: sp.rewards[1], price: 350, bg: '#E6DAFF', kind: 'reward' },
        { id: 3, title: sp.rewards[2], price: 450, bg: '#FFDCE6', kind: 'reward' },
        { id: 4, title: sp.rewards[3], price: 140, bg: '#D9F1E6', kind: 'reward' },
        { id: 5, title: sp.rewards[4], price: 180, bg: '#FFF1C9', kind: 'reward' },
        { id: 6, title: sp.rewards[5], price: 60, bg: '#DCEBFF', kind: 'reward' },
        { id: 10, title: sp.rewards[6], price: 0, bg: '#FFF1C9', kind: 'punish' },
        { id: 11, title: sp.rewards[7], price: 0, bg: '#FFDCE6', kind: 'punish' },
        { id: 12, title: sp.rewards[8], price: 0, bg: '#E6DAFF', kind: 'punish' },
        { id: 13, title: sp.rewards[9], price: 80, bg: '#FFE3D3', kind: 'punish' }
      ],
      owned: [],
      storeHist: [],
      goals: [{ id: 1, title: sp.goal, target: 900, byA: 0, byB: 0, bg: '#FFDCE6' }],
      dreams: [
        { id: 1, title: sp.dreams[0], type: 'Мечта', target: 150000, saved: 52500, byA: 25000, byB: 27500, done: false, hist: [] },
        { id: 2, title: sp.dreams[1], type: 'Цель', target: 50000, saved: 30000, byA: 15000, byB: 15000, done: false, hist: [] },
        { id: 3, title: sp.dreams[2], type: 'Мечта', target: 0, saved: 0, byA: 0, byB: 0, done: false, hist: [] },
        { id: 4, title: sp.dreams[3], type: 'Желание', target: 0, saved: 0, byA: 0, byB: 0, done: false, hist: [] }
      ],
      wish: [
        { id: 1, owner: 'a', title: sp.wish[0][0], price: sp.wish[0][1], url: '', bookedBy: null, done: false },
        { id: 2, owner: 'b', title: sp.wish[1][0], price: sp.wish[1][1], url: '', bookedBy: null, done: false }
      ],
      dates: [{ id: 1, title: sp.date, date: '2025-05-14', repeat: true, icon: '💍' }],
      movies: [],
      expenses: [],
      jar: (PACK.JAR[lang] || PACK.JAR.ru).map(([text, tag], i) => ({ id: i + 1, text, tag })),
      bets: [],
      moments: [],
      capsules: [],
      wheel: JSON.parse(JSON.stringify(defWheel())),
      bottle: defBottle().slice(),
      game: emptyGame(),
      log: []
    };
  };

  const DATA_KEY = 'duozy_data_v2';
  const LEGACY_KEY = 'couple_v1';
  const PTR_KEY = 'duozy_ptr_v2';
  const HUG_KEY = 'duozy_last_hug';

  let S = makeDef();
  let cfg = {
    who: 'a', theme: 'lavender', sound: true, pinHash: '',
    url: cleanUrl(DEF_CFG.firebaseUrl), room: cleanRoom(DEF_CFG.room),
    notifyUrl: cleanUrl(DEF_CFG.notifyUrl), notifySecret: String(DEF_CFG.notifySecret || ''),
    hideInstall: false
  };
  let ui = {
    tab: 'home', taskCat: 'Все', storeTab: 'reward',
    planTab: 'dreams', dreamCat: 'Все', dreamType: 'Желание', wishFilter: 'all',
    expMonth: localMonth(), showShopHist: false, showUsed: false
  };
  let draft = { item: '', dream: '', jar: '' };
  let modal = null;
  let form = {};
  let confirmCb = null;
  let installEvt = null;
  let renderPending = false;
  let toastTimer = null;
  let hiddenAt = 0;
  let pinState = { mode: '', buf: '', first: '', err: '' }; // '' | 'unlock' | 'new' | 'confirm'
  let wheelState = { mode: 'punish', rot: 0, spinning: false, winner: null, editing: false };
  let gameState = { tab: 'bottle', bRot: 0, spinning: false, bWinner: null, bTurn: 'a', bEditing: false, passMode: false, passStep: 'a', passA: null };
  let jarPick = '';

  const sync = { state: 'off', msg: 'local', dirty: new Set(), inFlight: new Set(), es: null, timer: null, retryTimer: null, retry: 4000, poll: null, flushing: false };

  const isBusyAnim = () => wheelState.spinning || gameState.spinning;
  const isTyping = () => {
    const el = document.activeElement;
    return !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'));
  };
  const safeRender = () => {
    if (isTyping() || isBusyAnim()) { renderPending = true; return; }
    renderPending = false; render();
  };
  const pName = (w) => (w === 'b' ? (S.meta.nameB || T('partner2')) : (S.meta.nameA || T('partner1')));
  const other = (w) => (w === 'a' ? 'b' : 'a');
  const cur = () => P[S.meta.style] || P.hearts;
  const pt = () => `<span style="color:${cur().c}">${cur().g}</span>`;
  const moneyCur = () => S.meta.currency || T('cur.def');
  const hasSync = () => !!(cfg.url && cfg.room);
  const roomUrl = () => `${cleanUrl(cfg.url)}/rooms/${encodeURIComponent(cleanRoom(cfg.room))}`;
  const isBoosted = (w) => ((S.daily[w] && S.daily[w].boostUntil) || 0) > Date.now();
  const boostHours = (w) => Math.max(1, Math.ceil(((S.daily[w].boostUntil || 0) - Date.now()) / 3600000));
  const logText = (l) => (l && l.k)
    ? T('log.' + l.k, { ...(l.p || {}), name: l.p && l.p.w ? pName(l.p.w) : '', by: l.p && l.p.by ? pName(l.p.by) : '', g: cur().g })
    : (l && l.text ? l.text : '');

  function applyTheme() {
    const k = THEMES[cfg.theme] ? cfg.theme : 'lavender', th = THEMES[k];
    if (k === 'lavender') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', k);
    const mt = document.getElementById('metaTheme'); if (mt) mt.setAttribute('content', th.bg);
    if (inNative) native.setTheme(th.bg, k === 'dark');
    if (inTg) {
      try { tg.setHeaderColor(th.bg); tg.setBackgroundColor(th.bg); if (tg.setBottomBarColor) tg.setBottomBarColor(th.bot); } catch (e) {}
    }
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    el.innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.innerHTML = ''; }, 2500);
  }
  function setSyncState(state, msgKey) { if (sync.state === state && sync.msg === msgKey) return; sync.state = state; sync.msg = msgKey; safeRender(); }
  function addLog(k, p, who = cfg.who) { S.log.unshift({ id: uid(), k, p, who, at: Date.now() }); if (S.log.length > 25) S.log.length = 25; }

  function notify(target, text) {
    if (cfg.notifyUrl) {
      const ids = [];
      if ((target === 'a' || target === 'both') && S.meta.chatA) ids.push(S.meta.chatA);
      if ((target === 'b' || target === 'both') && S.meta.chatB) ids.push(S.meta.chatB);
      if (ids.length) {
        try {
          fetch(cleanUrl(cfg.notifyUrl), {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chatIds: ids, text, secret: cfg.notifySecret || '' })
          }).catch(() => {});
        } catch (e) {}
      }
    }
  }

  function openConfirm(title, text, btnLabel, cb) { confirmCb = cb; modal = { type: 'confirm', title, text, btnLabel: btnLabel || T('del') }; hap(); }

  // ---------- локальное сохранение ----------
  function saveCfg() {
    try { localStorage.setItem(PTR_KEY, JSON.stringify(cfg)); } catch (e) {}
    try {
      if (inTg && tg.CloudStorage) {
        tg.CloudStorage.setItem(PTR_KEY, JSON.stringify({ who: cfg.who, theme: cfg.theme, sound: cfg.sound, url: cfg.url, room: cfg.room, nu: cfg.notifyUrl, ns: cfg.notifySecret }), () => {});
      }
    } catch (e) {}
  }
  function saveLocal() { try { localStorage.setItem(DATA_KEY, JSON.stringify(S)); } catch (e) {} }

  const ALL_KEYS = ['meta', 'pts', 'streak', 'wstats', 'daily', 'mood', 'note', 'hug', 'qod', 'items', 'shopHist', 'tasks', 'rewards', 'owned', 'storeHist', 'goals', 'dreams', 'wish', 'dates', 'movies', 'expenses', 'jar', 'bets', 'moments', 'capsules', 'wheel', 'bottle', 'game', 'log'];
  const ARR_KEYS = ['items', 'shopHist', 'tasks', 'rewards', 'owned', 'storeHist', 'goals', 'dreams', 'wish', 'dates', 'movies', 'expenses', 'jar', 'bets', 'moments', 'capsules', 'log'];

  function normalizeState(raw) {
    const d = makeDef();
    if (!raw || typeof raw !== 'object') return d;
    if (!raw.meta && raw.style) d.meta.style = P[raw.style] ? raw.style : 'hearts';
    else if (raw.meta && typeof raw.meta === 'object') {
      d.meta = { ...d.meta, ...raw.meta };
      if (!P[d.meta.style]) d.meta.style = 'hearts';
      d.meta.confirmTasks = !!d.meta.confirmTasks;
      d.meta.couplePhoto = d.meta.couplePhoto || '';
      d.meta.sboxPrice = Math.max(10, Number(d.meta.sboxPrice) || BAL_SBOX);
    }
    if (raw.pts && typeof raw.pts === 'object') d.pts = { a: Math.max(0, Number(raw.pts.a) || 0), b: Math.max(0, Number(raw.pts.b) || 0) };
    if (raw.streak && typeof raw.streak === 'object') d.streak = { ...d.streak, ...raw.streak };
    if (raw.wstats && typeof raw.wstats === 'object') {
      d.wstats = { week: raw.wstats.week || weekKey(), a: { k: 0, h: 0, c: 0, t: 0, ...(raw.wstats.a || {}) }, b: { k: 0, h: 0, c: 0, t: 0, ...(raw.wstats.b || {}) } };
    }
    if (raw.daily && typeof raw.daily === 'object') {
      d.daily = { a: { ...emptyDaily(), ...(raw.daily.a || {}) }, b: { ...emptyDaily(), ...(raw.daily.b || {}) } };
    }
    if (raw.mood && typeof raw.mood === 'object') d.mood = { a: raw.mood.a || null, b: raw.mood.b || null };
    if (raw.note && typeof raw.note === 'object') d.note = { a: raw.note.a || null, b: raw.note.b || null };
    if ('hug' in raw) d.hug = raw.hug || null;
    if (raw.qod && typeof raw.qod === 'object') d.qod = { day: raw.qod.day || localDay(), a: raw.qod.a || '', b: raw.qod.b || '', rewarded: !!raw.qod.rewarded };
    ARR_KEYS.forEach((k) => { if (k in raw) d[k] = toArr(raw[k]); });
    d.tasks = d.tasks.map((t) => ({ kind: 'task', repeat: 'none', assignedTo: '', pendingBy: null, doneAt: null, ...t }));
    d.rewards = d.rewards.map((r) => ({ kind: 'reward', bg: COLORS[0], img: '', ...r }));
    d.goals = d.goals.map((g) => ({ byA: 0, byB: 0, bg: COLORS[2], ...g }));
    d.dreams = d.dreams.map((x) => {
      const target = Math.max(0, Number(x.target) || 0);
      const saved = Math.max(0, Number(x.saved) || 0);
      return {
        type: 'Желание', ...x, target, saved,
        byA: Math.max(0, Number(x.byA) || 0), byB: Math.max(0, Number(x.byB) || 0),
        done: !!x.done || (!target && Number(x.p) >= 100),
        hist: toArr(x.hist)
      };
    });
    d.wish = d.wish.map((w) => ({ owner: 'a', bookedBy: null, done: false, ...w }));
    d.dates = d.dates.map((x) => ({ repeat: true, icon: '❤️', ...x }));
    if (raw.wheel && typeof raw.wheel === 'object') {
      const dw = defWheel();
      d.wheel = { food: toArr(raw.wheel.food).length ? toArr(raw.wheel.food) : dw.food.slice(), movie: toArr(raw.wheel.movie).length ? toArr(raw.wheel.movie) : dw.movie.slice(), custom: toArr(raw.wheel.custom).length ? toArr(raw.wheel.custom) : dw.custom.slice() };
    }
    if ('bottle' in raw) { const bt = toArr(raw.bottle); if (bt.length) d.bottle = bt; }
    if (raw.game && typeof raw.game === 'object') {
      const eg = emptyGame();
      d.game = {
        rps: { ...eg.rps, ...(raw.game.rps || {}) },
        ttt: { ...eg.ttt, ...(raw.game.ttt || {}), b: Array.from({ length: 9 }, (_, i) => (raw.game.ttt && raw.game.ttt.b && raw.game.ttt.b[i]) || '') }
      };
    }
    return d;
  }

  function applyPairPayload(raw) {
    if (!raw) return false;
    try {
      const b64 = String(raw).replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '==='.slice((b64.length + 3) % 4);
      const obj = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(pad), (c) => c.charCodeAt(0))));
      if (obj.u && obj.r) {
        cfg.url = cleanUrl(obj.u); cfg.room = cleanRoom(obj.r);
        if (obj.nu) cfg.notifyUrl = cleanUrl(obj.nu);
        if (obj.ns) cfg.notifySecret = String(obj.ns);
        saveCfg();
        return true;
      }
    } catch (e) {}
    return false;
  }

  function applyPairUrl(rawUrl) {
    if (!rawUrl) return;
    let payload = '';
    try {
      const u = new URL(rawUrl);
      if (u.hash && u.hash.startsWith('#pair=')) payload = u.hash.slice(6);
      else if (u.protocol === 'duozy:' && u.hostname === 'pair') payload = u.searchParams.get('p') || u.searchParams.get('pair') || '';
    } catch (e) {
      const m = String(rawUrl).match(/#pair=([^&\s]+)/);
      if (m) payload = m[1];
    }
    if (payload && applyPairPayload(payload)) {
      toast(T('toast.paired'));
      startSync();
      safeRender();
    }
  }

  function loadInitial(done) {
    try { const p = localStorage.getItem(PTR_KEY); if (p) cfg = { ...cfg, ...JSON.parse(p) }; } catch (e) {}
    if (!cfg.url && DEF_CFG.firebaseUrl) cfg.url = cleanUrl(DEF_CFG.firebaseUrl);
    if (!cfg.room && DEF_CFG.room) cfg.room = cleanRoom(DEF_CFG.room);
    if (!cfg.notifyUrl && DEF_CFG.notifyUrl) cfg.notifyUrl = cleanUrl(DEF_CFG.notifyUrl);
    if (!cfg.notifySecret && DEF_CFG.notifySecret) cfg.notifySecret = String(DEF_CFG.notifySecret);
    if (cfg.pinHash) pinState = { mode: 'unlock', buf: '', first: '', err: '' };
    applyTheme();
    try { const raw = localStorage.getItem(DATA_KEY) || localStorage.getItem(LEGACY_KEY); if (raw) S = normalizeState(JSON.parse(raw)); } catch (e) {}

    let paired = false;
    if (location.hash && location.hash.startsWith('#pair=')) {
      paired = applyPairPayload(location.hash.slice(6));
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }

    if (inTg && tg.CloudStorage && !paired && !cfg.room) {
      let finished = false;
      const fin = () => { if (!finished) { finished = true; applyTheme(); done(paired); } };
      setTimeout(fin, 1200);
      try {
        tg.CloudStorage.getItem(PTR_KEY, (err, v) => {
          if (!err && v) {
            try {
              const o = JSON.parse(v);
              if (o.url) cfg.url = cleanUrl(o.url);
              if (o.room) cfg.room = cleanRoom(o.room);
              if (o.nu) cfg.notifyUrl = cleanUrl(o.nu);
              if (o.ns) cfg.notifySecret = String(o.ns);
              if (o.who === 'a' || o.who === 'b') cfg.who = o.who;
              if (o.theme && THEMES[o.theme]) cfg.theme = o.theme;
              if (typeof o.sound === 'boolean') cfg.sound = o.sound;
              localStorage.setItem(PTR_KEY, JSON.stringify(cfg));
            } catch (e) {}
          }
          fin();
        });
        return;
      } catch (e) {}
    }
    done(paired);
  }

  function autoCaptureTgId() {
    if (!inTg || !tg.initDataUnsafe || !tg.initDataUnsafe.user || !tg.initDataUnsafe.user.id) return;
    const id = String(tg.initDataUnsafe.user.id), key = cfg.who === 'b' ? 'chatB' : 'chatA';
    if (S.meta[key] !== id) { S.meta[key] = id; markDirty(['meta']); }
  }

  function checkHugIncoming(h) {
    if (!h || !h.id || h.by === cfg.who) return;
    let last = '';
    try { last = localStorage.getItem(HUG_KEY) || ''; } catch (e) {}
    if (String(h.id) === last) return;
    try { localStorage.setItem(HUG_KEY, String(h.id)); } catch (e) {}
    if (Date.now() - (h.at || 0) < 3600000) {
      FX.hearts(18); sfx('hug'); toast(T('toast.hugFrom', { name: pName(h.by) }));
    }
  }

  function checkRecurring() {
    const td = localDay(), wk = weekKey(), now = Date.now();
    let tasksChanged = false, metaChanged = false, wsChanged = false, qodChanged = false;
    // Автоудаление одноразовых выполненных через 24 часа
    const before = S.tasks.length;
    S.tasks = S.tasks.filter((t) => !(t.by && (t.repeat === 'none' || !t.repeat) && t.doneAt && (now - t.doneAt >= 86400000)));
    if (S.tasks.length !== before) tasksChanged = true;

    if (S.meta.lastDaily !== td) {
      S.tasks.forEach((t) => { if (t.repeat === 'daily' && (t.by || t.pendingBy)) { t.by = null; t.pendingBy = null; t.doneAt = null; tasksChanged = true; } });
      S.meta.lastDaily = td; metaChanged = true;
    }
    if (S.meta.lastWeekly !== wk) {
      S.tasks.forEach((t) => { if (t.repeat === 'weekly' && (t.by || t.pendingBy)) { t.by = null; t.pendingBy = null; t.doneAt = null; tasksChanged = true; } });
      S.meta.lastWeekly = wk; metaChanged = true;
    }
    if (S.wstats.week !== wk) {
      S.wstats = { week: wk, a: { k: 0, h: 0, c: 0, t: 0 }, b: { k: 0, h: 0, c: 0, t: 0 } };
      wsChanged = true;
    }
    if (S.qod.day !== td) {
      S.qod = { day: td, a: '', b: '', rewarded: false };
      qodChanged = true;
    }
    const dirty = [];
    if (tasksChanged) dirty.push('tasks');
    if (metaChanged) dirty.push('meta');
    if (wsChanged) dirty.push('wstats');
    if (qodChanged) dirty.push('qod');
    if (dirty.length) markDirty(dirty);
  }

  function recordWeeklyStat(w, cat, delta) {
    if (S.wstats.week !== weekKey()) S.wstats = { week: weekKey(), a: { k: 0, h: 0, c: 0, t: 0 }, b: { k: 0, h: 0, c: 0, t: 0 } };
    const st = S.wstats[w];
    st.t = Math.max(0, (st.t || 0) + delta);
    if (cat === 'Кухня') st.k = Math.max(0, (st.k || 0) + delta);
    else if (cat === 'Дом') st.h = Math.max(0, (st.h || 0) + delta);
    else if (cat === 'Забота') st.c = Math.max(0, (st.c || 0) + delta);
  }

  function getTitleKey(w) {
    const st = S.wstats[w] || { k: 0, h: 0, c: 0, t: 0 };
    const ost = S.wstats[other(w)] || { t: 0 };
    const bestCat = [['chef', st.k], ['cozy', st.h], ['care', st.c]].sort((a, b) => b[1] - a[1])[0];
    if (bestCat[1] >= 3) return 'title.' + bestCat[0];
    if (st.t >= 5 && st.t >= ost.t) return 'title.champ';
    return '';
  }

  function activeStreak() {
    const td = localDay(), yd = yesterdayDay();
    return (S.streak.lastBoth === td || S.streak.lastBoth === yd) ? (Number(S.streak.count) || 0) : 0;
  }

  function recordStreak(w) {
    const td = localDay(), yd = yesterdayDay(), k = w === 'b' ? 'daysB' : 'daysA';
    if (S.streak[k] === td) return [];
    S.streak[k] = td;
    const dirty = ['streak'];
    if (S.streak.daysA === td && S.streak.daysB === td && S.streak.lastBoth !== td) {
      S.streak.count = S.streak.lastBoth === yd ? (S.streak.count || 0) + 1 : 1;
      S.streak.lastBoth = td;
      S.streak.best = Math.max(S.streak.best || 0, S.streak.count);
      if (S.streak.count % 7 === 0) {
        S.pts.a += 25; S.pts.b += 25;
        dirty.push('pts/a', 'pts/b', 'log');
        addLog('streakBonus', { n: S.streak.count }, w);
        FX.confetti(); sfx('win');
        toast(T('toast.streakBonus', { n: S.streak.count }));
        notify('both', T('log.streakBonus', { n: S.streak.count, g: cur().g }));
      } else { addLog('streak', { n: S.streak.count }, w); dirty.push('log'); }
    }
    return dirty;
  }

  function nextLoginDay(w) {
    const d = S.daily[w] || emptyDaily(), td = localDay(), yd = yesterdayDay();
    if (d.lastClaim === td) return { claimed: true, day: d.loginStreak || 1 };
    if (d.lastClaim === yd) return { claimed: false, day: (d.loginStreak % 7) + 1 };
    return { claimed: false, day: 1 };
  }

  function getGamePtsToday(w) {
    const d = S.daily[w] || emptyDaily();
    return d.gameDay === localDay() ? (Number(d.gamePts) || 0) : 0;
  }

  function awardGamePts(w, gameName) {
    const td = localDay();
    if (S.daily[w].gameDay !== td) { S.daily[w].gameDay = td; S.daily[w].gamePts = 0; }
    const left = Math.max(0, GAME_CAP - S.daily[w].gamePts);
    const give = Math.min(GAME_WIN_PTS, left);
    if (give > 0) {
      S.pts[w] += give; S.daily[w].gamePts += give;
      addLog('game', { w, title: gameName }, w);
      FX.confetti(); sfx('win');
      toast(T('toast.gameWin', { name: pName(w), n: give, g: cur().g }));
      return ['pts/' + w, 'daily/' + w, 'log'];
    }
    sfx('win'); toast(T('toast.gameCap'));
    return [];
  }

  function todayQuestion() {
    const list = PACK.QUESTIONS[lang] || PACK.QUESTIONS.ru;
    const idx = Math.floor(Date.now() / 86400000) % list.length;
    return list[idx];
  }

  // ---------- Firebase RTDB REST + SSE ----------
  const isPending = (k) => sync.dirty.has(k) || sync.inFlight.has(k);
  function markDirty(keys) {
    saveLocal(); if (!hasSync()) return;
    keys.forEach((k) => sync.dirty.add(k));
    if (!navigator.onLine) { setSyncState('busy', 'offline'); return; }
    clearTimeout(sync.timer); sync.timer = setTimeout(flushSync, 260);
  }
  function buildPatch(keys) {
    const out = {};
    keys.forEach((k) => {
      if (k.includes('/')) { const [a, b] = k.split('/'); out[k] = S[a] ? S[a][b] : null; }
      else out[k] = S[k];
    });
    out._ts = Date.now(); return out;
  }
  async function flushSync() {
    if (!hasSync() || sync.flushing || sync.dirty.size === 0) return;
    if (!navigator.onLine) { setSyncState('busy', 'offline'); return; }
    sync.flushing = true;
    const batch = Array.from(sync.dirty);
    batch.forEach((k) => { sync.dirty.delete(k); sync.inFlight.add(k); });
    setSyncState('busy', 'saving');
    try {
      const res = await fetch(roomUrl() + '.json', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildPatch(batch)) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setSyncState('ok', 'ok');
    } catch (e) {
      batch.forEach((k) => sync.dirty.add(k));
      setSyncState(navigator.onLine ? 'err' : 'busy', navigator.onLine ? 'netErr' : 'offline');
    } finally {
      batch.forEach((k) => sync.inFlight.delete(k));
      sync.flushing = false;
      if (sync.dirty.size > 0 && navigator.onLine && sync.state !== 'err') sync.timer = setTimeout(flushSync, 500);
    }
  }
  const SUB_KEYS = ['pts', 'daily', 'mood', 'note'];
  function applyRemoteRoot(data, allowInit) {
    if (data === null || typeof data !== 'object' || !data.meta) {
      if (allowInit) { ALL_KEYS.forEach((k) => sync.dirty.add(k)); flushSync(); }
      return;
    }
    const merged = { ...data };
    ARR_KEYS.forEach((k) => { if (!(k in merged)) merged[k] = []; });
    const d = normalizeState(merged);
    ['meta', 'streak', 'wstats', 'hug', 'qod', 'wheel', 'bottle', 'game'].forEach((k) => { if (!isPending(k)) S[k] = d[k]; });
    SUB_KEYS.forEach((k) => ['a', 'b'].forEach((w) => { if (!isPending(k) && !isPending(`${k}/${w}`)) S[k][w] = d[k][w]; }));
    ARR_KEYS.forEach((k) => { if (!isPending(k)) S[k] = d[k]; });
    saveLocal(); checkHugIncoming(S.hug); checkRecurring(); safeRender();
  }
  function applyRemotePath(path, data) {
    if (path === '/') return applyRemoteRoot(data, true);
    const parts = path.replace(/^\/+/, '').split('/'), k = parts[0], sub = parts[1];
    if (k === '_ts') return;
    if (SUB_KEYS.includes(k)) {
      const normSub = (v) => k === 'pts' ? Math.max(0, Number(v) || 0) : k === 'daily' ? { ...emptyDaily(), ...(v || {}) } : (v || null);
      if (sub === 'a' || sub === 'b') { if (!isPending(k) && !isPending(`${k}/${sub}`)) S[k][sub] = normSub(data); }
      else if (data && typeof data === 'object') ['a', 'b'].forEach((w) => { if (w in data && !isPending(k) && !isPending(`${k}/${w}`)) S[k][w] = normSub(data[w]); });
    } else if (['meta', 'streak', 'wstats', 'hug', 'qod', 'wheel', 'bottle', 'game'].includes(k) && !isPending(k)) {
      S[k] = normalizeState({ [k]: data })[k];
      if (k === 'hug') checkHugIncoming(S.hug);
    } else if (ARR_KEYS.includes(k) && !isPending(k)) {
      S[k] = normalizeState({ [k]: data ?? [] })[k];
    }
    saveLocal(); safeRender();
  }
  async function pullSync(manual = false) {
    if (!hasSync()) { setSyncState('off', 'local'); return; }
    if (!navigator.onLine) { setSyncState('busy', 'offline'); return; }
    if (manual) setSyncState('busy', 'updating');
    try {
      const res = await fetch(roomUrl() + '.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      applyRemoteRoot(await res.json(), true);
      if (sync.dirty.size === 0 && sync.inFlight.size === 0) setSyncState('ok', 'ok');
      if (manual) toast(T('toast.synced'));
    } catch (e) { setSyncState('err', 'netErr'); if (manual) toast(T('toast.noConnect')); }
  }
  function stopSync() {
    if (sync.es) { try { sync.es.close(); } catch (e) {} sync.es = null; }
    if (sync.poll) { clearInterval(sync.poll); sync.poll = null; }
    if (sync.retryTimer) { clearTimeout(sync.retryTimer); sync.retryTimer = null; }
  }
  function startSync() {
    stopSync(); if (!hasSync()) { setSyncState('off', 'local'); return; }
    setSyncState('busy', 'connecting');
    pullSync(false).then(() => { autoCaptureTgId(); flushSync(); });
    if (typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource(roomUrl() + '.json'); sync.es = es;
        es.addEventListener('open', () => { sync.retry = 4000; if (sync.dirty.size === 0) setSyncState('ok', 'ok'); });
        es.addEventListener('put', (ev) => { try { const m = JSON.parse(ev.data); applyRemotePath(m.path, m.data); } catch (e) {} });
        es.addEventListener('patch', (ev) => {
          try {
            const m = JSON.parse(ev.data);
            if (m.path === '/' && m.data && typeof m.data === 'object') Object.entries(m.data).forEach(([k, v]) => applyRemotePath('/' + k, v));
            else applyRemotePath(m.path, m.data);
          } catch (e) {}
        });
        es.onerror = () => {
          try { es.close(); } catch (e) {} sync.es = null; if (!hasSync()) return;
          setSyncState('busy', navigator.onLine ? 'reconnecting' : 'offline');
          clearTimeout(sync.retryTimer);
          sync.retryTimer = setTimeout(() => { if (hasSync() && !sync.es && !document.hidden) startSync(); }, sync.retry);
          sync.retry = Math.min(30000, sync.retry * 1.8);
        };
      } catch (e) {}
    }
    sync.poll = setInterval(() => {
      if (document.hidden || !navigator.onLine || !hasSync()) return;
      if (!sync.es || sync.es.readyState !== 1) pullSync(false);
      if (sync.dirty.size > 0) flushSync();
    }, 15000);
  }
  window.addEventListener('online', () => { if (hasSync()) { startSync(); flushSync(); } });
  window.addEventListener('offline', () => { if (hasSync()) setSyncState('busy', 'offline'); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (cfg.pinHash && hiddenAt && Date.now() - hiddenAt > 120000) { pinState = { mode: 'unlock', buf: '', first: '', err: '' }; renderPin(); }
    checkRecurring();
    if (hasSync()) { pullSync(false); flushSync(); if (!sync.es || sync.es.readyState !== 1) startSync(); }
  });

  // ---------- иконки ----------
  const ICON = {
    home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
    fun: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    shop: '<path d="M5 8h14l-1.2 11H6.2z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    tasks: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    store: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/>',
    plans: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.4 1.12H21a2 2 0 1 1 0 4h-.09c-.63.1-1.14.52-1.51 1.12z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    chevR: '<path d="M9 6l6 6-6 6"/>',
    chevL: '<path d="M15 6l-6 6 6 6"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    back: '<path d="M21 6H9l-6 6 6 6h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2z"/><path d="M12 9l6 6M18 9l-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    kitchen: '<path d="M4 3v7a2 2 0 0 0 4 0V3M6 10v11M14 3v18M14 3c3 0 5 2.5 5 6s-2 5-5 5"/>',
    house: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
    care: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    flame: '<path d="M12 2c2.5 3.2 6 6.2 6 10.5a6 6 0 0 1-12 0c0-2.1.8-4 2.1-5.5.4 1.6 1.5 2.3 2.4 2.3C10.5 6.8 11 4.2 12 2z"/>',
    note: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    games: '<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M7.5 12h3M9 10.5v3M15.5 11h.01M17.5 13h.01"/>',
    wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M12 14.5V21M4.2 7.5l5.6 3.2M14.2 13.3l5.6 3.2M19.8 7.5l-5.6 3.2M9.8 13.3l-5.6 3.2"/>',
    jar: '<path d="M8 4h8M7 7h10a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9a2 2 0 0 1 2-2z"/><path d="M12 11v6M9.5 13.5h5"/>',
    bets: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v5M8 20h8"/>',
    moments: '<path d="M4 8h3l2-2.5h6L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><circle cx="12" cy="13.5" r="3.5"/>',
    capsules: '<path d="M6 3h12M6 21h12M7 3v3.5a5 5 0 0 0 5 5 5 5 0 0 0 5-5V3M7 21v-3.5a5 5 0 0 1 5-5 5 5 0 0 1 5 5V21"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
  };
  const svg = (p, s = 20, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const stripEm = (s) => String(s || '').replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D]+\s*/u, '');
  const TAB_KEYS = ['home', 'fun', 'tasks', 'plans', 'store'];
  const avHtml = (w, v) => { const x = v !== undefined ? v : (w === 'b' ? S.meta.avB : S.meta.avA); return isImgData(x) ? `<img src="${x}" alt="">` : esc(x || pName(w)[0] || '?'); };
  const avBg = (w) => w === 'b' ? 'linear-gradient(140deg,#B9A1FA,#8C69E6)' : 'linear-gradient(140deg,#F5B4CA,#E27EA2)';
  const REW_COVERS = {
    sushi: './media/rew-sushi.webp',
    cinema: './media/rew-cinema.webp',
    dinner: './media/rew-dinner.webp',
    cozy: './media/rew-cozy.webp'
  };
  const rewardCover = (r) => {
    if (r && isImgData(r.img)) return r.img;
    if (r && r.img && REW_COVERS[r.img]) return REW_COVERS[r.img];
    const t = String((r && r.title) || '').toLowerCase();
    if (/суши|sushi|ролл|роллы|roll/.test(t)) return REW_COVERS.sushi;
    if (/кино|фильм|movie|cinema|попкорн|popcorn/.test(t)) return REW_COVERS.cinema;
    if (/ужин|вечер|паста|рестор|dinner|pasta|restaurant/.test(t)) return REW_COVERS.dinner;
    if (r && r.id === 1) return REW_COVERS.sushi;
    if (r && r.id === 2) return REW_COVERS.cinema;
    if (r && r.id === 3) return REW_COVERS.dinner;
    return REW_COVERS.cozy;
  };
  const taskEmoji = (t) => {
    if (!t) return '✨';
    if (t.kind === 'penalty') return '⚡';
    const s = String(t.title || '').toLowerCase();
    if (/убор|прибр|пылес|clean|tidy|поряд/.test(s)) return '✨';
    if (/ужин|готов|еду|завтр|cook|dinner|meal|breakfast|посуд|dish/.test(s)) return '🍲';
    if (/собак|гул|прогул|walk|dog|pet|кот|cat/.test(s)) return '🐾';
    if (/покуп|магаз|shop|groc/.test(s)) return '🛍️';
    if (/массаж|обн|любов|забот|date|свидан|weekend|trip|путеш|love/.test(s)) return '💗';
    if (t.cat === 'Кухня') return '🍳';
    if (t.cat === 'Забота') return '💗';
    return '🏡';
  };
  const togetherText = () => {
    if (!S.meta.startDate) return '';
    const start = new Date(S.meta.startDate + 'T00:00:00');
    if (isNaN(start)) return '';
    const days = Math.max(0, Math.floor((Date.now() - start) / 86400000));
    if (days >= 365) return T('home.togetherY', { n: Math.floor(days / 365) });
    if (days >= 60) return T('home.togetherM', { n: Math.floor(days / 30) });
    return T('home.together', { n: days });
  };
  const funNeedsDot = () => {
    const w = cfg.who, ow = other(w), td = localDay();
    const n = S.note[ow];
    return !!(n && n.text && !n.read) || ((S.daily[w] && S.daily[w].lastChest) !== td) || !S.qod[w];
  };

  // ---------- PIN экран ----------
  function renderPin() {
    const el = document.getElementById('pinLock');
    if (!pinState.mode) { el.innerHTML = ''; return; }
    const ttl = pinState.mode === 'new' ? T('pin.new') : pinState.mode === 'confirm' ? T('pin.confirm') : T('pin.enter');
    el.innerHTML = `<div class="pin-ov">
      <div class="pin-ic">${svg(ICON.lock, 26)}</div>
      <h2>${esc(ttl)}</h2>
      <div class="pin-dots">${[0, 1, 2, 3].map((i) => `<i class="${i < pinState.buf.length ? 'on' : ''}"></i>`).join('')}</div>
      <div style="min-height:18px;font-size:13px;font-weight:600;color:var(--danger)">${esc(pinState.err)}</div>
      <div class="pin-pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-a="pinKey" data-v="${d}">${d}</button>`).join('')}
        <button data-a="pinCancel" style="font-size:13px;color:var(--muted)">${pinState.mode === 'unlock' ? '' : T('cancel')}</button>
        <button data-a="pinKey" data-v="0">0</button>
        <button data-a="pinBack" aria-label="${esc(T('del'))}">${svg(ICON.back, 22)}</button>
      </div>
    </div>`;
  }

  // ---------- экраны ----------
  function header() {
    const nA = pName('a'), nB = pName('b');
    const tog = togetherText();
    const avNode = isImgData(S.meta.couplePhoto)
      ? `<button class="couple-av" data-a="toggleWho" aria-label="${esc(T('head.iam', { name: pName(cfg.who) }))}"><img src="${S.meta.couplePhoto}" alt=""></button>`
      : `<div style="display:flex;flex:none">
          <button class="av ${cfg.who === 'a' ? 'on' : ''}" data-a="who" data-v="a" aria-label="${esc(T('head.iam', { name: nA }))}" style="background:${avBg('a')}">${avHtml('a')}</button>
          <button class="av ${cfg.who === 'b' ? 'on' : ''}" data-a="who" data-v="b" aria-label="${esc(T('head.iam', { name: nB }))}" style="background:${avBg('b')};margin-left:-12px">${avHtml('b')}</button>
        </div>`;
    return `<div class="head">
      <div class="head-l">
        ${avNode}
        <div style="min-width:0;flex:1">
          <button class="head-name-btn" data-a="toggleWho"><span style="overflow:hidden;text-overflow:ellipsis">${esc(nA)} &amp; ${esc(nB)}</span>${svg(ICON.chev, 15)}</button>
          <div class="head-sub">
            <button class="sbtn" data-a="openSettings"><span class="dot ${sync.state}"></span>${tog ? `<span style="overflow:hidden;text-overflow:ellipsis">${esc(tog)} 💗</span>` : `<span>${esc(pName(cfg.who))}</span><span class="sep" aria-hidden="true"></span><span style="overflow:hidden;text-overflow:ellipsis">${esc(T('sync.' + sync.msg))}</span>`}</button>
          </div>
        </div>
      </div>
      <div class="head-r">
        <button class="bal" data-a="tab" data-v="store">${pt()}<span>${S.pts[cfg.who]}</span>${isBoosted(cfg.who) ? `<span class="boost">x2</span>` : ''}</button>
        <button class="gear" data-a="openSettings" aria-label="${esc(T('set.title'))}">${svg(ICON.gear, 19)}</button>
      </div>
    </div>`;
  }

  function installBanner() {
    if (cfg.hideInstall || isStandalone) return '';
    if (inTg && tg && tg.addToHomeScreen) return `<div class="banner"><div class="bt">${T('banner.tg')}</div><button class="ba" data-a="install">${T('banner.tgBtn')}</button><button class="bx" data-a="hideInstall" aria-label="${esc(T('cancel'))}">${svg(ICON.x, 16)}</button></div>`;
    if (!inTg && installEvt) return `<div class="banner"><div class="bt">${T('banner.pwa')}</div><button class="ba" data-a="install">${T('banner.pwaBtn')}</button><button class="bx" data-a="hideInstall" aria-label="${esc(T('cancel'))}">${svg(ICON.x, 16)}</button></div>`;
    if (!inTg && isIOS) return `<div class="banner"><div class="bt">${T('banner.ios')}</div><button class="bx" data-a="hideInstall" aria-label="${esc(T('cancel'))}">${svg(ICON.x, 16)}</button></div>`;
    return '';
  }

  function nearestDateHtml() {
    const up = S.dates.map((d) => ({ ...d, diff: daysUntil(d.date, d.repeat) })).filter((d) => d.diff !== null && d.diff >= 0).sort((a, b) => a.diff - b.diff)[0];
    if (!up) return '';
    const when = up.diff === 0 ? T('days.todayLow') : up.diff === 1 ? T('days.tomorrowLow') : T('days.in', { n: up.diff });
    return `<button class="datepill" data-a="goDates">${esc(up.icon || '❤️')} ${esc(up.title)} — ${esc(when)}</button>`;
  }

  function home() {
    const w = cfg.who, ow = other(w), boosted = isBoosted(w);
    const nonPen = S.tasks.filter((t) => t.kind !== 'penalty');
    const doneTasks = nonPen.filter((t) => !!t.by);
    const openList = nonPen.filter((t) => !t.by);
    const pendCount = S.tasks.filter((t) => t.pendingBy && t.pendingBy !== w).length;
    const n = S.note[ow];
    const hasUnread = !!(n && n.text && !n.read);

    // Focus task: assigned to me first, then daily, then first open
    const focus = openList.find((t) => t.assignedTo === w)
      || openList.find((t) => t.repeat === 'daily')
      || openList[0]
      || null;
    const totalCount = Math.max(1, nonPen.length);
    const progPct = Math.min(100, Math.round(100 * doneTasks.length / totalCount));

    // Next reward computation
    const rewards = S.rewards.filter((r) => (r.kind || 'reward') === 'reward');
    const myPts = S.pts[w];
    const sortedRew = rewards.slice().sort((a, b) => (a.price || 0) - (b.price || 0));
    const affordable = sortedRew.filter((r) => r.price > 0 && myPts >= r.price);
    const nextTarget = sortedRew.find((r) => r.price > myPts) || sortedRew[0] || null;
    const needLeft = nextTarget ? Math.max(0, nextTarget.price - myPts) : 0;
    const chipLabel = affordable.length ? T('home.rewardReady') : T('home.nextRewardSoon');

    // Preview up to 4 tasks: 1 recently completed + up to 3 open
    const previewTasks = [
      ...doneTasks.slice(0, 1),
      ...openList.slice(0, doneTasks.length ? 3 : 4)
    ];

    const heartOutline = '<svg class="hero-heart" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 23.5s-8.5-5.2-8.5-11.2a5 5 0 0 1 8.5-3.4 5 5 0 0 1 8.5 3.4c0 6-8.5 11.2-8.5 11.2z"/></svg>';

    return `<div class="col">
      ${installBanner()}
      ${pendCount ? `<button class="banner warn" data-a="tab" data-v="tasks"><div class="bt">${esc(T('home.pend', { name: pName(ow), n: pendCount }))}</div>${svg(ICON.chevR, 16)}</button>` : ''}
      ${hasUnread ? `<button class="banner" data-a="tab" data-v="fun"><div class="bt">${esc(stripEm(T('home.noteFrom', { name: pName(ow) })))}</div>${svg(ICON.chevR, 16)}</button>` : ''}

      <div class="hero-wrap">
        <div class="hero-l">
          <h1 class="hero-title"><span>${esc(T('home.heroTitle'))}</span>${heartOutline}</h1>
          <div class="hero-sub">${esc(T('home.heroSub'))}</div>
          <div class="hero-chips">
            <button class="hchip green" data-a="tab" data-v="tasks"><span class="hdot" aria-hidden="true"></span>${esc(T('home.activeTasks', { n: openList.length }))}</button>
            <button class="hchip gold" data-a="tab" data-v="store"><span aria-hidden="true">🏆</span>${esc(chipLabel)}</button>
          </div>
        </div>
        <img class="hero-art" src="./media/hero-hearts.webp" alt="" width="104" height="104">
      </div>

      ${focus ? `<div class="focus-card">
        <div class="focus-top">
          <button class="fchk ${focus.pendingBy ? 'done' : ''}" data-a="task" data-id="${focus.id}" aria-label="${esc(focus.title)}">${focus.pendingBy ? svg(ICON.clock, 15) : ''}</button>
          <div class="focus-meta" data-a="editTask" data-id="${focus.id}">
            <div class="focus-title">${esc(focus.title)}</div>
            <div class="focus-sub">${esc(tx('cat.', focus.cat))}${focus.repeat === 'daily' ? ' · ' + esc(T('tasks.repDay')) : focus.repeat === 'weekly' ? ' · ' + esc(T('tasks.repWeek')) : ''} ${taskEmoji(focus)}</div>
          </div>
          <span class="pts-pill">+${boosted ? focus.reward * 2 : focus.reward} ${pt()}</span>
        </div>
        <div class="focus-prog">
          <div class="focus-bar"><div class="focus-fill" style="width:${progPct}%"></div></div>
          <span class="focus-count">${doneTasks.length} / ${nonPen.length}</span>
        </div>
        <button class="focus-cta" data-a="task" data-id="${focus.id}">${svg(ICON.check, 18)}<span>${esc(T('home.markDone'))}</span></button>
      </div>` : `<div class="focus-card">
        <div class="focus-title">${esc(T('home.allDoneTitle'))}</div>
        <div class="focus-sub">${esc(T('home.allDoneSub'))}</div>
        <div class="focus-prog">
          <div class="focus-bar"><div class="focus-fill" style="width:100%"></div></div>
          <span class="focus-count">${doneTasks.length} / ${nonPen.length}</span>
        </div>
        <button class="focus-cta" data-a="openAddTask"><span>${esc(T('home.newTask'))}</span></button>
      </div>`}

      <button class="pts-card" data-a="tab" data-v="store">
        <div>
          <div class="pts-lbl">${pt()} ${esc(T('home.ourPoints'))}</div>
          <div class="pts-num-row">
            <span class="pts-big acc">${myPts}</span>
            <span class="pts-trend">${esc(pName(ow))}: ${S.pts[ow]}</span>
          </div>
        </div>
        <div class="pts-div" aria-hidden="true"></div>
        <div>
          <div class="pts-lbl"><span aria-hidden="true">🏆</span>${esc(T('home.nextReward'))}</div>
          <div class="pts-num-row">
            <span class="pts-big">${nextTarget ? (needLeft > 0 ? needLeft : nextTarget.price) : '—'}</span>
            ${nextTarget ? `<span style="font-size:16px">${pt()}</span>` : ''}
          </div>
        </div>
        <img class="pts-gift" src="./media/gift-3d.webp" alt="" width="82" height="82">
      </button>

      <div>
        <div class="sec-head">
          <h3>${esc(T('home.quickActions'))}</h3>
          <button class="seeall" data-a="tab" data-v="fun">${esc(T('home.seeAll'))} ${svg(ICON.arrowR, 14)}</button>
        </div>
        <div class="qa-grid">
          <button class="qa-tile pink" data-a="tab" data-v="shop"><img src="./media/act-shop.webp" alt="" width="46" height="46"><span>${esc(T('home.qaShop'))}</span></button>
          <button class="qa-tile mint" data-a="tab" data-v="tasks"><img src="./media/act-tasks.webp" alt="" width="46" height="46"><span>${esc(T('home.qaTasks'))}</span></button>
          <button class="qa-tile lav" data-a="goGoals"><img src="./media/act-goals.webp" alt="" width="46" height="46"><span>${esc(T('home.qaGoals'))}</span></button>
          <button class="qa-tile peach" data-a="goRewards"><img src="./media/act-rewards.webp" alt="" width="46" height="46"><span>${esc(T('home.qaRewards'))}</span></button>
        </div>
      </div>

      ${previewTasks.length ? `<div>
        <div class="sec-head">
          <h3>${esc(T('home.ourTasks'))}</h3>
          <button class="seeall" data-a="tab" data-v="tasks">${esc(T('home.seeAll'))} ${svg(ICON.arrowR, 14)}</button>
        </div>
        <div class="home-tasks">
          ${previewTasks.map((t) => {
            const isDone = !!t.by;
            const rew = (!isDone && boosted) ? t.reward * 2 : t.reward;
            return `<div class="htask ${isDone ? 'done' : ''}">
              <button class="ht-chk ${isDone ? 'done' : ''}" data-a="task" data-id="${t.id}" aria-label="${esc(t.title)}">${isDone ? svg(ICON.check, 14) : t.pendingBy ? svg(ICON.clock, 13) : ''}</button>
              <span class="ht-em" aria-hidden="true">${taskEmoji(t)}</span>
              <button class="ht-title" data-a="editTask" data-id="${t.id}">${esc(t.title)}</button>
              <span class="pts-pill ${isDone ? 'green' : ''}">+${rew} ${pt()}</span>
            </div>`;
          }).join('')}
        </div>
      </div>` : ''}

      ${rewards.length ? `<div>
        <div class="sec-head">
          <h3>${esc(T('home.rewardsSec'))}</h3>
          <button class="seeall" data-a="goRewards">${esc(T('home.seeAll'))} ${svg(ICON.arrowR, 14)}</button>
        </div>
        <div class="rew-scroll">
          ${rewards.slice(0, 6).map((r) => `<button class="rew-card" data-a="goRewards">
            <div class="rew-img-wrap">
              <img src="${rewardCover(r)}" alt="" loading="lazy">
              <span class="rew-badge">${pt()} ${r.price}</span>
            </div>
            <div class="rew-body">
              <div class="rew-title">${esc(rTitle(r))}</div>
              <div class="rew-sub">${esc(T('home.spendPts', { n: r.price }))}</div>
            </div>
          </button>`).join('')}
        </div>
      </div>` : ''}
    </div>`;
  }

  function fun() {
    const w = cfg.who, ow = other(w), td = localDay();
    const done = S.tasks.filter((t) => t.by && t.kind !== 'penalty').length;
    const openTasks = S.tasks.filter((t) => !t.by && t.kind !== 'penalty').length;
    const st = activeStreak();
    const myMood = S.mood[w], pMood = S.mood[ow];
    const assCount = S.tasks.filter((t) => t.assignedTo === w && !t.by).length;
    const eveningRem = new Date().getHours() >= 19 && S.streak[w === 'b' ? 'daysB' : 'daysA'] !== td;
    const chestDone = (S.daily[w] && S.daily[w].lastChest) === td;
    const b7 = nextLoginDay(w);
    const n = S.note[ow];
    const myAns = S.qod[w], pAns = S.qod[ow];
    const tkA = getTitleKey('a'), tkB = getTitleKey('b');

    return `<div class="col">
      <div>
        <h1>${esc(T('fun.title'))}</h1>
        <div class="sub">${esc(T('fun.sub'))}</div>
        ${nearestDateHtml()}
      </div>

      ${assCount ? `<button class="banner" data-a="tab" data-v="tasks"><div class="bt">${esc(T('home.assigned', { n: assCount }))}</div>${svg(ICON.chevR, 16)}</button>` : ''}
      ${eveningRem ? `<div class="banner warn"><div class="bt">${T('home.remStreak')}</div></div>` : ''}

      ${n && n.text && !n.read ? `<div class="notecard">
        <div class="between"><div class="t17 ic-inline">${svg(ICON.note, 15)}${esc(stripEm(T('home.noteFrom', { name: pName(ow) })))}</div><span class="logd">${relTime(n.at)}</span></div>
        <div class="notetxt">${esc(n.text)}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn sm secb" data-a="openNote">${T('home.reply')}</button><button class="btn sm" data-a="readNote">${T('home.read')}</button></div>
      </div>` : ''}

      <div class="qcard">
        <div class="between"><div class="t17">${T('home.qTitle')}</div><span class="sub" style="font-size:12px;font-weight:700">${T('home.qBonus', { g: cur().g })}</span></div>
        <div class="qtxt">${esc(todayQuestion())}</div>
        ${myAns ? `<div class="qans"><b>${esc(pName(w))}:</b> ${esc(myAns)}</div>` : ''}
        ${myAns && pAns ? `<div class="qans"><b>${esc(pName(ow))}:</b> ${esc(pAns)}</div>`
          : myAns ? `<div class="qans locked">${esc(T('home.qWait', { name: pName(ow) }))}</div>`
          : pAns ? `<div class="qans locked">${esc(T('home.qLocked', { name: pName(ow) }))}</div>` : ''}
        ${!myAns ? `<button class="btn sm" data-a="openQod">${T('home.qAnswer')}</button>` : ''}
      </div>

      <div class="bonusbar">
        <button class="bonusbtn ${chestDone ? 'done' : 'ready'}" data-a="openChest" ${chestDone ? 'disabled' : ''}>${svg(ICON.gift, 16)}<span>${esc(stripEm(T(chestDone ? 'home.chestDone' : 'home.chest')))}</span></button>
        <button class="bonusbtn alt ${b7.claimed ? 'done' : 'ready'}" data-a="openBonus7">${svg(ICON.cal, 16)}<span>${esc(stripEm(b7.claimed ? T('home.bonus7Done') : T('home.bonus7', { n: b7.day })))}</span></button>
      </div>

      <div class="bal-card">
        <div class="bal-strip">
          <div class="bal-col">
            <div class="bal-name"><span class="dot" style="background:#E27EA2"></span>${esc(pName('a'))}</div>
            <div class="bal-val" style="color:var(--danger)">${S.pts.a} ${pt()}</div>
            ${tkA ? `<span class="title-bdg">${T(tkA)}</span>` : ''}
          </div>
          <div class="bal-div" aria-hidden="true"></div>
          <div class="bal-col r">
            <div class="bal-name">${esc(pName('b'))}<span class="dot" style="background:#8C69E6"></span></div>
            <div class="bal-val" style="color:var(--accent)">${S.pts.b} ${pt()}</div>
            ${tkB ? `<span class="title-bdg">${T(tkB)}</span>` : ''}
          </div>
        </div>
        <div class="bal-foot">
          <div class="row" style="gap:10px">
            <span class="streak">${svg(ICON.flame, 15)}${esc(T('days', { n: st }))}${S.streak.best > st ? esc(T('home.max', { n: S.streak.best })) : ''}</span>
            <span class="sdot ${S.streak.daysA === td ? 'ok' : ''}"><i>${S.streak.daysA === td ? '✓' : ''}</i>${esc(pName('a'))}</span>
            <span class="sdot ${S.streak.daysB === td ? 'ok' : ''}"><i>${S.streak.daysB === td ? '✓' : ''}</i>${esc(pName('b'))}</span>
          </div>
          <div class="sub" style="font-size:12px">${esc(T('home.done', { n: done }))}</div>
        </div>
      </div>

      <div>
        <div class="sec-head">
          <h3>${T('home.mood')}</h3>
          <div class="row" style="gap:12px">
            <button class="sbtn" style="color:var(--danger);font-weight:700" data-a="sendHug">${T('home.hugBtn')}</button>
            <button class="sbtn" style="color:var(--accent);font-weight:700" data-a="openNote">${T('home.leaveNote')}</button>
          </div>
        </div>
        <div class="moodbox">
          <button class="mooditem" data-a="openMood">
            <span class="moode">${esc(myMood ? myMood.e : '😊')}</span>
            <div style="min-width:0"><div class="moodn">${esc(T('head.you', { name: pName(w) }))}</div><div class="moodt">${esc(myMood ? myMood.t : T('home.pickMood'))}</div></div>
          </button>
          <div class="mooditem">
            <span class="moode">${esc(pMood ? pMood.e : '💭')}</span>
            <div style="min-width:0"><div class="moodn">${esc(pName(ow))}</div><div class="moodt">${esc(pMood ? pMood.t : T('home.quiet'))}</div></div>
          </div>
        </div>
      </div>

      <div class="grid3">
        <button class="tile" data-a="tab" data-v="shop" style="background:#FFF2D6"><b>${S.items.filter((i) => !i.done).length}</b><span>${T('home.toBuy')}</span></button>
        <button class="tile" data-a="tab" data-v="tasks" style="background:#FFE4EF"><b>${openTasks}</b><span>${T('home.tasks')}</span></button>
        <button class="tile" data-a="goGoals" style="background:#ECE4FF"><b>${S.dreams.length}</b><span>${T('home.dreams')}</span></button>
      </div>

      <div>
        <div class="sec-head"><h3>${T('home.hub')}</h3></div>
        <div class="hubgrid">
          <button class="hubbtn" data-a="openGames"><span class="hub-ic">${svg(ICON.games, 21)}</span>${T('hub.games')}</button>
          <button class="hubbtn" data-a="openWheel"><span class="hub-ic">${svg(ICON.wheel, 21)}</span>${T('hub.wheel')}</button>
          <button class="hubbtn" data-a="openJar"><span class="hub-ic">${svg(ICON.jar, 21)}</span>${T('hub.jar')}</button>
          <button class="hubbtn" data-a="openBets"><span class="hub-ic">${svg(ICON.bets, 21)}</span>${T('hub.bets')}</button>
          <button class="hubbtn" data-a="openMoments"><span class="hub-ic">${svg(ICON.moments, 21)}</span>${T('hub.moments')}</button>
          <button class="hubbtn" data-a="openCapsules"><span class="hub-ic">${svg(ICON.capsules, 21)}</span>${T('hub.capsules')}</button>
        </div>
      </div>

      ${S.log.length ? `<div><div class="sec-head"><h3>${T('home.recent')}</h3></div><div class="list-card">
        ${S.log.slice(0, 5).map((l) => `<div class="logrow"><span class="logdot" style="background:${l.who === 'a' ? '#E27EA2' : '#8C69E6'}"></span><span class="logt">${esc(logText(l))}</span><span class="logd">${relTime(l.at)}</span></div>`).join('')}
      </div></div>` : ''}
    </div>`;
  }

  function shop() {
    const bg = ['#FBEAB2', '#FAD6DF', '#E1D2FA', '#D1EFE1', '#FBDCC0'], rot = [-1.6, 1.4, -.9, 1.5, -1.2, 1];
    return `<div class="col">
      <div>
        <button class="backpill" data-a="tab" data-v="home">${svg(ICON.chevL, 14)}<span>${esc(T('home.backHome'))}</span></button>
        <h1>${T('shop.title')}</h1><div class="sub">${T('shop.sub')}</div>
      </div>
      <div class="row"><label class="sr" for="ni">${T('shop.what')}</label>
        <input class="inp" id="ni" data-d="item" value="${esc(draft.item)}" placeholder="${esc(T('shop.ph'))}" enterkeyhint="done">
        <button class="plus" data-a="addItem" aria-label="${esc(T('shop.add'))}">+</button></div>
      <div class="grid2" style="gap:12px;padding:6px 2px">
        ${S.items.map((it, i) => `<div class="sticker ${it.done ? 'done' : ''}" style="background:${bg[i % 5]};transform:rotate(${rot[i % 6]}deg)">
          <div class="sacts">
            <button class="x" data-a="editItem" data-id="${it.id}" aria-label="${esc(T('edit'))}">${svg(ICON.edit, 14)}</button>
            <button class="x" data-a="delItem" data-id="${it.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 15)}</button>
          </div>
          <button class="txt" data-a="toggleItem" data-id="${it.id}">${esc(it.text)}</button>
        </div>`).join('')}
      </div>
      ${S.items.some((i) => i.done) ? `<button class="ghost" data-a="clearDone">${T('shop.clear')}</button>` : ''}
      ${S.items.length ? '' : `<div class="sub" style="text-align:center;padding:12px 0">${T('shop.empty')}</div>`}
      ${S.shopHist.length ? `<div class="card">
        <div class="between">
          <button class="sbtn t17" style="color:var(--ink)" data-a="toggleShopHist">${T('shop.hist')} (${S.shopHist.length}) <span style="display:inline-flex;transition:transform .18s;transform:${ui.showShopHist ? 'rotate(180deg)' : 'none'}">${svg(ICON.chev, 15)}</span></button>
          ${ui.showShopHist ? `<button class="sbtn" style="color:var(--danger)" data-a="clearShopHist">${T('shop.histClear')}</button>` : ''}
        </div>
        ${ui.showShopHist ? `<div style="margin-top:8px">${S.shopHist.slice(0, 20).map((h) => `<div class="histrow">
          <span><b>${esc(h.text)}</b> <span class="sub" style="font-size:12px">${fmtTsDay(h.at)}</span></span>
          <button class="btn sm secb" style="min-height:34px;padding:0 12px" data-a="readdItem" data-v="${esc(h.text)}" aria-label="${esc(T('add'))}">+</button>
        </div>`).join('')}</div>` : ''}
      </div>` : ''}
    </div>`;
  }

  const chips = (list, curv, act, prefix, dangerVal) => `<div class="chips">${list.map((l) => `<button class="chip ${curv === l ? 'on' : ''} ${l === dangerVal ? 'd' : ''}" data-a="${act}" data-v="${l}">${esc(tx(prefix, l))}</button>`).join('')}</div>`;

  function tasks() {
    const w = cfg.who, boosted = isBoosted(w);
    const rank = (t) => t.by ? 2 : t.pendingBy ? 1 : 0;
    const list = S.tasks
      .filter((t) => ui.taskCat === 'Все' || t.cat === ui.taskCat || (ui.taskCat === 'Штрафы' && t.kind === 'penalty'))
      .slice()
      .sort((a, b) => rank(a) - rank(b));
    const activeList = list.filter((t) => !t.by);
    const doneList = list.filter((t) => t.by);
    const hasDone = S.tasks.some((t) => t.by || t.pendingBy);
    const confirmNote = S.meta.confirmTasks ? T('tasks.withConfirm').replace(/^\s*·\s*/, '') : '';
    const renderRow = (t) => {
      const pen = t.kind === 'penalty', pend = !!t.pendingBy && !t.by, canApprove = pend && t.pendingBy !== w;
      const cc = CAT[t.cat] || CAT['Дом'];
      const shownRew = (!pen && !t.by && boosted) ? t.reward * 2 : t.reward;
      const hrsLeft = (t.by && (t.repeat === 'none' || !t.repeat) && t.doneAt) ? Math.max(1, Math.ceil((86400000 - (Date.now() - t.doneAt)) / 3600000)) : 0;
      const icKey = pen ? 'bolt' : (cc[2] || 'house');
      return `<div class="task ${t.by ? 'done' : ''} ${pen ? 'pen' : ''} ${pend ? 'pend' : ''}">
        <div class="cat" style="background:${pen ? '#FCDCE5' : cc[0]};color:${pen ? '#A32346' : cc[1]}">${svg(ICON[icKey] || ICON.house, 18)}</div>
        <div style="flex:1;min-width:0" data-a="editTask" data-id="${t.id}">
          <div class="tt">${esc(t.title)}</div>
          <div class="badges">
            ${t.by ? `<span class="bdg">${pen ? T('tasks.penalty') : T('tasks.done')}: ${esc(pName(t.by))}</span>` : ''}
            ${pend ? `<span class="bdg wait">${svg(ICON.clock, 12)}${esc(pName(t.pendingBy))}</span>` : ''}
            ${t.assignedTo && !t.by ? `<span class="bdg for">${esc(pName(t.assignedTo))}</span>` : ''}
            ${t.repeat === 'daily' ? `<span class="bdg">${T('tasks.repDay')}</span>` : t.repeat === 'weekly' ? `<span class="bdg">${T('tasks.repWeek')}</span>` : ''}
            ${hrsLeft ? `<span class="bdg">${T('tasks.delIn', { h: hrsLeft })}</span>` : ''}
          </div>
        </div>
        <div class="rew" style="color:${pen ? 'var(--danger)' : cur().c}">${pen ? '−' : '+'}${shownRew} ${cur().g}</div>
        ${canApprove ? `<button class="apbtn" data-a="approveTask" data-id="${t.id}">${T('tasks.okBtn')}</button>`
          : `<button class="chk" data-a="task" data-id="${t.id}" aria-label="${esc(t.title)}">${pend ? svg(ICON.clock, 16) : svg(ICON.check, 17)}</button>`}
      </div>`;
    };
    return `<div class="col">
      <div class="between">
        <div>
          <h1>${T('tasks.title')} ${boosted ? `<span class="boost">${T('boost.tag', { h: boostHours(w) })}</span>` : ''}</h1>
          ${confirmNote ? `<div class="sub">${esc(confirmNote)}</div>` : ''}
        </div>
        <button class="addpill" data-a="openAddTask">${T('new')}</button>
      </div>
      ${chips(['Все', 'Дом', 'Кухня', 'Забота', 'Штрафы'], ui.taskCat, 'taskCat', 'cat.', 'Штрафы')}
      ${activeList.length ? `<div class="list-card">${activeList.map(renderRow).join('')}</div>` : ''}
      ${!activeList.length && !doneList.length ? `<div class="sub" style="text-align:center;padding:12px 0">${T('tasks.empty')}</div>` : ''}
      ${doneList.length ? `<details class="acc done-acc" data-acc="doneTasks"><summary><span>${T('tasks.done')} (${doneList.length})</span>${svg(ICON.chev, 16, 'chev')}</summary><div class="acc-body">${doneList.map(renderRow).join('')}</div></details>` : ''}
      ${hasDone ? `<button class="ghost" data-a="resetTasks">${T('tasks.reset')}</button>` : ''}
    </div>`;
  }

  const rTitle = (r) => (r.id === 3 && Object.values(PACK.DINNER).some((d) => d.includes(r.title)))
    ? (PACK.DINNER[lang] || PACK.DINNER.ru)[cfg.who === 'a' ? 0 : 1] : r.title;

  function store() {
    const my = S.pts[cfg.who], tab = ui.storeTab;
    const activeOwned = S.owned.filter((o) => !o.used);
    const usedOwned = S.owned.filter((o) => o.used);
    let content = '';

    if (tab === 'goals') {
      content = `<div class="col" style="gap:10px">
        ${S.goals.map((g) => {
          const saved = (Number(g.byA) || 0) + (Number(g.byB) || 0), pct = Math.min(100, Math.round(100 * saved / Math.max(1, g.target))), full = saved >= g.target;
          return `<div class="pastel-card" style="background:${g.bg || COLORS[2]}">
            <div class="between" style="align-items:flex-start">
              <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:16px">${esc(g.title)}</div>
              <div style="font-size:12.5px;font-weight:500;opacity:.78;margin-top:2px">${esc(pName('a'))}: ${g.byA || 0}, ${esc(pName('b'))}: ${g.byB || 0}</div></div>
              <div class="row" style="gap:0"><button class="ibtn" data-a="editGoal" data-id="${g.id}" aria-label="${esc(T('edit'))}">${svg(ICON.edit, 15)}</button><button class="ibtn" data-a="delGoal" data-id="${g.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button></div>
            </div>
            <div class="row" style="margin:10px 0"><div class="track"><div class="fill ${full ? 'ok' : ''}" style="width:${pct}%"></div></div><div class="num" style="font-weight:700;font-size:13px;white-space:nowrap">${saved} / ${g.target} ${cur().g}</div></div>
            ${full ? `<button class="buy ok" style="width:100%" data-a="claimGoal" data-id="${g.id}">${T('goal.claim')}</button>`
              : `<div class="row" style="flex-wrap:wrap">${[10, 25, 50].map((v) => `<button class="addamt" data-a="fundQuick" data-id="${g.id}" data-v="${v}" ${my < v ? 'disabled' : ''}>+${v}</button>`).join('')}<button class="addamt" data-a="openFund" data-id="${g.id}" ${my < 1 ? 'disabled' : ''}>${T('goal.custom')}</button></div>`}
          </div>`;
        }).join('')}
        ${S.goals.length ? '' : `<div class="sub" style="text-align:center;padding:12px 0">${T('goal.empty')}</div>`}
      </div>`;
    } else if (tab === 'hist') {
      content = `<div class="list-card">${S.storeHist.length
        ? S.storeHist.map((h) => `<div class="histrow"><div><b>${esc(h.title)}</b><div class="sub" style="font-size:12px">${esc(h.by)}, ${fmtTsDay(h.at)}</div></div><b class="num" style="white-space:nowrap;color:${cur().c}">${h.price > 0 ? h.price + ' ' + cur().g : svg(ICON.gift, 16)}</b></div>`).join('')
        : `<div class="sub" style="text-align:center;padding:16px">${T('store.histEmpty')}</div>`}</div>`;
    } else {
      const isPun = tab === 'punish';
      const list = S.rewards.filter((r) => (r.kind || 'reward') === tab);
      const sbp = S.meta.sboxPrice || BAL_SBOX;
      const rewCount = S.rewards.filter((r) => (r.kind || 'reward') === 'reward').length;
      content = `
        ${!isPun ? `<div class="sbox">
          <div class="sbox-ic"><img src="./media/gift-3d.webp" alt=""></div>
          <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:15px">${T('store.sboxTitle')}</div><div class="sub" style="font-size:12.5px">${T('store.sboxSub')}</div></div>
          <button class="buy" style="padding:0 14px;flex:none" data-a="openSbox" ${(my < sbp || !rewCount) ? 'disabled' : ''}>${sbp} ${cur().g}</button>
        </div>` : `<button class="dice" data-a="openWheel">${svg(ICON.wheel, 18)}${esc(stripEm(T('store.wheel')))}</button>`}
        <div class="grid2">${list.map((r) => {
          const ok = my >= r.price, free = r.price <= 0;
          const label = isPun ? T(free ? 'store.assign' : (ok ? 'store.give' : 'store.few')) : (ok ? T('store.buy') : T('store.need', { n: r.price - my }));
          if (!isPun) {
            return `<div class="prize prize-photo">
              <div class="prize-cover">
                <img src="${rewardCover(r)}" alt="" loading="lazy">
                <span class="rew-badge">${pt()} ${r.price}</span>
                <div class="pacts"><button class="ibtn" data-a="editReward" data-id="${r.id}" aria-label="${esc(T('edit'))}">${svg(ICON.edit, 13)}</button><button class="ibtn" data-a="delReward" data-id="${r.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 14)}</button></div>
              </div>
              <div class="p-body">
                <div class="tt">${esc(rTitle(r))}</div>
                <button class="buy" data-a="buy" data-id="${r.id}" ${ok ? '' : 'disabled'}>${esc(label)}</button>
              </div>
            </div>`;
          }
          return `<div class="prize" style="background:${r.bg || COLORS[0]}">
            <div class="pacts"><button class="ibtn" data-a="editReward" data-id="${r.id}" aria-label="${esc(T('edit'))}">${svg(ICON.edit, 14)}</button><button class="ibtn" data-a="delReward" data-id="${r.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 15)}</button></div>
            <div class="tt">${esc(rTitle(r))}</div>
            <div class="price" style="color:#A32346">${free ? T('store.dare') : r.price + ' ' + cur().g}</div>
            <button class="buy d" data-a="buy" data-id="${r.id}" ${ok ? '' : 'disabled'}>${esc(label)}</button>
          </div>`;
        }).join('')}</div>
        ${list.length ? '' : `<div class="sub" style="text-align:center;padding:12px 0">${T('store.empty')}</div>`}
      `;
    }

    return `<div class="col">
      <div class="between">
        <div><h1>${T('store.title')}</h1><div class="sub">${T('store.bal')} <b class="num" style="color:var(--accent)">${my} ${pt()}</b></div></div>
        ${tab !== 'hist' ? `<button class="addpill" data-a="${tab === 'goals' ? 'openAddGoal' : 'openAddReward'}">${T('new')}</button>` : ''}
      </div>
      <div class="chips">${[['reward', 'store.rewards'], ['punish', 'store.punish'], ['goals', 'store.goals'], ['hist', 'store.hist']].map(([v, k]) =>
        `<button class="chip ${tab === v ? 'on' : ''} ${v === 'punish' ? 'd' : ''}" data-a="storeTab" data-v="${v}">${T(k)}</button>`).join('')}</div>
      ${content}
      ${activeOwned.length ? `<div class="card"><div class="t17" style="margin-bottom:9px">${T('store.active')}</div><div class="col" style="gap:9px">
        ${activeOwned.map((o) => {
          const wl = o.forWho === '__both__' ? T('both') : (o.forWho || o.by);
          return `<div class="row">
            <span style="color:${o.kind === 'punish' ? 'var(--danger)' : 'var(--accent)'};display:flex;flex:none">${svg(o.kind === 'punish' ? ICON.bolt : ICON.gift, 17)}</span>
            <div style="flex:1;font-size:14.5px;font-weight:600;line-height:1.3">${esc(o.title)}
              <div class="sub" style="font-size:12px">${esc(o.kind === 'punish' ? T('store.doer', { name: wl }) : T('store.from', { name: o.by }))}</div>
            </div>
            <button class="use" data-a="use" data-id="${o.id}">${T(o.kind === 'punish' ? 'store.doneBtn' : 'store.use')}</button>
          </div>`;
        }).join('')}</div></div>` : ''}
      ${usedOwned.length ? `<div class="card">
        <div class="between">
          <button class="sbtn t17" style="color:var(--ink)" data-a="toggleUsed">${T('store.used')} (${usedOwned.length}) <span style="display:inline-flex;transition:transform .18s;transform:${ui.showUsed ? 'rotate(180deg)' : 'none'}">${svg(ICON.chev, 15)}</span></button>
          ${ui.showUsed ? `<button class="sbtn" style="color:var(--danger)" data-a="clearUsed">${T('shop.histClear')}</button>` : ''}
        </div>
        ${ui.showUsed ? `<div class="col" style="gap:4px;margin-top:8px">${usedOwned.slice(0, 15).map((o) =>
          `<div class="usedrow">${svg(ICON.check, 14)}<span style="flex:1"><s>${esc(o.title)}</s></span><span class="sub" style="font-size:12px">${T('store.usedAt', { d: fmtTsDay(o.usedAt || o.at) })}</span></div>`).join('')}</div>` : ''}
      </div>` : ''}
    </div>`;
  }

  const DT = {
    'Мечта': ['#65249A', '#EFE6FA', '#9A5BD6'],
    'Цель': ['#963E0E', '#FCEADF', '#E07F45'],
    'Желание': ['#9E2852', '#FCE5ED', '#DF648E']
  };
  function dreamJarSvg(pct, color, id, isDone) {
    const p = isDone ? 100 : Math.max(0, Math.min(100, pct));
    const scale = (p / 100).toFixed(3);
    const cid = 'jc' + String(id).replace(/\W/g, '');
    const fill = isDone ? '#2F9B66' : color;
    return `<svg class="djar-svg" viewBox="0 0 60 72" aria-hidden="true">
      <defs><clipPath id="${cid}"><rect x="10" y="16" width="40" height="47" rx="11"/></clipPath></defs>
      <rect x="17" y="4" width="26" height="8" rx="3.5" fill="#C99356" stroke="#fff" stroke-width="1.5"/>
      <rect x="19" y="11" width="22" height="5" rx="2" fill="rgba(255,255,255,.8)"/>
      <rect x="9" y="15" width="42" height="49" rx="12" fill="rgba(255,255,255,.78)" stroke="#fff" stroke-width="2"/>
      <g clip-path="url(#${cid})">
        <rect class="djar-fill" x="9" y="16" width="42" height="47" fill="${fill}" opacity=".9" style="transform:scaleY(${scale})"/>
      </g>
      <rect x="14" y="21" width="3.5" height="22" rx="2" fill="#fff" opacity=".62"/>
      ${isDone ? '<path d="M23 40l4.5 4.5L37 35" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' : ''}
    </svg>`;
  }

  function plans() {
    const tab = ui.planTab, w = cfg.who, mc = moneyCur();
    let body = '';
    if (tab === 'dreams') {
      const map = { 'Цели': 'Цель', 'Мечты': 'Мечта', 'Желания': 'Желание' };
      const list = S.dreams.filter((d) => ui.dreamCat === 'Все' || map[ui.dreamCat] === d.type);
      body = `
        ${chips(['Все', 'Цели', 'Мечты', 'Желания'], ui.dreamCat, 'dreamCat', 'dc.')}
        <div class="col" style="gap:9px">${list.map((d) => {
          const dt = DT[d.type] || DT['Желание'];
          const hasT = d.target > 0;
          const pct = hasT ? Math.min(100, Math.round(100 * d.saved / d.target)) : (d.done ? 100 : (d.saved > 0 ? 50 : 0));
          const isDone = d.done || (hasT && d.saved >= d.target);
          const contrib = (d.byA || d.byB) ? `${esc(pName('a'))}: ${(d.byA || 0).toLocaleString()}, ${esc(pName('b'))}: ${(d.byB || 0).toLocaleString()} ${esc(mc)}` : '';
          return `<div class="djar" style="background:${dt[1]}">
            ${dreamJarSvg(pct, dt[2], d.id, isDone)}
            <div style="flex:1;min-width:0">
              <div class="between" style="align-items:flex-start">
                <div style="min-width:0"><div class="tag" style="color:${dt[0]}">${esc(tx('dt.', d.type))}</div>
                  <div class="tt" style="margin-top:2px">${esc(d.title)}</div></div>
                <button class="ibtn" style="margin:-6px -8px 0 0" data-a="editDream" data-id="${d.id}" aria-label="${esc(T('edit'))}">${svg(ICON.edit, 15)}</button>
              </div>
              <div class="djar-amt">${hasT ? `${d.saved.toLocaleString()} / ${d.target.toLocaleString()} ${esc(mc)}` : (d.saved > 0 ? `${d.saved.toLocaleString()} ${esc(mc)}` : T('dreams.noTarget'))}</div>
              ${contrib ? `<div class="djar-sub">${contrib}</div>` : ''}
              <div class="row" style="margin-top:8px;gap:6px">
                <button class="djar-btn" data-a="openDreamJar" data-id="${d.id}">${T('dreams.put')}</button>
                ${!hasT ? `<button class="djar-btn ${isDone ? 'ok' : ''}" data-a="toggleDreamDone" data-id="${d.id}" aria-label="${esc(T('dreams.came'))}">${svg(ICON.check, 14)}${isDone ? T('dreams.came') : ''}</button>` : (isDone ? `<span class="djar-btn ok">${T('dreams.came')}</span>` : '')}
              </div>
            </div>
          </div>`;
        }).join('')}</div>`;
    } else if (tab === 'wish') {
      const list = S.wish.filter((x) => ui.wishFilter === 'all' || x.owner === ui.wishFilter);
      body = `
        <div class="sub">${T('wish.hint')}</div>
        <div class="row" style="gap:6px">${[['all', T('all')], ['a', pName('a')], ['b', pName('b')]].map(([v, l]) => `<button class="mchip ${ui.wishFilter === v ? 'on' : ''}" data-a="wishFilter" data-v="${v}">${esc(l)}</button>`).join('')}</div>
        <div class="col" style="gap:9px">${list.map((x) => {
          const isMine = x.owner === w, href = safeHref(x.url), booked = x.bookedBy === w;
          return `<div class="card" style="${x.done ? 'opacity:.62' : ''}">
            <div class="between" style="align-items:flex-start">
              <div style="flex:1;min-width:0">
                <div class="sub" style="font-size:12px;font-weight:600">${esc(pName(x.owner))}${x.price ? ', ' + esc(x.price) : ''}</div>
                <div class="tt" style="${x.done ? 'text-decoration:line-through' : ''};margin-top:2px">${esc(x.title)}</div>
                ${href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" style="font-size:13px;font-weight:600;display:inline-block;margin-top:4px">${T('wish.open')}</a>` : ''}
              </div>
              <div class="row" style="gap:0;margin:-6px -8px 0 0"><button class="ibtn" data-a="editWish" data-id="${x.id}" aria-label="${esc(T('edit'))}">${svg(ICON.edit, 15)}</button><button class="ibtn" data-a="delWish" data-id="${x.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button></div>
            </div>
            <div class="row" style="margin-top:9px;justify-content:flex-end">
              ${!isMine && !x.done ? `<button class="bookbtn ${booked ? 'on' : ''}" data-a="bookWish" data-id="${x.id}">${T(booked ? 'wish.booked' : 'wish.book')}</button>` : ''}
              <button class="bookbtn ${x.done ? 'on' : ''}" data-a="doneWish" data-id="${x.id}">${T(x.done ? 'wish.gifted' : 'wish.markGifted')}</button>
            </div>
          </div>`;
        }).join('')}</div>
        ${list.length ? '' : `<div class="sub" style="text-align:center;padding:12px 0">${T('wish.empty')}</div>`}`;
    } else if (tab === 'dates') {
      const sorted = S.dates.map((d) => ({ ...d, diff: daysUntil(d.date, d.repeat) })).sort((a, b) => (a.diff ?? 99999) - (b.diff ?? 99999));
      body = `<div class="list-card">${sorted.map((d) => {
        const label = d.diff === 0 ? T('days.today') : d.diff === 1 ? T('days.tomorrow') : d.diff > 1 ? T('days.in', { n: d.diff }) : (d.diff !== null ? T('days.ago', { n: Math.abs(d.diff) }) : '');
        return `<div class="histrow">
          <div class="row" style="min-width:0;flex:1"><span style="font-size:24px;line-height:1">${esc(d.icon || '❤️')}</span>
            <div style="min-width:0"><div class="tt">${esc(d.title)}</div><div class="sub" style="font-size:12px">${fmtDateShort(d.date)}${d.repeat ? T('dates.yearly') : ''}</div></div></div>
          <div class="row" style="gap:2px"><span class="daysbig">${esc(label)}</span><button class="ibtn" data-a="editDate" data-id="${d.id}" aria-label="${esc(T('edit'))}">${svg(ICON.edit, 15)}</button><button class="ibtn" data-a="delDate" data-id="${d.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button></div>
        </div>`;
      }).join('')}${sorted.length ? '' : `<div class="sub" style="text-align:center;padding:16px">${T('dates.empty')}</div>`}</div>`;
    } else if (tab === 'movies') {
      const list = S.movies.slice().sort((a, b) => (a.watched ? 2 : a.matched ? 0 : 1) - (b.watched ? 2 : b.matched ? 0 : 1));
      body = `
        <div class="sub">${T('mov.hint', { n: MOVIE_MATCH_PTS, g: cur().g })}</div>
        <div class="col" style="gap:9px">${list.map((m) => {
          const mv = w === 'b' ? m.vB : m.vA, pv = w === 'b' ? m.vA : m.vB;
          const isMatch = m.vA === 1 && m.vB === 1;
          return `<div class="card" style="${m.watched ? 'opacity:.62' : ''}">
            <div class="between">
              <div style="flex:1;min-width:0">
                <div class="tt" style="${m.watched ? 'text-decoration:line-through' : ''}">${esc(m.title)}</div>
                <div class="badges">${isMatch ? `<span class="match-pill">${T('mov.match')}</span>` : ''}
                  ${pv === 1 ? `<span class="bdg">${esc(pName(other(w)))}: 👍</span>` : pv === -1 ? `<span class="bdg">${esc(pName(other(w)))}: 👎</span>` : ''}</div>
              </div>
              <button class="ibtn" style="margin:-6px -8px 0 0" data-a="delMovie" data-id="${m.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button>
            </div>
            <div class="row" style="margin-top:9px;justify-content:space-between">
              <div class="row">
                <button class="vote ${mv === 1 ? 'up' : ''}" data-a="voteMovie" data-id="${m.id}" data-v="1" aria-label="+">👍</button>
                <button class="vote ${mv === -1 ? 'dn' : ''}" data-a="voteMovie" data-id="${m.id}" data-v="-1" aria-label="-">👎</button>
              </div>
              <button class="bookbtn ${m.watched ? 'on' : ''}" data-a="watchMovie" data-id="${m.id}">${T(m.watched ? 'mov.watchedDone' : 'mov.watched')}</button>
            </div>
          </div>`;
        }).join('')}</div>
        ${list.length ? '' : `<div class="sub" style="text-align:center;padding:12px 0">${T('mov.empty')}</div>`}`;
    } else {
      const list = S.expenses.filter((e) => e.month === ui.expMonth);
      const sumA = list.filter((e) => e.by === 'a').reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const sumB = list.filter((e) => e.by === 'b').reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const tot = sumA + sumB;
      body = `
        <div class="card">
          <div class="between" style="margin-bottom:6px">
            <div><div class="sub">${T('exp.total')}</div><div class="num" style="font-size:22px;font-weight:700">${tot.toLocaleString()} ${esc(mc)}</div></div>
            <input class="inp sm" type="month" style="width:auto" data-ui="expMonth" value="${esc(ui.expMonth)}">
          </div>
          <div class="sub">${esc(pName('a'))}: ${sumA.toLocaleString()} ${esc(mc)}, ${esc(pName('b'))}: ${sumB.toLocaleString()} ${esc(mc)}</div>
        </div>
        <div class="list-card">${list.map((e) => `<div class="histrow">
          <div style="min-width:0;flex:1"><div class="tt">${esc(e.title)}</div><div class="sub" style="font-size:12px">${esc(pName(e.by))}, ${T('exp.' + (e.cat || 'c5'))}, ${fmtTsDay(e.at)}</div></div>
          <div class="row" style="gap:4px"><b class="num" style="white-space:nowrap">${Number(e.amount).toLocaleString()} ${esc(mc)}</b><button class="ibtn" data-a="delExp" data-id="${e.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button></div>
        </div>`).join('')}${list.length ? '' : `<div class="sub" style="text-align:center;padding:16px">${T('exp.empty')}</div>`}</div>`;
    }

    const addAct = tab === 'dreams' ? 'openAddDream' : tab === 'wish' ? 'openAddWish' : tab === 'dates' ? 'openAddDate' : tab === 'movies' ? 'openAddMovie' : 'openAddExp';
    return `<div class="col">
      <div class="between">
        <div><h1>${T('plans.title')}</h1><div class="sub">${T('plans.sub')}</div></div>
        ${addAct ? `<button class="addpill" data-a="${addAct}">${T('new')}</button>` : ''}
      </div>
      <div class="chips">${[['dreams', 'plans.dreams'], ['wish', 'plans.wish'], ['dates', 'plans.dates'], ['movies', 'plans.movies'], ['expenses', 'plans.expenses']].map(([v, k]) =>
        `<button class="chip ${tab === v ? 'on' : ''}" data-a="planTab" data-v="${v}">${T(k)}</button>`).join('')}</div>
      ${body}
    </div>`;
  }

  // ---------- Колесо и бутылочка ----------
  function getWheelItems(mode) {
    if (mode === 'punish') {
      const p = S.rewards.filter((r) => r.kind === 'punish').map((r) => r.title);
      return p.length ? p : [T('wheel.addDares')];
    }
    return S.wheel[mode] && S.wheel[mode].length ? S.wheel[mode] : (defWheel()[mode] || ['—']);
  }
  function wheelSvg(items) {
    const n = items.length, step = 360 / n, cx = 150, cy = 150, r = 148;
    const slices = items.map((label, i) => {
      const a0 = (i * step - 90) * Math.PI / 180, a1 = ((i + 1) * step - 90) * Math.PI / 180;
      const mid = i * step + step / 2 - 90, short = label.length > 15 ? label.slice(0, 14) + '…' : label;
      const path = n === 1 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${WHEEL_COLORS[0]}"/>`
        : `<path d="M${cx},${cy} L${(cx + r * Math.cos(a0)).toFixed(1)},${(cy + r * Math.sin(a0)).toFixed(1)} A${r},${r} 0 ${step > 180 ? 1 : 0},1 ${(cx + r * Math.cos(a1)).toFixed(1)},${(cy + r * Math.sin(a1)).toFixed(1)} Z" fill="${WHEEL_COLORS[i % WHEEL_COLORS.length]}" stroke="#fff" stroke-width="2"/>`;
      return `${path}<text x="${cx + 88}" y="${cy}" fill="#2A1F33" font-size="${n > 8 ? 10 : 12}" font-weight="800" text-anchor="middle" dominant-baseline="central" transform="rotate(${mid.toFixed(1)} ${cx} ${cy})">${esc(short)}</text>`;
    }).join('');
    return `<svg id="wsvg" class="wheel-svg" viewBox="0 0 300 300" style="transform:rotate(${wheelState.rot}deg)">${slices}</svg>`;
  }

  function gamesModalBody() {
    const gt = gameState.tab, w = cfg.who, ow = other(w);
    const capTxt = T('games.cap', { n: getGamePtsToday(w), max: GAME_CAP });
    let inner = '';
    if (gt === 'bottle') {
      const items = S.bottle.length ? S.bottle : defBottle();
      if (gameState.bEditing) {
        inner = `<div class="sec"><label class="lbl">${T('wheel.lines')}<textarea class="inp sm" style="height:140px" data-f="bottleLines">${esc(form.bottleLines)}</textarea></label>
          <div class="row"><button class="btn secb" style="flex:1" data-a="bEditToggle">${T('cancel')}</button><button class="btn" style="flex:1" data-a="saveBottle">${T('save')}</button></div></div>`;
      } else {
        const labels = items.map((lbl, i) => {
          const ang = (i * (360 / items.length) - 90) * Math.PI / 180;
          const x = Math.round(92 * Math.cos(ang)), y = Math.round(92 * Math.sin(ang));
          return `<div class="bottle-lbl" style="transform:translate(calc(-50% + ${x}px),calc(-50% + ${y}px))">${esc(lbl)}</div>`;
        }).join('');
        inner = `
          <div class="sub" style="text-align:center;font-weight:800;margin-top:8px">${esc(T('games.turn', { name: pName(gameState.bTurn) }))}</div>
          <div class="bottle-wrap">${labels}
            <svg id="bsvg" class="bottle-svg" viewBox="0 0 60 120" style="transform:rotate(${gameState.bRot}deg)">
              <rect x="24" y="6" width="12" height="22" rx="4" fill="#A23FE6"/>
              <path d="M24 28 C16 40 16 52 16 62 L16 102 C16 110 22 114 30 114 C38 114 44 110 44 102 L44 62 C44 52 44 40 36 28 Z" fill="#C86BE6" stroke="#fff" stroke-width="2.5"/>
              <circle cx="30" cy="70" r="9" fill="#fff" opacity=".85"/>
            </svg>
          </div>
          <div id="bres" style="text-align:center;min-height:26px;font-weight:900;font-size:18px;margin-bottom:10px">${gameState.bWinner ? '🎉 ' + esc(gameState.bWinner) : ''}</div>
          <div class="col" style="gap:8px">
            <button class="btn d" data-a="spinBottle" ${gameState.spinning ? 'disabled' : ''}>${T(gameState.spinning ? 'wheel.spinning' : 'games.spin')}</button>
            <button class="btn sm secb" data-a="bEditToggle">${T('games.edit')}</button>
          </div>`;
      }
    } else if (gt === 'rps') {
      const r = S.game.rps, em = { r: '✊', p: '✋', s: '✌️' };
      const my = r[w], pv = r[ow];
      const both = gameState.passMode ? (gameState.passStep === 'done') : (my && pv);
      inner = `<div class="sec">
        <div class="between"><span class="sub">${capTxt}</span><label class="row" style="font-size:11px;font-weight:800"><input type="checkbox" data-a="togglePass" ${gameState.passMode ? 'checked' : ''}>${T('games.passMode')}</label></div>
        ${r.last && !both ? `<div class="qans" style="text-align:center">${esc(r.last)}</div>` : ''}
        ${both ? `
          <div style="text-align:center;font-size:38px;margin:8px 0">${em[r.a] || ''} vs ${em[r.b] || ''}</div>
          <div style="text-align:center;font-weight:900;font-size:16px">${esc(r.last || '')}</div>
          <button class="btn" data-a="rpsReset">${T('games.rpsNew')}</button>
        ` : gameState.passMode ? `
          <div class="sub" style="font-weight:800;text-align:center">${esc(T('games.turn', { name: pName(gameState.passStep) }))}</div>
          <div class="row">${['r', 'p', 's'].map((m) => `<button class="rps-btn" data-a="rpsPick" data-v="${m}">${em[m]}<span>${T('games.' + m)}</span></button>`).join('')}</div>
        ` : `
          <div class="sub" style="font-weight:800">${my ? esc(T('games.rpsWait', { name: pName(ow) })) : pv ? esc(T('games.rpsReady', { name: pName(ow) })) : T('games.rpsPick')}</div>
          <div class="row">${['r', 'p', 's'].map((m) => `<button class="rps-btn ${my === m ? 'on' : ''}" data-a="rpsPick" data-v="${m}" ${my ? 'disabled' : ''}>${em[m]}<span>${T('games.' + m)}</span></button>`).join('')}</div>
        `}
      </div>`;
    } else {
      const t = S.game.ttt;
      const status = t.win === 'draw' ? T('bets.drawRes') : t.win ? T('bets.winner', { name: pName(t.win) }) : T('games.turn', { name: pName(t.turn) });
      inner = `<div class="sec">
        <div class="between"><span class="sub" style="font-weight:800">${esc(status)}</span><span class="sub" style="font-size:11px">${capTxt}</span></div>
        <div class="ttt">${t.b.map((c, i) => `<button data-a="tttMove" data-id="${i}" style="color:${c === 'X' ? '#D93A72' : '#5B32C2'}">${c}</button>`).join('')}</div>
        <button class="btn secb" data-a="tttReset">${T('games.tttNew')}</button>
      </div>`;
    }
    return `
      <div class="between"><h2>${T('games.title')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('cancel'))}">${svg(ICON.x, 18)}</button></div>
      <div class="seg s3" style="margin-top:10px">
        ${['bottle', 'rps', 'ttt'].map((k) => `<button class="${gt === k ? 'on' : ''}" data-a="gameTab" data-v="${k}">${T('games.' + k)}</button>`).join('')}
      </div>${inner}`;
  }

  // ---------- модалки ----------
  let lastModalType = '';
  function renderModal() {
    const host = document.getElementById('modal');
    if (!modal) { host.innerHTML = ''; lastModalType = ''; return; }
    const sameModal = modal.type === lastModalType;
    const openAcc = sameModal ? new Set([...host.querySelectorAll('details[data-acc][open]')].map((d) => d.dataset.acc)) : new Set();
    const prevScroll = sameModal && host.querySelector('.sheet') ? host.querySelector('.sheet').scrollTop : 0;
    const closeBtn = `<button class="ibtn" data-a="closeModal" aria-label="${esc(T('cancel'))}">${svg(ICON.x, 18)}</button>`;
    let body = '';

    if (modal.type === 'confirm') {
      body = `<div class="between"><h2>${esc(modal.title)}</h2>${closeBtn}</div>
        <div class="sub" style="margin:12px 0 16px;font-size:15px">${esc(modal.text)}</div>
        <div class="row"><button class="btn secb" style="flex:1" data-a="closeModal">${T('cancel')}</button><button class="btn d" style="flex:1" data-a="doConfirm">${esc(modal.btnLabel)}</button></div>`;
    } else if (modal.type === 'mood') {
      body = `<div class="between"><h2>${T('mood.title')}</h2>${closeBtn}</div>
        <div class="sec"><div class="grid2">${moodsList().map(([e, t]) => `<button class="mooditem" data-a="pickMood" data-v="${esc(e)}|${esc(t)}"><span class="moode">${e}</span><span class="moodt">${esc(t)}</span></button>`).join('')}</div>
          <label class="lbl" style="margin-top:4px">${T('mood.custom')}<input class="inp sm" data-f="moodText" value="${esc(form.moodText)}" placeholder="${esc(T('mood.ph'))}"></label>
          <button class="btn sm" data-a="saveCustomMood">${T('mood.set')}</button></div>`;
    } else if (modal.type === 'note') {
      body = `<div class="between"><h2>${esc(T('note.title', { name: pName(other(cfg.who)) }))}</h2>${closeBtn}</div>
        <div class="sec"><textarea class="inp sm" data-f="noteText" placeholder="${esc(T('note.ph'))}">${esc(form.noteText)}</textarea><button class="btn" data-a="sendNote">${T('note.send')}</button></div>`;
    } else if (modal.type === 'qod') {
      body = `<div class="between"><h2>${T('q.modal')}</h2>${closeBtn}</div>
        <div class="sec"><div class="qtxt">${esc(todayQuestion())}</div><textarea class="inp sm" data-f="qText" placeholder="${esc(T('q.ph'))}">${esc(form.qText)}</textarea><button class="btn" data-a="saveQod">${T('save')}</button></div>`;
    } else if (modal.type === 'bonus7') {
      const b7 = nextLoginDay(cfg.who);
      body = `<div class="between"><h2>${T('b7.title')}</h2>${closeBtn}</div>
        <div class="sub" style="margin:4px 0 10px">${T('b7.sub')}</div>
        <div class="days7">${BONUS7.map((x) => {
          const got = b7.claimed ? x.d <= b7.day : x.d < b7.day;
          const now = !b7.claimed && x.d === b7.day;
          const lbl = x.type === 'x2' ? T('b7.x2') : x.type === 'box' ? T('b7.box') : `+${x.v} ${cur().g}`;
          return `<div class="d7 ${x.d === 7 ? 'last' : ''} ${got ? 'got' : ''} ${now ? 'now' : ''}"><b>${T('b7.day', { n: x.d })}</b><span>${got ? '✓ ' : ''}${lbl}</span></div>`;
        }).join('')}</div>
        <button class="btn" style="width:100%;margin-top:14px" data-a="claimBonus7" ${b7.claimed ? 'disabled' : ''}>${b7.claimed ? T('b7.claimed') : esc(T('b7.claim', { n: b7.day }))}</button>`;
    } else if (modal.type === 'games') {
      body = gamesModalBody();
    } else if (modal.type === 'wheel') {
      const items = getWheelItems(wheelState.mode);
      body = `<div class="between"><h2>${T('wheel.title')}</h2>${closeBtn}</div>
        <div class="chips" style="margin-top:10px">${['punish', 'food', 'movie', 'custom'].map((m) => `<button class="chip ${wheelState.mode === m ? 'on' : ''}" data-a="wheelMode" data-v="${m}">${T('wheel.' + m)}</button>`).join('')}</div>
        ${wheelState.editing ? `<div class="sec"><label class="lbl">${T('wheel.lines')}<textarea class="inp sm" style="height:150px" data-f="wheelLines">${esc(form.wheelLines)}</textarea></label>
          <div class="row"><button class="btn secb" style="flex:1" data-a="wheelEditToggle">${T('cancel')}</button><button class="btn" style="flex:1" data-a="saveWheel">${T('save')}</button></div></div>`
        : `<div class="wheel-wrap"><div class="wheel-ptr"></div>${wheelSvg(items)}<div class="wheel-hub">${svg(ICON.spark, 18)}</div></div>
          <div id="wres" style="text-align:center;min-height:28px;font-weight:700;font-size:18px;margin-bottom:10px">${wheelState.winner ? '🎉 ' + esc(wheelState.winner) : ''}</div>
          <div class="col" style="gap:8px">
            <button class="btn ${wheelState.mode === 'punish' ? 'd' : ''}" data-a="spinWheel" ${wheelState.spinning ? 'disabled' : ''}>${T(wheelState.spinning ? 'wheel.spinning' : 'wheel.spin')}</button>
            ${wheelState.winner && wheelState.mode === 'punish' ? `<div class="row"><button class="btn sm d" style="flex:1" data-a="assignWheel" data-v="${cfg.who}">${T('wheel.me')}</button><button class="btn sm" style="flex:1" data-a="assignWheel" data-v="${other(cfg.who)}">${esc(pName(other(cfg.who)))}</button></div>` : ''}
            <button class="btn sm secb" data-a="wheelEditToggle">${T('wheel.edit')}</button>
          </div>`}`;
    } else if (modal.type === 'jar') {
      body = `<div class="between"><h2>${T('jar.title')}</h2>${closeBtn}</div>
        <div class="jar-box"><div id="jarIc" class="jar-ic">${svg(ICON.jar, 42)}</div>
          <div style="font-weight:700;font-size:18px;min-height:26px;margin:10px 0">${jarPick ? esc(jarPick) : ''}</div>
          <button class="btn" data-a="pullJar" ${S.jar.length ? '' : 'disabled'}>${T('jar.pull')}</button></div>
        <div class="row" style="margin-bottom:10px"><input class="inp sm" data-d="jar" value="${esc(draft.jar)}" placeholder="${esc(T('jar.ph'))}"><button class="plus" style="width:42px;height:42px;font-size:22px" data-a="addJar" aria-label="${esc(T('add'))}">+</button></div>
        <div class="col" style="gap:0">${S.jar.map((j) => `<div class="histrow"><span>${esc(j.text)}</span><button class="ibtn" data-a="delJar" data-id="${j.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button></div>`).join('')}${S.jar.length ? '' : `<div class="sub" style="text-align:center;padding:10px 0">${T('jar.empty')}</div>`}</div>`;
    } else if (modal.type === 'bets') {
      body = `<div class="between"><h2>${T('bets.title')}</h2>${closeBtn}</div>
        <div class="sec">
          <input class="inp sm" data-f="betTitle" value="${esc(form.betTitle)}" placeholder="${esc(T('bets.ph'))}">
          <div class="row"><input class="inp sm" type="number" min="1" data-f="betStake" value="${esc(form.betStake)}" placeholder="${esc(T('bets.stake'))}"><button class="btn sm" style="flex:none" data-a="addBet">${T('add')}</button></div>
        </div>
        <div class="col" style="gap:8px">${S.bets.map((b) => `<div class="card">
          <div class="between"><div class="tt">${esc(b.title)}</div><b class="num" style="color:${cur().c}">${b.stake} ${cur().g}</b></div>
          ${b.winner ? `<div class="sub" style="margin-top:6px;font-weight:600">${b.winner === 'draw' ? T('bets.drawRes') : esc(T('bets.winner', { name: pName(b.winner) }))}</div>`
            : `<div class="row" style="margin-top:8px;flex-wrap:wrap">
                <button class="btn sm" style="flex:1" data-a="winBet" data-id="${b.id}" data-v="a">${esc(pName('a'))}</button>
                <button class="btn sm" style="flex:1" data-a="winBet" data-id="${b.id}" data-v="b">${esc(pName('b'))}</button>
                <button class="btn sm secb" data-a="winBet" data-id="${b.id}" data-v="draw">${T('bets.draw')}</button>
               </div>`}
        </div>`).join('')}${S.bets.length ? '' : `<div class="sub" style="text-align:center;padding:10px 0">${T('bets.empty')}</div>`}</div>`;
    } else if (modal.type === 'moments') {
      body = `<div class="between"><h2>${T('mom.title')}</h2>${closeBtn}</div>
        <div class="sec">
          <textarea class="inp sm" data-f="momText" placeholder="${esc(T('mom.ph'))}">${esc(form.momText)}</textarea>
          ${form.momImg ? `<img src="${form.momImg}" class="mom-img" style="max-height:140px;margin:0">` : ''}
          <div class="row"><button class="btn sm secb" data-a="pickMomPhoto">${svg(ICON.moments, 16)}${T('mom.photo')}</button><button class="btn sm" style="flex:1" data-a="addMoment">${T('add')}</button></div>
        </div>
        <div class="col" style="gap:10px">${S.moments.map((m) => `<div class="card">
          <div class="between"><span class="sub" style="font-size:12px;font-weight:600">${esc(pName(m.by))}, ${fmtTsDay(m.at)}</span><button class="ibtn" style="margin:-6px -8px 0 0" data-a="delMoment" data-id="${m.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button></div>
          <div style="margin-top:4px;font-weight:500;white-space:pre-wrap">${esc(m.text)}</div>
          ${isImgData(m.img) ? `<img src="${m.img}" class="mom-img" loading="lazy">` : ''}
        </div>`).join('')}${S.moments.length ? '' : `<div class="sub" style="text-align:center;padding:10px 0">${T('mom.empty')}</div>`}</div>`;
    } else if (modal.type === 'capsules') {
      const td = localDay();
      body = `<div class="between"><h2>${T('cap.title')}</h2>${closeBtn}</div>
        <div class="sec">
          <label class="lbl">${T('cap.unlock')}<input class="inp sm" type="date" data-f="capDate" value="${esc(form.capDate)}"></label>
          <textarea class="inp sm" data-f="capText" placeholder="${esc(T('cap.ph'))}">${esc(form.capText)}</textarea>
          <button class="btn sm" data-a="addCapsule">${T('add')}</button>
        </div>
        <div class="col" style="gap:9px">${S.capsules.map((c) => {
          const ready = td >= c.unlockDate;
          return `<div class="notecard">
            <div class="between"><span class="sub" style="font-size:12px;font-weight:600">${esc(pName(c.by))}</span><button class="ibtn" style="margin:-6px -8px 0 0" data-a="delCapsule" data-id="${c.id}" aria-label="${esc(T('del'))}">${svg(ICON.x, 16)}</button></div>
            ${c.opened ? `<div class="notetxt">${esc(c.text)}</div>`
              : ready ? `<button class="btn sm" data-a="openCapsule" data-id="${c.id}">${T('cap.open')}</button>`
              : `<div class="sub" style="font-weight:600">${esc(T('cap.locked', { d: fmtDateShort(c.unlockDate) }))}</div>`}
          </div>`;
        }).join('')}${S.capsules.length ? '' : `<div class="sub" style="text-align:center;padding:10px 0">${T('cap.empty')}</div>`}</div>`;
    } else if (modal.type === 'settings') {
      const sp = sample();
      const installBlock = isStandalone ? `<div class="sub" style="color:var(--ok);font-weight:600">${T('set.installed')}</div>`
        : inTg ? `<div class="row" style="flex-wrap:wrap">${tg && tg.addToHomeScreen ? `<button class="btn sm" data-a="install">${T('set.shortcut')}</button>` : ''}${tg && tg.requestFullscreen ? `<button class="btn sm secb" data-a="fullscreen">${T('set.fullscreen')}</button>` : ''}</div><div class="sub">${T('set.tgHint')}</div>`
        : installEvt ? `<button class="btn sm" data-a="install">${T('set.installApp')}</button>`
        : `<div class="sub">${T(isIOS ? 'set.iosHint' : 'set.otherHint')}</div>`;
      const avPicker = (w) => {
        const val = form[w === 'b' ? 'avB' : 'avA'];
        return `<div class="col" style="gap:6px"><div class="row"><div class="av sm" style="background:${avBg(w)}">${avHtml(w, val)}</div>
          <input class="inp sm" data-f="name${w.toUpperCase()}" value="${esc(form['name' + w.toUpperCase()])}" placeholder="${esc(sp.names[w === 'b' ? 1 : 0])}">
          <button class="btn sm secb" style="flex:none" data-a="pickPhoto" data-v="${w}">${T('set.photo')}</button></div>
          <div class="chips" style="gap:5px;margin-right:-14px;padding-right:24px">${AV_EMOJIS.map((em) => `<button class="embtn ${val === em ? 'on' : ''}" data-a="fAv" data-v="${w}|${esc(em)}">${em || T('letter')}</button>`).join('')}</div></div>`;
      };
      const chev = svg(ICON.chev, 16, 'chev');
      body = `
        <div class="between" style="margin-bottom:4px"><h2>${T('set.title')}</h2>${closeBtn}</div>
        <div class="sec">
          <div class="lbl">${T('set.iam')}<div class="seg" style="margin-top:2px"><button class="${form.who === 'a' ? 'on' : ''}" data-a="fWho" data-v="a">${esc(form.nameA || T('set.name1'))}</button><button class="${form.who === 'b' ? 'on' : ''}" data-a="fWho" data-v="b">${esc(form.nameB || T('set.name2'))}</button></div></div>
          <div class="lbl">${T('set.theme')}<div class="grid5" style="margin-top:2px">${Object.entries(THEMES).map(([k, t]) => `<button class="thbtn ${form.theme === k ? 'on' : ''}" data-a="fTheme" data-v="${k}"><span class="thdot" style="background:${t.dot}"></span>${T('th.' + k)}</button>`).join('')}</div></div>
          <div class="lbl">${T('set.lang')}<div class="seg s3" style="margin-top:2px">${PACK.LANGS.map(([k, n]) => `<button class="${lang === k ? 'on' : ''}" data-a="setLang" data-v="${k}">${n}</button>`).join('')}</div></div>
          <div class="lbl">${T('set.style')}<div class="grid4" style="margin-top:2px">${Object.keys(P).map((k) => `<button class="sty ${form.style === k ? 'on' : ''}" data-a="fStyle" data-v="${k}"><i style="color:${P[k].c}">${P[k].g}</i><span>${T('sty.' + k)}</span></button>`).join('')}</div></div>
          <div class="lbl">${T('set.currency')}
            <div class="row" style="margin-top:2px">${CURRENCIES.map((c) => `<button class="embtn ${((form.currency || T('cur.def')) === c) ? 'on' : ''}" style="font-size:14px;font-weight:700" data-a="fCur" data-v="${c}">${c}</button>`).join('')}
              <input class="inp sm" style="width:62px;flex:none;text-align:center" data-f="currency" value="${esc(form.currency)}" placeholder="${esc(T('cur.def'))}" maxlength="5">
            </div>
          </div>
          <label class="chkrow" style="padding-top:4px;border-top:1px solid var(--border-soft)"><span>${T('set.sound')}</span><input type="checkbox" data-fc="sound" ${form.sound ? 'checked' : ''}></label>
          <div class="between" style="min-height:38px">
            <span style="font-size:14px;font-weight:500">${T('set.pin')}</span>
            ${cfg.pinHash ? `<button class="btn sm secb" style="color:var(--danger)" data-a="removePin">${T('set.pinOff')}</button>`
              : `<button class="btn sm secb" data-a="startSetPin">${T('set.pinSet')}</button>`}
          </div>
        </div>

        <details class="acc" data-acc="couple"><summary><span>${T('set.couple')}</span>${chev}</summary><div class="acc-body">
          <div class="row" style="align-items:center">
            <div class="av lg" style="background:var(--qa-pink);color:var(--accent)">${isImgData(form.couplePhoto) ? `<img src="${form.couplePhoto}" alt="">` : '💑'}</div>
            <div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:700">${esc(T('set.couplePhoto'))}</div>
              <div class="row" style="margin-top:4px"><button class="btn sm secb" data-a="pickCouplePhoto">${esc(T('set.photo'))}</button>${form.couplePhoto ? `<button class="btn sm secb" style="color:var(--danger)" data-a="clearCouplePhoto">${esc(T('set.clearPhoto'))}</button>` : ''}</div>
            </div>
          </div>
          ${avPicker('a')}${avPicker('b')}
          <label class="lbl">${T('set.since')}<input class="inp sm" type="date" data-f="startDate" value="${esc(form.startDate)}"></label>
          <label class="chkrow"><span>${T('set.confirm')}</span><input type="checkbox" data-fc="confirmTasks" ${form.confirmTasks ? 'checked' : ''}></label>
        </div></details>

        <details class="acc" data-acc="sync"><summary><span class="ic-inline">${T('set.sync')}</span><span class="row" style="gap:6px"><span class="pillst"><span class="dot ${sync.state}"></span>${esc(T('sync.' + sync.msg))}</span>${chev}</span></summary><div class="acc-body">
          <label class="lbl">${T('set.url')}<input class="inp sm" data-f="url" value="${esc(form.url)}" placeholder="https://...-default-rtdb.europe-west1.firebasedatabase.app" inputmode="url"></label>
          <label class="lbl">${T('set.room')}<div class="row"><input class="inp sm" data-f="room" value="${esc(form.room)}" placeholder="duozy-7k3m9x"><button class="btn sm secb" data-a="genRoom" style="flex:none">${T('set.newRoom')}</button></div></label>
          <div class="row" style="flex-wrap:wrap">${hasSync() ? `<button class="btn sm secb" data-a="copyInvite">${T('set.invite')}</button><button class="btn sm secb" data-a="syncNow">${T('set.refresh')}</button><button class="btn sm secb" data-a="copyConfig">${T('set.config')}</button><button class="btn sm secb" style="color:var(--danger)" data-a="dropSync">${T('set.disconnect')}</button>` : ''}</div>
        </div></details>

        <details class="acc" data-acc="notify"><summary><span>${T('set.notify')}</span>${chev}</summary><div class="acc-body">
          <div class="sub">${T('set.notifySub')}</div>
          <label class="lbl">${T('set.workerUrl')}<input class="inp sm" data-f="notifyUrl" value="${esc(form.notifyUrl)}" placeholder="https://duozy-notify....workers.dev" inputmode="url"></label>
          <label class="lbl">${T('set.secret')}<input class="inp sm" data-f="notifySecret" value="${esc(form.notifySecret)}" placeholder="${esc(T('set.secretPh'))}"></label>
          <div class="grid2"><label class="lbl">Chat ID (${esc(form.nameA || '1')})<input class="inp sm" data-f="chatA" value="${esc(form.chatA)}" placeholder="${esc(T('set.chatAuto'))}" inputmode="numeric"></label><label class="lbl">Chat ID (${esc(form.nameB || '2')})<input class="inp sm" data-f="chatB" value="${esc(form.chatB)}" placeholder="${esc(T('set.chatAuto'))}" inputmode="numeric"></label></div>
          <div class="row" style="flex-wrap:wrap">${form.notifyUrl ? `<button class="btn sm secb" data-a="testNotify">${T('set.test')}</button>` : ''}${'Notification' in window ? `<button class="btn sm secb" data-a="reqNotif">${T('set.browserNotif')}</button>` : ''}</div>
        </div></details>

        <details class="acc" data-acc="econ"><summary><span>${T('set.econ')}</span>${chev}</summary><div class="acc-body">
          <label class="lbl">${T('set.sboxPrice')}<input class="inp sm" type="number" min="10" max="5000" data-f="sboxPrice" value="${esc(form.sboxPrice)}"></label>
          <div class="sub">${T('set.rebalSub')}</div>
          <button class="btn sm secb" data-a="rebalance">${T('set.rebal')}</button>
        </div></details>

        ${inNative ? '' : `<details class="acc" data-acc="install"><summary><span>${T('set.install')}</span>${chev}</summary><div class="acc-body">${installBlock}</div></details>`}

        <details class="acc" data-acc="backup"><summary><span>${T('set.backup')}</span>${chev}</summary><div class="acc-body">
          <div class="row"><button class="btn sm secb" style="flex:1" data-a="exportData">${T('set.export')}</button><button class="btn sm secb" style="flex:1" data-a="importData">${T('set.import')}</button></div>
        </div></details>

        <button class="btn" style="width:100%;margin-top:12px" data-a="saveSettings">${T('save')}</button>`;
    } else if (modal.type === 'addTask') {
      const pen = form.kind === 'penalty';
      body = `<div class="between"><h2>${modal.editId ? T('editTitle') : T(pen ? 'addTask.newPen' : 'addTask.new')}</h2>${closeBtn}</div>
        <div class="sec"><div class="seg"><button class="${!pen ? 'on' : ''}" data-a="fTaskKind" data-v="task">${T('addTask.kTask')}</button><button class="${pen ? 'on d' : ''}" data-a="fTaskKind" data-v="penalty">${T('addTask.kPen')}</button></div>
          <label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T(pen ? 'addTask.phPen' : 'addTask.ph'))}"></label>
          ${pen ? '' : `<div class="grid2"><label class="lbl">${T('f.cat')}<select class="inp sm" data-f="cat">${['Дом', 'Кухня', 'Забота'].map((c) => `<option value="${c}" ${form.cat === c ? 'selected' : ''}>${esc(tx('cat.', c))}</option>`).join('')}</select></label>
            <label class="lbl">${T('addTask.repeat')}<select class="inp sm" data-f="repeat"><option value="none" ${form.repeat === 'none' ? 'selected' : ''}>${T('addTask.rNone')}</option><option value="daily" ${form.repeat === 'daily' ? 'selected' : ''}>${T('addTask.rDaily')}</option><option value="weekly" ${form.repeat === 'weekly' ? 'selected' : ''}>${T('addTask.rWeekly')}</option></select></label></div>
            <label class="lbl">${T('addTask.for')}<select class="inp sm" data-f="assignedTo"><option value="" ${!form.assignedTo ? 'selected' : ''}>${T('addTask.any')}</option><option value="a" ${form.assignedTo === 'a' ? 'selected' : ''}>${esc(pName('a'))}</option><option value="b" ${form.assignedTo === 'b' ? 'selected' : ''}>${esc(pName('b'))}</option></select></label>`}
          <label class="lbl">${T('f.pts')}<input class="inp sm" type="number" min="1" max="5000" inputmode="numeric" data-f="reward" value="${esc(form.reward)}"></label>
        </div><button class="btn ${pen ? 'd' : ''}" style="width:100%" data-a="saveTask">${T(modal.editId ? 'save' : 'add')}</button>
        ${modal.editId ? `<button class="btn delb" style="width:100%" data-a="delTask" data-id="${modal.editId}">${T('del')}</button>` : ''}`;
    } else if (modal.type === 'addReward') {
      const pun = form.kind === 'punish';
      body = `<div class="between"><h2>${modal.editId ? T('editTitle') : T(pun ? 'addRew.newPun' : 'addRew.new')}</h2>${closeBtn}</div>
        <div class="sec"><div class="seg"><button class="${!pun ? 'on' : ''}" data-a="fRewKind" data-v="reward">${T('addRew.kRew')}</button><button class="${pun ? 'on d' : ''}" data-a="fRewKind" data-v="punish">${T('addRew.kPun')}</button></div>
          <label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T(pun ? 'addRew.phPun' : 'addRew.ph'))}"></label>
          <label class="lbl">${T('addRew.price')} ${pun ? T('addRew.free') : ''}<input class="inp sm" type="number" min="0" max="10000" inputmode="numeric" data-f="price" value="${esc(form.price)}"></label>
          ${pun ? `<div class="lbl">${T('color')}<div class="swatches" style="margin-top:4px">${COLORS.map((c) => `<button class="sw ${form.bg === c ? 'on' : ''}" style="background:${c}" data-a="fBg" data-v="${c}" aria-label="${c}"></button>`).join('')}</div></div>`
            : `<div class="lbl">${esc(T('addRew.cover'))}
                <div class="cov-grid">
                  <button class="cov-opt ${!form.img ? 'on' : ''}" data-a="fRewImg" data-v="">${esc(T('addRew.auto'))}</button>
                  ${Object.entries(REW_COVERS).map(([k, src]) => `<button class="cov-opt ${form.img === k ? 'on' : ''}" data-a="fRewImg" data-v="${k}" aria-label="${k}"><img src="${src}" alt=""></button>`).join('')}
                  <button class="cov-opt ${isImgData(form.img) ? 'on' : ''}" data-a="pickRewPhoto" aria-label="${esc(T('addRew.upload'))}">${isImgData(form.img) ? `<img src="${form.img}" alt="">` : '+'}</button>
                </div>
              </div>`}
        </div><button class="btn ${pun ? 'd' : ''}" style="width:100%" data-a="saveReward">${T(modal.editId ? 'save' : 'add')}</button>`;
    } else if (modal.type === 'addGoal') {
      body = `<div class="between"><h2>${T(modal.editId ? 'goal.edit' : 'goal.new')}</h2>${closeBtn}</div>
        <div class="sec"><label class="lbl">${T('goal.what')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('goal.ph'))}"></label>
          <label class="lbl">${T('goal.target')}<input class="inp sm" type="number" min="10" max="100000" inputmode="numeric" data-f="target" value="${esc(form.target)}"></label>
          <div class="lbl">${T('color')}<div class="swatches" style="margin-top:4px">${COLORS.map((c) => `<button class="sw ${form.bg === c ? 'on' : ''}" style="background:${c}" data-a="fBg" data-v="${c}" aria-label="${c}"></button>`).join('')}</div></div>
        </div><button class="btn" style="width:100%" data-a="saveGoal">${T(modal.editId ? 'save' : 'create')}</button>`;
    } else if (modal.type === 'fundGoal') {
      body = `<div class="between"><h2>${T('goal.fund')}</h2>${closeBtn}</div>
        <div class="sec"><div class="sub">${T('goal.avail')} <b>${S.pts[cfg.who]} ${pt()}</b></div>
          <label class="lbl">${T('goal.howMuch')}<input class="inp sm" type="number" min="1" max="${S.pts[cfg.who]}" inputmode="numeric" data-f="amount" value="${esc(form.amount)}"></label></div>
        <button class="btn" style="width:100%" data-a="saveFund">${T('goal.put')}</button>`;
    } else if (modal.type === 'addWish') {
      body = `<div class="between"><h2>${T(modal.editId ? 'wish.edit' : 'wish.new')}</h2>${closeBtn}</div>
        <div class="sec"><label class="lbl">${T('wish.whose')}<select class="inp sm" data-f="owner"><option value="a" ${form.owner === 'a' ? 'selected' : ''}>${esc(pName('a'))}</option><option value="b" ${form.owner === 'b' ? 'selected' : ''}>${esc(pName('b'))}</option></select></label>
          <label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('wish.ph'))}"></label>
          <label class="lbl">${T('wish.price')}<input class="inp sm" data-f="price" value="${esc(form.price)}" placeholder="${esc(T('wish.pricePh'))}"></label>
          <label class="lbl">${T('wish.url')}<input class="inp sm" data-f="url" value="${esc(form.url)}" placeholder="https://..." inputmode="url"></label></div>
        <button class="btn" style="width:100%" data-a="saveWish">${T(modal.editId ? 'save' : 'add')}</button>`;
    } else if (modal.type === 'addDate') {
      body = `<div class="between"><h2>${T(modal.editId ? 'dates.edit' : 'dates.new')}</h2>${closeBtn}</div>
        <div class="sec"><div class="chips" style="gap:6px;margin-right:-14px;padding-right:24px">${DATE_ICONS.map((ic) => `<button class="embtn ${form.icon === ic ? 'on' : ''}" data-a="fIcon" data-v="${ic}">${ic}</button>`).join('')}</div>
          <label class="lbl">${T('dates.event')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('dates.ph'))}"></label>
          <label class="lbl">${T('dates.date')}<input class="inp sm" type="date" data-f="date" value="${esc(form.date)}"></label>
          <label class="chkrow"><span>${T('dates.repeat')}</span><input type="checkbox" data-fc="repeat" ${form.repeat ? 'checked' : ''}></label></div>
        <button class="btn" style="width:100%" data-a="saveDate">${T(modal.editId ? 'save' : 'add')}</button>`;
    } else if (modal.type === 'addMovie') {
      body = `<div class="between"><h2>${T('mov.new')}</h2>${closeBtn}</div>
        <div class="sec"><input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('mov.ph'))}"></div>
        <button class="btn" style="width:100%" data-a="saveMovie">${T('add')}</button>`;
    } else if (modal.type === 'addExp') {
      body = `<div class="between"><h2>${T('exp.new')}</h2>${closeBtn}</div>
        <div class="sec"><label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('exp.ph'))}"></label>
          <label class="lbl">${T('exp.sum')}<input class="inp sm" type="number" min="1" inputmode="decimal" data-f="amount" value="${esc(form.amount)}"></label>
          <div class="grid2"><label class="lbl">${T('f.cat')}<select class="inp sm" data-f="cat">${EXP_CATS.map((c) => `<option value="${c}" ${form.cat === c ? 'selected' : ''}>${T('exp.' + c)}</option>`).join('')}</select></label>
            <label class="lbl">${T('exp.who')}<select class="inp sm" data-f="by"><option value="a" ${form.by === 'a' ? 'selected' : ''}>${esc(pName('a'))}</option><option value="b" ${form.by === 'b' ? 'selected' : ''}>${esc(pName('b'))}</option></select></label></div>
        </div><button class="btn" style="width:100%" data-a="saveExp">${T('add')}</button>`;
    } else if (modal.type === 'editItem') {
      body = `<div class="between"><h2>${T('shop.edit')}</h2>${closeBtn}</div>
        <div class="sec"><input class="inp sm" data-f="text" value="${esc(form.text)}"></div>
        <button class="btn" style="width:100%" data-a="saveEditItem">${T('save')}</button>`;
    } else if (modal.type === 'addDream') {
      const mc = moneyCur();
      body = `<div class="between"><h2>${T(modal.editId ? 'dreams.edit' : 'dreams.newModal')}</h2>${closeBtn}</div>
        <div class="sec">
          <label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('dreams.ph'))}"></label>
          <label class="lbl">${T('dreams.type')}<select class="inp sm" data-f="type">${['Желание', 'Цель', 'Мечта'].map((t) => `<option value="${t}" ${form.type === t ? 'selected' : ''}>${esc(tx('dt.', t))}</option>`).join('')}</select></label>
          <label class="lbl">${T('dreams.target')} (${esc(mc)})<input class="inp sm" type="number" min="0" inputmode="decimal" data-f="target" value="${esc(form.target)}" placeholder="${esc(T('dreams.targetPh'))}"></label>
          <label class="lbl">${T('dreams.saved')} (${esc(mc)})<input class="inp sm" type="number" min="0" inputmode="decimal" data-f="saved" value="${esc(form.saved)}"></label>
        </div>
        <button class="btn" style="width:100%" data-a="saveDream">${T(modal.editId ? 'save' : 'add')}</button>
        ${modal.editId ? `<button class="btn delb" style="width:100%" data-a="delDream" data-id="${modal.editId}">${T('del')}</button>` : ''}`;
    } else if (modal.type === 'dreamJar') {
      const d = byId(S.dreams, modal.dreamId), mc = moneyCur();
      if (d) {
        const dt = DT[d.type] || DT['Желание'];
        const pct = d.target > 0 ? Math.min(100, Math.round(100 * d.saved / d.target)) : (d.done ? 100 : (d.saved > 0 ? 50 : 0));
        const isDone = d.done || (d.target > 0 && d.saved >= d.target);
        body = `<div class="between"><h2>${esc(T('dreams.putTitle', { title: d.title }))}</h2>${closeBtn}</div>
          <div class="sec">
            <div class="row" style="gap:12px">${dreamJarSvg(pct, dt[2], 'm' + d.id, isDone)}
              <div>
                <div class="sub">${T('dreams.inJar')}</div>
                <div class="num" style="font-size:20px;font-weight:700">${d.saved.toLocaleString()}${d.target > 0 ? ' / ' + d.target.toLocaleString() : ''} ${esc(mc)}</div>
                <div class="sub">${esc(pName('a'))}: ${(d.byA || 0).toLocaleString()}, ${esc(pName('b'))}: ${(d.byB || 0).toLocaleString()} ${esc(mc)}</div>
              </div>
            </div>
            <label class="lbl">${T('dreams.howMuch')} (${esc(mc)})<input class="inp sm" type="number" inputmode="decimal" data-f="jarAmt" value="${esc(form.jarAmt)}" placeholder="1000"></label>
            <div class="row" style="flex-wrap:wrap">${[500, 1000, 2000, 5000].map((v) => `<button class="btn sm secb" data-a="putDreamQuick" data-id="${d.id}" data-v="${v}">+${v}</button>`).join('')}</div>
            <button class="btn" data-a="saveDreamJar" data-id="${d.id}">${T('dreams.addBtn')}</button>
          </div>
          <div class="sec">
            <div class="sec-t">${T('dreams.hist')}</div>
            ${d.hist && d.hist.length ? d.hist.slice(0, 10).map((h) => `<div class="histrow"><span><b>${esc(pName(h.by))}</b> <span class="sub">${fmtTsDay(h.at)}</span></span><b class="num" style="color:${h.amt >= 0 ? 'var(--ok)' : 'var(--danger)'}">${h.amt >= 0 ? '+' : ''}${Number(h.amt).toLocaleString()} ${esc(mc)}</b></div>`).join('')
              : `<div class="sub">${T('dreams.histEmpty')}</div>`}
          </div>`;
      }
    }

    lastModalType = modal.type;
    host.innerHTML = `<div class="ov${sameModal ? ' no-anim' : ''}" data-a="closeModalOv"><div class="sheet">${body}</div></div>`;
    openAcc.forEach((k) => { const d = host.querySelector(`details[data-acc="${k}"]`); if (d) d.open = true; });
    if (prevScroll) { const sh = host.querySelector('.sheet'); if (sh) sh.scrollTop = prevScroll; }
  }

  const SCREENS = { home, fun, shop, tasks, store, plans };
  function render() {
    const root = document.getElementById('app');
    const c = root.querySelector('.chips'), cx = c ? c.scrollLeft : 0;
    const openAcc = new Set([...root.querySelectorAll('details[data-acc][open]')].map((d) => d.dataset.acc));
    const showFunDot = funNeedsDot();
    root.innerHTML =
      `<div class="scroll">${header()}${SCREENS[ui.tab]()}</div>
       <nav>${TAB_KEYS.map((k) => `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${svg(ICON[k], 21)}<span>${T('tab.' + k)}</span>${k === 'fun' && showFunDot ? '<i class="nav-dot" aria-hidden="true"></i>' : ''}</button>`).join('')}</nav>`;
    const nc = root.querySelector('.chips'); if (nc) nc.scrollLeft = cx;
    openAcc.forEach((k) => { const d = root.querySelector(`details[data-acc="${k}"]`); if (d) d.open = true; });
    renderModal();
    renderPin();
    try { if (inTg) (ui.tab === 'home' && !modal) ? tg.BackButton.hide() : tg.BackButton.show(); } catch (e) {}
  }

  // ---------- действия ----------
  const byId = (arr, id) => arr.find((x) => x.id === id);
  const copyText = (txt, okMsg) => (navigator.clipboard && navigator.clipboard.writeText)
    ? navigator.clipboard.writeText(txt).then(() => toast(okMsg)).catch(() => prompt(T('toast.copy'), txt))
    : prompt(T('toast.copy'), txt);

  function contributeGoal(id, amount) {
    const g = byId(S.goals, id); if (!g) return [];
    const w = cfg.who, amt = Math.min(S.pts[w], Math.max(0, Math.floor(amount)));
    if (amt < 1) { hap('err'); return []; }
    S.pts[w] -= amt;
    if (w === 'b') g.byB = (Number(g.byB) || 0) + amt; else g.byA = (Number(g.byA) || 0) + amt;
    const saved = (Number(g.byA) || 0) + (Number(g.byB) || 0);
    addLog('fund', { w, n: amt, title: g.title }, w);
    hap('ok'); sfx(saved >= g.target ? 'win' : 'ok'); if (saved >= g.target) FX.confetti();
    toast(saved >= g.target ? T('toast.goalDone', { title: g.title }) : T('toast.goalAdd', { n: amt, g: cur().g }));
    notify(other(w), `🐷 ${T('log.fund', { name: pName(w), n: amt, g: cur().g, title: g.title })} (${saved}/${g.target})`);
    return ['goals', 'pts/' + w, 'log'];
  }

  function resolveRps(a, b) {
    const beats = { r: 's', p: 'r', s: 'p' };
    if (a === b) return 'draw';
    return beats[a] === b ? 'a' : 'b';
  }
  function checkTtt(b) {
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for (const [x, y, z] of lines) if (b[x] && b[x] === b[y] && b[y] === b[z]) return b[x] === 'X' ? 'a' : 'b';
    return b.every(Boolean) ? 'draw' : null;
  }

  const A = {
    tab(v) { if (ui.tab !== v) { ui.tab = v; hap(); window.scrollTo(0, 0); } return []; },
    goDates() { ui.tab = 'plans'; ui.planTab = 'dates'; hap(); window.scrollTo(0, 0); return []; },
    goGoals() { ui.tab = 'plans'; ui.planTab = 'dreams'; hap(); window.scrollTo(0, 0); return []; },
    goRewards() { ui.tab = 'store'; ui.storeTab = 'reward'; hap(); window.scrollTo(0, 0); return []; },
    setLang(v) { applyLang(v, true); hap(); return []; },
    who(v) { if (cfg.who !== v) { cfg.who = v; saveCfg(); hap(); toast(T('toast.who', { name: pName(v) })); autoCaptureTgId(); } return []; },
    toggleWho() { const nv = other(cfg.who); cfg.who = nv; saveCfg(); hap(); toast(T('toast.who', { name: pName(nv) })); autoCaptureTgId(); return []; },
    style(v) { if (!P[v]) return []; S.meta.style = v; hap(); return ['meta']; },
    taskCat(v) { ui.taskCat = v; hap(); return []; },
    storeTab(v) { ui.storeTab = v; hap(); return []; },
    planTab(v) { ui.planTab = v; hap(); return []; },
    dreamCat(v) { ui.dreamCat = v; hap(); return []; },
    dreamType(v) { ui.dreamType = v; hap(); return []; },
    wishFilter(v) { ui.wishFilter = v; hap(); return []; },
    toggleShopHist() { ui.showShopHist = !ui.showShopHist; return []; },
    toggleUsed() { ui.showUsed = !ui.showUsed; return []; },
    hideInstall() { cfg.hideInstall = true; saveCfg(); return []; },
    closeModal() { if (!isBusyAnim()) modal = null; return []; },
    doConfirm() { const fn = confirmCb; confirmCb = null; modal = null; return fn ? (fn() || []) : []; },

    // PIN
    startSetPin() { pinState = { mode: 'new', buf: '', first: '', err: '' }; return []; },
    removePin() { cfg.pinHash = ''; saveCfg(); toast(T('pin.removed')); return []; },
    pinCancel() { if (pinState.mode !== 'unlock') pinState = { mode: '', buf: '', first: '', err: '' }; return []; },
    pinBack() { pinState.buf = pinState.buf.slice(0, -1); pinState.err = ''; renderPin(); return '__skip__'; },
    pinKey(d) {
      if (!pinState.mode || pinState.buf.length >= 4) return '__skip__';
      pinState.buf += d; pinState.err = ''; hap();
      if (pinState.buf.length === 4) {
        const h = FX.hashPin(pinState.buf);
        if (pinState.mode === 'unlock') {
          if (h === cfg.pinHash) { pinState = { mode: '', buf: '', first: '', err: '' }; sfx('ok'); }
          else { pinState.buf = ''; pinState.err = T('pin.wrong'); sfx('err'); hap('err'); }
        } else if (pinState.mode === 'new') {
          pinState.first = pinState.buf; pinState.buf = ''; pinState.mode = 'confirm';
        } else if (pinState.mode === 'confirm') {
          if (pinState.buf === pinState.first) { cfg.pinHash = h; saveCfg(); pinState = { mode: '', buf: '', first: '', err: '' }; sfx('ok'); toast(T('pin.saved')); }
          else { pinState = { mode: 'new', buf: '', first: '', err: T('pin.mismatch') }; sfx('err'); }
        }
        render(); return '__skip__';
      }
      renderPin(); return '__skip__';
    },

    // Обнимашка, сундук, бонусы, вопрос дня
    sendHug() {
      const w = cfg.who;
      S.hug = { id: uid(), by: w, at: Date.now() };
      addLog('hug', { w }, w);
      FX.hearts(16); sfx('hug'); hap('ok'); toast(T('toast.hugSent'));
      notify(other(w), T('toast.hugFrom', { name: pName(w) }));
      return ['hug', 'log'];
    },
    openChest() {
      const w = cfg.who, td = localDay();
      if (S.daily[w].lastChest === td) return [];
      const amt = 5 + Math.floor(Math.random() * 11); // 5..15
      S.daily[w].lastChest = td; S.pts[w] += amt;
      addLog('chest', { w, n: amt }, w);
      FX.confetti(28); sfx('buy'); hap('ok'); toast(T('toast.chest', { n: amt, g: cur().g }));
      return ['daily/' + w, 'pts/' + w, 'log'];
    },
    openBonus7() { modal = { type: 'bonus7' }; hap(); return []; },
    claimBonus7() {
      const w = cfg.who, b7 = nextLoginDay(w);
      if (b7.claimed) return [];
      const item = BONUS7[b7.day - 1];
      S.daily[w].loginStreak = b7.day; S.daily[w].lastClaim = localDay();
      const dirty = ['daily/' + w, 'log'];
      addLog('b7', { w, d: b7.day }, w);
      FX.confetti(40); sfx('win'); hap('ok');
      if (item.type === 'pts') { S.pts[w] += item.v; dirty.push('pts/' + w); toast(T('toast.b7pts', { d: b7.day, n: item.v, g: cur().g })); }
      else if (item.type === 'x2') { S.daily[w].boostUntil = Date.now() + 86400000; toast(T('toast.b7x2')); }
      else {
        S.pts[w] += item.v; dirty.push('pts/' + w);
        const rews = S.rewards.filter((r) => (r.kind || 'reward') === 'reward');
        const pick = rews.length ? rTitle(rews[Math.floor(Math.random() * rews.length)]) : T('store.sboxTitle');
        S.owned.unshift({ id: uid(), title: pick, by: T('b7.title'), forWho: pName(w), kind: 'reward', at: Date.now() });
        dirty.push('owned');
        toast(T('toast.b7box', { g: cur().g, title: pick }));
      }
      return dirty;
    },
    openQod() { form = { qText: S.qod[cfg.who] || '' }; modal = { type: 'qod' }; hap(); return []; },
    saveQod() {
      const txt = (form.qText || '').trim(); if (!txt) { hap('err'); return []; }
      const w = cfg.who; S.qod[w] = txt; modal = null;
      const dirty = ['qod'];
      if (S.qod.a && S.qod.b && !S.qod.rewarded) {
        S.qod.rewarded = true; S.pts.a += QOD_PTS; S.pts.b += QOD_PTS;
        addLog('q', { n: QOD_PTS }, w);
        dirty.push('pts/a', 'pts/b', 'log');
        FX.confetti(28); sfx('win'); toast(T('toast.qBoth', { n: QOD_PTS, g: cur().g }));
        notify(other(w), T('log.q', { n: QOD_PTS, g: cur().g }));
      } else { sfx('ok'); toast(T('toast.qSaved')); }
      hap('ok'); return dirty;
    },

    // Настроение и записка
    openMood() { form = { moodText: '' }; modal = { type: 'mood' }; hap(); return []; },
    pickMood(v) { const [e, t] = v.split('|'), w = cfg.who; S.mood[w] = { e, t, at: Date.now() }; modal = null; hap('ok'); sfx('ok'); toast(`${e} ${t}`); notify(other(w), `${e} ${pName(w)}: ${t}`); return ['mood/' + w]; },
    saveCustomMood() { const t = (form.moodText || '').trim(); if (!t) return []; const w = cfg.who; S.mood[w] = { e: '💬', t, at: Date.now() }; modal = null; hap('ok'); sfx('ok'); toast(t); notify(other(w), `💬 ${pName(w)}: ${t}`); return ['mood/' + w]; },
    openNote() { form = { noteText: '' }; modal = { type: 'note' }; hap(); return []; },
    sendNote() { const text = (form.noteText || '').trim(); if (!text) return []; const w = cfg.who; S.note[w] = { text, at: Date.now(), read: false }; modal = null; hap('ok'); sfx('hug'); toast(T('toast.noteSent')); notify(other(w), `${T('home.noteFrom', { name: pName(w) })}\n${text}`); return ['note/' + w]; },
    readNote() { const ow = other(cfg.who); if (S.note[ow]) S.note[ow].read = true; hap('ok'); return ['note/' + ow]; },

    // Покупки
    addItem() { const t = draft.item.trim(); if (!t) { hap('err'); return []; } S.items.push({ id: uid(), text: t, done: false }); draft.item = ''; hap('ok'); return ['items']; },
    toggleItem(_, id) { const it = byId(S.items, id); if (!it) return []; it.done = !it.done; hap(); return ['items']; },
    delItem(_, id) { S.items = S.items.filter((x) => x.id !== id); hap(); return ['items']; },
    clearDone() {
      const done = S.items.filter((i) => i.done);
      done.forEach((i) => S.shopHist.unshift({ id: uid(), text: i.text, at: Date.now(), by: cfg.who }));
      if (S.shopHist.length > 30) S.shopHist.length = 30;
      S.items = S.items.filter((i) => !i.done); hap(); toast(T('toast.cleared'));
      return ['items', 'shopHist'];
    },
    clearShopHist() { S.shopHist = []; ui.showShopHist = false; return ['shopHist']; },
    readdItem(v) { if (!v) return []; S.items.push({ id: uid(), text: v, done: false }); hap('ok'); toast(T('toast.readded')); return ['items']; },
    editItem(_, id) { const it = byId(S.items, id); if (!it) return []; form = { text: it.text }; modal = { type: 'editItem', editId: id }; return []; },
    saveEditItem() { const it = byId(S.items, modal.editId), t = (form.text || '').trim(); if (it && t) it.text = t; modal = null; hap('ok'); return ['items']; },

    // Задания
    task(_, id) {
      const t = byId(S.tasks, id); if (!t) return [];
      const pen = t.kind === 'penalty', w = cfg.who;
      if (t.by) {
        const bw = t.by, pts = t.awardedPts || t.reward;
        S.pts[bw] = Math.max(0, S.pts[bw] + (pen ? pts : -pts));
        if (!pen) recordWeeklyStat(bw, t.cat, -1);
        t.by = null; t.pendingBy = null; t.doneAt = null; t.awardedPts = null; hap();
        return ['tasks', 'pts/' + bw, 'wstats'];
      }
      if (t.pendingBy) { t.pendingBy = null; hap(); toast(T('toast.pendOff')); return ['tasks']; }
      if (!pen && S.meta.confirmTasks) {
        t.pendingBy = w; hap('ok'); toast(T('toast.pendOn'));
        notify(other(w), `⏳ ${pName(w)}: «${t.title}» (+${t.reward} ${cur().g})`);
        return ['tasks'];
      }
      const amt = (!pen && isBoosted(w)) ? t.reward * 2 : t.reward;
      t.by = w; t.doneAt = Date.now(); t.awardedPts = amt;
      S.pts[w] = Math.max(0, S.pts[w] + (pen ? -amt : amt));
      if (!pen) recordWeeklyStat(w, t.cat, 1);
      addLog(pen ? 'pen' : 'task', { w, title: t.title, n: amt }, w);
      const sd = pen ? [] : recordStreak(w);
      hap(pen ? 'err' : 'ok'); sfx(pen ? 'err' : 'ok');
      toast(`${pen ? '−' : '+'}${amt} ${cur().g} · ${pName(w)}`);
      notify(other(w), `${pen ? '⚠️' : '✅'} ${T(pen ? 'log.pen' : 'log.task', { name: pName(w), title: t.title, n: amt, g: cur().g })}`);
      return ['tasks', 'pts/' + w, 'wstats', 'log', ...sd];
    },
    approveTask(_, id) {
      const t = byId(S.tasks, id); if (!t || !t.pendingBy) return [];
      const bw = t.pendingBy, amt = isBoosted(bw) ? t.reward * 2 : t.reward;
      t.by = bw; t.pendingBy = null; t.doneAt = Date.now(); t.awardedPts = amt;
      S.pts[bw] += amt; recordWeeklyStat(bw, t.cat, 1);
      addLog('approve', { by: cfg.who, w: bw, title: t.title, n: amt }, bw);
      const sd = recordStreak(bw);
      hap('ok'); sfx('ok'); toast(T('toast.approved', { n: amt, g: cur().g, name: pName(bw) }));
      notify(bw, `✅ ${T('log.approve', { by: pName(cfg.who), name: pName(bw), title: t.title, n: amt, g: cur().g })}`);
      return ['tasks', 'pts/' + bw, 'wstats', 'log', ...sd];
    },
    openAddTask() { const pen = ui.taskCat === 'Штрафы'; form = { kind: pen ? 'penalty' : 'task', title: '', cat: pen ? 'Штрафы' : (ui.taskCat !== 'Все' ? ui.taskCat : 'Дом'), reward: 10, repeat: 'none', assignedTo: '' }; modal = { type: 'addTask' }; hap(); return []; },
    editTask(_, id) { const t = byId(S.tasks, id); if (!t) return []; form = { kind: t.kind || 'task', title: t.title, cat: t.cat || 'Дом', reward: t.reward, repeat: t.repeat || 'none', assignedTo: t.assignedTo || '' }; modal = { type: 'addTask', editId: id }; hap(); return []; },
    fTaskKind(v) { form.kind = v; form.cat = v === 'penalty' ? 'Штрафы' : 'Дом'; hap(); return []; },
    saveTask() {
      const title = (form.title || '').trim(), reward = Math.max(1, parseInt(form.reward, 10) || 10);
      if (!title) { hap('err'); toast(T('toast.enterTitle')); return []; }
      const pen = form.kind === 'penalty';
      const patch = { title, cat: pen ? 'Штрафы' : (form.cat || 'Дом'), reward, kind: pen ? 'penalty' : 'task', repeat: pen ? 'none' : (form.repeat || 'none'), assignedTo: pen ? '' : (form.assignedTo || '') };
      if (modal.editId) { const t = byId(S.tasks, modal.editId); if (t) Object.assign(t, patch); }
      else {
        S.tasks.unshift({ id: uid(), ...patch, by: null, pendingBy: null, doneAt: null });
        if (patch.assignedTo && patch.assignedTo !== cfg.who) notify(patch.assignedTo, `📌 ${pName(cfg.who)} → «${title}» (+${reward} ${cur().g})`);
      }
      modal = null; hap('ok'); return ['tasks'];
    },
    delTask(_, id) { const t = byId(S.tasks, id); if (!t) return []; openConfirm(T('cfm.del'), T('cfm.delBody', { title: t.title }), T('del'), () => { S.tasks = S.tasks.filter((x) => x.id !== id); return ['tasks']; }); return []; },
    resetTasks() { openConfirm(T('cfm.reset'), T('cfm.resetBody'), T('cfm.resetBtn'), () => { S.tasks.forEach((t) => { t.by = null; t.pendingBy = null; t.doneAt = null; }); toast(T('toast.reset')); return ['tasks']; }); return []; },

    // Магазин, коробка-сюрприз, копилка
    openSbox() {
      const w = cfg.who, price = S.meta.sboxPrice || BAL_SBOX;
      const rews = S.rewards.filter((r) => (r.kind || 'reward') === 'reward');
      if (!rews.length) { toast(T('store.sboxNeed')); return []; }
      if (S.pts[w] < price) { hap('err'); return []; }
      S.pts[w] -= price;
      const pick = rTitle(rews[Math.floor(Math.random() * rews.length)]);
      S.owned.unshift({ id: uid(), title: pick, by: pName(w), forWho: pName(w), kind: 'reward', at: Date.now() });
      S.storeHist.unshift({ id: uid(), title: `🎁 ${pick}`, by: pName(w), price, at: Date.now() });
      if (S.storeHist.length > 30) S.storeHist.length = 30;
      addLog('sbox', { w, title: pick }, w);
      FX.confetti(40); sfx('win'); hap('ok'); toast(T('toast.sbox', { title: pick }));
      notify(other(w), T('log.sbox', { name: pName(w), title: pick }));
      return ['pts/' + w, 'owned', 'storeHist', 'log'];
    },
    buy(_, id) {
      const r = byId(S.rewards, id); if (!r) return [];
      const w = cfg.who; if (S.pts[w] < r.price) { hap('err'); return []; }
      const pun = r.kind === 'punish', title = rTitle(r);
      if (r.price > 0) S.pts[w] -= r.price;
      const forWho = pun ? pName(other(w)) : pName(w);
      S.owned.unshift({ id: uid(), title, by: pName(w), forWho, kind: pun ? 'punish' : 'reward', at: Date.now() });
      S.storeHist.unshift({ id: uid(), title, by: pName(w), price: r.price, at: Date.now() });
      if (S.storeHist.length > 30) S.storeHist.length = 30;
      addLog(pun ? 'give' : 'buy', { w, title }, w);
      FX.confetti(26); sfx('buy'); hap('ok');
      toast(pun ? T('toast.dareFor', { name: forWho }) : T('toast.bought', { title }));
      notify(other(w), `${pun ? '⚡' : '🎁'} ${T(pun ? 'log.give' : 'log.buy', { name: pName(w), title })}`);
      return r.price > 0 ? ['owned', 'storeHist', 'pts/' + w, 'log'] : ['owned', 'storeHist', 'log'];
    },
    use(_, id) {
      const o = byId(S.owned, id); if (!o) return [];
      o.used = true; o.usedAt = Date.now();
      const act = S.owned.filter((x) => !x.used), used = S.owned.filter((x) => x.used).slice(0, 20);
      S.owned = [...act, ...used];
      addLog(o.kind === 'punish' ? 'dareDone' : 'used', { title: o.title }, cfg.who);
      hap('ok'); sfx('ok'); toast(T(o.kind === 'punish' ? 'toast.good' : 'toast.enjoy'));
      notify(other(cfg.who), `${o.kind === 'punish' ? '✅' : '✨'} ${T(o.kind === 'punish' ? 'log.dareDone' : 'log.used', { title: o.title })}`);
      return ['owned', 'log'];
    },
    clearUsed() { S.owned = S.owned.filter((x) => !x.used); ui.showUsed = false; return ['owned']; },
    openAddReward() { const pun = ui.storeTab === 'punish'; form = { kind: pun ? 'punish' : 'reward', title: '', price: pun ? 0 : 150, bg: COLORS[Math.floor(Math.random() * COLORS.length)], img: '' }; modal = { type: 'addReward' }; hap(); return []; },
    editReward(_, id) { const r = byId(S.rewards, id); if (!r) return []; form = { kind: r.kind || 'reward', title: r.title, price: r.price, bg: r.bg || COLORS[0], img: r.img || '' }; modal = { type: 'addReward', editId: id }; hap(); return []; },
    fRewKind(v) { form.kind = v; const p = Number(form.price); if (v === 'punish' && p === 150) form.price = 0; if (v === 'reward' && p === 0) form.price = 150; hap(); return []; },
    fBg(v) { form.bg = v; hap(); return []; },
    fRewImg(v) { form.img = v || ''; hap(); return []; },
    pickRewPhoto() { const el = document.getElementById('rewFile'); if (el) el.click(); return '__skip__'; },
    saveReward() {
      const title = (form.title || '').trim(), price = Math.max(0, parseInt(form.price, 10) || 0);
      if (!title) { hap('err'); toast(T('toast.enterTitle')); return []; }
      const pun = form.kind === 'punish', patch = { title, price, bg: form.bg || COLORS[0], kind: pun ? 'punish' : 'reward', img: pun ? '' : (form.img || '') };
      if (modal.editId) { const r = byId(S.rewards, modal.editId); if (r) Object.assign(r, patch); }
      else { S.rewards.unshift({ id: uid(), ...patch }); ui.storeTab = patch.kind; }
      modal = null; hap('ok'); return ['rewards'];
    },
    delReward(_, id) { const r = byId(S.rewards, id); if (!r) return []; openConfirm(T('cfm.del'), T('cfm.delBody', { title: r.title }), T('del'), () => { S.rewards = S.rewards.filter((x) => x.id !== id); return ['rewards']; }); return []; },
    openAddGoal() { form = { title: '', target: 500, bg: COLORS[Math.floor(Math.random() * COLORS.length)] }; modal = { type: 'addGoal' }; hap(); return []; },
    editGoal(_, id) { const g = byId(S.goals, id); if (!g) return []; form = { title: g.title, target: g.target, bg: g.bg || COLORS[2] }; modal = { type: 'addGoal', editId: id }; hap(); return []; },
    saveGoal() {
      const title = (form.title || '').trim(), target = Math.max(10, parseInt(form.target, 10) || 500);
      if (!title) { toast(T('toast.enterTitle')); return []; }
      if (modal.editId) { const g = byId(S.goals, modal.editId); if (g) { g.title = title; g.target = target; g.bg = form.bg; } }
      else S.goals.unshift({ id: uid(), title, target, byA: 0, byB: 0, bg: form.bg || COLORS[2] });
      modal = null; hap('ok'); return ['goals'];
    },
    delGoal(_, id) { const g = byId(S.goals, id); if (!g) return []; openConfirm(T('cfm.del'), T('cfm.delBody', { title: g.title }), T('del'), () => { S.goals = S.goals.filter((x) => x.id !== id); return ['goals']; }); return []; },
    fundQuick(v, id) { return contributeGoal(id, Number(v)); },
    openFund(_, id) { form = { amount: Math.min(50, S.pts[cfg.who]) }; modal = { type: 'fundGoal', goalId: id }; hap(); return []; },
    saveFund() { const id = modal.goalId, amt = Number(form.amount); modal = null; return contributeGoal(id, amt); },
    claimGoal(_, id) {
      const g = byId(S.goals, id); if (!g) return [];
      S.goals = S.goals.filter((x) => x.id !== id);
      S.owned.unshift({ id: uid(), title: g.title, by: `${pName('a')} & ${pName('b')}`, forWho: '__both__', kind: 'reward', at: Date.now() });
      addLog('goal', { title: g.title }, cfg.who);
      FX.confetti(36); sfx('win'); hap('ok'); toast(T('toast.goalClaimed'));
      return ['goals', 'owned', 'log'];
    },

    // Колесо фортуны (теперь с редактированием фантов!)
    openWheel() { wheelState = { mode: wheelState.mode || 'punish', rot: wheelState.rot % 360, spinning: false, winner: null, editing: false }; modal = { type: 'wheel' }; hap(); return []; },
    wheelMode(m) { if (wheelState.spinning) return []; wheelState.mode = m; wheelState.winner = null; wheelState.editing = false; hap(); return []; },
    wheelEditToggle() { wheelState.editing = !wheelState.editing; if (wheelState.editing) form = { wheelLines: getWheelItems(wheelState.mode).join('\n') }; return []; },
    saveWheel() {
      const lines = (form.wheelLines || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 14);
      if (lines.length < 2) { toast(T('wheel.min2')); return []; }
      wheelState.editing = false; wheelState.winner = null; hap('ok');
      if (wheelState.mode === 'punish') {
        const keep = S.rewards.filter((r) => (r.kind || 'reward') !== 'punish');
        const old = S.rewards.filter((r) => r.kind === 'punish');
        const next = lines.map((title, i) => {
          const prev = old.find((o) => o.title === title);
          return prev || { id: uid() + i, title, price: 0, bg: COLORS[i % COLORS.length], kind: 'punish' };
        });
        S.rewards = [...keep, ...next];
        toast(T('toast.daresUpdated'));
        return ['rewards'];
      }
      S.wheel[wheelState.mode] = lines;
      return ['wheel'];
    },
    spinWheel() {
      if (wheelState.spinning) return '__skip__';
      const items = getWheelItems(wheelState.mode);
      wheelState.spinning = true; wheelState.winner = null;
      wheelState.rot += 1440 + Math.random() * 1440;
      const svgEl = document.getElementById('wsvg'), resEl = document.getElementById('wres'), btn = document.querySelector('[data-a="spinWheel"]');
      if (resEl) resEl.textContent = T('wheel.spinning');
      if (svgEl) svgEl.style.transform = `rotate(${wheelState.rot}deg)`;
      if (btn) btn.disabled = true;
      for (let i = 0; i < 12; i++) setTimeout(() => sfx('tick'), i * (120 + i * 16));
      hap();
      setTimeout(() => {
        const step = 360 / items.length, orig = (360 - (wheelState.rot % 360)) % 360;
        wheelState.winner = items[Math.floor(orig / step) % items.length];
        wheelState.spinning = false; hap('ok'); sfx('win'); FX.confetti(24);
        renderModal(); if (renderPending) safeRender();
      }, 3900);
      return '__skip__';
    },
    assignWheel(w) {
      if (!wheelState.winner) return [];
      const title = wheelState.winner;
      S.owned.unshift({ id: uid(), title, by: pName(cfg.who), forWho: pName(w), kind: 'punish', at: Date.now() });
      addLog('rnd', { w, title }, w);
      notify(w === cfg.who ? other(w) : w, T('log.rnd', { name: pName(w), title }));
      modal = null; hap('ok'); toast(T('toast.dareAssigned', { name: pName(w) }));
      return ['owned', 'log'];
    },

    // Мини-игры
    openGames() { modal = { type: 'games' }; hap(); return []; },
    gameTab(t) { if (!gameState.spinning) { gameState.tab = t; gameState.bEditing = false; hap(); } return []; },
    bEditToggle() { gameState.bEditing = !gameState.bEditing; if (gameState.bEditing) form = { bottleLines: (S.bottle.length ? S.bottle : defBottle()).join('\n') }; return []; },
    saveBottle() {
      const lines = (form.bottleLines || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 12);
      if (lines.length < 2) { toast(T('wheel.min2')); return []; }
      S.bottle = lines; gameState.bEditing = false; gameState.bWinner = null; hap('ok'); return ['bottle'];
    },
    spinBottle() {
      if (gameState.spinning) return '__skip__';
      const items = S.bottle.length ? S.bottle : defBottle();
      gameState.spinning = true; gameState.bWinner = null;
      gameState.bRot += 1080 + Math.random() * 1440;
      const el = document.getElementById('bsvg'), res = document.getElementById('bres'), btn = document.querySelector('[data-a="spinBottle"]');
      if (el) el.style.transform = `rotate(${gameState.bRot}deg)`;
      if (res) res.textContent = T('wheel.spinning');
      if (btn) btn.disabled = true;
      for (let i = 0; i < 10; i++) setTimeout(() => sfx('tick'), i * (130 + i * 16));
      setTimeout(() => {
        const step = 360 / items.length, ang = ((gameState.bRot % 360) + 360 + step / 2) % 360;
        gameState.bWinner = items[Math.floor(ang / step) % items.length];
        gameState.bTurn = other(gameState.bTurn);
        gameState.spinning = false; sfx('win'); hap('ok');
        renderModal(); if (renderPending) safeRender();
      }, 3500);
      return '__skip__';
    },
    togglePass() { gameState.passMode = !gameState.passMode; gameState.passStep = 'a'; gameState.passA = null; return []; },
    rpsPick(m) {
      const r = S.game.rps;
      if (gameState.passMode) {
        if (gameState.passStep === 'a') { gameState.passA = m; gameState.passStep = 'b'; hap(); return []; }
        r.a = gameState.passA; r.b = m; gameState.passStep = 'done';
      } else {
        r[cfg.who] = m;
      }
      if (r.a && r.b) {
        const res = resolveRps(r.a, r.b);
        if (res === 'draw') { r.last = T('bets.drawRes'); sfx('ok'); return ['game']; }
        r.last = T('bets.winner', { name: pName(res) });
        const d = awardGamePts(res, T('games.rps'));
        return ['game', ...d];
      }
      hap(); return ['game'];
    },
    rpsReset() { S.game.rps = { a: null, b: null, round: (S.game.rps.round || 1) + 1, last: S.game.rps.last }; gameState.passStep = 'a'; gameState.passA = null; return ['game']; },
    tttMove(_, i) {
      const t = S.game.ttt; if (t.win || t.b[i]) return [];
      t.b[i] = t.turn === 'a' ? 'X' : 'O';
      const w = checkTtt(t.b);
      if (w) {
        t.win = w;
        if (w === 'draw') { sfx('ok'); return ['game']; }
        return ['game', ...awardGamePts(w, T('games.ttt'))];
      }
      t.turn = other(t.turn); hap(); return ['game'];
    },
    tttReset() { S.game.ttt = { b: Array(9).fill(''), turn: 'a', win: null }; return ['game']; },

    // Банка, споры, моменты, капсулы
    openJar() { jarPick = ''; modal = { type: 'jar' }; hap(); return []; },
    pullJar() {
      if (!S.jar.length) return [];
      jarPick = S.jar[Math.floor(Math.random() * S.jar.length)].text;
      sfx('win'); hap('ok'); renderModal();
      const ic = document.getElementById('jarIc'); if (ic) { ic.classList.remove('shake'); void ic.offsetWidth; ic.classList.add('shake'); }
      return '__skip__';
    },
    addJar() { const t = draft.jar.trim(); if (!t) return []; S.jar.push({ id: uid(), text: t }); draft.jar = ''; hap('ok'); return ['jar']; },
    delJar(_, id) { S.jar = S.jar.filter((x) => x.id !== id); return ['jar']; },

    openBets() { form = { betTitle: '', betStake: 25 }; modal = { type: 'bets' }; hap(); return []; },
    addBet() { const title = (form.betTitle || '').trim(), stake = Math.max(1, parseInt(form.betStake, 10) || 20); if (!title) return []; S.bets.unshift({ id: uid(), title, stake, winner: null, at: Date.now() }); form.betTitle = ''; hap('ok'); return ['bets']; },
    winBet(v, id) {
      const b = byId(S.bets, id); if (!b || b.winner) return [];
      b.winner = v; toast(T('toast.betDone'));
      if (v === 'draw') return ['bets'];
      const l = other(v), amt = Math.min(b.stake, S.pts[l]);
      S.pts[l] -= amt; S.pts[v] += amt;
      addLog('bet', { title: b.title, w: v, n: amt }, v);
      FX.confetti(30); sfx('win');
      return ['bets', 'pts/a', 'pts/b', 'log'];
    },

    openMoments() { form = { momText: '', momImg: '' }; modal = { type: 'moments' }; hap(); return []; },
    pickMomPhoto() { const el = document.getElementById('momFile'); if (el) el.click(); return '__skip__'; },
    addMoment() {
      const text = (form.momText || '').trim(); if (!text && !form.momImg) return [];
      S.moments.unshift({ id: uid(), by: cfg.who, text, img: form.momImg || '', at: Date.now() });
      form = { momText: '', momImg: '' }; hap('ok'); sfx('ok'); return ['moments'];
    },
    delMoment(_, id) { openConfirm(T('cfm.del'), T('cfm.delBody', { title: '📸' }), T('del'), () => { S.moments = S.moments.filter((x) => x.id !== id); return ['moments']; }); return []; },

    openCapsules() { const d = new Date(); d.setMonth(d.getMonth() + 1); form = { capDate: localDay(d), capText: '' }; modal = { type: 'capsules' }; hap(); return []; },
    addCapsule() {
      const text = (form.capText || '').trim(); if (!text || !form.capDate) return [];
      S.capsules.unshift({ id: uid(), by: cfg.who, text, unlockDate: form.capDate, opened: false, at: Date.now() });
      form.capText = ''; hap('ok'); sfx('hug'); return ['capsules'];
    },
    openCapsule(_, id) { const c = byId(S.capsules, id); if (!c || localDay() < c.unlockDate) return []; c.opened = true; FX.hearts(14); sfx('win'); return ['capsules']; },
    delCapsule(_, id) { openConfirm(T('cfm.del'), T('cfm.delBody', { title: '⏳' }), T('del'), () => { S.capsules = S.capsules.filter((x) => x.id !== id); return ['capsules']; }); return []; },

    // Мечты (банки-копилки), вишлист, даты, фильмы, расходы
    openAddDream() { form = { title: '', type: 'Мечта', target: '', saved: 0 }; modal = { type: 'addDream' }; hap(); return []; },
    editDream(_, id) { const d = byId(S.dreams, id); if (!d) return []; form = { title: d.title, type: d.type, target: d.target || '', saved: d.saved || 0 }; modal = { type: 'addDream', editId: id }; hap(); return []; },
    saveDream() {
      const title = (form.title || '').trim(); if (!title) { toast(T('toast.enterTitle')); return []; }
      const target = Math.max(0, Math.round(Number(form.target) || 0));
      const saved = Math.max(0, Math.round(Number(form.saved) || 0));
      if (modal.editId) {
        const d = byId(S.dreams, modal.editId);
        if (d) { d.title = title; d.type = form.type || 'Желание'; d.target = target; d.saved = saved; }
      } else {
        S.dreams.unshift({ id: uid(), title, type: form.type || 'Мечта', target, saved, byA: cfg.who === 'a' ? saved : 0, byB: cfg.who === 'b' ? saved : 0, done: false, hist: saved ? [{ by: cfg.who, amt: saved, at: Date.now() }] : [] });
      }
      modal = null; hap('ok'); return ['dreams'];
    },
    openDreamJar(_, id) { form = { jarAmt: '' }; modal = { type: 'dreamJar', dreamId: id }; hap(); return []; },
    putDreamQuick(v, id) { form.jarAmt = String(Number(v) || 0); return A.saveDreamJar(null, id); },
    saveDreamJar(_, id) {
      const d = byId(S.dreams, id || (modal && modal.dreamId)); if (!d) return [];
      const amt = Math.round(Number(form.jarAmt) || 0);
      if (!amt) { hap('err'); return []; }
      const w = cfg.who, prev = d.saved || 0, next = Math.max(0, prev + amt), diff = next - prev;
      if (!diff) return [];
      d.saved = next;
      if (w === 'b') d.byB = Math.max(0, (d.byB || 0) + diff); else d.byA = Math.max(0, (d.byA || 0) + diff);
      d.hist = [{ by: w, amt: diff, at: Date.now() }, ...(d.hist || [])].slice(0, 20);
      form.jarAmt = '';
      const mc = moneyCur();
      const dirty = ['dreams'];
      if (diff > 0) {
        addLog('dreamPut', { w, n: diff.toLocaleString(), c: mc, title: d.title }, w);
        dirty.push('log');
        const reached = d.target > 0 && prev < d.target && next >= d.target;
        sfx(reached ? 'win' : 'buy'); if (reached) FX.confetti(36);
        toast(reached ? T('toast.dreamTrue') : T('toast.jarPut', { n: diff.toLocaleString(), c: mc }));
        notify(other(w), T('log.dreamPut', { name: pName(w), n: diff.toLocaleString(), c: mc, title: d.title }));
      } else {
        sfx('ok'); toast(T('toast.jarTake', { n: Math.abs(diff).toLocaleString(), c: mc }));
      }
      hap('ok'); return dirty;
    },
    toggleDreamDone(_, id) {
      const d = byId(S.dreams, id); if (!d) return [];
      d.done = !d.done;
      if (d.done) { addLog('dream', { title: d.title }, cfg.who); FX.confetti(32); sfx('win'); toast(T('toast.dreamTrue')); return ['dreams', 'log']; }
      hap(); return ['dreams'];
    },
    delDream(_, id) { const d = byId(S.dreams, id); if (!d) return []; openConfirm(T('cfm.del'), T('cfm.delBody', { title: d.title }), T('del'), () => { S.dreams = S.dreams.filter((x) => x.id !== id); return ['dreams']; }); return []; },

    openAddWish() { form = { owner: cfg.who, title: '', price: '', url: '' }; modal = { type: 'addWish' }; hap(); return []; },
    editWish(_, id) { const w = byId(S.wish, id); if (!w) return []; form = { owner: w.owner, title: w.title, price: w.price || '', url: w.url || '' }; modal = { type: 'addWish', editId: id }; hap(); return []; },
    saveWish() {
      const title = (form.title || '').trim(); if (!title) { toast(T('toast.enterTitle')); return []; }
      const patch = { owner: form.owner === 'b' ? 'b' : 'a', title, price: (form.price || '').trim(), url: (form.url || '').trim() };
      if (modal.editId) { const w = byId(S.wish, modal.editId); if (w) Object.assign(w, patch); }
      else { S.wish.unshift({ id: uid(), ...patch, bookedBy: null, done: false }); if (patch.owner === cfg.who) notify(other(cfg.who), `🎁 ${pName(cfg.who)} → «${title}»`); }
      modal = null; hap('ok'); return ['wish'];
    },
    bookWish(_, id) { const w = byId(S.wish, id); if (!w || w.owner === cfg.who) return []; w.bookedBy = w.bookedBy === cfg.who ? null : cfg.who; hap('ok'); toast(T(w.bookedBy ? 'toast.booked' : 'toast.unbooked')); return ['wish']; },
    doneWish(_, id) { const w = byId(S.wish, id); if (!w) return []; w.done = !w.done; hap('ok'); return ['wish']; },
    delWish(_, id) { const w = byId(S.wish, id); if (!w) return []; openConfirm(T('cfm.del'), T('cfm.delBody', { title: w.title }), T('del'), () => { S.wish = S.wish.filter((x) => x.id !== id); return ['wish']; }); return []; },

    openAddDate() { form = { icon: '❤️', title: '', date: '', repeat: true }; modal = { type: 'addDate' }; hap(); return []; },
    editDate(_, id) { const d = byId(S.dates, id); if (!d) return []; form = { icon: d.icon || '❤️', title: d.title, date: d.date, repeat: !!d.repeat }; modal = { type: 'addDate', editId: id }; hap(); return []; },
    fIcon(v) { form.icon = v; hap(); return []; },
    saveDate() {
      const title = (form.title || '').trim(); if (!title || !form.date) { toast(T('toast.needDate')); return []; }
      const patch = { icon: form.icon || '❤️', title, date: form.date, repeat: !!form.repeat };
      if (modal.editId) { const d = byId(S.dates, modal.editId); if (d) Object.assign(d, patch); }
      else S.dates.push({ id: uid(), ...patch });
      modal = null; hap('ok'); return ['dates'];
    },
    delDate(_, id) { const d = byId(S.dates, id); if (!d) return []; openConfirm(T('cfm.del'), T('cfm.delBody', { title: d.title }), T('del'), () => { S.dates = S.dates.filter((x) => x.id !== id); return ['dates']; }); return []; },

    openAddMovie() { form = { title: '' }; modal = { type: 'addMovie' }; hap(); return []; },
    saveMovie() { const title = (form.title || '').trim(); if (!title) return []; S.movies.unshift({ id: uid(), title, vA: cfg.who === 'a' ? 1 : 0, vB: cfg.who === 'b' ? 1 : 0, matched: false, watched: false }); modal = null; hap('ok'); return ['movies']; },
    voteMovie(v, id) {
      const m = byId(S.movies, id); if (!m) return [];
      const k = cfg.who === 'b' ? 'vB' : 'vA', nv = Number(v);
      m[k] = m[k] === nv ? 0 : nv;
      const dirty = ['movies'];
      if (m.vA === 1 && m.vB === 1 && !m.matched) {
        m.matched = true; S.pts.a += MOVIE_MATCH_PTS; S.pts.b += MOVIE_MATCH_PTS;
        addLog('match', { title: m.title, n: MOVIE_MATCH_PTS }, cfg.who);
        dirty.push('pts/a', 'pts/b', 'log');
        FX.confetti(30); sfx('win'); toast(T('toast.match', { n: MOVIE_MATCH_PTS, g: cur().g }));
        notify(other(cfg.who), T('log.match', { title: m.title, n: MOVIE_MATCH_PTS, g: cur().g }));
      } else hap();
      return dirty;
    },
    watchMovie(_, id) { const m = byId(S.movies, id); if (!m) return []; m.watched = !m.watched; hap(); return ['movies']; },
    delMovie(_, id) { S.movies = S.movies.filter((x) => x.id !== id); return ['movies']; },

    openAddExp() { form = { title: '', amount: '', cat: 'c1', by: cfg.who }; modal = { type: 'addExp' }; hap(); return []; },
    saveExp() {
      const title = (form.title || '').trim(), amount = Math.round(Number(form.amount) || 0);
      if (!title || amount < 1) { toast(T('toast.enterTitle')); return []; }
      S.expenses.unshift({ id: uid(), title, amount, cat: form.cat || 'c5', by: form.by === 'b' ? 'b' : 'a', month: ui.expMonth, at: Date.now() });
      modal = null; hap('ok'); return ['expenses'];
    },
    delExp(_, id) { S.expenses = S.expenses.filter((x) => x.id !== id); return ['expenses']; },

    // Настройки
    openSettings() {
      form = {
        nameA: S.meta.nameA, nameB: S.meta.nameB, avA: S.meta.avA || '', avB: S.meta.avB || '', couplePhoto: S.meta.couplePhoto || '',
        startDate: S.meta.startDate || '', style: S.meta.style || 'hearts', currency: S.meta.currency || '',
        confirmTasks: !!S.meta.confirmTasks, sboxPrice: S.meta.sboxPrice || BAL_SBOX,
        chatA: S.meta.chatA || '', chatB: S.meta.chatB || '',
        who: cfg.who, theme: cfg.theme, sound: cfg.sound !== false,
        url: cfg.url, room: cfg.room, notifyUrl: cfg.notifyUrl, notifySecret: cfg.notifySecret
      };
      modal = { type: 'settings' }; hap(); return [];
    },
    fWho(v) { form.who = v; hap(); return []; },
    fTheme(v) { if (!THEMES[v]) return []; form.theme = v; cfg.theme = v; applyTheme(); saveCfg(); hap(); return []; },
    fStyle(v) { if (!P[v]) return []; form.style = v; S.meta.style = v; hap(); return ['meta']; },
    fCur(v) { form.currency = String(v || '').slice(0, 5); hap(); return []; },
    fAv(v) { const [w, em] = v.split('|'); form[w === 'b' ? 'avB' : 'avA'] = em; hap(); return []; },
    pickPhoto(w) { const el = document.getElementById(w === 'b' ? 'avFileB' : 'avFileA'); if (el) el.click(); return '__skip__'; },
    pickCouplePhoto() { const el = document.getElementById('coupleFile'); if (el) el.click(); return '__skip__'; },
    clearCouplePhoto() { form.couplePhoto = ''; hap(); return []; },
    genRoom() { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = 'duozy-'; for (let i = 0; i < 8; i++) s += c[Math.floor(Math.random() * c.length)]; form.room = s; hap(); return []; },
    rebalance() {
      S.tasks.forEach((t) => { if (BAL_TASKS[t.id] != null) t.reward = BAL_TASKS[t.id]; });
      S.rewards.forEach((r) => { if (BAL_REWARDS[r.id] != null) r.price = BAL_REWARDS[r.id]; });
      S.meta.sboxPrice = BAL_SBOX; form.sboxPrice = BAL_SBOX;
      toast(T('toast.rebal')); sfx('ok');
      return ['tasks', 'rewards', 'meta'];
    },
    saveSettings() {
      const sp = sample(), nA = (form.nameA || '').trim() || sp.names[0], nB = (form.nameB || '').trim() || sp.names[1];
      const cA = cleanId(form.chatA), cB = cleanId(form.chatB), sbp = Math.max(10, parseInt(form.sboxPrice, 10) || BAL_SBOX);
      const st = P[form.style] ? form.style : S.meta.style, curr = String(form.currency || '').trim().slice(0, 5);
      const metaChanged = nA !== S.meta.nameA || nB !== S.meta.nameB || st !== S.meta.style || curr !== (S.meta.currency || '') ||
        (form.avA || '') !== (S.meta.avA || '') || (form.avB || '') !== (S.meta.avB || '') ||
        (form.couplePhoto || '') !== (S.meta.couplePhoto || '') ||
        (form.startDate || '') !== (S.meta.startDate || '') || !!form.confirmTasks !== !!S.meta.confirmTasks ||
        sbp !== (S.meta.sboxPrice || BAL_SBOX) || cA !== (S.meta.chatA || '') || cB !== (S.meta.chatB || '');
      Object.assign(S.meta, { nameA: nA, nameB: nB, style: st, currency: curr, avA: form.avA || '', avB: form.avB || '', couplePhoto: form.couplePhoto || '', startDate: form.startDate || '', confirmTasks: !!form.confirmTasks, sboxPrice: sbp, chatA: cA, chatB: cB });
      const newUrl = cleanUrl(form.url), newRoom = cleanRoom(form.room), syncChanged = newUrl !== cfg.url || newRoom !== cfg.room;
      Object.assign(cfg, { who: form.who === 'b' ? 'b' : 'a', theme: THEMES[form.theme] ? form.theme : 'lavender', sound: !!form.sound, url: newUrl, room: newRoom, notifyUrl: cleanUrl(form.notifyUrl), notifySecret: String(form.notifySecret || '').trim() });
      saveCfg(); applyTheme(); modal = null; hap('ok'); toast(T('toast.saved'));
      if (syncChanged) startSync();
      return metaChanged ? ['meta'] : [];
    },
    dropSync() { cfg.room = ''; form.room = ''; saveCfg(); stopSync(); setSyncState('off', 'local'); toast(T('toast.syncOff')); return []; },
    syncNow() { pullSync(true); flushSync(); return []; },
    copyInvite() {
      if (!hasSync()) return [];
      const payload = { u: cfg.url, r: cfg.room };
      if (cfg.notifyUrl) payload.nu = cfg.notifyUrl;
      if (cfg.notifySecret) payload.ns = cfg.notifySecret;
      let bin = ''; new TextEncoder().encode(JSON.stringify(payload)).forEach((b) => { bin += String.fromCharCode(b); });
      const isLocalOrigin = /^(capacitor:|https?:\/\/localhost(?::|\/|$))/.test(location.origin);
      const base = (inNative || isLocalOrigin) ? 'https://tight-bush-706e.tania32411.workers.dev/' : (location.origin + location.pathname);
      copyText(base + '#pair=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), T('toast.linkCopied'));
      return [];
    },
    copyConfig() {
      copyText(`window.DUOZY_DEFAULTS = ${JSON.stringify({ firebaseUrl: form.url || cfg.url, room: form.room || cfg.room, notifyUrl: form.notifyUrl || cfg.notifyUrl, notifySecret: form.notifySecret || cfg.notifySecret }, null, 2)};`, T('toast.cfgCopied'));
      return [];
    },
    testNotify() {
      const url = cleanUrl(form.notifyUrl || cfg.notifyUrl), ids = [cleanId(form.chatA), cleanId(form.chatB)].filter(Boolean);
      if (!url || !ids.length) { toast(T('toast.needNotify')); return []; }
      fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatIds: ids, text: T('tg.test'), secret: form.notifySecret || '' }) })
        .then((r) => toast(r.ok ? T('toast.testOk') : T('toast.testErr', { code: r.status }))).catch(() => toast(T('toast.testFail')));
      return [];
    },
    reqNotif() {
      if ('Notification' in window) Notification.requestPermission().then((p) => toast(T(p === 'granted' ? 'toast.notifOk' : 'toast.notifNo')));
      return [];
    },
    install() {
      if (inTg && tg && tg.addToHomeScreen) { tg.addToHomeScreen(); return []; }
      if (installEvt) { installEvt.prompt(); installEvt.userChoice.then(() => { installEvt = null; render(); }); }
      return [];
    },
    fullscreen() { try { if (inTg && tg.requestFullscreen) tg.requestFullscreen(); } catch (e) {} return []; },
    exportData() {
      const json = JSON.stringify(S, null, 2);
      if (inNative) {
        native.exportBackup(json, 'my-vdvoem-backup.json').then((ok) => { if (ok) toast(T('toast.backupSaved')); });
        return [];
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'my-vdvoem-backup.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast(T('toast.backupSaved')); return [];
    },
    importData() { document.getElementById('impFile').click(); return '__skip__'; }
  };

  function bindImageInput(id, maxSide, quality, onDone) {
    document.getElementById(id).addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => {
        const c = document.createElement('canvas'), ctx = c.getContext('2d');
        if (maxSide === 128 || maxSide === 200) {
          c.width = maxSide; c.height = maxSide;
          const side = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, maxSide, maxSide);
        } else {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
          ctx.drawImage(img, 0, 0, c.width, c.height);
        }
        URL.revokeObjectURL(url); onDone(c.toDataURL('image/jpeg', quality)); renderModal();
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast(T('toast.badPhoto')); };
      img.src = url; e.target.value = '';
    });
  }
  bindImageInput('avFileA', 128, 0.78, (d) => { form.avA = d; });
  bindImageInput('avFileB', 128, 0.78, (d) => { form.avB = d; });
  bindImageInput('coupleFile', 200, 0.80, (d) => { form.couplePhoto = d; });
  bindImageInput('rewFile', 480, 0.78, (d) => { form.img = d; });
  bindImageInput('momFile', 640, 0.72, (d) => { form.momImg = d; });

  document.getElementById('impFile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { S = normalizeState(JSON.parse(r.result)); markDirty(ALL_KEYS); modal = null; render(); toast(T('toast.backupLoaded')); } catch (err) { toast(T('toast.badFile')); } };
    r.readAsText(f); e.target.value = '';
  });

  document.addEventListener('click', (e) => {
    if (e.target.dataset && e.target.dataset.a === 'closeModalOv') { if (!isBusyAnim()) { modal = null; render(); } return; }
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled || b.dataset.a === 'closeModalOv') return;
    const fn = A[b.dataset.a]; if (!fn) return;
    const res = fn(b.dataset.v, b.dataset.id != null ? Number(b.dataset.id) : undefined);
    if (res === '__skip__') return;
    render();
    if (Array.isArray(res) && res.length) markDirty(res);
  });
  document.addEventListener('input', (e) => {
    if (e.target.dataset.d) draft[e.target.dataset.d] = e.target.value;
    if (e.target.dataset.f) form[e.target.dataset.f] = e.target.value;
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset.f) form[e.target.dataset.f] = e.target.value;
    if (e.target.dataset.fc) form[e.target.dataset.fc] = e.target.checked;
    if (e.target.dataset.ui) { ui[e.target.dataset.ui] = e.target.value; render(); }
  });
  document.addEventListener('focusout', () => setTimeout(() => { if (renderPending && !isTyping() && !isBusyAnim()) safeRender(); }, 80));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !isBusyAnim()) { modal = null; render(); return; }
    const k = e.target.dataset && e.target.dataset.d;
    if (!k || e.key !== 'Enter') return;
    const act = k === 'item' ? 'addItem' : k === 'jar' ? 'addJar' : '';
    if (!act || !A[act]) return;
    const dirty = A[act]() || []; render();
    if (Array.isArray(dirty) && dirty.length) markDirty(dirty);
    const el = document.getElementById(k === 'item' ? 'ni' : '');
    if (el) el.focus();
  });

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; render(); });
  if (!inNative && 'serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));

  if (inTg) {
    try {
      tg.ready(); tg.expand();
      if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
      tg.BackButton.onClick(() => { if (modal && !isBusyAnim()) modal = null; else if (!modal) ui.tab = 'home'; hap(); render(); });
    } catch (e) {}
  }

  loadInitial((paired) => {
    checkRecurring();
    render();
    autoCaptureTgId();
    if (paired) toast(T('toast.paired'));
    startSync();
    if (inNative) {
      native.hideSplash();
      native.onBack((canGoBack, exitApp) => {
        if (pinState.mode) return;
        if (modal && !isBusyAnim()) { modal = null; hap(); render(); }
        else if (ui.tab !== 'home') { ui.tab = 'home'; hap(); render(); }
        else { exitApp(); }
      });
      native.onPairUrl((url) => applyPairUrl(url));
    }
  });
})();
