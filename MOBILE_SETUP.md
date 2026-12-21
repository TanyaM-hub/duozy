# Мобильное приложение Duozy (Android & iOS)

Ветка `feat/capacitor-mobile` добавляет обёртку **Capacitor 8** (`com.duozy.app`), не ломая существующий веб-сайт и деплой на Cloudflare Workers из корня репозитория.

## Как скачать тестовый Android APK

1. Откройте репозиторий на GitHub → вкладка **Actions**.
2. Выберите workflow **Build Android APK** и последний успешный запуск (он запускается автоматически при push в `feat/capacitor-mobile` или `main`, либо вручную через **Run workflow**).
3. Внизу страницы в разделе **Artifacts** скачайте `duozy-android-debug-apk` и распакуйте `app-debug.apk`.
4. Перешлите `.apk` на оба телефона и установите (разрешив установку из неизвестных источников).

## Как проверить и собрать iOS-приложение (TestFlight)

Проект iOS использует **Swift Package Manager (SPM)** — CocoaPods не нужен.

### Проверка сборки без аккаунта Apple
1. GitHub → **Actions** → **Build iOS (SPM)** → **Run workflow**.
2. Оставьте режим `unsigned-check` — workflow проверит, что Xcode-проект и плагины компилируются без ошибок.

### Загрузка в TestFlight (когда будет Apple Developer Program)
Добавьте следующие **Repository Secrets** (`Settings → Secrets and variables → Actions`):

| Secret | Что положить |
|---|---|
| `APPLE_TEAM_ID` | Team ID из Apple Developer (10 символов) |
| `APPLE_CERT_P12_BASE64` | Сертификат *Apple Distribution* (`.p12`), закодированный в base64 |
| `APPLE_CERT_PASSWORD` | Пароль от `.p12` |
| `APPLE_PROVISIONING_PROFILE_BASE64` | App Store provisioning profile для `com.duozy.app` (`.mobileprovision`) в base64 |
| `APP_STORE_CONNECT_API_KEY_ID` | Key ID API-ключа из App Store Connect |
| `APP_STORE_CONNECT_ISSUER_ID` | Issuer ID из App Store Connect |
| `APP_STORE_CONNECT_API_PRIVATE_KEY` | Содержимое `.p8` файла (включая `BEGIN/END PRIVATE KEY`) |

После этого запустите **Build iOS (SPM)** с режимом `testflight`.

## Как обновлять веб и мобильное приложение вместе

* Все правки интерфейса и логики по-прежнему делаются в файлах в корне (`index.html`, `app.css`, `app.js`, `i18n.js`, `fx.js`).
* Команда `npm run build:web` собирает автономную версию в `dist/` (подключает `native-bridge.js` и локальные шрифты `fonts/`, убирает скрипт Telegram WebApp).
* `npm run cap:sync` обновляет оба нативных проекта (`android/` и `ios/`).
* Локализация названий уже настроена: `Just Us Two` (en), `Мы вдвоём` (ru), `Ми вдвох` (uk).
* Глубокие ссылки поддерживаются по схеме `duozy://pair?p=...` и через веб-ссылки `#pair=...`.
