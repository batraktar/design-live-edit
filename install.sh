#!/usr/bin/env bash
# Устанавливает design-live-edit для Claude Code: ссылки на этот репозиторий, без копий.
#   ./install.sh            — установить или обновить
#   ./install.sh --uninstall — убрать ссылки (сам репозиторий не трогает)
set -euo pipefail
REPO="$(cd "$(dirname "$0")" && pwd)"
TOOL="$HOME/.agents/tools/design-edit"
SKILL="$HOME/.claude/skills/design-live-edit"

if [[ "${1:-}" == "--uninstall" ]]; then
  for l in "$SKILL" "$TOOL"; do [[ -L "$l" ]] && rm "$l" && echo "убрал $l"; done
  exit 0
fi

command -v python3 >/dev/null || { echo "Нужен python3 (3.9+)"; exit 1; }
mkdir -p "$HOME/.agents/tools" "$HOME/.claude/skills"

link() { # $1 — куда ведёт, $2 — где ссылка
  if [[ -e "$2" && ! -L "$2" ]]; then
    [[ "$(cd "$2" && pwd -P)" == "$(cd "$1" && pwd -P)" ]] && return 0  # это и есть репозиторий
    echo "⚠️  $2 уже есть и это не ссылка. Переименуй его и запусти снова."; exit 1
  fi
  ln -sfn "$1" "$2"; echo "✓ $2 → $1"
}
link "$REPO" "$TOOL"
link "$REPO/skill" "$SKILL"

mkdir -p "$REPO/catalog/figma-clips"
[[ -f "$REPO/catalog/mine.json" ]] || echo '{"source": "Мої", "items": []}' > "$REPO/catalog/mine.json"

echo
echo "Готово. Перезапусти Claude Code (новая сессия), чтобы он увидел скилл design-live-edit."
echo "Проверка вручную: python3 $TOOL/serve.py http://localhost:5173 --project test  → открыть http://localhost:8930"
