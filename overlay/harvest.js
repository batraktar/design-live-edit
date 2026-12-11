/* design-edit: «З цього сайту» — збирає з живої сторінки кнопки, картки, бейджі, поля тощо в її власному стилі. */
(() => {
  const DE = window.DE; if (!DE || DE.harvestReady) return; DE.harvestReady = true
  const KEEP = ['display', 'flex-direction', 'flex-wrap', 'gap', 'align-items', 'justify-content', 'grid-template-columns', 'padding', 'width', 'max-width', 'height',
    'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'color', 'background-color', 'background-image',
    'border', 'border-radius', 'box-shadow', 'opacity', 'object-fit', 'white-space', 'text-decoration']
  const KINDS = [
    ['Кнопка', 'button, a[class*="btn"], a[class*="button"], [role="button"], input[type="submit"]', ['кнопка', 'button', 'cta']],
    ['Картка', '[class*="card"], article, [class*="tile"]', ['картка', 'card', 'блок']],
    ['Бейдж / мітка', '[class*="badge"], [class*="chip"], [class*="tag"], [class*="pill"], [class*="label"]', ['бейдж', 'мітка', 'chip', 'tag']],
    ['Поле вводу', 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea', ['поле', 'input', 'форма']],
    ['Заголовок', 'h1, h2, h3', ['заголовок', 'heading', 'текст']],
    ['Навігація', 'nav, header [class*="menu"]', ['меню', 'навігація', 'nav']],
    ['Іконка / лого', 'header img, header svg, [class*="logo"], [class*="icon"]', ['іконка', 'лого', 'icon']],
    ['Список', 'ul[class], ol[class]', ['список', 'list']],
    ['Секція', 'main > section, main > div > section, footer', ['секція', 'section', 'блок']],
  ]
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 8 && r.height > 8 && getComputedStyle(el).visibility !== 'hidden' && !DE.isOwn(el) }
  const sig = (el) => el.tagName + '.' + [...el.classList].sort().join('.')

  const inline = (src, root) => {
    const out = src.cloneNode(true), a = [src, ...src.querySelectorAll('*')], b = [out, ...out.querySelectorAll('*')]
    if (a.length > 120) return null
    a.forEach((s, i) => {
      const d = b[i]; if (!d || d.nodeType !== 1) return
      const cs = getComputedStyle(s)
      d.removeAttribute('id'); d.removeAttribute('class'); d.removeAttribute('onclick')
      for (const at of [...d.attributes]) if (/^(data-|aria-|on|x-|@|:)/.test(at.name)) d.removeAttribute(at.name)
      d.setAttribute('style', KEEP.map((p) => {
        let v = cs.getPropertyValue(p)
        if (s === root && (p === 'width' || p === 'height') && !/^(IMG|SVG|INPUT|SELECT|TEXTAREA)$/i.test(s.tagName)) v = 'auto'
        return v && v !== 'none' && v !== 'normal' && v !== 'auto' && v !== '0px' && v !== 'rgba(0, 0, 0, 0)' ? `${p}:${v}` : ''
      }).filter(Boolean).join(';'))
      if (d.tagName === 'A') d.setAttribute('href', '#')
      if (d.tagName === 'IMG' && s.currentSrc) d.setAttribute('src', s.currentSrc)
    })
    out.querySelectorAll('script, style, iframe, canvas').forEach((n) => n.remove())
    return out.outerHTML
  }

  DE.harvest = () => {
    const items = [], seen = new Set(), bg = getComputedStyle(document.body).backgroundColor // мініатюри на фоні самого сайту
    for (const [kind, q, tags] of KINDS) {
      let n = 0
      for (const el of document.querySelectorAll(q)) {
        if (n >= 8 || !visible(el)) continue
        const s = sig(el); if (seen.has(s)) continue
        const html = inline(el, el); if (!html || html.length > 60000) continue
        seen.add(s); n++
        const text = DE.snippet(el).slice(0, 40)
        items.push({ name: `${kind}${text ? ' «' + text + '»' : ''}`, tags: [...tags, 'сайт'], html, source: 'З цього сайту', from: DE.selector(el), bg })
      }
    }
    return items
  }
})()
