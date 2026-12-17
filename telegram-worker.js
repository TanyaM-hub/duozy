// Необязательный бесплатный Cloudflare Worker для уведомлений от @duozy_bot.
// Токен бота хранится в переменных окружения Cloudflare, а НЕ в коде сайта!
//
// Как запустить (3 минуты):
// 1. Откройте https://dash.cloudflare.com/ → Workers & Pages → Create → Create Worker.
// 2. Вставьте этот код и нажмите Deploy.
// 3. В настройках воркера: Settings → Variables and Secrets → добавьте:
//    - BOT_TOKEN = токен вашего бота от @BotFather (нажмите Encrypt / Secret)
//    - SECRET    = любое придуманное слово (необязательно, для защиты от чужих запросов)
// 4. Скопируйте адрес воркера (https://...workers.dev) и вставьте в приложении в ⚙ → Уведомления.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return new Response('OK', { status: 200, headers: CORS });

    try {
      const { chatIds, text, secret } = await request.json();
      if (env.SECRET && secret !== env.SECRET) {
        return new Response('Forbidden', { status: 403, headers: CORS });
      }
      if (!env.BOT_TOKEN || !Array.isArray(chatIds) || !text) {
        return new Response('Bad Request', { status: 400, headers: CORS });
      }
      const msg = String(text).slice(0, 1000);
      await Promise.all(
        chatIds
          .filter((id) => /^\d{5,20}$/.test(String(id)))
          .slice(0, 4)
          .map((chat_id) =>
            fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chat_id: String(chat_id), text: msg, disable_web_page_preview: true })
            })
          )
      );
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...CORS, 'Content-Type': 'application/json' }
      });
    } catch (e) {
      return new Response('Error', { status: 500, headers: CORS });
    }
  }
};
