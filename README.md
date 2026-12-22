# paklena — Работающее медиа и студия вязания

Статический веб-сайт авторского медиа **paklena** (журнал, уроки вязания + калькулятор ВТО, мастер-классы, коллекции, рассылка «Письма из студии»). Работает без собственного бэкенд-сервера и готов к публикации на **GitHub Pages**.

## Структура проекта

- `index.html` — основная страница медиа.
- `content.json` — единый файл контента (статьи, заметки с рабочего стола, уроки, мастер-классы, коллекции, архив).
- `config.js` — настройки отправки заявок и подписок (`local` / `telegram` / `webhook` / `formspree`).
- `app.js` — логика загрузки `content.json`, фильтров, калькулятора ВТО и форм (с резервным `data.js` для открытия через `file://`).
- `styles.css` — оформление сайта.
- `scripts/publish_post.py` — скрипт добавления новых статей и заметок в `content.json` (Linux / Windows, стандартная библиотека Python 3).
- `.github/workflows/publish-post.yml` — ручная публикация новых постов прямо через вкладку **Actions** на GitHub.

## Локальный запуск

**Linux / macOS:**
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

**Windows (PowerShell):**
```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Откройте в браузере: `http://127.0.0.1:8080/`

## Публикация на GitHub Pages (за 2 минуты)

1. Создайте репозиторий на GitHub и загрузите туда все файлы проекта.
2. Откройте **Settings → Pages**.
3. В разделе **Build and deployment** выберите:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` (папка `/ (root)`)
4. Нажмите **Save** — через 1–2 минуты сайт откроется по адресу `https://<ваш-логин>.github.io/<название-репозитория>/`.

## Добавление новых выпусков

Посмотреть текущие статьи и заметки:
```bash
python3 scripts/publish_post.py list
```

Добавить заметку с рабочего стола:
```bash
python3 scripts/publish_post.py note \
  --title "Новый образец льна" \
  --text "Отвязала квадрат 15x15 см спицами 4.0 мм, после ВТО усадка 3%."
```

Добавить статью:
```bash
python3 scripts/publish_post.py article \
  --title "Как выбрать хлопковый шнур для сумки" \
  --rubric "Материалы" \
  --excerpt "Разбираем толщину шнура, сердечник и усадку после стирки." \
  --body "Полный текст статьи..."
```

Сгенерировать статью через OpenAI-совместимый API (опционально):
```bash
export OPENAI_API_KEY="sk-..."
python3 scripts/publish_post.py generate \
  --topic "Выбор спиц для летнего хлопка" \
  --notes "Тезисы мастера из голосовой заметки..." \
  --rubric "Материалы"
```

Либо опубликовать выпуск прямо из браузера в GitHub: **Actions → Publish Post to paklena → Run workflow**.

## Подключение приёма заявок (`config.js`)

По умолчанию `mode: "local"` сохраняет все заявки (подписка на рассылку, запись на МК, заказ изделия) в `localStorage` браузера. Чтобы заявки сразу приходили вам, откройте `config.js` и укажите один из режимов:
- `mode: "telegram"` — впишите `botToken` и `chatId`.
- `mode: "webhook"` — впишите URL веб-приложения Google Apps Script (для записи в Google Таблицу).
- `mode: "formspree"` — впишите endpoint из Formspree (для получения заявок на e-mail).
