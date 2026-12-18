// Бесплатный Cloudflare Worker для уведомлений И ежедневных автонапоминаний от @duozy_bot.
// Токен бота хранится в переменных окружения Cloudflare, а НЕ в коде сайта!
//
// Переменные окружения (Settings → Variables and Secrets):
//   BOT_TOKEN    — токен от @BotFather (включите Encrypt / Secret)
//   SECRET       — любое секретное слово (необязательно)
//   FIREBASE_URL — (только для автонапоминаний по расписанию) URL вашей базы Firebase
//   ROOM         — (только для автонапоминаний по расписанию) секретный код пары
//
// Для ежедневного напоминания (например, в 20:00 по Москве/Киеву):
//   Settings → Triggers → Cron Triggers → Add → 0 17 * * *

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

async function sendTg(token, chatIds, text) {
  const msg = String(text || '').slice(0, 1000);
  if (!token || !msg) return;
  await Promise.all(
    (chatIds || [])
      .filter((id) => /^\d{5,20}$/.test(String(id)))
      .slice(0, 4)
      .map((chat_id) =>
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: String(chat_id), text: msg, disable_web_page_preview: true })
        }).catch(() => {})
      )
  );
}

const toArr = (v) => Array.isArray(v) ? v.filter(Boolean) : (v && typeof v === 'object' ? Object.values(v).filter(Boolean) : []);

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return new Response('OK', { status: 200, headers: CORS });
    try {
      const { chatIds, text, secret } = await request.json();
      if (env.SECRET && secret !== env.SECRET) return new Response('Forbidden', { status: 403, headers: CORS });
      if (!env.BOT_TOKEN || !Array.isArray(chatIds) || !text) return new Response('Bad Request', { status: 400, headers: CORS });
      await sendTg(env.BOT_TOKEN, chatIds, text);
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response('Error', { status: 500, headers: CORS });
    }
  },

  async scheduled(event, env) {
    if (!env.BOT_TOKEN || !env.FIREBASE_URL || !env.ROOM) return;
    try {
      const url = `${String(env.FIREBASE_URL).replace(/\/+$/, '')}/rooms/${encodeURIComponent(env.ROOM)}.json`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.meta) return;
      const { chatA, chatB, nameA = 'Партнёр 1', nameB = 'Партнёр 2' } = data.meta;
      const both = [chatA, chatB].filter(Boolean);
      if (!both.length) return;

      const now = new Date();
      const today = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
      const st = data.streak || {};
      const linesA = [], linesB = [], linesBoth = [];

      // 1. Напоминание о серии (стрике)
      if (st.daysA !== today && chatA) linesA.push(`🔥 ${nameA}, сегодня ещё не закрыто ни одного задания — сохраните серию!`);
      if (st.daysB !== today && chatB) linesB.push(`🔥 ${nameB}, сегодня ещё не закрыто ни одного задания — сохраните серию!`);

      // 2. Назначенные задания
      const tasks = toArr(data.tasks);
      const forA = tasks.filter((t) => t.assignedTo === 'a' && !t.by).length;
      const forB = tasks.filter((t) => t.assignedTo === 'b' && !t.by).length;
      if (forA && chatA) linesA.push(`📌 Для вас есть открытые задания от ${nameB}: ${forA}`);
      if (forB && chatB) linesB.push(`📌 Для вас есть открытые задания от ${nameA}: ${forB}`);

      // 3. Завтрашние важные даты
      const tom = new Date(now.getTime() + 86400000);
      const tm = tom.getUTCMonth() + 1, td = tom.getUTCDate();
      toArr(data.dates).forEach((d) => {
        const p = String(d.date || '').split('-').map(Number);
        if (p.length !== 3) return;
        const match = d.repeat ? (p[1] === tm && p[2] === td) : (p[0] === tom.getUTCFullYear() && p[1] === tm && p[2] === td);
        if (match) linesBoth.push(`${d.icon || '❤️'} Завтра важная дата: ${d.title}!`);
      });

      if (linesBoth.length) await sendTg(env.BOT_TOKEN, both, linesBoth.join('\n'));
      if (linesA.length) await sendTg(env.BOT_TOKEN, [chatA], linesA.join('\n'));
      if (linesB.length) await sendTg(env.BOT_TOKEN, [chatB], linesB.join('\n'));
    } catch (e) {}
  }
};
