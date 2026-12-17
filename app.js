(() => {
  'use strict';

  const DEF_CFG = window.DUOZY_DEFAULTS || {};
  const PACK = window.DUOZY_I18N;
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTg = !!(tg && tg.initData);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  // ---------- языки (настройка конкретного телефона, не синхронизируется) ----------
  const LANG_KEY = 'duozy_lang';
  function detectLang() {
    try { const s = localStorage.getItem(LANG_KEY); if (s && PACK.STR[s]) return s; } catch (e) {}
    const code = String((inTg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) || navigator.language || 'ru').toLowerCase();
    if (code.startsWith('uk')) return 'uk';
    if (code.startsWith('en')) return 'en';
    return 'ru';
  }
  let lang = detectLang();

  function T(k, p) {
    let s = PACK.STR[lang] && PACK.STR[lang][k];
    if (s == null) s = PACK.STR.ru[k];
    if (s == null) return k;
    if (Array.isArray(s)) {
      const n = Math.abs(Number(p && p.n) || 0);
      let i;
      if (lang === 'en') i = n === 1 ? 0 : 1;
      else {
        const m100 = n % 100, m10 = n % 10;
        i = (m100 >= 11 && m100 <= 19) ? 2 : m10 === 1 ? 0 : (m10 >= 2 && m10 <= 4) ? 1 : 2;
      }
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
      if (inTg && tg.HapticFeedback) {
        if (k === 'ok') tg.HapticFeedback.notificationOccurred('success');
        else if (k === 'err') tg.HapticFeedback.notificationOccurred('error');
        else tg.HapticFeedback.selectionChanged();
        return;
      }
      if (navigator.vibrate) navigator.vibrate(k === 'err' ? [25, 40, 25] : k === 'ok' ? 18 : 8);
    } catch (e) {}
  };

  const uid = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);
  const toArr = (v) => Array.isArray(v) ? v.filter(Boolean) : (v && typeof v === 'object' ? Object.values(v).filter(Boolean) : []);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cleanRoom = (r) => String(r || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
  const cleanUrl = (u) => String(u || '').trim().replace(/\/+$/, '');
  const cleanId = (s) => String(s || '').replace(/\D/g, '').slice(0, 20);
  const safeHref = (u) => {
    const s = String(u || '').trim();
    if (!s) return '';
    try {
      const p = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
      return (p.protocol === 'http:' || p.protocol === 'https:') ? p.href : '';
    } catch (e) { return ''; }
  };
  const isImgData = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
  const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const yesterdayDay = () => { const d = new Date(); d.setDate(d.getDate() - 1); return localDay(d); };
  const weekKey = () => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return localDay(d);
  };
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
  const daysUntil = (iso, annual) => {
    if (!iso) return null;
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let target = new Date(annual ? now.getFullYear() : parts[0], parts[1] - 1, parts[2]);
    if (annual && target < today) target = new Date(now.getFullYear() + 1, parts[1] - 1, parts[2]);
    return Math.round((target - today) / 86400000);
  };
  const fmtDateShort = (iso) => {
    const p = String(iso || '').split('-');
    if (p.length !== 3) return '';
    const months = PACK.MONTHS[lang] || PACK.MONTHS.ru;
    return `${Number(p[2])} ${months[Number(p[1]) - 1] || ''} ${p[0]}`;
  };

  // ---------- справочники ----------
  const THEMES = {
    lavender: { bg: '#E7CCF6', bot: '#FBE6EF', dot: 'linear-gradient(135deg,#A23FE6,#F3B8DC)' },
    rose:     { bg: '#FFD4E5', bot: '#FFF0F3', dot: 'linear-gradient(135deg,#E84A85,#FFB8D0)' },
    mint:     { bg: '#C8F0E2', bot: '#EEFAF6', dot: 'linear-gradient(135deg,#22A37B,#8CE0C3)' },
    peach:    { bg: '#FFDCC4', bot: '#FFF4EA', dot: 'linear-gradient(135deg,#E67235,#FFC094)' },
    dark:     { bg: '#181224', bot: '#2A1B36', dot: 'linear-gradient(135deg,#2A1B36,#C680FF)' }
  };
  const P = {
    hearts:  { g: '♥︎', c: '#D93A72' },
    coins:   { g: '◉', c: '#C27A00' },
    stars:   { g: '★', c: '#8B35D6' },
    flowers: { g: '✿', c: '#D9542A' }
  };
  const COLORS = ['#FFE3D3', '#E6DAFF', '#FFDCE6', '#D9F1E6', '#FFF1C9', '#DCEBFF'];
  const WHEEL_COLORS = ['#FFB8D0', '#D4B8FF', '#FFE2A8', '#B8EAD2', '#FFCBB0', '#BFDFFF', '#F5C2E7', '#D9F2B4'];
  const CAT = {
    'Кухня':  ['#FFE3D3', '#B04A12'],
    'Дом':    ['#E6DAFF', '#5B32C2'],
    'Забота': ['#FFDCE6', '#B0315E'],
    'Штрафы': ['#FFD1DC', '#B8254B']
  };
  const AV_EMOJIS = ['', '👩', '👨', '🐱', '🦊', '🐻', '🐰', '🌸', '⚡', '👑', '💖', '🐼'];
  const DATE_ICONS = ['💍', '🎂', '☕', '❤️', '✈️', '🏠', '🎉', '🌹'];

  const sample = () => PACK.SAMPLE[lang] || PACK.SAMPLE.ru;
  const defWheel = () => PACK.DEF_WHEEL[lang] || PACK.DEF_WHEEL.ru;
  const moodsList = () => PACK.MOODS[lang] || PACK.MOODS.ru;

  const makeDef = () => {
    const sp = sample();
    return {
      meta: {
        nameA: sp.names[0], nameB: sp.names[1], avA: '', avB: '', startDate: '',
        style: 'hearts', confirmTasks: false, lastDaily: localDay(), lastWeekly: weekKey(),
        chatA: '', chatB: '', v: 3
      },
      pts: { a: 140, b: 95 },
      streak: { count: 0, best: 0, lastBoth: '', daysA: '', daysB: '' },
      mood: { a: null, b: null },
      note: { a: null, b: null },
      items: sp.items.map((text, i) => ({ id: i + 1, text, done: i === 2 })),
      tasks: [
        { id: 1, title: sp.tasks[0], cat: 'Кухня', reward: 10, kind: 'task', repeat: 'daily', assignedTo: '', by: null, pendingBy: null },
        { id: 2, title: sp.tasks[1], cat: 'Дом', reward: 15, kind: 'task', repeat: 'weekly', assignedTo: '', by: null, pendingBy: null },
        { id: 3, title: sp.tasks[2], cat: 'Кухня', reward: 25, kind: 'task', repeat: 'daily', assignedTo: '', by: null, pendingBy: null },
        { id: 4, title: sp.tasks[3], cat: 'Дом', reward: 5, kind: 'task', repeat: 'daily', assignedTo: '', by: 'b', pendingBy: null },
        { id: 5, title: sp.tasks[4], cat: 'Дом', reward: 15, kind: 'task', repeat: 'weekly', assignedTo: '', by: null, pendingBy: null },
        { id: 6, title: sp.tasks[5], cat: 'Забота', reward: 20, kind: 'task', repeat: 'none', assignedTo: '', by: null, pendingBy: null },
        { id: 7, title: sp.tasks[6], cat: 'Дом', reward: 5, kind: 'task', repeat: 'weekly', assignedTo: '', by: 'a', pendingBy: null },
        { id: 8, title: sp.tasks[7], cat: 'Штрафы', reward: 10, kind: 'penalty', repeat: 'none', assignedTo: '', by: null, pendingBy: null },
        { id: 9, title: sp.tasks[8], cat: 'Штрафы', reward: 10, kind: 'penalty', repeat: 'none', assignedTo: '', by: null, pendingBy: null }
      ],
      rewards: [
        { id: 1, title: sp.rewards[0], price: 120, bg: '#FFE3D3', kind: 'reward' },
        { id: 2, title: sp.rewards[1], price: 150, bg: '#E6DAFF', kind: 'reward' },
        { id: 3, title: sp.rewards[2], price: 200, bg: '#FFDCE6', kind: 'reward' },
        { id: 4, title: sp.rewards[3], price: 80, bg: '#D9F1E6', kind: 'reward' },
        { id: 5, title: sp.rewards[4], price: 100, bg: '#FFF1C9', kind: 'reward' },
        { id: 6, title: sp.rewards[5], price: 40, bg: '#DCEBFF', kind: 'reward' },
        { id: 10, title: sp.rewards[6], price: 0, bg: '#FFF1C9', kind: 'punish' },
        { id: 11, title: sp.rewards[7], price: 0, bg: '#FFDCE6', kind: 'punish' },
        { id: 12, title: sp.rewards[8], price: 0, bg: '#E6DAFF', kind: 'punish' },
        { id: 13, title: sp.rewards[9], price: 50, bg: '#FFE3D3', kind: 'punish' }
      ],
      owned: [],
      goals: [{ id: 1, title: sp.goal, target: 500, byA: 120, byB: 90, bg: '#FFDCE6' }],
      dreams: [
        { id: 1, title: sp.dreams[0], type: 'Мечта', p: 35 },
        { id: 2, title: sp.dreams[1], type: 'Цель', p: 60 },
        { id: 3, title: sp.dreams[2], type: 'Мечта', p: 10 },
        { id: 4, title: sp.dreams[3], type: 'Желание', p: 0 },
        { id: 5, title: sp.dreams[4], type: 'Цель', p: 80 }
      ],
      wish: [
        { id: 1, owner: 'a', title: sp.wish[0][0], price: sp.wish[0][1], url: '', bookedBy: null, done: false },
        { id: 2, owner: 'b', title: sp.wish[1][0], price: sp.wish[1][1], url: '', bookedBy: null, done: false }
      ],
      dates: [{ id: 1, title: sp.date, date: '2025-05-14', repeat: true, icon: '💍' }],
      wheel: JSON.parse(JSON.stringify(defWheel())),
      log: []
    };
  };

  const DATA_KEY = 'duozy_data_v2';
  const LEGACY_KEY = 'couple_v1';
  const PTR_KEY = 'duozy_ptr_v2';

  let S = makeDef();
  let cfg = {
    who: 'a',
    theme: 'lavender',
    url: cleanUrl(DEF_CFG.firebaseUrl),
    room: cleanRoom(DEF_CFG.room),
    notifyUrl: cleanUrl(DEF_CFG.notifyUrl),
    notifySecret: String(DEF_CFG.notifySecret || ''),
    hideInstall: false
  };
  let ui = {
    tab: 'home', taskCat: 'Все', storeTab: 'reward',
    planTab: 'dreams', dreamCat: 'Все', dreamType: 'Желание', wishFilter: 'all'
  };
  let draft = { item: '', dream: '' };
  let modal = null;
  let form = {};
  let confirmCb = null;
  let installEvt = null;
  let renderPending = false;
  let toastTimer = null;
  let wheelState = { mode: 'punish', rot: 0, spinning: false, winner: null, editing: false };

  const sync = {
    state: 'off', msg: 'local',
    dirty: new Set(), inFlight: new Set(),
    es: null, timer: null, retryTimer: null, retry: 4000, poll: null, flushing: false
  };

  const isTyping = () => {
    const el = document.activeElement;
    return !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'));
  };
  const safeRender = () => {
    if (isTyping() || wheelState.spinning) { renderPending = true; return; }
    renderPending = false; render();
  };
  const pName = (w) => (w === 'b' ? (S.meta.nameB || T('partner2')) : (S.meta.nameA || T('partner1')));
  const other = (w) => (w === 'a' ? 'b' : 'a');
  const cur = () => P[S.meta.style] || P.hearts;
  const pt = () => `<span style="color:${cur().c}">${cur().g}</span>`;
  const hasSync = () => !!(cfg.url && cfg.room);
  const roomUrl = () => `${cleanUrl(cfg.url)}/rooms/${encodeURIComponent(cleanRoom(cfg.room))}`;
  const logText = (l) => (l && l.k)
    ? T('log.' + l.k, { ...(l.p || {}), name: l.p && l.p.w ? pName(l.p.w) : '', by: l.p && l.p.by ? pName(l.p.by) : '', g: cur().g })
    : (l && l.text ? l.text : '');

  function applyTheme() {
    const k = THEMES[cfg.theme] ? cfg.theme : 'lavender';
    const th = THEMES[k];
    if (k === 'lavender') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', k);
    const mt = document.getElementById('metaTheme');
    if (mt) mt.setAttribute('content', th.bg);
    if (inTg) {
      try {
        tg.setHeaderColor(th.bg);
        tg.setBackgroundColor(th.bg);
        if (tg.setBottomBarColor) tg.setBottomBarColor(th.bot);
      } catch (e) {}
    }
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    el.innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.innerHTML = ''; }, 2400);
  }

  function setSyncState(state, msgKey) {
    if (sync.state === state && sync.msg === msgKey) return;
    sync.state = state; sync.msg = msgKey;
    safeRender();
  }

  function addLog(k, p, who = cfg.who) {
    S.log.unshift({ id: uid(), k, p, who, at: Date.now() });
    if (S.log.length > 25) S.log.length = 25;
  }

  function notify(target, text) {
    if (!cfg.notifyUrl) return;
    const ids = [];
    if ((target === 'a' || target === 'both') && S.meta.chatA) ids.push(S.meta.chatA);
    if ((target === 'b' || target === 'both') && S.meta.chatB) ids.push(S.meta.chatB);
    if (!ids.length) return;
    try {
      fetch(cleanUrl(cfg.notifyUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatIds: ids, text, secret: cfg.notifySecret || '' })
      }).catch(() => {});
    } catch (e) {}
  }

  function openConfirm(title, text, btnLabel, cb) {
    confirmCb = cb;
    modal = { type: 'confirm', title, text, btnLabel: btnLabel || T('del') };
    hap();
  }

  // ---------- локальное сохранение + CloudStorage указатель ----------
  function saveCfg() {
    try { localStorage.setItem(PTR_KEY, JSON.stringify(cfg)); } catch (e) {}
    try {
      if (inTg && tg.CloudStorage) {
        const ptr = { who: cfg.who, theme: cfg.theme, url: cfg.url, room: cfg.room, nu: cfg.notifyUrl, ns: cfg.notifySecret };
        tg.CloudStorage.setItem(PTR_KEY, JSON.stringify(ptr), () => {});
      }
    } catch (e) {}
  }
  function saveLocal() { try { localStorage.setItem(DATA_KEY, JSON.stringify(S)); } catch (e) {} }

  function normalizeState(raw) {
    const d = makeDef();
    if (!raw || typeof raw !== 'object') return d;
    if (!raw.meta && raw.style) d.meta.style = P[raw.style] ? raw.style : 'hearts';
    else if (raw.meta && typeof raw.meta === 'object') {
      d.meta = { ...d.meta, ...raw.meta };
      if (!P[d.meta.style]) d.meta.style = 'hearts';
      d.meta.confirmTasks = !!d.meta.confirmTasks;
    }
    if (raw.pts && typeof raw.pts === 'object') {
      d.pts = { a: Math.max(0, Number(raw.pts.a) || 0), b: Math.max(0, Number(raw.pts.b) || 0) };
    }
    if (raw.streak && typeof raw.streak === 'object') d.streak = { ...d.streak, ...raw.streak };
    if (raw.mood && typeof raw.mood === 'object') d.mood = { a: raw.mood.a || null, b: raw.mood.b || null };
    if (raw.note && typeof raw.note === 'object') d.note = { a: raw.note.a || null, b: raw.note.b || null };
    if ('items' in raw) d.items = toArr(raw.items);
    if ('tasks' in raw) d.tasks = toArr(raw.tasks).map((t) => ({ kind: 'task', repeat: 'none', assignedTo: '', pendingBy: null, ...t }));
    if ('rewards' in raw) d.rewards = toArr(raw.rewards).map((r) => ({ kind: 'reward', bg: COLORS[0], ...r }));
    if ('owned' in raw) d.owned = toArr(raw.owned);
    if ('goals' in raw) d.goals = toArr(raw.goals).map((g) => ({ byA: 0, byB: 0, bg: COLORS[2], ...g }));
    if ('dreams' in raw) d.dreams = toArr(raw.dreams);
    if ('wish' in raw) d.wish = toArr(raw.wish).map((w) => ({ owner: 'a', bookedBy: null, done: false, ...w }));
    if ('dates' in raw) d.dates = toArr(raw.dates).map((x) => ({ repeat: true, icon: '❤️', ...x }));
    if (raw.wheel && typeof raw.wheel === 'object') {
      const dw = defWheel();
      d.wheel = {
        food: toArr(raw.wheel.food).length ? toArr(raw.wheel.food) : dw.food.slice(),
        movie: toArr(raw.wheel.movie).length ? toArr(raw.wheel.movie) : dw.movie.slice(),
        custom: toArr(raw.wheel.custom).length ? toArr(raw.wheel.custom) : dw.custom.slice()
      };
    }
    if ('log' in raw) d.log = toArr(raw.log);
    return d;
  }

  function loadInitial(done) {
    try {
      const p = localStorage.getItem(PTR_KEY);
      if (p) cfg = { ...cfg, ...JSON.parse(p) };
    } catch (e) {}
    if (!cfg.url && DEF_CFG.firebaseUrl) cfg.url = cleanUrl(DEF_CFG.firebaseUrl);
    if (!cfg.room && DEF_CFG.room) cfg.room = cleanRoom(DEF_CFG.room);
    if (!cfg.notifyUrl && DEF_CFG.notifyUrl) cfg.notifyUrl = cleanUrl(DEF_CFG.notifyUrl);
    if (!cfg.notifySecret && DEF_CFG.notifySecret) cfg.notifySecret = String(DEF_CFG.notifySecret);
    applyTheme();

    try {
      const raw = localStorage.getItem(DATA_KEY) || localStorage.getItem(LEGACY_KEY);
      if (raw) S = normalizeState(JSON.parse(raw));
    } catch (e) {}

    let paired = false;
    if (location.hash && location.hash.startsWith('#pair=')) {
      try {
        const b64 = location.hash.slice(6).replace(/-/g, '+').replace(/_/g, '/');
        const pad = b64 + '==='.slice((b64.length + 3) % 4);
        const bytes = Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
        const obj = JSON.parse(new TextDecoder().decode(bytes));
        if (obj.u && obj.r) {
          cfg.url = cleanUrl(obj.u);
          cfg.room = cleanRoom(obj.r);
          if (obj.nu) cfg.notifyUrl = cleanUrl(obj.nu);
          if (obj.ns) cfg.notifySecret = String(obj.ns);
          saveCfg();
          paired = true;
        }
      } catch (e) {}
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
              const obj = JSON.parse(v);
              if (obj.url) cfg.url = cleanUrl(obj.url);
              if (obj.room) cfg.room = cleanRoom(obj.room);
              if (obj.nu) cfg.notifyUrl = cleanUrl(obj.nu);
              if (obj.ns) cfg.notifySecret = String(obj.ns);
              if (obj.who === 'a' || obj.who === 'b') cfg.who = obj.who;
              if (obj.theme && THEMES[obj.theme]) cfg.theme = obj.theme;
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
    const id = String(tg.initDataUnsafe.user.id);
    const key = cfg.who === 'b' ? 'chatB' : 'chatA';
    if (S.meta[key] !== id) {
      S.meta[key] = id;
      markDirty(['meta']);
    }
  }

  function checkRecurring() {
    const td = localDay(), wk = weekKey();
    let tasksChanged = false, metaChanged = false;
    if (S.meta.lastDaily !== td) {
      S.tasks.forEach((t) => { if (t.repeat === 'daily' && (t.by || t.pendingBy)) { t.by = null; t.pendingBy = null; tasksChanged = true; } });
      S.meta.lastDaily = td; metaChanged = true;
    }
    if (S.meta.lastWeekly !== wk) {
      S.tasks.forEach((t) => { if (t.repeat === 'weekly' && (t.by || t.pendingBy)) { t.by = null; t.pendingBy = null; tasksChanged = true; } });
      S.meta.lastWeekly = wk; metaChanged = true;
    }
    if (metaChanged) markDirty(tasksChanged ? ['tasks', 'meta'] : ['meta']);
  }

  function activeStreak() {
    const td = localDay(), yd = yesterdayDay();
    return (S.streak.lastBoth === td || S.streak.lastBoth === yd) ? (Number(S.streak.count) || 0) : 0;
  }

  function recordStreak(w) {
    const td = localDay(), yd = yesterdayDay();
    const k = w === 'b' ? 'daysB' : 'daysA';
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
        toast(T('toast.streakBonus', { n: S.streak.count }));
        notify('both', T('log.streakBonus', { n: S.streak.count, g: cur().g }));
      } else {
        addLog('streak', { n: S.streak.count }, w);
        dirty.push('log');
      }
    }
    return dirty;
  }

  // ---------- Firebase RTDB REST + SSE синхронизация ----------
  const ALL_KEYS = ['meta', 'pts', 'streak', 'mood', 'note', 'items', 'tasks', 'rewards', 'owned', 'goals', 'dreams', 'wish', 'dates', 'wheel', 'log'];
  const ARR_KEYS = ['items', 'tasks', 'rewards', 'owned', 'goals', 'dreams', 'wish', 'dates', 'log'];
  const isPending = (k) => sync.dirty.has(k) || sync.inFlight.has(k);

  function markDirty(keys) {
    saveLocal();
    if (!hasSync()) return;
    keys.forEach((k) => sync.dirty.add(k));
    if (!navigator.onLine) { setSyncState('busy', 'offline'); return; }
    clearTimeout(sync.timer);
    sync.timer = setTimeout(flushSync, 260);
  }

  function buildPatch(keys) {
    const out = {};
    keys.forEach((k) => {
      if (k.includes('/')) {
        const [a, b] = k.split('/');
        out[k] = S[a] ? S[a][b] : null;
      } else out[k] = S[k];
    });
    out._ts = Date.now();
    return out;
  }

  async function flushSync() {
    if (!hasSync() || sync.flushing || sync.dirty.size === 0) return;
    if (!navigator.onLine) { setSyncState('busy', 'offline'); return; }
    sync.flushing = true;
    const batch = Array.from(sync.dirty);
    batch.forEach((k) => { sync.dirty.delete(k); sync.inFlight.add(k); });
    setSyncState('busy', 'saving');
    try {
      const res = await fetch(roomUrl() + '.json', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPatch(batch))
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setSyncState('ok', 'ok');
    } catch (e) {
      batch.forEach((k) => sync.dirty.add(k));
      setSyncState(navigator.onLine ? 'err' : 'busy', navigator.onLine ? 'netErr' : 'offline');
    } finally {
      batch.forEach((k) => sync.inFlight.delete(k));
      sync.flushing = false;
      if (sync.dirty.size > 0 && navigator.onLine && sync.state !== 'err') {
        sync.timer = setTimeout(flushSync, 500);
      }
    }
  }

  function applyRemoteRoot(data, allowInit) {
    if (data === null || typeof data !== 'object' || !data.meta) {
      if (allowInit) { ALL_KEYS.forEach((k) => sync.dirty.add(k)); flushSync(); }
      return;
    }
    const merged = { ...data };
    ARR_KEYS.forEach((k) => { if (!(k in merged)) merged[k] = []; });
    const d = normalizeState(merged);
    if (!isPending('meta')) S.meta = d.meta;
    if (!isPending('pts') && !isPending('pts/a')) S.pts.a = d.pts.a;
    if (!isPending('pts') && !isPending('pts/b')) S.pts.b = d.pts.b;
    if (!isPending('streak')) S.streak = d.streak;
    if (!isPending('mood') && !isPending('mood/a')) S.mood.a = d.mood.a;
    if (!isPending('mood') && !isPending('mood/b')) S.mood.b = d.mood.b;
    if (!isPending('note') && !isPending('note/a')) S.note.a = d.note.a;
    if (!isPending('note') && !isPending('note/b')) S.note.b = d.note.b;
    if (!isPending('wheel')) S.wheel = d.wheel;
    ARR_KEYS.forEach((k) => { if (!isPending(k)) S[k] = d[k]; });
    saveLocal();
    checkRecurring();
    safeRender();
  }

  function applyRemotePath(path, data) {
    if (path === '/') return applyRemoteRoot(data, true);
    const parts = path.replace(/^\/+/, '').split('/');
    const k = parts[0], sub = parts[1];
    if (k === '_ts') return;
    if (k === 'pts' || k === 'mood' || k === 'note') {
      if (sub === 'a' || sub === 'b') {
        if (!isPending(k) && !isPending(`${k}/${sub}`)) {
          S[k][sub] = k === 'pts' ? Math.max(0, Number(data) || 0) : (data || null);
        }
      } else if (data && typeof data === 'object') {
        ['a', 'b'].forEach((w) => {
          if (w in data && !isPending(k) && !isPending(`${k}/${w}`)) {
            S[k][w] = k === 'pts' ? Math.max(0, Number(data[w]) || 0) : (data[w] || null);
          }
        });
      }
    } else if (k === 'meta' && data && !isPending('meta')) {
      S.meta = { ...S.meta, ...data };
      if (!P[S.meta.style]) S.meta.style = 'hearts';
    } else if (k === 'streak' && data && !isPending('streak')) {
      S.streak = { ...S.streak, ...data };
    } else if (k === 'wheel' && data && !isPending('wheel')) {
      S.wheel = normalizeState({ wheel: data }).wheel;
    } else if (ARR_KEYS.includes(k) && !isPending(k)) {
      S[k] = normalizeState({ [k]: data ?? [] })[k];
    }
    saveLocal();
    safeRender();
  }

  async function pullSync(manual = false) {
    if (!hasSync()) { setSyncState('off', 'local'); return; }
    if (!navigator.onLine) { setSyncState('busy', 'offline'); return; }
    if (manual) setSyncState('busy', 'updating');
    try {
      const res = await fetch(roomUrl() + '.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      applyRemoteRoot(data, true);
      if (sync.dirty.size === 0 && sync.inFlight.size === 0) setSyncState('ok', 'ok');
      if (manual) toast(T('toast.synced'));
    } catch (e) {
      setSyncState('err', 'netErr');
      if (manual) toast(T('toast.noConnect'));
    }
  }

  function stopSync() {
    if (sync.es) { try { sync.es.close(); } catch (e) {} sync.es = null; }
    if (sync.poll) { clearInterval(sync.poll); sync.poll = null; }
    if (sync.retryTimer) { clearTimeout(sync.retryTimer); sync.retryTimer = null; }
  }

  function startSync() {
    stopSync();
    if (!hasSync()) { setSyncState('off', 'local'); return; }
    setSyncState('busy', 'connecting');
    pullSync(false).then(() => { autoCaptureTgId(); flushSync(); });

    if (typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource(roomUrl() + '.json');
        sync.es = es;
        es.addEventListener('open', () => { sync.retry = 4000; if (sync.dirty.size === 0) setSyncState('ok', 'ok'); });
        es.addEventListener('put', (ev) => { try { const m = JSON.parse(ev.data); applyRemotePath(m.path, m.data); } catch (e) {} });
        es.addEventListener('patch', (ev) => {
          try {
            const m = JSON.parse(ev.data);
            if (m.path === '/' && m.data && typeof m.data === 'object') {
              Object.entries(m.data).forEach(([k, v]) => applyRemotePath('/' + k, v));
            } else applyRemotePath(m.path, m.data);
          } catch (e) {}
        });
        es.onerror = () => {
          try { es.close(); } catch (e) {}
          sync.es = null;
          if (!hasSync()) return;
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
    if (!document.hidden) {
      checkRecurring();
      if (hasSync()) {
        pullSync(false); flushSync();
        if (!sync.es || sync.es.readyState !== 1) startSync();
      }
    }
  });

  // ---------- иконки ----------
  const ICON = {
    home: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    shop: '<path d="M5 8h14l-1.2 11H6.2z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    tasks: '<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    store: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/>',
    plans: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.4 1.12H21a2 2 0 1 1 0 4h-.09c-.63.1-1.14.52-1.51 1.12z"/>'
  };
  const svg = (p, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const TAB_KEYS = ['home', 'shop', 'tasks', 'store', 'plans'];

  const avHtml = (w, valOverride) => {
    const v = valOverride !== undefined ? valOverride : (w === 'b' ? S.meta.avB : S.meta.avA);
    if (isImgData(v)) return `<img src="${v}" alt="">`;
    return esc(v || pName(w)[0] || '?');
  };
  const avBg = (w) => w === 'b' ? 'linear-gradient(140deg,#C9B6FF,#9C7BF0)' : 'linear-gradient(140deg,#FFC9DA,#F59BB8)';

  // ---------- экраны ----------
  function header() {
    const nA = pName('a'), nB = pName('b');
    return `<div class="head">
      <div class="head-l">
        <div style="display:flex">
          <button class="av ${cfg.who === 'a' ? 'on' : ''}" data-a="who" data-v="a" aria-label="${esc(T('head.iam', { name: nA }))}" style="background:${avBg('a')}">${avHtml('a')}</button>
          <button class="av ${cfg.who === 'b' ? 'on' : ''}" data-a="who" data-v="b" aria-label="${esc(T('head.iam', { name: nB }))}" style="background:${avBg('b')};margin-left:-12px">${avHtml('b')}</button>
        </div>
        <div style="min-width:0">
          <div style="font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(nA)} &amp; ${esc(nB)}</div>
          <button class="sbtn" data-a="openSettings"><span class="dot ${sync.state}"></span>${esc(T('head.you', { name: pName(cfg.who) }))} · ${esc(T('sync.' + sync.msg))}</button>
        </div>
      </div>
      <div class="head-r">
        <div class="bal">${pt()} ${S.pts[cfg.who]}</div>
        <button class="gear" data-a="openSettings" aria-label="${esc(T('set.title'))}">${svg(ICON.gear, 19)}</button>
      </div>
    </div>`;
  }

  function installBanner() {
    if (cfg.hideInstall || isStandalone) return '';
    if (inTg && tg && tg.addToHomeScreen) {
      return `<div class="banner"><div class="bt">${T('banner.tg')}</div><button class="ba" data-a="install">${T('banner.tgBtn')}</button><button class="bx" data-a="hideInstall" aria-label="${esc(T('hide'))}">×</button></div>`;
    }
    if (!inTg && installEvt) {
      return `<div class="banner"><div class="bt">${T('banner.pwa')}</div><button class="ba" data-a="install">${T('banner.pwaBtn')}</button><button class="bx" data-a="hideInstall" aria-label="${esc(T('hide'))}">×</button></div>`;
    }
    if (!inTg && isIOS) {
      return `<div class="banner"><div class="bt">${T('banner.ios')}</div><button class="bx" data-a="hideInstall" aria-label="${esc(T('hide'))}">×</button></div>`;
    }
    return '';
  }

  function nearestDateHtml() {
    const upcoming = S.dates
      .map((d) => ({ ...d, diff: daysUntil(d.date, d.repeat) }))
      .filter((d) => d.diff !== null && d.diff >= 0)
      .sort((a, b) => a.diff - b.diff)[0];
    if (!upcoming) return '';
    const when = upcoming.diff === 0 ? T('days.todayLow') : upcoming.diff === 1 ? T('days.tomorrowLow') : T('days.in', { n: upcoming.diff });
    return `<button class="datepill" data-a="goDates">${esc(upcoming.icon || '❤️')} ${esc(upcoming.title)} — ${esc(when)}</button>`;
  }

  function daysText() {
    if (!S.meta.startDate) return `<button class="sbtn" data-a="openSettings" style="font-size:13px;justify-content:center;width:100%">${T('home.setDate')}</button>`;
    const start = new Date(S.meta.startDate + 'T00:00:00');
    if (isNaN(start)) return '';
    const diff = Math.max(0, Math.floor((Date.now() - start.getTime()) / 86400000));
    return `<div class="sub">${esc(T('home.together', { n: diff }))}</div>`;
  }

  function noteBlock() {
    const ow = other(cfg.who);
    const n = S.note[ow];
    if (n && n.text && !n.read) {
      return `<div class="notecard">
        <div class="between"><div class="t17" style="font-size:14px">${esc(T('home.noteFrom', { name: pName(ow) }))}</div><span class="logd">${relTime(n.at)}</span></div>
        <div class="notetxt">${esc(n.text)}</div>
        <div class="row" style="justify-content:flex-end">
          <button class="btn sm secb" data-a="openNote">${T('home.reply')}</button>
          <button class="btn sm" data-a="readNote">${T('home.read')}</button>
        </div>
      </div>`;
    }
    return '';
  }

  function home() {
    const max = Math.max(S.pts.a, S.pts.b, 1);
    const bar = (v) => Math.round(46 + 88 * v / max);
    const done = S.tasks.filter((t) => t.by && t.kind !== 'penalty').length;
    const openTasks = S.tasks.filter((t) => !t.by && t.kind !== 'penalty').length;
    const st = activeStreak(), td = localDay();
    const myMood = S.mood[cfg.who], pMood = S.mood[other(cfg.who)];
    const pendCount = S.tasks.filter((t) => t.pendingBy && t.pendingBy !== cfg.who).length;
    return `<div class="col">
      ${installBanner()}
      ${noteBlock()}
      <div style="text-align:center">
        <div style="display:inline-block;background:var(--surface);border:1px solid var(--border);border-radius:999px;padding:6px 16px;font-size:13px;color:var(--muted);font-weight:700">${esc(T('home.hi', { a: pName('a'), b: pName('b') }))}</div>
        <h1 style="margin:9px 0 3px;font-size:28px">${T('home.title')}</h1>
        ${daysText()}
        ${nearestDateHtml()}
      </div>

      ${pendCount ? `<button class="banner" style="background:var(--warn-bg);text-align:left" data-a="tab" data-v="tasks"><div class="bt">${esc(T('home.pend', { name: pName(other(cfg.who)), n: pendCount }))}</div><span style="font-weight:900">→</span></button>` : ''}

      <div class="card">
        <div class="between" style="margin-bottom:8px">
          <div class="t17">${T('home.mood')}</div>
          <button class="sbtn" style="color:var(--accent);font-weight:800" data-a="openNote">${T('home.leaveNote')}</button>
        </div>
        <div class="moodbox">
          <button class="mooditem" data-a="openMood">
            <span class="moode">${esc(myMood ? myMood.e : '➕')}</span>
            <div style="min-width:0"><div class="moodn">${esc(T('head.you', { name: pName(cfg.who) }))}</div><div class="moodt">${esc(myMood ? myMood.t : T('home.pickMood'))}</div></div>
          </button>
          <div class="mooditem">
            <span class="moode">${esc(pMood ? pMood.e : '💭')}</span>
            <div style="min-width:0"><div class="moodn">${esc(pName(other(cfg.who)))}</div><div class="moodt">${esc(pMood ? pMood.t : T('home.quiet'))}</div></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="between" style="margin-bottom:10px">
          <div class="t17">${T('home.balance')}</div>
          <span class="streak">🔥 ${esc(T('days', { n: st }))}${S.streak.best > st ? esc(T('home.max', { n: S.streak.best })) : ''}</span>
        </div>
        <div style="display:flex;align-items:flex-end;justify-content:center;gap:28px;height:138px">
          ${['a', 'b'].map((w) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px">
            <div style="width:64px;height:${bar(S.pts[w])}px;border-radius:32px;background:${w === 'a' ? 'linear-gradient(180deg,#FFC2D4,#FBE3EB)' : 'linear-gradient(180deg,#D3C2FF,#EEE6FF)'};display:flex;justify-content:center;padding-top:9px;transition:height .3s"><span style="font-weight:900;font-size:15px;color:${w === 'a' ? '#B0315E' : '#5B32C2'}">${S.pts[w]}</span></div>
            <div style="font-size:13px;font-weight:700">${esc(pName(w))}</div></div>`).join('')}
        </div>
        <div class="between" style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border-soft)">
          <div class="row" style="gap:10px">
            <span class="sdot ${S.streak.daysA === td ? 'ok' : ''}"><i>${S.streak.daysA === td ? '✓' : ''}</i>${esc(pName('a'))}</span>
            <span class="sdot ${S.streak.daysB === td ? 'ok' : ''}"><i>${S.streak.daysB === td ? '✓' : ''}</i>${esc(pName('b'))}</span>
          </div>
          <div class="sub" style="font-size:12px">${esc(T('home.done', { n: done }))}</div>
        </div>
      </div>

      <div class="grid3">
        <button class="tile" data-a="tab" data-v="shop" style="background:#FFF1C9"><b>${S.items.filter((i) => !i.done).length}</b><span>${T('home.toBuy')}</span></button>
        <button class="tile" data-a="tab" data-v="tasks" style="background:#FFDCE6"><b>${openTasks}</b><span>${T('home.tasks')}</span></button>
        <button class="tile" data-a="tab" data-v="plans" style="background:#E6DAFF"><b>${S.dreams.length}</b><span>${T('home.dreams')}</span></button>
      </div>

      ${S.log.length ? `<div class="card"><div class="t17" style="margin-bottom:9px">${T('home.recent')}</div><div class="col" style="gap:7px">
        ${S.log.slice(0, 6).map((l) => `<div class="logrow"><span class="logdot" style="background:${l.who === 'a' ? '#F08AB0' : '#9C7BF0'}"></span><span class="logt">${esc(logText(l))}</span><span class="logd">${relTime(l.at)}</span></div>`).join('')}
      </div></div>` : ''}

      <div class="card">
        <div class="between" style="margin-bottom:10px"><div class="t17">${T('home.ptsWheel')}</div><button class="btn sm secb" data-a="openWheel">${T('home.wheelBtn')}</button></div>
        <div class="grid4">${Object.keys(P).map((k) => `<button class="sty ${S.meta.style === k ? 'on' : ''}" data-a="style" data-v="${k}"><i style="color:${P[k].c}">${P[k].g}</i><span>${T('sty.' + k)}</span></button>`).join('')}</div>
      </div>
    </div>`;
  }

  function shop() {
    const bg = ['#FFE9A8', '#FFD1DC', '#DCCBFF', '#CDEFE0', '#FFD9B8'], rot = [-2, 1.8, -1, 2, -1.6, 1.3];
    return `<div class="col">
      <div><h1>${T('shop.title')}</h1><div class="sub">${T('shop.sub')}</div></div>
      <div class="row"><label class="sr" for="ni">${T('shop.what')}</label>
        <input class="inp" id="ni" data-d="item" value="${esc(draft.item)}" placeholder="${esc(T('shop.ph'))}" enterkeyhint="done">
        <button class="plus" data-a="addItem" aria-label="${esc(T('shop.add'))}">+</button></div>
      <div class="grid2" style="gap:14px;padding:6px 2px">
        ${S.items.map((it, i) => `<div class="sticker ${it.done ? 'done' : ''}" style="background:${bg[i % 5]};transform:rotate(${rot[i % 6]}deg)">
          <button class="txt" data-a="toggleItem" data-id="${it.id}">${esc(it.text)}</button>
          <button class="x" style="right:26px;font-size:14px;opacity:.6" data-a="editItem" data-id="${it.id}" aria-label="${esc(T('edit'))}">✎</button>
          <button class="x" data-a="delItem" data-id="${it.id}" aria-label="${esc(T('del'))}">×</button></div>`).join('')}
      </div>
      ${S.items.some((i) => i.done) ? `<button class="ghost" data-a="clearDone">${T('shop.clear')}</button>` : ''}
      ${S.items.length ? '' : `<div class="sub" style="text-align:center">${T('shop.empty')}</div>`}
    </div>`;
  }

  const chips = (list, curv, act, prefix, dangerVal) => `<div class="chips">${list.map((l) => `<button class="chip ${curv === l ? 'on' : ''} ${l === dangerVal ? 'd' : ''}" data-a="${act}" data-v="${l}">${esc(tx(prefix, l))}</button>`).join('')}</div>`;

  function tasks() {
    const list = S.tasks.filter((t) => ui.taskCat === 'Все' || t.cat === ui.taskCat || (ui.taskCat === 'Штрафы' && t.kind === 'penalty'));
    const hasDone = S.tasks.some((t) => t.by || t.pendingBy);
    return `<div class="col">
      <div class="between">
        <div><h1>${T('tasks.title')}</h1><div class="sub">${T('tasks.player')} <b style="color:var(--accent)">${esc(pName(cfg.who))}</b>${S.meta.confirmTasks ? T('tasks.withConfirm') : ''}</div></div>
        <button class="addpill" data-a="openAddTask">${T('new')}</button>
      </div>
      ${chips(['Все', 'Дом', 'Кухня', 'Забота', 'Штрафы'], ui.taskCat, 'taskCat', 'cat.', 'Штрафы')}
      <div class="col" style="gap:9px">${list.map((t) => {
        const pen = t.kind === 'penalty';
        const pend = !!t.pendingBy && !t.by;
        const canApprove = pend && t.pendingBy !== cfg.who;
        const cc = CAT[t.cat] || CAT['Дом'];
        const catLabel = tx('cat.', t.cat || 'Дом');
        return `<div class="task ${t.by ? 'done' : ''} ${pen ? 'pen' : ''} ${pend ? 'pend' : ''}">
          <div class="cat" style="background:${pen ? '#FFD1DC' : cc[0]};color:${pen ? '#B8254B' : cc[1]}">${pen ? '−' : esc(catLabel.slice(0, 2))}</div>
          <div style="flex:1;min-width:0">
            <div class="tt">${esc(t.title)}</div>
            <div class="badges">
              ${t.by ? `<span class="bdg">${pen ? T('tasks.penalty') : T('tasks.done')} · ${esc(pName(t.by))}</span>` : ''}
              ${pend ? `<span class="bdg wait">⏳ ${esc(pName(t.pendingBy))}</span>` : ''}
              ${t.assignedTo && !t.by ? `<span class="bdg for">→ ${esc(pName(t.assignedTo))}</span>` : ''}
              ${t.repeat === 'daily' ? `<span class="bdg">${T('tasks.repDay')}</span>` : t.repeat === 'weekly' ? `<span class="bdg">${T('tasks.repWeek')}</span>` : ''}
            </div>
          </div>
          <div class="rew" style="color:${pen ? 'var(--danger)' : cur().c}">${pen ? '−' : '+'}${t.reward} ${cur().g}</div>
          ${canApprove
            ? `<button class="apbtn" data-a="approveTask" data-id="${t.id}">${T('tasks.okBtn')}</button>`
            : `<button class="chk" data-a="task" data-id="${t.id}" aria-label="${esc(T(t.by ? 'undo' : 'mark'))}">${pend ? '⏳' : svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 18)}</button>`}
          <div style="display:flex;flex-direction:column">
            <button class="ibtn" style="height:20px;font-size:13px" data-a="editTask" data-id="${t.id}" aria-label="${esc(T('edit'))}">✎</button>
            <button class="ibtn" style="height:20px" data-a="delTask" data-id="${t.id}" aria-label="${esc(T('del'))}">×</button>
          </div>
        </div>`;
      }).join('')}</div>
      ${list.length ? '' : `<div class="sub" style="text-align:center">${T('tasks.empty')}</div>`}
      ${hasDone ? `<button class="ghost" data-a="resetTasks">${T('tasks.reset')}</button>` : ''}
    </div>`;
  }

  const rTitle = (r) => (r.id === 3 && Object.values(PACK.DINNER).some((d) => d.includes(r.title)))
    ? (PACK.DINNER[lang] || PACK.DINNER.ru)[cfg.who === 'a' ? 0 : 1] : r.title;

  function store() {
    const my = S.pts[cfg.who];
    const tab = ui.storeTab;
    let content = '';
    if (tab === 'goals') {
      content = `<div class="col" style="gap:11px">
        ${S.goals.map((g) => {
          const saved = (Number(g.byA) || 0) + (Number(g.byB) || 0);
          const pct = Math.min(100, Math.round(100 * saved / Math.max(1, g.target)));
          const full = saved >= g.target;
          return `<div class="pastel-card" style="background:${g.bg || COLORS[2]}">
            <div class="between" style="align-items:flex-start">
              <div style="flex:1;min-width:0">
                <div style="font-weight:900;font-size:17px">${esc(g.title)}</div>
                <div style="font-size:12px;font-weight:700;opacity:.75;margin-top:2px">${esc(pName('a'))}: ${g.byA || 0} · ${esc(pName('b'))}: ${g.byB || 0}</div>
              </div>
              <div class="row" style="gap:0">
                <button class="ibtn" data-a="editGoal" data-id="${g.id}" aria-label="${esc(T('edit'))}">✎</button>
                <button class="ibtn" data-a="delGoal" data-id="${g.id}" aria-label="${esc(T('del'))}">×</button>
              </div>
            </div>
            <div class="row" style="margin:10px 0">
              <div class="track"><div class="fill ${full ? 'ok' : ''}" style="width:${pct}%"></div></div>
              <div style="font-weight:900;font-size:13px;white-space:nowrap">${saved} / ${g.target} ${cur().g}</div>
            </div>
            ${full
              ? `<button class="buy" style="width:100%;background:var(--grad-ok)" data-a="claimGoal" data-id="${g.id}">${T('goal.claim')}</button>`
              : `<div class="row" style="flex-wrap:wrap">
                  ${[10, 25, 50].map((v) => `<button class="addamt" data-a="fundQuick" data-id="${g.id}" data-v="${v}" ${my < v ? 'disabled' : ''}>+${v}</button>`).join('')}
                  <button class="addamt" data-a="openFund" data-id="${g.id}" ${my < 1 ? 'disabled' : ''}>${T('goal.custom')}</button>
                 </div>`}
          </div>`;
        }).join('')}
        ${S.goals.length ? '' : `<div class="sub" style="text-align:center">${T('goal.empty')}</div>`}
      </div>`;
    } else {
      const isPun = tab === 'punish';
      const list = S.rewards.filter((r) => (r.kind || 'reward') === tab);
      content = `
        ${isPun ? `<button class="dice" data-a="openWheel">${T('store.wheel')}</button>` : ''}
        <div class="grid2">${list.map((r) => {
          const ok = my >= r.price, free = r.price <= 0;
          const label = isPun ? T(free ? 'store.assign' : (ok ? 'store.give' : 'store.few')) : (ok ? T('store.buy') : T('store.need', { n: r.price - my }));
          return `<div class="prize" style="background:${r.bg || COLORS[0]}">
            <div class="pacts">
              <button class="ibtn" style="font-size:13px" data-a="editReward" data-id="${r.id}" aria-label="${esc(T('edit'))}">✎</button>
              <button class="ibtn" data-a="delReward" data-id="${r.id}" aria-label="${esc(T('del'))}">×</button>
            </div>
            <div class="tt">${esc(rTitle(r))}</div>
            <div class="price" style="color:${isPun ? '#B8254B' : cur().c}">${free ? T('store.dare') : r.price + ' ' + cur().g}</div>
            <button class="buy ${isPun ? 'd' : ''}" data-a="buy" data-id="${r.id}" ${ok ? '' : 'disabled'}>${esc(label)}</button>
          </div>`;
        }).join('')}</div>
        ${list.length ? '' : `<div class="sub" style="text-align:center">${T('store.empty')}</div>`}
      `;
    }

    return `<div class="col">
      <div class="between">
        <div><h1>${T('store.title')}</h1><div class="sub">${T('store.bal')} <b style="color:var(--accent)">${my} ${pt()}</b> · ${esc(pName(cfg.who))}</div></div>
        <button class="addpill" data-a="${tab === 'goals' ? 'openAddGoal' : 'openAddReward'}">${T('new')}</button>
      </div>
      <div class="seg s3">
        <button class="${tab === 'reward' ? 'on' : ''}" data-a="storeTab" data-v="reward">${T('store.rewards')}</button>
        <button class="${tab === 'punish' ? 'on d' : ''}" data-a="storeTab" data-v="punish">${T('store.punish')}</button>
        <button class="${tab === 'goals' ? 'on' : ''}" data-a="storeTab" data-v="goals">${T('store.goals')}</button>
      </div>
      ${content}
      ${S.owned.length ? `<div class="card"><div class="t17" style="margin-bottom:9px">${T('store.active')}</div><div class="col" style="gap:9px">
        ${S.owned.map((o) => {
          const whoLabel = o.forWho === '__both__' ? T('both') : (o.forWho || o.by);
          return `<div class="row">
            <div style="flex:1;font-size:14px;font-weight:700;line-height:1.3">${o.kind === 'punish' ? '⚡ ' : '🎁 '}${esc(o.title)}
              <div class="sub" style="font-size:12px">${esc(o.kind === 'punish' ? T('store.doer', { name: whoLabel }) : T('store.from', { name: o.by }))}</div>
            </div>
            <button class="use" data-a="use" data-id="${o.id}">${T(o.kind === 'punish' ? 'store.doneBtn' : 'store.use')}</button>
          </div>`;
        }).join('')}</div></div>` : ''}
    </div>`;
  }

  const DT = {
    'Мечта':   ['#8B35D6', 'rgba(230,218,255,.9)'],
    'Цель':    ['#B04A12', 'rgba(255,227,211,.9)'],
    'Желание': ['#B0315E', 'rgba(255,220,230,.9)']
  };

  function plans() {
    const tab = ui.planTab;
    let body = '';
    if (tab === 'dreams') {
      const map = { 'Цели': 'Цель', 'Мечты': 'Мечта', 'Желания': 'Желание' };
      const list = S.dreams.filter((d) => ui.dreamCat === 'Все' || map[ui.dreamCat] === d.type);
      body = `
        ${chips(['Все', 'Цели', 'Мечты', 'Желания'], ui.dreamCat, 'dreamCat', 'dc.')}
        <div class="col" style="gap:8px">
          <div class="row"><label class="sr" for="nd">${T('dreams.new')}</label>
            <input class="inp" id="nd" data-d="dream" value="${esc(draft.dream)}" placeholder="${esc(T('dreams.ph'))}" enterkeyhint="done">
            <button class="plus" data-a="addDream" aria-label="${esc(T('add'))}">+</button></div>
          <div class="row" style="gap:6px">${['Желание', 'Цель', 'Мечта'].map((t) => `<button class="mchip ${ui.dreamType === t ? 'on' : ''}" data-a="dreamType" data-v="${t}">${esc(tx('dt.', t))}</button>`).join('')}</div>
        </div>
        ${list.map((d) => {
          const dt = DT[d.type] || DT['Желание'];
          return `<div class="pastel-card" style="background:${dt[1]}">
            <div class="between" style="align-items:flex-start">
              <div style="flex:1;min-width:0"><div class="tag" style="color:${dt[0]}">${esc(tx('dt.', d.type))}</div><div style="font-weight:900;font-size:17px;margin-top:2px">${esc(d.title)}</div></div>
              <div class="row" style="gap:3px">
                ${d.p > 0 ? `<button class="step m" data-a="stepM" data-id="${d.id}">−</button>` : ''}
                <button class="step ${d.p >= 100 ? 'ok' : ''}" data-a="step" data-id="${d.id}">${d.p >= 100 ? T('dreams.came') : '+10%'}</button>
                <button class="ibtn" style="font-size:13px" data-a="editDream" data-id="${d.id}" aria-label="${esc(T('edit'))}">✎</button>
                <button class="ibtn" data-a="delDream" data-id="${d.id}" aria-label="${esc(T('del'))}">×</button>
              </div>
            </div>
            <div class="row" style="margin-top:10px;gap:10px">
              <div class="track"><div class="fill ${d.p >= 100 ? 'ok' : ''}" style="width:${d.p}%"></div></div>
              <div style="font-weight:900;font-size:14px;width:40px;text-align:right">${d.p}%</div>
            </div>
          </div>`;
        }).join('')}
      `;
    } else if (tab === 'wish') {
      const list = S.wish.filter((w) => ui.wishFilter === 'all' || w.owner === ui.wishFilter);
      body = `
        <div class="sub" style="font-size:12px">${T('wish.hint')}</div>
        <div class="row" style="gap:6px">
          ${[['all', T('all')], ['a', pName('a')], ['b', pName('b')]].map(([v, l]) => `<button class="mchip ${ui.wishFilter === v ? 'on' : ''}" data-a="wishFilter" data-v="${v}">${esc(l)}</button>`).join('')}
        </div>
        <div class="col" style="gap:9px">${list.map((w) => {
          const isMine = w.owner === cfg.who;
          const href = safeHref(w.url);
          const booked = w.bookedBy === cfg.who;
          return `<div class="card" style="padding:13px;${w.done ? 'opacity:.6' : ''}">
            <div class="between" style="align-items:flex-start">
              <div style="flex:1;min-width:0">
                <div class="sub" style="font-size:11px;font-weight:800">${esc(pName(w.owner))}${w.price ? ' · ' + esc(w.price) : ''}</div>
                <div class="tt" style="${w.done ? 'text-decoration:line-through' : ''};margin-top:2px">${esc(w.title)}</div>
                ${href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;font-weight:800;display:inline-block;margin-top:4px">${T('wish.open')}</a>` : ''}
              </div>
              <div class="row" style="gap:0">
                <button class="ibtn" style="font-size:13px" data-a="editWish" data-id="${w.id}" aria-label="${esc(T('edit'))}">✎</button>
                <button class="ibtn" data-a="delWish" data-id="${w.id}" aria-label="${esc(T('del'))}">×</button>
              </div>
            </div>
            <div class="row" style="margin-top:9px;justify-content:flex-end">
              ${!isMine && !w.done ? `<button class="bookbtn ${booked ? 'on' : ''}" data-a="bookWish" data-id="${w.id}">${T(booked ? 'wish.booked' : 'wish.book')}</button>` : ''}
              <button class="bookbtn ${w.done ? 'on' : ''}" data-a="doneWish" data-id="${w.id}">${T(w.done ? 'wish.gifted' : 'wish.markGifted')}</button>
            </div>
          </div>`;
        }).join('')}</div>
        ${list.length ? '' : `<div class="sub" style="text-align:center">${T('wish.empty')}</div>`}
      `;
    } else {
      const sorted = S.dates
        .map((d) => ({ ...d, diff: daysUntil(d.date, d.repeat) }))
        .sort((a, b) => (a.diff ?? 99999) - (b.diff ?? 99999));
      body = `<div class="col" style="gap:9px">
        ${sorted.map((d) => {
          let label = '';
          if (d.diff === 0) label = T('days.today');
          else if (d.diff === 1) label = T('days.tomorrow');
          else if (d.diff > 1) label = T('days.in', { n: d.diff });
          else if (d.diff !== null) label = T('days.ago', { n: Math.abs(d.diff) });
          return `<div class="card" style="padding:13px">
            <div class="between">
              <div class="row" style="min-width:0;flex:1">
                <span style="font-size:26px;line-height:1">${esc(d.icon || '❤️')}</span>
                <div style="min-width:0">
                  <div class="tt">${esc(d.title)}</div>
                  <div class="sub" style="font-size:12px">${fmtDateShort(d.date)}${d.repeat ? T('dates.yearly') : ''}</div>
                </div>
              </div>
              <div class="row" style="gap:4px">
                <span class="daysbig">${esc(label)}</span>
                <button class="ibtn" style="font-size:13px" data-a="editDate" data-id="${d.id}" aria-label="${esc(T('edit'))}">✎</button>
                <button class="ibtn" data-a="delDate" data-id="${d.id}" aria-label="${esc(T('del'))}">×</button>
              </div>
            </div>
          </div>`;
        }).join('')}
        ${sorted.length ? '' : `<div class="sub" style="text-align:center">${T('dates.empty')}</div>`}
      </div>`;
    }

    return `<div class="col">
      <div class="between">
        <div><h1>${T('plans.title')}</h1><div class="sub">${T('plans.sub')}</div></div>
        ${tab !== 'dreams' ? `<button class="addpill" data-a="${tab === 'wish' ? 'openAddWish' : 'openAddDate'}">${T('new')}</button>` : ''}
      </div>
      <div class="seg s3">
        <button class="${tab === 'dreams' ? 'on' : ''}" data-a="planTab" data-v="dreams">${T('plans.dreams')}</button>
        <button class="${tab === 'wish' ? 'on' : ''}" data-a="planTab" data-v="wish">${T('plans.wish')}</button>
        <button class="${tab === 'dates' ? 'on' : ''}" data-a="planTab" data-v="dates">${T('plans.dates')}</button>
      </div>
      ${body}
    </div>`;
  }

  // ---------- Колесо фортуны ----------
  function getWheelItems(mode) {
    if (mode === 'punish') {
      const p = S.rewards.filter((r) => r.kind === 'punish').map((r) => r.title);
      return p.length ? p : [T('wheel.addDares')];
    }
    return S.wheel[mode] && S.wheel[mode].length ? S.wheel[mode] : (defWheel()[mode] || ['—']);
  }

  function wheelSvg(items) {
    const n = items.length, step = 360 / n;
    const cx = 150, cy = 150, r = 148;
    const slices = items.map((label, i) => {
      const a0 = (i * step - 90) * Math.PI / 180;
      const a1 = ((i + 1) * step - 90) * Math.PI / 180;
      const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      const large = step > 180 ? 1 : 0;
      const mid = i * step + step / 2 - 90;
      const short = label.length > 15 ? label.slice(0, 14) + '…' : label;
      const path = n === 1
        ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${WHEEL_COLORS[0]}"/>`
        : `<path d="M${cx},${cy} L${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 ${large},1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${WHEEL_COLORS[i % WHEEL_COLORS.length]}" stroke="#fff" stroke-width="2"/>`;
      return `${path}<text x="${cx + 88}" y="${cy}" fill="#2A1F33" font-size="${n > 8 ? 10 : 12}" font-weight="800" text-anchor="middle" dominant-baseline="central" transform="rotate(${mid.toFixed(1)} ${cx} ${cy})">${esc(short)}</text>`;
    }).join('');
    return `<svg id="wsvg" class="wheel-svg" viewBox="0 0 300 300" style="transform:rotate(${wheelState.rot}deg)">${slices}</svg>`;
  }

  // ---------- модалки ----------
  function renderModal() {
    const host = document.getElementById('modal');
    if (!modal) { host.innerHTML = ''; return; }
    let body = '';

    if (modal.type === 'confirm') {
      body = `
        <div class="between"><h2>${esc(modal.title)}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sub" style="margin:12px 0 16px;font-size:15px">${esc(modal.text)}</div>
        <div class="row">
          <button class="btn secb" style="flex:1" data-a="closeModal">${T('cancel')}</button>
          <button class="btn d" style="flex:1" data-a="doConfirm">${esc(modal.btnLabel)}</button>
        </div>
      `;
    } else if (modal.type === 'mood') {
      body = `
        <div class="between"><h2>${T('mood.title')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <div class="grid2">${moodsList().map(([e, t]) => `<button class="mooditem" data-a="pickMood" data-v="${esc(e)}|${esc(t)}"><span class="moode">${e}</span><span class="moodt">${esc(t)}</span></button>`).join('')}</div>
          <label class="lbl" style="margin-top:4px">${T('mood.custom')}<input class="inp sm" data-f="moodText" value="${esc(form.moodText)}" placeholder="${esc(T('mood.ph'))}"></label>
          <button class="btn sm" data-a="saveCustomMood">${T('mood.set')}</button>
        </div>
      `;
    } else if (modal.type === 'note') {
      body = `
        <div class="between"><h2>${esc(T('note.title', { name: pName(other(cfg.who)) }))}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <textarea class="inp sm" data-f="noteText" placeholder="${esc(T('note.ph'))}">${esc(form.noteText)}</textarea>
          <button class="btn" data-a="sendNote">${T('note.send')}</button>
        </div>
      `;
    } else if (modal.type === 'wheel') {
      const items = getWheelItems(wheelState.mode);
      body = `
        <div class="between"><h2>${T('wheel.title')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="chips" style="margin-top:10px">
          ${['punish', 'food', 'movie', 'custom'].map((m) =>
            `<button class="chip ${wheelState.mode === m ? 'on' : ''}" data-a="wheelMode" data-v="${m}">${T('wheel.' + m)}</button>`).join('')}
        </div>
        ${wheelState.editing ? `
          <div class="sec">
            <label class="lbl">${T('wheel.lines')}
              <textarea class="inp sm" style="height:140px" data-f="wheelLines">${esc(form.wheelLines)}</textarea>
            </label>
            <div class="row">
              <button class="btn secb" style="flex:1" data-a="wheelEditToggle">${T('cancel')}</button>
              <button class="btn" style="flex:1" data-a="saveWheel">${T('save')}</button>
            </div>
          </div>
        ` : `
          <div class="wheel-wrap">
            <div class="wheel-ptr"></div>
            ${wheelSvg(items)}
            <div class="wheel-hub">✨</div>
          </div>
          <div id="wres" style="text-align:center;min-height:28px;font-weight:900;font-size:18px;margin-bottom:10px">${wheelState.winner ? '🎉 ' + esc(wheelState.winner) : ''}</div>
          <div class="col" style="gap:8px">
            <button class="btn ${wheelState.mode === 'punish' ? 'd' : ''}" data-a="spinWheel" ${wheelState.spinning ? 'disabled' : ''}>${T(wheelState.spinning ? 'wheel.spinning' : 'wheel.spin')}</button>
            ${wheelState.winner && wheelState.mode === 'punish' ? `
              <div class="row">
                <button class="btn sm d" style="flex:1" data-a="assignWheel" data-v="${cfg.who}">${T('wheel.me')}</button>
                <button class="btn sm" style="flex:1" data-a="assignWheel" data-v="${other(cfg.who)}">${esc(pName(other(cfg.who)))}</button>
              </div>` : ''}
            ${wheelState.mode !== 'punish' ? `<button class="btn sm secb" data-a="wheelEditToggle">${T('wheel.edit')}</button>` : ''}
          </div>
        `}
      `;
    } else if (modal.type === 'settings') {
      const sp = sample();
      const installBlock = isStandalone
        ? `<div class="sub" style="color:var(--ok);font-weight:700">${T('set.installed')}</div>`
        : inTg
          ? `<div class="row" style="flex-wrap:wrap">
              ${tg && tg.addToHomeScreen ? `<button class="btn sm" data-a="install">${T('set.shortcut')}</button>` : ''}
              ${tg && tg.requestFullscreen ? `<button class="btn sm secb" data-a="fullscreen">${T('set.fullscreen')}</button>` : ''}
             </div>
             <div class="sub" style="font-size:12px">${T('set.tgHint')}</div>`
          : installEvt
            ? `<button class="btn sm" data-a="install">${T('set.installApp')}</button>`
            : isIOS
              ? `<div class="sub" style="font-size:13px">${T('set.iosHint')}</div>`
              : `<div class="sub" style="font-size:13px">${T('set.otherHint')}</div>`;

      const avPicker = (w) => {
        const key = w === 'b' ? 'avB' : 'avA';
        const val = form[key];
        return `<div class="col" style="gap:6px">
          <div class="row">
            <div class="av sm" style="background:${avBg(w)}">${avHtml(w, val)}</div>
            <input class="inp sm" data-f="name${w.toUpperCase()}" value="${esc(form['name' + w.toUpperCase()])}" placeholder="${esc(sp.names[w === 'b' ? 1 : 0])}">
            <button class="btn sm secb" style="flex:none" data-a="pickPhoto" data-v="${w}">${T('set.photo')}</button>
          </div>
          <div class="chips" style="gap:5px">${AV_EMOJIS.map((em) => `<button class="embtn ${val === em ? 'on' : ''}" data-a="fAv" data-v="${w}|${esc(em)}">${em || T('letter')}</button>`).join('')}</div>
        </div>`;
      };

      body = `
        <div class="between"><h2>${T('set.title')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>

        <div class="sec">
          <div class="sec-t">${T('set.lang')}</div>
          <div class="seg s3">${PACK.LANGS.map(([k, n]) => `<button class="${lang === k ? 'on' : ''}" data-a="setLang" data-v="${k}" lang="${k}" aria-pressed="${lang === k}">${n}</button>`).join('')}</div>
        </div>

        <div class="sec">
          <div class="sec-t">${T('set.theme')}</div>
          <div class="grid5">${Object.entries(THEMES).map(([k, t]) =>
            `<button class="thbtn ${form.theme === k ? 'on' : ''}" data-a="fTheme" data-v="${k}"><span class="thdot" style="background:${t.dot}"></span>${T('th.' + k)}</button>`).join('')}</div>
        </div>

        <div class="sec">
          <div class="sec-t">${T('set.couple')}</div>
          ${avPicker('a')}
          ${avPicker('b')}
          <label class="lbl">${T('set.since')}<input class="inp sm" type="date" data-f="startDate" value="${esc(form.startDate)}"></label>
          <div class="lbl">${T('set.iam')}
            <div class="seg" style="margin-top:4px">
              <button class="${form.who === 'a' ? 'on' : ''}" data-a="fWho" data-v="a">${esc(form.nameA || T('set.name1'))}</button>
              <button class="${form.who === 'b' ? 'on' : ''}" data-a="fWho" data-v="b">${esc(form.nameB || T('set.name2'))}</button>
            </div>
          </div>
          <label class="chkrow"><span>${T('set.confirm')}</span><input type="checkbox" data-fc="confirmTasks" ${form.confirmTasks ? 'checked' : ''}></label>
        </div>

        <div class="sec">
          <div class="between"><div class="sec-t">${T('set.sync')}</div><span class="pillst"><span class="dot ${sync.state}"></span>${esc(T('sync.' + sync.msg))}</span></div>
          <label class="lbl">${T('set.url')}
            <input class="inp sm" data-f="url" value="${esc(form.url)}" placeholder="https://...-default-rtdb.europe-west1.firebasedatabase.app" inputmode="url">
          </label>
          <label class="lbl">${T('set.room')}
            <div class="row">
              <input class="inp sm" data-f="room" value="${esc(form.room)}" placeholder="duozy-7k3m9x">
              <button class="btn sm secb" data-a="genRoom" style="flex:none">${T('set.newRoom')}</button>
            </div>
          </label>
          <div class="row" style="flex-wrap:wrap">
            ${hasSync() ? `<button class="btn sm secb" data-a="copyInvite">${T('set.invite')}</button><button class="btn sm secb" data-a="syncNow">${T('set.refresh')}</button><button class="btn sm secb" data-a="copyConfig">${T('set.config')}</button><button class="btn sm secb" style="color:var(--danger)" data-a="dropSync">${T('set.disconnect')}</button>` : ''}
          </div>
        </div>

        <div class="sec">
          <div class="sec-t">${T('set.notify')}</div>
          <div class="sub" style="font-size:11px">${T('set.notifySub')}</div>
          <label class="lbl">${T('set.workerUrl')}<input class="inp sm" data-f="notifyUrl" value="${esc(form.notifyUrl)}" placeholder="https://duozy-notify....workers.dev" inputmode="url"></label>
          <label class="lbl">${T('set.secret')}<input class="inp sm" data-f="notifySecret" value="${esc(form.notifySecret)}" placeholder="${esc(T('set.secretPh'))}"></label>
          <div class="grid2">
            <label class="lbl">Chat ID (${esc(form.nameA || '1')})<input class="inp sm" data-f="chatA" value="${esc(form.chatA)}" placeholder="${esc(T('set.chatAuto'))}" inputmode="numeric"></label>
            <label class="lbl">Chat ID (${esc(form.nameB || '2')})<input class="inp sm" data-f="chatB" value="${esc(form.chatB)}" placeholder="${esc(T('set.chatAuto'))}" inputmode="numeric"></label>
          </div>
          ${form.notifyUrl ? `<button class="btn sm secb" data-a="testNotify">${T('set.test')}</button>` : ''}
        </div>

        <div class="sec">
          <div class="sec-t">${T('set.install')}</div>
          ${installBlock}
        </div>

        <div class="sec">
          <div class="sec-t">${T('set.backup')}</div>
          <div class="row">
            <button class="btn sm secb" style="flex:1" data-a="exportData">${T('set.export')}</button>
            <button class="btn sm secb" style="flex:1" data-a="importData">${T('set.import')}</button>
          </div>
        </div>

        <button class="btn" style="width:100%" data-a="saveSettings">${T('save')}</button>
      `;
    } else if (modal.type === 'addTask') {
      const pen = form.kind === 'penalty';
      body = `
        <div class="between"><h2>${modal.editId ? T('editTitle') : T(pen ? 'addTask.newPen' : 'addTask.new')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <div class="seg">
            <button class="${!pen ? 'on' : ''}" data-a="fTaskKind" data-v="task">${T('addTask.kTask')}</button>
            <button class="${pen ? 'on d' : ''}" data-a="fTaskKind" data-v="penalty">${T('addTask.kPen')}</button>
          </div>
          <label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T(pen ? 'addTask.phPen' : 'addTask.ph'))}"></label>
          ${pen ? '' : `
            <div class="grid2">
              <label class="lbl">${T('f.cat')}<select class="inp sm" data-f="cat">${['Дом', 'Кухня', 'Забота'].map((c) => `<option value="${c}" ${form.cat === c ? 'selected' : ''}>${esc(tx('cat.', c))}</option>`).join('')}</select></label>
              <label class="lbl">${T('addTask.repeat')}<select class="inp sm" data-f="repeat">
                <option value="none" ${form.repeat === 'none' ? 'selected' : ''}>${T('addTask.rNone')}</option>
                <option value="daily" ${form.repeat === 'daily' ? 'selected' : ''}>${T('addTask.rDaily')}</option>
                <option value="weekly" ${form.repeat === 'weekly' ? 'selected' : ''}>${T('addTask.rWeekly')}</option>
              </select></label>
            </div>
            <label class="lbl">${T('addTask.for')}<select class="inp sm" data-f="assignedTo">
              <option value="" ${!form.assignedTo ? 'selected' : ''}>${T('addTask.any')}</option>
              <option value="a" ${form.assignedTo === 'a' ? 'selected' : ''}>${esc(pName('a'))}</option>
              <option value="b" ${form.assignedTo === 'b' ? 'selected' : ''}>${esc(pName('b'))}</option>
            </select></label>
          `}
          <label class="lbl">${T('f.pts')}<input class="inp sm" type="number" min="1" max="5000" inputmode="numeric" data-f="reward" value="${esc(form.reward)}"></label>
        </div>
        <button class="btn ${pen ? 'd' : ''}" style="width:100%" data-a="saveTask">${T(modal.editId ? 'save' : 'add')}</button>
      `;
    } else if (modal.type === 'addReward') {
      const pun = form.kind === 'punish';
      body = `
        <div class="between"><h2>${modal.editId ? T('editTitle') : T(pun ? 'addRew.newPun' : 'addRew.new')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <div class="seg">
            <button class="${!pun ? 'on' : ''}" data-a="fRewKind" data-v="reward">${T('addRew.kRew')}</button>
            <button class="${pun ? 'on d' : ''}" data-a="fRewKind" data-v="punish">${T('addRew.kPun')}</button>
          </div>
          <label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T(pun ? 'addRew.phPun' : 'addRew.ph'))}"></label>
          <label class="lbl">${T('addRew.price')} ${pun ? T('addRew.free') : ''}<input class="inp sm" type="number" min="0" max="10000" inputmode="numeric" data-f="price" value="${esc(form.price)}"></label>
          <div class="lbl">${T('color')}<div class="swatches" style="margin-top:4px">${COLORS.map((c) => `<button class="sw ${form.bg === c ? 'on' : ''}" style="background:${c}" data-a="fBg" data-v="${c}" aria-label="${esc(T('color'))}"></button>`).join('')}</div></div>
        </div>
        <button class="btn ${pun ? 'd' : ''}" style="width:100%" data-a="saveReward">${T(modal.editId ? 'save' : 'add')}</button>
      `;
    } else if (modal.type === 'addGoal') {
      body = `
        <div class="between"><h2>${T(modal.editId ? 'goal.edit' : 'goal.new')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <label class="lbl">${T('goal.what')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('goal.ph'))}"></label>
          <label class="lbl">${T('goal.target')}<input class="inp sm" type="number" min="10" max="100000" inputmode="numeric" data-f="target" value="${esc(form.target)}"></label>
          <div class="lbl">${T('color')}<div class="swatches" style="margin-top:4px">${COLORS.map((c) => `<button class="sw ${form.bg === c ? 'on' : ''}" style="background:${c}" data-a="fBg" data-v="${c}" aria-label="${esc(T('color'))}"></button>`).join('')}</div></div>
        </div>
        <button class="btn" style="width:100%" data-a="saveGoal">${T(modal.editId ? 'save' : 'create')}</button>
      `;
    } else if (modal.type === 'fundGoal') {
      body = `
        <div class="between"><h2>${T('goal.fund')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <div class="sub">${T('goal.avail')} <b>${S.pts[cfg.who]} ${pt()}</b></div>
          <label class="lbl">${T('goal.howMuch')}<input class="inp sm" type="number" min="1" max="${S.pts[cfg.who]}" inputmode="numeric" data-f="amount" value="${esc(form.amount)}"></label>
        </div>
        <button class="btn" style="width:100%" data-a="saveFund">${T('goal.put')}</button>
      `;
    } else if (modal.type === 'addWish') {
      body = `
        <div class="between"><h2>${T(modal.editId ? 'wish.edit' : 'wish.new')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <label class="lbl">${T('wish.whose')}<select class="inp sm" data-f="owner">
            <option value="a" ${form.owner === 'a' ? 'selected' : ''}>${esc(pName('a'))}</option>
            <option value="b" ${form.owner === 'b' ? 'selected' : ''}>${esc(pName('b'))}</option>
          </select></label>
          <label class="lbl">${T('f.title')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('wish.ph'))}"></label>
          <label class="lbl">${T('wish.price')}<input class="inp sm" data-f="price" value="${esc(form.price)}" placeholder="${esc(T('wish.pricePh'))}"></label>
          <label class="lbl">${T('wish.url')}<input class="inp sm" data-f="url" value="${esc(form.url)}" placeholder="https://..." inputmode="url"></label>
        </div>
        <button class="btn" style="width:100%" data-a="saveWish">${T(modal.editId ? 'save' : 'add')}</button>
      `;
    } else if (modal.type === 'addDate') {
      body = `
        <div class="between"><h2>${T(modal.editId ? 'dates.edit' : 'dates.new')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <div class="chips" style="gap:6px">${DATE_ICONS.map((ic) => `<button class="embtn ${form.icon === ic ? 'on' : ''}" data-a="fIcon" data-v="${ic}">${ic}</button>`).join('')}</div>
          <label class="lbl">${T('dates.event')}<input class="inp sm" data-f="title" value="${esc(form.title)}" placeholder="${esc(T('dates.ph'))}"></label>
          <label class="lbl">${T('dates.date')}<input class="inp sm" type="date" data-f="date" value="${esc(form.date)}"></label>
          <label class="chkrow"><span>${T('dates.repeat')}</span><input type="checkbox" data-fc="repeat" ${form.repeat ? 'checked' : ''}></label>
        </div>
        <button class="btn" style="width:100%" data-a="saveDate">${T(modal.editId ? 'save' : 'add')}</button>
      `;
    } else if (modal.type === 'editItem') {
      body = `
        <div class="between"><h2>${T('shop.edit')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec"><input class="inp sm" data-f="text" value="${esc(form.text)}"></div>
        <button class="btn" style="width:100%" data-a="saveEditItem">${T('save')}</button>
      `;
    } else if (modal.type === 'editDream') {
      body = `
        <div class="between"><h2>${T('dreams.edit')}</h2><button class="ibtn" data-a="closeModal" aria-label="${esc(T('close'))}">×</button></div>
        <div class="sec">
          <input class="inp sm" data-f="title" value="${esc(form.title)}">
          <label class="lbl">${T('dreams.type')}<select class="inp sm" data-f="type">${['Желание', 'Цель', 'Мечта'].map((t) => `<option value="${t}" ${form.type === t ? 'selected' : ''}>${esc(tx('dt.', t))}</option>`).join('')}</select></label>
        </div>
        <button class="btn" style="width:100%" data-a="saveEditDream">${T('save')}</button>
      `;
    }

    host.innerHTML = `<div class="ov" data-a="closeModalOv"><div class="sheet">${body}</div></div>`;
  }

  const SCREENS = { home, shop, tasks, store, plans };
  function render() {
    const chipsEl = document.querySelector('.chips');
    const chipsX = chipsEl ? chipsEl.scrollLeft : 0;
    document.getElementById('app').innerHTML =
      `<div class="scroll">${header()}${SCREENS[ui.tab]()}</div>
       <nav>${TAB_KEYS.map((k) => `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}" aria-label="${esc(T('tab.' + k))}">${svg(ICON[k])}<span>${T('tab.' + k)}</span></button>`).join('')}</nav>`;
    const newChips = document.querySelector('.chips');
    if (newChips) newChips.scrollLeft = chipsX;
    renderModal();
    try { if (inTg) (ui.tab === 'home' && !modal) ? tg.BackButton.hide() : tg.BackButton.show(); } catch (e) {}
  }

  // ---------- действия ----------
  const byId = (arr, id) => arr.find((x) => x.id === id);
  const copyText = (txt, okMsg) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(okMsg)).catch(() => prompt(T('toast.copy'), txt));
    } else prompt(T('toast.copy'), txt);
  };

  function contributeGoal(id, amount) {
    const g = byId(S.goals, id); if (!g) return [];
    const w = cfg.who, amt = Math.min(S.pts[w], Math.max(0, Math.floor(amount)));
    if (amt < 1) { hap('err'); return []; }
    S.pts[w] -= amt;
    if (w === 'b') g.byB = (Number(g.byB) || 0) + amt; else g.byA = (Number(g.byA) || 0) + amt;
    const saved = (Number(g.byA) || 0) + (Number(g.byB) || 0);
    addLog('fund', { w, n: amt, title: g.title }, w);
    hap('ok');
    toast(saved >= g.target ? T('toast.goalDone', { title: g.title }) : T('toast.goalAdd', { n: amt, g: cur().g }));
    notify(other(w), `🐷 ${T('log.fund', { name: pName(w), n: amt, g: cur().g, title: g.title })} (${saved}/${g.target})`);
    return ['goals', 'pts/' + w, 'log'];
  }

  const A = {
    tab(v) { if (ui.tab !== v) { ui.tab = v; hap(); window.scrollTo(0, 0); } return []; },
    goDates() { ui.tab = 'plans'; ui.planTab = 'dates'; hap(); window.scrollTo(0, 0); return []; },
    setLang(v) { applyLang(v, true); hap(); return []; },
    who(v) {
      if (cfg.who !== v) { cfg.who = v; saveCfg(); hap(); toast(T('toast.who', { name: pName(v) })); autoCaptureTgId(); }
      return [];
    },
    style(v) { if (!P[v]) return []; S.meta.style = v; hap(); return ['meta']; },
    taskCat(v) { ui.taskCat = v; hap(); return []; },
    storeTab(v) { ui.storeTab = v; hap(); return []; },
    planTab(v) { ui.planTab = v; hap(); return []; },
    dreamCat(v) { ui.dreamCat = v; hap(); return []; },
    dreamType(v) { ui.dreamType = v; hap(); return []; },
    wishFilter(v) { ui.wishFilter = v; hap(); return []; },
    hideInstall() { cfg.hideInstall = true; saveCfg(); return []; },
    closeModal() { if (!wheelState.spinning) modal = null; return []; },
    doConfirm() { const fn = confirmCb; confirmCb = null; modal = null; return fn ? (fn() || []) : []; },

    // Настроение и записка
    openMood() { form = { moodText: '' }; modal = { type: 'mood' }; hap(); return []; },
    pickMood(v) {
      const [e, t] = v.split('|');
      const w = cfg.who;
      S.mood[w] = { e, t, at: Date.now() };
      modal = null; hap('ok'); toast(`${e} ${t}`);
      notify(other(w), `${e} ${pName(w)}: ${t}`);
      return ['mood/' + w];
    },
    saveCustomMood() {
      const t = (form.moodText || '').trim(); if (!t) { hap('err'); return []; }
      const w = cfg.who;
      S.mood[w] = { e: '💬', t, at: Date.now() };
      modal = null; hap('ok'); toast(t);
      notify(other(w), `💬 ${pName(w)}: ${t}`);
      return ['mood/' + w];
    },
    openNote() { form = { noteText: '' }; modal = { type: 'note' }; hap(); return []; },
    sendNote() {
      const text = (form.noteText || '').trim(); if (!text) { hap('err'); return []; }
      const w = cfg.who;
      S.note[w] = { text, at: Date.now(), read: false };
      modal = null; hap('ok'); toast(T('toast.noteSent'));
      notify(other(w), `${T('home.noteFrom', { name: pName(w) })}\n${text}`);
      return ['note/' + w];
    },
    readNote() {
      const ow = other(cfg.who);
      if (S.note[ow]) S.note[ow].read = true;
      hap('ok'); return ['note/' + ow];
    },

    // Покупки
    addItem() { const t = draft.item.trim(); if (!t) { hap('err'); return []; } S.items.push({ id: uid(), text: t, done: false }); draft.item = ''; hap('ok'); return ['items']; },
    toggleItem(_, id) { const it = byId(S.items, id); if (!it) return []; it.done = !it.done; hap(); return ['items']; },
    delItem(_, id) { S.items = S.items.filter((x) => x.id !== id); hap(); return ['items']; },
    clearDone() { S.items = S.items.filter((x) => !x.done); hap(); toast(T('toast.cleared')); return ['items']; },
    editItem(_, id) { const it = byId(S.items, id); if (!it) return []; form = { text: it.text }; modal = { type: 'editItem', editId: id }; return []; },
    saveEditItem() { const it = byId(S.items, modal.editId); const t = (form.text || '').trim(); if (it && t) it.text = t; modal = null; hap('ok'); return ['items']; },

    // Задания
    task(_, id) {
      const t = byId(S.tasks, id); if (!t) return [];
      const pen = t.kind === 'penalty', w = cfg.who;
      if (t.by) {
        const bw = t.by;
        S.pts[bw] = Math.max(0, S.pts[bw] + (pen ? t.reward : -t.reward));
        t.by = null; t.pendingBy = null; hap();
        return ['tasks', 'pts/' + bw];
      }
      if (t.pendingBy) {
        t.pendingBy = null; hap(); toast(T('toast.pendOff'));
        return ['tasks'];
      }
      if (!pen && S.meta.confirmTasks) {
        t.pendingBy = w; hap('ok'); toast(T('toast.pendOn'));
        notify(other(w), `⏳ ${pName(w)}: «${t.title}» (+${t.reward} ${cur().g})`);
        return ['tasks'];
      }
      t.by = w;
      S.pts[w] = Math.max(0, S.pts[w] + (pen ? -t.reward : t.reward));
      addLog(pen ? 'pen' : 'task', { w, title: t.title, n: t.reward }, w);
      const sd = pen ? [] : recordStreak(w);
      hap(pen ? 'err' : 'ok');
      toast(`${pen ? '−' : '+'}${t.reward} ${cur().g} · ${pName(w)}`);
      notify(other(w), `${pen ? '⚠️' : '✅'} ${T(pen ? 'log.pen' : 'log.task', { name: pName(w), title: t.title, n: t.reward, g: cur().g })}`);
      return ['tasks', 'pts/' + w, 'log', ...sd];
    },
    approveTask(_, id) {
      const t = byId(S.tasks, id); if (!t || !t.pendingBy) return [];
      const bw = t.pendingBy;
      t.by = bw; t.pendingBy = null;
      S.pts[bw] += t.reward;
      addLog('approve', { by: cfg.who, w: bw, title: t.title, n: t.reward }, bw);
      const sd = recordStreak(bw);
      hap('ok'); toast(T('toast.approved', { n: t.reward, g: cur().g, name: pName(bw) }));
      notify(bw, `✅ ${T('log.approve', { by: pName(cfg.who), name: pName(bw), title: t.title, n: t.reward, g: cur().g })}`);
      return ['tasks', 'pts/' + bw, 'log', ...sd];
    },
    openAddTask() {
      const pen = ui.taskCat === 'Штрафы';
      form = { kind: pen ? 'penalty' : 'task', title: '', cat: pen ? 'Штрафы' : (ui.taskCat !== 'Все' ? ui.taskCat : 'Дом'), reward: 15, repeat: 'none', assignedTo: '' };
      modal = { type: 'addTask' }; hap(); return [];
    },
    editTask(_, id) {
      const t = byId(S.tasks, id); if (!t) return [];
      form = { kind: t.kind || 'task', title: t.title, cat: t.cat || 'Дом', reward: t.reward, repeat: t.repeat || 'none', assignedTo: t.assignedTo || '' };
      modal = { type: 'addTask', editId: id }; hap(); return [];
    },
    fTaskKind(v) { form.kind = v; form.cat = v === 'penalty' ? 'Штрафы' : 'Дом'; hap(); return []; },
    saveTask() {
      const title = (form.title || '').trim();
      const reward = Math.max(1, parseInt(form.reward, 10) || 10);
      if (!title) { hap('err'); toast(T('toast.enterTitle')); return []; }
      const pen = form.kind === 'penalty';
      const patch = { title, cat: pen ? 'Штрафы' : (form.cat || 'Дом'), reward, kind: pen ? 'penalty' : 'task', repeat: pen ? 'none' : (form.repeat || 'none'), assignedTo: pen ? '' : (form.assignedTo || '') };
      if (modal.editId) {
        const t = byId(S.tasks, modal.editId); if (t) Object.assign(t, patch);
      } else {
        S.tasks.unshift({ id: uid(), ...patch, by: null, pendingBy: null });
        if (patch.assignedTo && patch.assignedTo !== cfg.who) {
          notify(patch.assignedTo, `📌 ${pName(cfg.who)} → «${title}» (+${reward} ${cur().g})`);
        }
      }
      modal = null; hap('ok'); return ['tasks'];
    },
    delTask(_, id) {
      const t = byId(S.tasks, id); if (!t) return [];
      openConfirm(T('cfm.del'), T('cfm.delBody', { title: t.title }), T('del'), () => { S.tasks = S.tasks.filter((x) => x.id !== id); return ['tasks']; });
      return [];
    },
    resetTasks() {
      openConfirm(T('cfm.reset'), T('cfm.resetBody'), T('cfm.resetBtn'), () => {
        S.tasks.forEach((t) => { t.by = null; t.pendingBy = null; });
        toast(T('toast.reset')); return ['tasks'];
      });
      return [];
    },

    // Магазин и копилка
    buy(_, id) {
      const r = byId(S.rewards, id); if (!r) return [];
      const w = cfg.who; if (S.pts[w] < r.price) { hap('err'); return []; }
      const pun = r.kind === 'punish', title = rTitle(r);
      if (r.price > 0) S.pts[w] -= r.price;
      const forWho = pun ? pName(other(w)) : pName(w);
      S.owned.unshift({ id: uid(), title, by: pName(w), forWho, kind: pun ? 'punish' : 'reward', at: Date.now() });
      addLog(pun ? 'give' : 'buy', { w, title }, w);
      hap('ok'); toast(pun ? T('toast.dareFor', { name: forWho }) : T('toast.bought', { title }));
      notify(other(w), `${pun ? '⚡' : '🎁'} ${T(pun ? 'log.give' : 'log.buy', { name: pName(w), title })}`);
      return r.price > 0 ? ['owned', 'pts/' + w, 'log'] : ['owned', 'log'];
    },
    use(_, id) {
      const o = byId(S.owned, id); if (!o) return [];
      S.owned = S.owned.filter((x) => x.id !== id);
      addLog(o.kind === 'punish' ? 'dareDone' : 'used', { title: o.title }, cfg.who);
      hap('ok'); toast(T(o.kind === 'punish' ? 'toast.good' : 'toast.enjoy'));
      notify(other(cfg.who), `${o.kind === 'punish' ? '✅' : '✨'} ${T(o.kind === 'punish' ? 'log.dareDone' : 'log.used', { title: o.title })}`);
      return ['owned', 'log'];
    },
    openAddReward() {
      const pun = ui.storeTab === 'punish';
      form = { kind: pun ? 'punish' : 'reward', title: '', price: pun ? 0 : 100, bg: COLORS[Math.floor(Math.random() * COLORS.length)] };
      modal = { type: 'addReward' }; hap(); return [];
    },
    editReward(_, id) {
      const r = byId(S.rewards, id); if (!r) return [];
      form = { kind: r.kind || 'reward', title: r.title, price: r.price, bg: r.bg || COLORS[0] };
      modal = { type: 'addReward', editId: id }; hap(); return [];
    },
    fRewKind(v) { form.kind = v; const p = Number(form.price); if (v === 'punish' && p === 100) form.price = 0; if (v === 'reward' && p === 0) form.price = 100; hap(); return []; },
    fBg(v) { form.bg = v; hap(); return []; },
    saveReward() {
      const title = (form.title || '').trim();
      const price = Math.max(0, parseInt(form.price, 10) || 0);
      if (!title) { hap('err'); toast(T('toast.enterTitle')); return []; }
      const pun = form.kind === 'punish';
      const patch = { title, price, bg: form.bg || COLORS[0], kind: pun ? 'punish' : 'reward' };
      if (modal.editId) { const r = byId(S.rewards, modal.editId); if (r) Object.assign(r, patch); }
      else { S.rewards.unshift({ id: uid(), ...patch }); ui.storeTab = patch.kind; }
      modal = null; hap('ok'); return ['rewards'];
    },
    delReward(_, id) {
      const r = byId(S.rewards, id); if (!r) return [];
      openConfirm(T('cfm.del'), T('cfm.delBody', { title: r.title }), T('del'), () => { S.rewards = S.rewards.filter((x) => x.id !== id); return ['rewards']; });
      return [];
    },
    openAddGoal() { form = { title: '', target: 300, bg: COLORS[Math.floor(Math.random() * COLORS.length)] }; modal = { type: 'addGoal' }; hap(); return []; },
    editGoal(_, id) { const g = byId(S.goals, id); if (!g) return []; form = { title: g.title, target: g.target, bg: g.bg || COLORS[2] }; modal = { type: 'addGoal', editId: id }; hap(); return []; },
    saveGoal() {
      const title = (form.title || '').trim(), target = Math.max(10, parseInt(form.target, 10) || 300);
      if (!title) { hap('err'); toast(T('toast.enterTitle')); return []; }
      if (modal.editId) { const g = byId(S.goals, modal.editId); if (g) { g.title = title; g.target = target; g.bg = form.bg; } }
      else S.goals.unshift({ id: uid(), title, target, byA: 0, byB: 0, bg: form.bg || COLORS[2] });
      modal = null; hap('ok'); return ['goals'];
    },
    delGoal(_, id) {
      const g = byId(S.goals, id); if (!g) return [];
      openConfirm(T('cfm.del'), T('cfm.delBody', { title: g.title }), T('del'), () => { S.goals = S.goals.filter((x) => x.id !== id); return ['goals']; });
      return [];
    },
    fundQuick(v, id) { return contributeGoal(id, Number(v)); },
    openFund(_, id) { form = { amount: Math.min(50, S.pts[cfg.who]) }; modal = { type: 'fundGoal', goalId: id }; hap(); return []; },
    saveFund() { const id = modal.goalId, amt = Number(form.amount); modal = null; return contributeGoal(id, amt); },
    claimGoal(_, id) {
      const g = byId(S.goals, id); if (!g) return [];
      S.goals = S.goals.filter((x) => x.id !== id);
      S.owned.unshift({ id: uid(), title: g.title, by: `${pName('a')} & ${pName('b')}`, forWho: '__both__', kind: 'reward', at: Date.now() });
      addLog('goal', { title: g.title }, cfg.who);
      hap('ok'); toast(T('toast.goalClaimed'));
      return ['goals', 'owned', 'log'];
    },

    // Колесо фортуны
    openWheel() { wheelState = { mode: wheelState.mode || 'punish', rot: wheelState.rot % 360, spinning: false, winner: null, editing: false }; modal = { type: 'wheel' }; hap(); return []; },
    wheelMode(m) { if (wheelState.spinning) return []; wheelState.mode = m; wheelState.winner = null; wheelState.editing = false; hap(); return []; },
    wheelEditToggle() { wheelState.editing = !wheelState.editing; if (wheelState.editing) form = { wheelLines: getWheelItems(wheelState.mode).join('\n') }; return []; },
    saveWheel() {
      const lines = (form.wheelLines || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 14);
      if (lines.length < 2) { toast(T('wheel.min2')); return []; }
      S.wheel[wheelState.mode] = lines;
      wheelState.editing = false; wheelState.winner = null; hap('ok');
      return ['wheel'];
    },
    spinWheel() {
      if (wheelState.spinning) return '__skip__';
      const items = getWheelItems(wheelState.mode);
      wheelState.spinning = true; wheelState.winner = null;
      wheelState.rot += 1440 + Math.random() * 1440;
      const svgEl = document.getElementById('wsvg');
      const resEl = document.getElementById('wres');
      if (resEl) resEl.textContent = T('wheel.spinning');
      if (svgEl) svgEl.style.transform = `rotate(${wheelState.rot}deg)`;
      const btn = document.querySelector('[data-a="spinWheel"]');
      if (btn) btn.disabled = true;
      hap();
      setTimeout(() => {
        const step = 360 / items.length;
        const orig = (360 - (wheelState.rot % 360)) % 360;
        wheelState.winner = items[Math.floor(orig / step) % items.length];
        wheelState.spinning = false;
        hap('ok');
        renderModal();
        if (renderPending) safeRender();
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

    // Мечты, вишлист, даты
    addDream() { const t = draft.dream.trim(); if (!t) { hap('err'); return []; } S.dreams.push({ id: uid(), title: t, type: ui.dreamType, p: 0 }); draft.dream = ''; hap('ok'); return ['dreams']; },
    editDream(_, id) { const d = byId(S.dreams, id); if (!d) return []; form = { title: d.title, type: d.type }; modal = { type: 'editDream', editId: id }; return []; },
    saveEditDream() { const d = byId(S.dreams, modal.editId); const t = (form.title || '').trim(); if (d && t) { d.title = t; d.type = form.type; } modal = null; hap('ok'); return ['dreams']; },
    step(_, id) {
      const d = byId(S.dreams, id); if (!d || d.p >= 100) return [];
      d.p = Math.min(100, d.p + 10);
      if (d.p === 100) { addLog('dream', { title: d.title }, cfg.who); hap('ok'); toast(T('toast.dreamTrue')); return ['dreams', 'log']; }
      hap(); return ['dreams'];
    },
    stepM(_, id) { const d = byId(S.dreams, id); if (!d || d.p <= 0) return []; d.p = Math.max(0, d.p - 10); hap(); return ['dreams']; },
    delDream(_, id) {
      const d = byId(S.dreams, id); if (!d) return [];
      openConfirm(T('cfm.del'), T('cfm.delBody', { title: d.title }), T('del'), () => { S.dreams = S.dreams.filter((x) => x.id !== id); return ['dreams']; });
      return [];
    },

    openAddWish() { form = { owner: cfg.who, title: '', price: '', url: '' }; modal = { type: 'addWish' }; hap(); return []; },
    editWish(_, id) { const w = byId(S.wish, id); if (!w) return []; form = { owner: w.owner, title: w.title, price: w.price || '', url: w.url || '' }; modal = { type: 'addWish', editId: id }; hap(); return []; },
    saveWish() {
      const title = (form.title || '').trim(); if (!title) { hap('err'); toast(T('toast.enterTitle')); return []; }
      const patch = { owner: form.owner === 'b' ? 'b' : 'a', title, price: (form.price || '').trim(), url: (form.url || '').trim() };
      if (modal.editId) { const w = byId(S.wish, modal.editId); if (w) Object.assign(w, patch); }
      else {
        S.wish.unshift({ id: uid(), ...patch, bookedBy: null, done: false });
        if (patch.owner === cfg.who) notify(other(cfg.who), `🎁 ${pName(cfg.who)} → «${title}»`);
      }
      modal = null; hap('ok'); return ['wish'];
    },
    bookWish(_, id) {
      const w = byId(S.wish, id); if (!w || w.owner === cfg.who) return [];
      w.bookedBy = w.bookedBy === cfg.who ? null : cfg.who;
      hap('ok'); toast(T(w.bookedBy ? 'toast.booked' : 'toast.unbooked'));
      return ['wish'];
    },
    doneWish(_, id) { const w = byId(S.wish, id); if (!w) return []; w.done = !w.done; hap('ok'); return ['wish']; },
    delWish(_, id) {
      const w = byId(S.wish, id); if (!w) return [];
      openConfirm(T('cfm.del'), T('cfm.delBody', { title: w.title }), T('del'), () => { S.wish = S.wish.filter((x) => x.id !== id); return ['wish']; });
      return [];
    },

    openAddDate() { form = { icon: '❤️', title: '', date: '', repeat: true }; modal = { type: 'addDate' }; hap(); return []; },
    editDate(_, id) { const d = byId(S.dates, id); if (!d) return []; form = { icon: d.icon || '❤️', title: d.title, date: d.date, repeat: !!d.repeat }; modal = { type: 'addDate', editId: id }; hap(); return []; },
    fIcon(v) { form.icon = v; hap(); return []; },
    saveDate() {
      const title = (form.title || '').trim(); if (!title || !form.date) { hap('err'); toast(T('toast.needDate')); return []; }
      const patch = { icon: form.icon || '❤️', title, date: form.date, repeat: !!form.repeat };
      if (modal.editId) { const d = byId(S.dates, modal.editId); if (d) Object.assign(d, patch); }
      else S.dates.push({ id: uid(), ...patch });
      modal = null; hap('ok'); return ['dates'];
    },
    delDate(_, id) {
      const d = byId(S.dates, id); if (!d) return [];
      openConfirm(T('cfm.del'), T('cfm.delBody', { title: d.title }), T('del'), () => { S.dates = S.dates.filter((x) => x.id !== id); return ['dates']; });
      return [];
    },

    // Настройки
    openSettings() {
      form = {
        nameA: S.meta.nameA, nameB: S.meta.nameB, avA: S.meta.avA || '', avB: S.meta.avB || '',
        startDate: S.meta.startDate || '', confirmTasks: !!S.meta.confirmTasks,
        chatA: S.meta.chatA || '', chatB: S.meta.chatB || '',
        who: cfg.who, theme: cfg.theme, url: cfg.url, room: cfg.room,
        notifyUrl: cfg.notifyUrl, notifySecret: cfg.notifySecret
      };
      modal = { type: 'settings' }; hap(); return [];
    },
    fWho(v) { form.who = v; hap(); return []; },
    fTheme(v) { if (!THEMES[v]) return []; form.theme = v; cfg.theme = v; applyTheme(); saveCfg(); hap(); return []; },
    fAv(v) { const [w, em] = v.split('|'); form[w === 'b' ? 'avB' : 'avA'] = em; hap(); return []; },
    pickPhoto(w) { const el = document.getElementById(w === 'b' ? 'avFileB' : 'avFileA'); if (el) el.click(); return '__skip__'; },
    genRoom() {
      const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
      let s = 'duozy-'; for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
      form.room = s; hap(); return [];
    },
    saveSettings() {
      const sp = sample();
      const nA = (form.nameA || '').trim() || sp.names[0];
      const nB = (form.nameB || '').trim() || sp.names[1];
      const cA = cleanId(form.chatA), cB = cleanId(form.chatB);
      const metaChanged = nA !== S.meta.nameA || nB !== S.meta.nameB ||
        (form.avA || '') !== (S.meta.avA || '') || (form.avB || '') !== (S.meta.avB || '') ||
        (form.startDate || '') !== (S.meta.startDate || '') || !!form.confirmTasks !== !!S.meta.confirmTasks ||
        cA !== (S.meta.chatA || '') || cB !== (S.meta.chatB || '');
      Object.assign(S.meta, { nameA: nA, nameB: nB, avA: form.avA || '', avB: form.avB || '', startDate: form.startDate || '', confirmTasks: !!form.confirmTasks, chatA: cA, chatB: cB });
      const newUrl = cleanUrl(form.url), newRoom = cleanRoom(form.room);
      const syncChanged = newUrl !== cfg.url || newRoom !== cfg.room;
      Object.assign(cfg, {
        who: form.who === 'b' ? 'b' : 'a',
        theme: THEMES[form.theme] ? form.theme : 'lavender',
        url: newUrl, room: newRoom,
        notifyUrl: cleanUrl(form.notifyUrl),
        notifySecret: String(form.notifySecret || '').trim()
      });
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
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
      const token = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      copyText(location.origin + location.pathname + '#pair=' + token, T('toast.linkCopied'));
      return [];
    },
    copyConfig() {
      const code = `window.DUOZY_DEFAULTS = ${JSON.stringify({ firebaseUrl: form.url || cfg.url, room: form.room || cfg.room, notifyUrl: form.notifyUrl || cfg.notifyUrl, notifySecret: form.notifySecret || cfg.notifySecret }, null, 2)};`;
      copyText(code, T('toast.cfgCopied'));
      return [];
    },
    testNotify() {
      const url = cleanUrl(form.notifyUrl || cfg.notifyUrl);
      const ids = [cleanId(form.chatA), cleanId(form.chatB)].filter(Boolean);
      if (!url || !ids.length) { toast(T('toast.needNotify')); return []; }
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatIds: ids, text: T('tg.test'), secret: form.notifySecret || '' })
      }).then((r) => toast(r.ok ? T('toast.testOk') : T('toast.testErr', { code: r.status }))).catch(() => toast(T('toast.testFail')));
      return [];
    },
    install() {
      if (inTg && tg && tg.addToHomeScreen) { tg.addToHomeScreen(); return []; }
      if (installEvt) { installEvt.prompt(); installEvt.userChoice.then(() => { installEvt = null; render(); }); }
      return [];
    },
    fullscreen() { try { if (inTg && tg.requestFullscreen) tg.requestFullscreen(); } catch (e) {} return []; },
    exportData() {
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-vdvoem-backup.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast(T('toast.backupSaved')); return [];
    },
    importData() { document.getElementById('impFile').click(); return '__skip__'; }
  };

  function bindAvatarInput(id, w) {
    document.getElementById(id).addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const img = new Image();
      const url = URL.createObjectURL(f);
      img.onload = () => {
        const size = 128, c = document.createElement('canvas'); c.width = size; c.height = size;
        const ctx = c.getContext('2d');
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        URL.revokeObjectURL(url);
        form[w === 'b' ? 'avB' : 'avA'] = c.toDataURL('image/jpeg', 0.78);
        renderModal();
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast(T('toast.badPhoto')); };
      img.src = url;
      e.target.value = '';
    });
  }
  bindAvatarInput('avFileA', 'a');
  bindAvatarInput('avFileB', 'b');

  document.getElementById('impFile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        S = normalizeState(JSON.parse(r.result));
        markDirty(ALL_KEYS);
        modal = null; render(); toast(T('toast.backupLoaded'));
      } catch (err) { toast(T('toast.badFile')); }
    };
    r.readAsText(f);
    e.target.value = '';
  });

  document.addEventListener('click', (e) => {
    if (e.target.dataset && e.target.dataset.a === 'closeModalOv') { if (!wheelState.spinning) { modal = null; render(); } return; }
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled || b.dataset.a === 'closeModalOv') return;
    const fn = A[b.dataset.a]; if (!fn) return;
    const res = fn(b.dataset.v, b.dataset.id ? Number(b.dataset.id) : undefined);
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
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => { if (renderPending && !isTyping()) safeRender(); }, 80);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !wheelState.spinning) { modal = null; render(); return; }
    const k = e.target.dataset && e.target.dataset.d;
    if (!k || e.key !== 'Enter') return;
    const dirty = A[k === 'item' ? 'addItem' : 'addDream']() || [];
    render();
    if (Array.isArray(dirty) && dirty.length) markDirty(dirty);
    const el = document.getElementById(k === 'item' ? 'ni' : 'nd');
    if (el) el.focus();
  });

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; render(); });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }

  if (inTg) {
    try {
      tg.ready(); tg.expand();
      if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
      tg.BackButton.onClick(() => {
        if (modal && !wheelState.spinning) modal = null;
        else if (!modal) ui.tab = 'home';
        hap(); render();
      });
    } catch (e) {}
  }

  loadInitial((paired) => {
    checkRecurring();
    render();
    autoCaptureTgId();
    if (paired) toast(T('toast.paired'));
    startSync();
  });
})();
