#!/usr/bin/env python3
"""
paklena — Скрипт публикации новых выпусков и заметок в content.json
Работает на Linux и Windows на стандартной библиотеке Python 3 (без pip-зависимостей).

Примеры использования:
  python3 scripts/publish_post.py list
  python3 scripts/publish_post.py note --title "Новый образец льна" --text "Отвязала квадрат 15x15..."
  python3 scripts/publish_post.py article --title "Как выбрать шнур" --rubric "Материалы" --excerpt "Короткий лид" --body "Текст статьи..."
  python3 scripts/publish_post.py generate --topic "Выбор спиц для хлопка" --notes "Тезисы мастера..." --rubric "Материалы"
"""

import argparse
import datetime
import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
CONTENT_PATH = ROOT_DIR / "content.json"
DEFAULT_IMAGE = (
    "https://files.mediiia.ru/postimages/63516/89f6d33e77e944a89da107fb1e27ce97/"
    "ea0f6e9a839043c287fa2f689c4f602e_1152x797.jpg"
)

MONTHS_RU = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря",
]
MONTHS_SHORT_RU = [
    "янв", "фев", "мар", "апр", "май", "июн",
    "июл", "авг", "сен", "окт", "ноя", "дек",
]


def load_content(path: Path = CONTENT_PATH) -> dict:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def save_content(data: dict, path: Path = CONTENT_PATH) -> None:
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def format_date_ru(short: bool = False) -> str:
    now = datetime.date.today()
    if short:
        return f"{now.day:02d} {MONTHS_SHORT_RU[now.month - 1]}"
    return f"{now.day} {MONTHS_RU[now.month - 1]}"


def plain_to_html(body: str) -> str:
    stripped = body.strip()
    if re.search(r"<(p|h2|h3|blockquote|ul|ol)\b", stripped, re.IGNORECASE):
        return stripped
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", stripped) if p.strip()]
    return "".join(f"<p>{html.escape(p).replace(chr(10), '<br/>')}</p>" for p in paragraphs)


def next_id(items: list, prefix: str) -> str:
    max_num = 0
    for item in items:
        m = re.match(rf"^{re.escape(prefix)}-(\d+)$", str(item.get("id", "")))
        if m:
            max_num = max(max_num, int(m.group(1)))
    return f"{prefix}-{max_num + 1}"


def cmd_list(_args: argparse.Namespace) -> int:
    data = load_content()
    articles = data.get("articles", [])
    notes = data.get("deskNotes", [])
    print(f"Статьи ({len(articles)}):")
    for a in articles:
        print(f"  [{a.get('id')}] ({a.get('date')}) {a.get('rubric')} — {a.get('title')}")
    print(f"\nЗаметки с рабочего стола ({len(notes)}):")
    for n in notes:
        print(f"  [{n.get('id')}] ({n.get('date')}) {n.get('title')}")
    return 0


def cmd_note(args: argparse.Namespace) -> int:
    data = load_content()
    notes = data.setdefault("deskNotes", [])

    norm_title = normalize_text(args.title)
    if any(normalize_text(n.get("title", "")) == norm_title for n in notes):
        print(f"Пропущено: заметка с заголовком «{args.title}» уже существует.", file=sys.stderr)
        return 2

    note = {
        "id": next_id(notes, "note"),
        "date": args.date or format_date_ru(short=True),
        "title": args.title.strip(),
        "text": args.text.strip(),
    }
    notes.insert(0, note)
    save_content(data)
    print(f"Опубликована заметка [{note['id']}]: {note['title']}")
    return 0


def cmd_article(args: argparse.Namespace) -> int:
    data = load_content()
    articles = data.setdefault("articles", [])

    if args.from_json:
        with Path(args.from_json).open("r", encoding="utf-8") as f:
            incoming = json.load(f)
        title = incoming["title"].strip()
        rubric = incoming.get("rubric", "Дневник мастерской").strip()
        excerpt = incoming["excerpt"].strip()
        body = incoming.get("contentHtml") or incoming.get("body", "")
        image = incoming.get("image") or DEFAULT_IMAGE
        fmt = incoming.get("format", "Статья")
        read_time = incoming.get("readTime", "5 мин")
        author = incoming.get("author", "Текст и фото: Лена")
        date_str = incoming.get("date") or format_date_ru(short=False)
    else:
        if not args.title or not args.excerpt:
            print("Ошибка: укажите --title и --excerpt (или --from-json).", file=sys.stderr)
            return 1
        body = args.body or ""
        if args.body_file:
            body = Path(args.body_file).read_text(encoding="utf-8")
        if not body.strip():
            print("Ошибка: укажите текст статьи через --body или --body-file.", file=sys.stderr)
            return 1
        title = args.title.strip()
        rubric = args.rubric.strip()
        excerpt = args.excerpt.strip()
        image = (args.image or DEFAULT_IMAGE).strip()
        fmt = args.format.strip()
        read_time = args.read_time.strip()
        author = args.author.strip()
        date_str = args.date or format_date_ru(short=False)

    norm_title = normalize_text(title)
    if any(normalize_text(a.get("title", "")) == norm_title for a in articles):
        print(f"Пропущено: статья с заголовком «{title}» уже существует.", file=sys.stderr)
        return 2

    article = {
        "id": next_id(articles, "art"),
        "title": title,
        "rubric": rubric,
        "format": fmt,
        "date": date_str,
        "readTime": read_time,
        "author": author,
        "image": image,
        "excerpt": excerpt,
        "contentHtml": plain_to_html(body),
    }

    if args.dry_run:
        print(json.dumps(article, ensure_ascii=False, indent=2))
        return 0

    articles.insert(0, article)
    save_content(data)
    print(f"Опубликована статья [{article['id']}]: {article['title']}")
    return 0


def cmd_generate(args: argparse.Namespace) -> int:
    api_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if not api_key:
        print(
            "Ошибка: не задана переменная окружения OPENAI_API_KEY.\n"
            "Пример (Linux): export OPENAI_API_KEY='sk-...'\n"
            "Пример (Windows PowerShell): $env:OPENAI_API_KEY='sk-...'",
            file=sys.stderr,
        )
        return 1

    base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")

    system_prompt = (
        "Ты — редактор авторского журнала студии вязания paklena (бренд всегда пишется строчными: paklena). "
        "Тон: спокойный, тёплый, без рекламных штампов («успей купить», «эксклюзивный хит»). "
        "Опирайся только на тезисы мастера, не придумывай расчёты петель и размеры. "
        "Верни строго JSON-объект с полями: title, excerpt, format, readTime, contentHtml (теги <p>, <h3>, <blockquote>)."
    )
    user_prompt = (
        f"Рубрика: {args.rubric}\n"
        f"Тема: {args.topic}\n"
        f"Исходные заметки мастера:\n{args.notes}\n"
    )

    req_body = json.dumps({
        "model": model,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{base_url}/chat/completions",
        data=req_body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        generated = json.loads(raw["choices"][0]["message"]["content"])
    except (urllib.error.URLError, KeyError, json.JSONDecodeError) as exc:
        print(f"Ошибка при обращении к API: {exc}", file=sys.stderr)
        return 1

    # Приводим написание бренда к строчным буквам paklena
    for field in ("title", "excerpt", "contentHtml"):
        if field in generated and isinstance(generated[field], str):
            generated[field] = re.sub(r"\bPaklena\b", "paklena", generated[field])

    data = load_content()
    articles = data.setdefault("articles", [])
    article = {
        "id": next_id(articles, "art"),
        "title": generated["title"].strip(),
        "rubric": args.rubric.strip(),
        "format": generated.get("format", "Статья"),
        "date": format_date_ru(short=False),
        "readTime": generated.get("readTime", "5 мин"),
        "author": "Текст и фото: Лена",
        "image": (args.image or DEFAULT_IMAGE).strip(),
        "excerpt": generated["excerpt"].strip(),
        "contentHtml": generated["contentHtml"].strip(),
    }

    if args.dry_run:
        print(json.dumps(article, ensure_ascii=False, indent=2))
        return 0

    articles.insert(0, article)
    save_content(data)
    print(f"Сгенерирована и опубликована статья [{article['id']}]: {article['title']}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Публикация выпусков в content.json для медиа paklena")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list", help="Показать текущие статьи и заметки")

    p_note = sub.add_parser("note", help="Добавить короткую заметку с рабочего стола")
    p_note.add_argument("--title", required=True, help="Заголовок заметки")
    p_note.add_argument("--text", required=True, help="Текст заметки")
    p_note.add_argument("--date", default="", help="Дата (по умолчанию сегодня, например '21 дек')")

    p_art = sub.add_parser("article", help="Добавить новую статью в журнал")
    p_art.add_argument("--title", default="", help="Заголовок статьи")
    p_art.add_argument("--rubric", default="Дневник мастерской", help="Рубрика")
    p_art.add_argument("--excerpt", default="", help="Короткий анонс для карточки")
    p_art.add_argument("--body", default="", help="Текст или HTML статьи")
    p_art.add_argument("--body-file", default="", help="Путь к файлу с текстом/HTML статьи")
    p_art.add_argument("--from-json", default="", help="Загрузить все поля статьи из JSON-файла")
    p_art.add_argument("--image", default="", help="URL обложки")
    p_art.add_argument("--format", default="Статья", help="Формат выпуска")
    p_art.add_argument("--read-time", default="5 мин", help="Время чтения")
    p_art.add_argument("--author", default="Текст и фото: Лена", help="Автор")
    p_art.add_argument("--date", default="", help="Дата выпуска (по умолчанию сегодня)")
    p_art.add_argument("--dry-run", action="store_true", help="Показать JSON без сохранения")

    p_gen = sub.add_parser("generate", help="Сгенерировать выпуск через OpenAI-совместимый API")
    p_gen.add_argument("--topic", required=True, help="Тема статьи")
    p_gen.add_argument("--notes", required=True, help="Исходные заметки/тезисы мастера")
    p_gen.add_argument("--rubric", default="Дневник мастерской", help="Рубрика")
    p_gen.add_argument("--image", default="", help="URL обложки")
    p_gen.add_argument("--dry-run", action="store_true", help="Только предпросмотр без записи в content.json")

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    if args.command == "list":
        return cmd_list(args)
    if args.command == "note":
        return cmd_note(args)
    if args.command == "article":
        return cmd_article(args)
    if args.command == "generate":
        return cmd_generate(args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
