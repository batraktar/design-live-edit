#!/usr/bin/env bash
# Проверки перед PR. Запуск: scripts/check.sh  → в конце «CHECK OK».
set -uo pipefail
cd "$(dirname "$0")/.."
fail=0; bad() { echo "✗ $*"; fail=1; }

for f in serve.py import/*.py; do python3 -m py_compile "$f" 2>/dev/null || bad "синтаксис Python: $f"; done
if command -v node >/dev/null; then
  for f in overlay/*.js; do node --check "$f" 2>/dev/null || bad "синтаксис JS: $f"; done
else echo "… node нет — проверку JS пропускаю"; fi

# правило: функция = маленький файл, до 300 строк (тесты 400)
for f in serve.py overlay/*.js overlay/overlay.css import/*.py scripts/*.sh install.sh; do
  n=$(wc -l < "$f"); [[ $n -le 300 ]] || bad "$f: $n строк, максимум 300 — раздели на файлы"
done

# каталоги — валидный JSON нужного вида, без запрещённых источников
python3 - <<'PY' || fail=1
import json, pathlib, re, sys
BAN = re.compile(r'tailwindui\.com|tailwindcss\.com/plus|aceternity|21st\.dev|tailgrids\.com|preline\.co', re.I)
ok = True
for f in sorted(pathlib.Path('catalog').glob('*.json')):
    try:
        d = json.loads(f.read_text())
    except ValueError as e:
        print(f'✗ {f}: не JSON ({e})'); ok = False; continue
    for i, it in enumerate(d.get('items', [])):
        if not (it.get('name') and isinstance(it.get('html'), str)):
            print(f'✗ {f}#{i}: нет name/html'); ok = False
        if BAN.search(json.dumps(it)):
            print(f'✗ {f}#{i}: источник с запрещённой лицензией'); ok = False
sys.exit(0 if ok else 1)
PY

# секреты не должны попасть в репозиторий
if git grep -nIE '(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY)' -- . ':!scripts/check.sh' 2>/dev/null; then bad "похоже на секрет в файлах"; fi

# прокси стартует и отдаёт свои файлы
port=$((20000 + RANDOM % 20000))
python3 serve.py http://127.0.0.1:9 --project check --port "$port" >/dev/null 2>&1 & pid=$!
for _ in 1 2 3 4 5 6 7 8 9 10; do sleep 0.3; curl -fs "http://127.0.0.1:$port/__de/core.js" >/dev/null && break; done
curl -fs "http://127.0.0.1:$port/__de/catalog.json" | python3 -c 'import json,sys; n=len(json.load(sys.stdin)["items"]); assert n>100, n; print(f"… каталог: {n} компонентов")' || bad "прокси не отдал каталог"
kill $pid 2>/dev/null

[[ $fail -eq 0 ]] && echo "CHECK OK" || { echo "CHECK FAILED"; exit 1; }
