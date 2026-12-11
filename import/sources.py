"""Читає сирі сніпети чотирьох MIT-бібліотек і віддає однакові записи:
{name, category, tags, html, source, license, url, tw}. tw=True — потрібен зібраний Tailwind."""
import re
from pathlib import Path

CAT = {  # тип компонента звичайною мовою
    'badges': 'Бейдж', 'buttons': 'Кнопка', 'button-groups': 'Кнопка', 'cards': 'Картка', 'blog-cards': 'Картка', 'product-cards': 'Картка',
    'alerts': 'Повідомлення', 'toasts': 'Повідомлення', 'announcements': 'Повідомлення', 'banners': 'Повідомлення', 'notifications': 'Повідомлення', 'cookies': 'Повідомлення',
    'inputs': 'Поле вводу', 'selects': 'Поле вводу', 'checkboxes': 'Перемикач', 'radio-groups': 'Перемикач', 'toggles': 'Перемикач', 'toggle-switches': 'Перемикач', 'radio-buttons': 'Перемикач',
    'forms': 'Форма', 'form-layouts': 'Форма', 'contact-forms': 'Форма', 'contact': 'Форма', 'newsletter-signup': 'Форма', 'sign-in-and-registration': 'Форма', 'file-uploaders': 'Форма', 'filters': 'Форма',
    'headers': 'Меню й шапка', 'navbars': 'Меню й шапка', 'header': 'Меню й шапка', 'side-menu': 'Меню й шапка', 'sidebar': 'Меню й шапка', 'vertical-menu': 'Меню й шапка', 'app-shells': 'Меню й шапка',
    'breadcrumbs': 'Меню й шапка', 'tabs': 'Вкладки', 'dropdown': 'Випадне меню', 'dropdowns': 'Випадне меню', 'pagination': 'Сторінки', 'steps': 'Кроки', 'timelines': 'Кроки',
    'heros': 'Перший екран', 'hero': 'Перший екран', 'sections': 'Секція', 'feature-grids': 'Переваги', 'features': 'Переваги', 'feature': 'Переваги', 'content': 'Секція', 'logo-clouds': 'Секція',
    'ctas': 'Заклик до дії', 'cta': 'Заклик до дії', 'pricing': 'Ціни', 'stats': 'Цифри', 'statistic': 'Цифри', 'testimonials': 'Відгуки', 'testimonial': 'Відгуки',
    'team-sections': 'Команда', 'teams': 'Команда', 'team': 'Команда', 'faqs': 'Питання й відповіді', 'faq': 'Питання й відповіді', 'accordions': 'Питання й відповіді',
    'footers': 'Підвал', 'footer': 'Підвал', 'tables': 'Таблиця', 'details-list': 'Таблиця', 'modals': 'Вікно', 'avatars': 'Аватар', 'empty-states': 'Порожній стан', '404-pages': 'Порожній стан',
    'loaders': 'Завантаження', 'skeleton': 'Завантаження', 'progress-bars': 'Завантаження', 'tooltips': 'Підказка', 'tooltip': 'Підказка', 'blog': 'Статті', 'gallery': 'Галерея', 'media': 'Галерея',
    'ecommerce': 'Магазин', 'carts': 'Магазин', 'product-collections': 'Магазин', 'portfolio': 'Галерея', 'page-headers': 'Секція', 'grids': 'Секція', 'dividers': 'Секція', 'charts': 'Цифри', 'patterns': 'Фон',
}
SKIP = {'code-blocks', 'skip-links', 'email-templates', 'neobrutalism', 'templates'}


def body_of(src):
    m = re.search(r'<body[^>]*>(.*)</body>', src, re.S)
    html = m.group(1) if m else src
    return re.sub(r'<script.*?</script>', '', html, flags=re.S).strip()


def hyperui(root):
    for f in sorted(Path(root, 'public/examples').glob('*/*/*.html')):
        kind = f.parent.name
        if kind in SKIP or f.stem.endswith('-dark') or f.parent.parent.name not in ('application', 'marketing'):
            continue
        yield dict(name=f'{CAT.get(kind, kind)} · HyperUI {f.stem}', category=CAT.get(kind, 'Інше'), tags=[kind.replace('-', ' ')],
                   html=body_of(f.read_text()), source='HyperUI', license='MIT', tw=True,
                   url=f'https://www.hyperui.dev/components/{f.parent.parent.name}/{kind}')


def meraki(root):
    for f in sorted(Path(root, 'components').glob('*/*.html')):
        kind = f.parent.name
        if kind in SKIP:
            continue
        yield dict(name=f'{CAT.get(kind, kind)} · Meraki {f.stem}', category=CAT.get(kind, 'Інше'), tags=[kind.replace('-', ' '), f.stem.replace('-', ' ')],
                   html=body_of(f.read_text()), source='Meraki UI', license='MIT', tw=True, url=f'https://merakiui.com/components/{kind}')


SVG_ATTR = {'strokeWidth': 'stroke-width', 'strokeLinecap': 'stroke-linecap', 'strokeLinejoin': 'stroke-linejoin', 'fillRule': 'fill-rule',
            'clipRule': 'clip-rule', 'xmlnsXlink': 'xmlns:xlink', 'xlinkHref': 'xlink:href', 'htmlFor': 'for', 'tabIndex': 'tabindex'}


def jsx_to_html(src):
    m = re.search(r'return \(\s*(.*?)\s*\);\s*}', src, re.S)
    if not m:
        return ''
    h = m.group(1)
    h = re.sub(r'\{/\*.*?\*/\}', '', h, flags=re.S)
    h = re.sub(r'className=\{`([^`]*)`\}', r'class="\1"', h)
    h = re.sub(r'className=\{"([^"]*)"\}', r'class="\1"', h)
    h = h.replace('${props.theme}', 'indigo').replace('className=', 'class=')
    for a, b in SVG_ATTR.items():
        h = h.replace(f'{a}=', f'{b}=')
    h = re.sub(r'\s(href|disabled|required)(?=[\s>/])', r' \1="#"', h)
    h = re.sub(r'=\{(\d+)\}', r'="\1"', h)
    return h if '{' not in re.sub(r'"[^"]*"', '', h) else ''  # лишився JSX-вираз — пропускаю


def tailblocks(root):
    for f in sorted(Path(root, 'src/blocks').glob('*/light/*.js')):
        kind = f.parent.parent.name
        html = jsx_to_html(f.read_text())
        if html:
            yield dict(name=f'{CAT.get(kind, kind)} · Tailblocks {f.stem.upper()}', category=CAT.get(kind, 'Секція'), tags=[kind, 'секція'],
                       html=html, source='Tailblocks', license='MIT', tw=True, url='https://tailblocks.cc')


def uiverse(root, per=70):
    for d in sorted(Path(root).iterdir()):
        if not d.is_dir() or d.name.startswith('.'):
            continue
        files = sorted(d.glob('*.html'))
        step = max(1, len(files) // per)  # рівномірна вибірка по всій категорії, а не перші за алфавітом
        for f in files[::step][:per]:
            src = f.read_text()
            m = re.search(r'From Uiverse\.io by ([^\s-][^-]*?)\s+-\s+Tags:\s*([^*]*)\*/', src)
            author, tags = (m.group(1).strip(), [t.strip() for t in m.group(2).split(',') if t.strip()]) if m else (f.stem.split('_')[0], [])
            kind = d.name.lower()
            yield dict(name=f'{CAT.get(kind, d.name)} · {author}', category=CAT.get(kind, 'Інше'), tags=[kind] + tags[:6], raw=src,
                       source='Uiverse', license='MIT', author=author, url=f'https://uiverse.io/{author}/{f.stem.split("_", 1)[-1]}')
