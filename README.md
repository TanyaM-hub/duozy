# Мы вдвоём (Duozy) — Telegram + Сайт + PWA

Приложение работает одновременно:
- внутри Telegram (`@duozy_bot`),
- в браузере на телефоне и компьютере,
- как отдельное приложение на iPhone и Android (PWA),
- с синхронизацией в реальном времени и (по желанию) уведомлениями в Telegram.

## Какие файлы загружать на хостинг
Загрузите **эти 11 файлов** в корень вашего хостинга (без `README.md` и без `telegram-worker.js`):
- `index.html`
- `app.css`
- `i18n.js` *(три языка: Русский, Українська, English — на каждом телефоне свой)*
- `fx.js` *(звуки, конфетти, сердечки, хеш PIN-кода)*
- `app.js`
- `manifest.json`
- `sw.js`
- `icon.svg`
- `icon-192.png`
- `icon-512.png`
- `apple-touch-icon.png`

Бесплатные хостинги **без плашки `Powered by...`** (с HTTPS):
- https://pages.cloudflare.com/ *(можно просто перетащить папку)*
- https://pages.github.com/
- https://vercel.com/
- Firebase Hosting (в https://console.firebase.google.com/)

---

## Шаг 1. Бесплатная синхронизация (Firebase Realtime Database)
1. Откройте https://console.firebase.google.com/ → **Create a project**.
2. В левом меню: **Build → Realtime Database → Create Database** → регион `europe-west1` → **Start in locked mode**.
3. Перейдите на вкладку **Rules**, замените содержимое и нажмите **Publish**:

```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        ".read": "true",
        ".write": "true"
      }
    }
  }
}
```

4. На вкладке **Data** скопируйте URL базы (вида `https://...-default-rtdb.europe-west1.firebasedatabase.app`).
5. В приложении нажмите **⚙** → вставьте URL → нажмите **Новый** (код пары) → **Сохранить**.
6. Снова **⚙** → **Ссылка партнёру** → отправьте второму человеку.

> Чтобы не вводить настройки на новом телефоне, нажмите **⚙ → Конфиг для вшивки** и замените блок `window.DUOZY_DEFAULTS = ...` в `index.html`.

---

## Шаг 2. Уведомления от `@duozy_bot` *(по желанию, бесплатно)*
Токен бота нельзя хранить в `index.html`, поэтому уведомления отправляются через бесплатный **Cloudflare Worker**:
1. Откройте https://dash.cloudflare.com/ → **Workers & Pages → Create → Create Worker**.
2. Вставьте код из файла `telegram-worker.js` и нажмите **Deploy**.
3. В настройках воркера (**Settings → Variables and Secrets**) добавьте:
   - `BOT_TOKEN` — токен от `@BotFather` *(включите Encrypt / Secret)*;
   - `SECRET` — любое секретное слово *(необязательно)*.
4. Скопируйте URL воркера (`https://...workers.dev`) и вставьте в приложении в **⚙ → Уведомления в Telegram**.
5. Откройте приложение один раз в Telegram с обоих аккаунтов (или впишите свои Chat ID вручную) — ID сохранятся автоматически. Нажмите **Отправить тест**.
6. *(Для ежедневных автонапоминаний в 20:00)* В том же воркере добавьте переменные `FIREBASE_URL` и `ROOM`, затем **Settings → Triggers → Cron Triggers → `0 17 * * *`**.

---

## Шаг 3. Установка на телефон
- **iPhone (Safari):** Поделиться `↑` → **На экран «Домой»**.
- **Android (Chrome):** кнопка **«Установить»** (или `⋮` → **Установить приложение**).
- **Telegram:** `⋮` → **На экран Домой** (или кнопка **«Ярлык»** в приложении).
