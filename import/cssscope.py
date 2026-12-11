"""Ізоляція CSS сніпета: кожен селектор отримує префікс .uv-<id>, імена @keyframes — суфікс,
щоб стилі одного компонента не чіпали сторінку проєкту й інші компоненти."""
import re


def _blocks(css):
    """Розбиває CSS на верхньорівневі (заголовок, тіло) з урахуванням вкладених дужок."""
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            break
        head, depth, k = css[i:j].strip(), 1, j + 1
        while k < n and depth:
            depth += {'{': 1, '}': -1}.get(css[k], 0)
            k += 1
        out.append((head, css[j + 1:k - 1]))
        i = k
    return out


def _sel(sel, scope):
    sel = sel.strip()
    if not sel:
        return ''
    if re.match(r'^(html|body|:root|\*)\b', sel):
        rest = re.sub(r'^(html|body|:root)\s*', '', sel)
        return f'{scope} {rest}'.strip() if rest and rest != '*' else scope + (' *' if sel.startswith('*') else '')
    return f'{scope} {sel}'


def _walk(css, scope):
    res = []
    for head, body in _blocks(css):
        if head.startswith('@keyframes') or head.startswith('@-webkit-keyframes') or head.startswith('@font-face'):
            res.append(f'{head}{{{body}}}')
        elif head.startswith('@media') or head.startswith('@supports') or head.startswith('@container'):
            res.append(f'{head}{{{_walk(body, scope)}}}')
        elif head.startswith('@'):
            continue  # @import та інше зовнішнє не переносимо
        else:
            sels = ','.join(filter(None, (_sel(s, scope) for s in head.split(','))))
            res.append(f'{sels}{{{body}}}')
    return '\n'.join(res)


def scope_css(css, uid):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    names = set(re.findall(r'@(?:-webkit-)?keyframes\s+([\w-]+)', css))
    def ren(m):  # однакові назви анімацій у різних авторів не мають перетинатися
        return re.sub(r'(?<![\w-])(' + '|'.join(map(re.escape, names)) + r')(?![\w-])', rf'\1-{uid}', m.group(0))
    if names:
        css = re.sub(r'@(?:-webkit-)?keyframes\s+[\w-]+', ren, css)
        css = re.sub(r'animation(?:-name)?\s*:[^;}]+', ren, css)
    return _walk(css, f'.uv-{uid}')
