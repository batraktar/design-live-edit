"""Збирає бібліотеку компонентів редактора з клонованих MIT-репозиторіїв.

  python3 build.py <тека з клонами hyperui merakiui tailblocks galaxy>

Tailwind-сніпети отримують префікс класів tw: (сторінка проєкту їх не бачить),
CSS збирається Tailwind v4 у overlay/tw.css. Uiverse-сніпети ізолюються класом .uv-<id>."""
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cssscope import scope_css  # noqa: E402
import sources  # noqa: E402

TOOL = HERE.parent


def prefix_classes(html):
    def fix(m):
        toks = [t if t.startswith('tw:') else 'tw:' + t for t in m.group(2).split()]
        return f'{m.group(1)}"{" ".join(toks)}"'
    return re.sub(r'(\sclass=)"([^"]*)"', fix, html)


def uiverse_item(it):
    raw = it.pop('raw')
    styles = ''.join(re.findall(r'<style[^>]*>(.*?)</style>', raw, re.S))
    html = re.sub(r'<style.*?</style>', '', raw, flags=re.S)
    html = re.sub(r'<!--.*?-->', '', html, flags=re.S).strip()
    if not styles.strip():  # сніпет на Tailwind без власного CSS
        it.update(html=html, tw=True)
        return it
    uid = hashlib.md5(it['url'].encode()).hexdigest()[:6]
    it.update(html=f'<div class="uv-{uid}" style="display:inline-block">{html}<style>{scope_css(styles, uid)}</style></div>', tw=False)
    return it


def unwrap_layers(css):
    """Знімає @layer theme/utilities: інакше звичайні стилі сторінки завжди перемагали б вставлений компонент."""
    out, i = [], 0
    for m in re.finditer(r'@layer (theme|utilities|base)\s*\{', css):
        if m.start() < i:
            continue
        depth, k = 1, m.end()
        while depth:
            depth += {'{': 1, '}': -1}.get(css[k], 0)
            k += 1
        out.append(css[i:m.start()] + css[m.end():k - 1])
        i = k
    out.append(css[i:])
    return ''.join(out)


def build_tw(items):
    with tempfile.TemporaryDirectory(dir=HERE) as tmp:  # всередині теки, щоб знайшовся node_modules/tailwindcss
        Path(tmp, 'snips.html').write_text('\n'.join(i['html'] for i in items if i['tw']))
        Path(tmp, 'in.css').write_text('@import "tailwindcss/theme.css" layer(theme) prefix(tw);\n'
                                       '@import "tailwindcss/utilities.css" layer(utilities) prefix(tw);\n'
                                       '@custom-variant dark (&:where(.dark, .dark *));\n'
                                       f'@source "{tmp}/snips.html";\n')
        r = subprocess.run(['npx', '@tailwindcss/cli', '-i', f'{tmp}/in.css', '-o', f'{tmp}/out.css', '--minify'], cwd=HERE, capture_output=True, text=True)
        if not Path(tmp, 'out.css').exists():
            sys.exit('tailwind: ' + r.stderr[-800:])
        css = unwrap_layers(Path(tmp, 'out.css').read_text())
    (TOOL / 'overlay' / 'tw.css').write_text(css)
    return len(css)


def main(libs):
    libs = Path(libs)
    groups = {
        'lib-hyperui': list(sources.hyperui(libs / 'hyperui')),
        'lib-meraki': list(sources.meraki(libs / 'merakiui')),
        'lib-tailblocks': list(sources.tailblocks(libs / 'tailblocks')),
        'lib-uiverse': [uiverse_item(i) for i in sources.uiverse(libs / 'galaxy')],
    }
    allitems = [i for g in groups.values() for i in g]
    for i in allitems:
        if i['tw']:
            i['html'] = prefix_classes(i['html'])
        i['html'] = re.sub(r'\n\s*', '\n', i['html']).strip()
    size = build_tw(allitems)
    for name, items in groups.items():
        items = [i for i in items if i['html'] and len(i['html']) < 40000]
        for i in items:
            i.pop('tw', None)
        src = items[0]['source'] if items else name
        (TOOL / 'catalog' / f'{name}.json').write_text(json.dumps({'source': src, 'license': 'MIT', 'items': items}, ensure_ascii=False))
        print(f'{name}: {len(items)}')
    print(f'tw.css: {size // 1024} КБ')


if __name__ == '__main__':
    main(sys.argv[1])
