/* design-edit: властивості блоку звичайною мовою — повзунки, кнопки-варіанти, кольори. */
(() => {
  const DE = window.DE; if (!DE || DE.fieldsReady) return; DE.fieldsReady = true
  const { esc } = DE
  const px = (p, l, max, hint) => ({ p, l, t: 'px', max, hint })
  const ch = (p, l, opts, hint) => ({ p, l, t: 'ch', opts, hint })
  const SHADOWS = [['none', 'Без тіні'], ['0 1px 3px rgba(0,0,0,.12)', 'Легка'], ['0 8px 24px -8px rgba(0,0,0,.25)', 'Середня'], ['0 24px 48px -12px rgba(0,0,0,.4)', 'Глибока']]
  DE.GROUPS = [
    ['Розмір', [px('width', 'Ширина', 1600), px('height', 'Висота', 1200), px('max-width', 'Не ширше ніж', 1600)]],
    ['Текст', [px('font-size', 'Розмір літер', 96), ch('font-weight', 'Товщина', [['400', 'Звичайний'], ['500', 'Середній'], ['600', 'Напівжирний'], ['700', 'Жирний'], ['800', 'Дуже жирний']]),
      ch('text-align', 'Вирівняти', [['left', 'Ліворуч'], ['center', 'По центру'], ['right', 'Праворуч']]),
      ch('text-transform', 'Регістр', [['none', 'Як є'], ['uppercase', 'ВЕЛИКІ'], ['capitalize', 'З Великої']]),
      { p: 'color', l: 'Колір тексту', t: 'color' }, px('line-height', 'Між рядками', 80), px('letter-spacing', 'Між літерами', 10)]],
    ['Вигляд блоку', [{ p: 'background-color', l: 'Фон', t: 'color' }, px('padding', 'Поле всередині', 80, 'відступ від краю блоку до вмісту'),
      px('margin', 'Відступ навколо', 120, 'простір між цим блоком і сусідами'), px('border-radius', 'Заокруглення', 60),
      { p: 'box-shadow', l: 'Тінь', t: 'ch', opts: SHADOWS }, { p: 'opacity', l: 'Видимість', t: 'pct' }, { p: 'border', l: 'Рамка', t: 'text', hint: 'напр. 1px solid #ddd' }]],
    ['Як розкладено вміст', [ch('display', 'Спосіб', [['block', 'Один під одним'], ['flex', 'В рядок'], ['grid', 'Сіткою'], ['none', 'Сховати']]),
      ch('flex-direction', 'Напрямок', [['row', 'Поруч'], ['column', 'Стовпчиком']], 'працює, коли «В рядок»'),
      ch('justify-content', 'По довжині', [['flex-start', 'На початку'], ['center', 'По центру'], ['space-between', 'Розкинути по краях'], ['flex-end', 'В кінці']]),
      ch('align-items', 'Поперек', [['stretch', 'Розтягнути'], ['flex-start', 'На початку'], ['center', 'По центру'], ['flex-end', 'В кінці']]),
      px('gap', 'Проміжок між елементами', 80)]],
  ]
  const ALIAS = { start: 'flex-start', end: 'flex-end', normal: 'stretch', 'left ': 'left', '-webkit-left': 'left' }
  const num = (v) => { const m = String(v).match(/-?\d+(\.\d+)?/); return m ? Math.round(+m[0] * 10) / 10 : 0 }
  const hex = (v) => { const m = String(v).match(/\d+(\.\d+)?/g); if (!m || /^#/.test(v)) return /^#[0-9a-f]{6}$/i.test(v) ? v : '#000000'; return '#' + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('') }
  const isClear = (v) => /rgba\(0, 0, 0, 0\)|transparent/.test(v)

  DE.renderFields = (el) => {
    const cs = getComputedStyle(el), r = DE.recs.get(el.__deId), flex = /flex|grid/.test(cs.display)
    return DE.GROUPS.map(([g, items]) => {
      if (g === 'Як розкладено вміст' && !flex && !el.children.length) return ''
      const rows = items.filter((f) => !(['flex-direction', 'justify-content', 'align-items', 'gap'].includes(f.p) && !flex)).map((f) => {
        const own = r?.style[f.p], v = own ?? cs.getPropertyValue(f.p), on = own != null ? ' on' : ''
        const head = `<span title="${esc(f.hint || f.p)}">${f.l}</span>`
        if (f.t === 'px') return `<div class="f fx${on}">${head}<input type="range" data-s="${f.p}" min="0" max="${f.max}" value="${num(v)}"><input class="n" data-p="${f.p}" value="${esc(own ?? (num(v) + 'px'))}"></div>`
        if (f.t === 'pct') return `<div class="f fx${on}">${head}<input type="range" data-s="${f.p}" data-pct min="0" max="100" value="${Math.round(num(v) * 100)}"><input class="n" data-p="${f.p}" value="${Math.round(num(v) * 100)}%" data-pct></div>`
        if (f.t === 'color') return `<div class="f fx${on}">${head}<input type="color" data-c="${f.p}" value="${hex(v)}"><span class="cv">${isClear(v) ? 'прозорий' : esc(hex(v))}</span></div>`
        if (f.t === 'ch') {
          const cur = (f.p === 'text-align' ? { start: 'left', end: 'right', '-webkit-left': 'left' }[v] : ALIAS[v]) || v, known = f.opts.some(([k]) => k === cur)
          return `<div class="f fc${on}">${head}<div class="seg">${f.opts.map(([k, l]) => `<button data-set="${f.p}" data-val="${esc(k)}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}${known ? '' : `<em title="${esc(v)}">зараз інше</em>`}</div></div>`
        }
        return `<div class="f${on}">${head}<input data-p="${f.p}" value="${esc(v)}" placeholder="${esc(f.hint || '')}"></div>`
      }).join('')
      return `<section><h4>${g}</h4>${rows}</section>`
    }).join('')
  }

  /* події полів — одна точка входу з panel.js */
  DE.fieldEvent = (e, el, rerender) => {
    const t = e.composedPath()[0], s = t.dataset || {}
    const set = (p, v) => { DE.setStyle(el, p, v); DE.redraw() }
    if (e.type === 'click' && s.set) { DE.commit(); set(s.set, s.val); rerender(); return true }
    if (e.type === 'pointerdown' && (s.s || s.c)) { DE.commit(); return true }
    if (e.type === 'input' && s.s) {
      const v = 'pct' in s ? String(t.value / 100) : t.value + 'px'; set(s.s, v)
      const n = t.nextElementSibling; if (n) n.value = 'pct' in s ? t.value + '%' : v
      t.closest('.f').classList.add('on'); return true
    }
    if (e.type === 'input' && s.c) { set(s.c, t.value); t.nextElementSibling.textContent = t.value; t.closest('.f').classList.add('on'); return true }
    if (e.type === 'change' && s.p) {
      DE.commit(); let v = t.value.trim()
      if ('pct' in s) v = String(num(v) / 100); else if (/^-?\d+(\.\d+)?$/.test(v)) v += 'px'
      set(s.p, v); rerender(); return true
    }
    return false
  }
})()
