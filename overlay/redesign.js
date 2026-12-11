/* design-edit: варіанти редизайну вибраного блоку з живим передпереглядом.
   Наведення — блок на сторінці показується в новому вигляді (копія поруч, оригінал прихований, React-вузли не чіпаємо);
   клік — копія лишається, оригінал ховається, у правки йде «замінити блок на такий вигляд». */
(() => {
  const DE = window.DE; if (!DE || DE.redesignReady) return; DE.redesignReady = true
  const { esc } = DE
  const cs = (e) => getComputedStyle(e)
  const px = (v) => parseFloat(v) || 0
  const all = (root) => [root, ...root.querySelectorAll('*')]
  /* видно на екрані: має розмір, не прихований, не всередині згорнутого <details> і не виходить за межі свого блоку */
  const shown = (e, root) => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect()
    if (!(r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0.05)) return false
    if (e.closest('details:not([open]) > :not(summary)')) return false
    const box = root || e.closest('[data-de-redesign]'); if (!box) return true // оригінал: сторінка може прокручуватись у своєму контейнері
    const R = box.getBoundingClientRect()
    return r.top >= R.top - 2 && r.bottom <= R.bottom + 2
  }
  const leafTexts = (root) => all(root).filter((e) => e.childElementCount === 0 && e.textContent.trim() && shown(e))
  const rgb = (s) => (s.match(/\d+(\.\d+)?/g) || []).map(Number)
  const green = (e) => [cs(e).color, cs(e).backgroundColor, cs(e).fill].some((c) => { const [r, g, b, a = 1] = rgb(c); return a > 0.3 && g > 120 && g > r + 40 && g > b + 15 })
  const STATE = /^(done|cur|current|active|on|is-|selected|open|now|past|next|todo|pending|ok|complete)/i
  const cls = (e) => [...e.classList].filter((c) => !c.startsWith('__de') && !STATE.test(c)).sort().join('.')
  const sig = (e) => e.tagName + '.' + cls(e)
  /* будова без класів стану: тег + клас + клас батька — кроки «done» і «поточний» потрапляють в одну групу */
  const shape = (e) => sig(e) + '<' + (e.parentElement ? sig(e.parentElement) : '')
  const isDone = (e) => e.matches('[class*="done"],[class*="complete"],[class*="passed"],[aria-checked="true"],[data-done="true"]') || !!e.querySelector('[class*="done"],[class*="complete"]') || green(e) || [...e.querySelectorAll('*')].some(green)
  const isCur = (e) => /(^|\s)(cur|current|active|now)(\s|$|-)/i.test(e.className) || e.getAttribute('aria-current') === 'step'

  /* повторювані елементи блоку (кроки, пункти, картки): найчисленніша група з однаковим тегом і класами */
  const items = (root) => {
    const groups = new Map()
    for (const e of root.querySelectorAll('*')) { if (!e.textContent.trim() || !shown(e)) continue; const k = shape(e); (groups.get(k) || groups.set(k, []).get(k)).push(e) }
    const score = (l) => l.length * (cls(l[0]) || /BUTTON|LI|A/.test(l[0].tagName) ? 2 : 1) * (l[0].childElementCount ? 1.5 : 1)
    let best = null
    for (const list of groups.values()) {
      if (list.length < 3 || list.length > 80) continue
      if (list.some((e) => e.textContent.trim().length > 60)) continue
      if (!best || score(list) > score(best) || (score(list) === score(best) && list[0].contains(best[0]))) best = list
    }
    return best || []
  }
  /* контейнер, у якого ≥3 дітей одного виду — його й перекладаємо рядком/сіткою */
  const repeatBox = (root) => {
    let best = null
    for (const e of all(root)) {
      if (!shown(e)) continue
      const k = [...e.children].filter((k) => shown(k)).map(sig), top = Math.max(0, ...Object.values(k.reduce((m, s) => ((m[s] = (m[s] || 0) + 1), m), {})))
      if (top >= 3 && (!best || top > best.n)) best = { el: e, n: top }
    }
    return best?.el || null
  }
  const lines = (b) => b ? new Set([...b.children].filter((k) => shown(k)).map((k) => Math.round(k.getBoundingClientRect().top / 4))).size : 0
  const maxFont = (root) => Math.max(...leafTexts(root).map((e) => px(cs(e).fontSize)), 0)
  /* другорядне = дрібний незажирнений підпис, у якого поруч є значок чи інший текст (назви груп і лічильники лишаються) */
  const secondary = (root, max = 12) => leafTexts(root).filter((e) => {
    const s = cs(e), p = e.parentElement
    return px(s.fontSize) <= max && +s.fontWeight < 600 && p && p !== root && p.childElementCount > 1 && !/\d+\s*(из|з|of|\/)\s*\d+/.test(e.textContent)
  })
  const set = (e, p, v) => e.style.setProperty(p, v, 'important')

  const V = [
    { key: 'compact', name: 'Компактніше', desc: 'менші відступи й шрифт; дрібні підписи сховані, видно при наведенні',
      ok: (el) => el.querySelectorAll('*').length > 3,
      build: (c) => {
        const sec = secondary(c)
        for (const e of all(c)) {
          const s = cs(e)
          for (const p of ['padding-top', 'padding-bottom', 'padding-left', 'padding-right', 'row-gap', 'column-gap', 'margin-top', 'margin-bottom']) if (px(s[p]) > 4) set(e, p, Math.round(px(s[p]) * 0.5) + 'px')
          if (e.childElementCount === 0 && e.textContent.trim()) set(e, 'font-size', (px(s.fontSize) * 0.9).toFixed(1) + 'px')
        }
        for (const e of sec) { const p = e.parentElement; if (p && !p.title) p.title = e.textContent.trim(); set(e, 'display', 'none') }
      } },
    { key: 'essentials', name: 'Тільки головне', desc: 'лишаються заголовки й значення, другорядний текст прибрано',
      ok: (el) => secondary(el, 13).length >= 2,
      build: (c) => { for (const e of secondary(c, 13)) set(e, 'display', 'none') } },
    { key: 'progress', name: 'Смуга прогресу', desc: 'кроки замінено однією смугою з поточним кроком',
      ok: (el) => { const l = items(el); return l.length >= 4 && l.some(isDone) },
      build: (c) => {
        const list = items(c), done = list.map((e) => isDone(e) || isCur(e)), n = done.filter(Boolean).length
        const label = (e) => leafTexts(e).map((x) => x.textContent.trim()).filter((t) => !/^[✓✔\d]+$/.test(t)).pop() || e.textContent.trim()
        const cur = list[Math.max(0, done.lastIndexOf(true))], next = list[done.indexOf(false)]
        const title = leafTexts(c).sort((a, b) => px(cs(b).fontSize) - px(cs(a).fontSize))[0]?.textContent.trim() || ''
        const seg = list.map((e, i) => `<i title="${esc(label(e))}" style="flex:1;height:8px;border-radius:4px;background:${done[i] ? 'var(--good,#22c55e)' : 'var(--line,#e5e7eb)'}"></i>`).join('')
        c.innerHTML = `<div style="display:flex;align-items:baseline;gap:10px;font-size:13px"><b style="font-size:15px">${esc(title)}</b>
          <span style="opacity:.65">крок ${n} з ${list.length}</span><span style="margin-left:auto;opacity:.75">${esc(cur ? label(cur) : '')}${next ? ' → далі: ' + esc(label(next)) : ''}</span></div>
          <div style="display:flex;gap:3px;margin-top:10px">${seg}</div>`
        set(c, 'padding', '14px 16px')
      } },
    { key: 'row', name: 'В один рядок', desc: 'однакові пункти стоять рядком, зайве прокручується вбік',
      ok: (el) => lines(repeatBox(el)) > 1,
      build: (c) => { const b = repeatBox(c); set(b, 'display', 'flex'); set(b, 'flex-wrap', 'nowrap'); set(b, 'overflow-x', 'auto'); set(b, 'gap', '8px'); for (const k of b.children) set(k, 'flex', '1 0 auto') } },
    { key: 'grid', name: 'Сіткою по 2', desc: 'однакові пункти в дві колонки — коротше по висоті',
      ok: (el) => { const b = repeatBox(el); return !!b && b.children.length >= 3 && lines(b) > Math.ceil(b.children.length / 2) },
      build: (c) => { const b = repeatBox(c); set(b, 'display', 'grid'); set(b, 'grid-template-columns', 'repeat(2,minmax(0,1fr))'); set(b, 'gap', '10px') } },
    { key: 'collapse', name: 'Згорнути', desc: 'видно тільки верхній рядок, решта — за кнопкою «Показати все»',
      ok: (el) => el.children.length >= 2,
      build: (c) => {
        const rest = [...c.children].slice(1); rest.forEach((e) => set(e, 'display', 'none'))
        const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Показати все ▾'
        b.style.cssText = 'margin-top:8px;border:0;background:none;color:var(--accent,#6d4cff);font:600 13px inherit;cursor:pointer;padding:0'
        b.addEventListener('click', () => { const open = b.dataset.open !== '1'; b.dataset.open = open ? '1' : ''; rest.forEach((e) => (open ? e.style.removeProperty('display') : set(e, 'display', 'none'))); b.textContent = open ? 'Згорнути ▴' : 'Показати все ▾' })
        c.appendChild(b)
      } },
    { key: 'focus', name: 'Акцент на головному', desc: 'головне число чи назва більші й жирніші, решта тихіша',
      ok: (el) => leafTexts(el).length >= 3,
      build: (c) => {
        const t = leafTexts(c), m = maxFont(c)
        for (const e of t) { const f = px(cs(e).fontSize); if (f >= m - 0.5) { set(e, 'font-size', Math.round(f * 1.3) + 'px'); set(e, 'font-weight', '750') } else set(e, 'opacity', '.62') }
      } },
    { key: 'flat', name: 'Легше, без рамок', desc: 'прибрано рамки, тіні й фони внутрішніх плашок',
      ok: (el) => all(el).some((e) => px(cs(e).borderTopWidth) > 0 || cs(e).boxShadow !== 'none'),
      build: (c) => { for (const e of all(c).slice(1)) { if (px(cs(e).borderTopWidth) > 0 || cs(e).boxShadow !== 'none') { set(e, 'border-color', 'transparent'); set(e, 'box-shadow', 'none'); set(e, 'background', 'transparent') } } } },
  ]

  /* копія блоку поруч з оригіналом; оригінал прихований інлайном, щоб React не помітив змін усередині */
  const makeClone = (el, v) => {
    const c = el.cloneNode(true)
    for (const e of all(c)) for (const a of [...e.attributes]) if (a.name.startsWith('data-de')) e.removeAttribute(a.name)
    c.setAttribute('data-de-redesign', v.key); el.after(c)
    try { v.build(c, el) } catch (err) { console.warn('[design-edit] варіант', v.key, err) }
    return c
  }
  let pv = null
  const stop = () => { if (!pv) return; pv.clone.remove(); if (pv.css == null) pv.el.removeAttribute('style'); else pv.el.setAttribute('style', pv.css); pv = null; DE.redraw?.() }
  const start = (el, v) => {
    if (pv?.key === v.key && pv.el === el) return
    stop(); const css = el.getAttribute('style'); const clone = makeClone(el, v)
    el.style.setProperty('display', 'none', 'important'); pv = { el, key: v.key, clone, css }
  }
  const apply = (el, v) => {
    stop(); DE.commit()
    const anchor = DE.selector(el), anchorText = DE.snippet(el) // до приховування: у прихованого innerText злипається
    const clone = makeClone(el, v)
    DE.setStyle(el, 'display', 'none'); DE.rec(el).replacedBy = v.name
    const r = DE.rec(clone)
    r.inserted = { name: `Редизайн «${v.name}»`, where: 'replace', anchor, anchorText, html: clone.outerHTML, source: 'варіант редизайну design-edit', desc: v.desc }
    DE.emit('change'); DE.select(clone); DE.toast(`«${v.name}» застосовано — ↶ скасує`)
  }

  DE.renderRedesign = (el) => {
    if (el.hasAttribute?.('data-de-redesign')) return '<section><h4>Варіанти редизайну</h4><p class="hint">Це вже варіант. ⟲ Скинути або ↶ — повернути як було.</p></section>'
    const list = V.filter((v) => { try { return v.ok(el) } catch { return false } })
    if (!list.length) return ''
    return `<section><h4>Варіанти редизайну <small>наведи — побачиш на сторінці, клік — застосувати</small></h4>
      <div class="rd">${list.map((v) => `<button data-rd="${v.key}"><b>${esc(v.name)}</b><small>${esc(v.desc)}</small></button>`).join('')}</div></section>`
  }
  DE.redesignEvent = (e, el) => {
    const b = e.composedPath()[0].closest?.('[data-rd]')
    if (e.type === 'pointerout') { if (!b || !b.contains(e.relatedTarget)) stop(); return !!b }
    if (!b) return false
    const v = V.find((x) => x.key === b.dataset.rd); if (!v) return false
    if (e.type === 'pointerover') start(el, v)
    if (e.type === 'click') apply(el, v)
    return true
  }
  DE.on_('select', stop); DE.on_('mode', (on) => { if (!on) stop() })
})()
