# Пересборка библиотек компонентов

```bash
mkdir -p /tmp/libs && cd /tmp/libs
for r in markmead/hyperui merakiuilabs/merakiui mertJF/tailblocks uiverse-io/galaxy; do git clone --depth 1 https://github.com/$r; done
cd <репозиторий>/import && npm ci && python3 build.py /tmp/libs
```

Результат:
- `catalog/lib-*.json`;
- `overlay/tw.css`: Tailwind v4 с префиксом `tw:`, без preflight и без `@layer`, поэтому страницу проекта не задевает;
- стили Uiverse изолируются классом `.uv-<id>` (см. `cssscope.py`).

Обнови коммиты в `THIRD_PARTY_NOTICES.md`.
