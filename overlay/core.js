/* design-edit: стан, тіньовий корінь для панелей, селектори, журнал правок, undo. */
(() => {
  if (window.DE) return
  const host = document.createElement('div')
  host.id = '__de-host'
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483646;pointer-events:none'
  const root = host.attachShadow({ mode: 'open' })
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/__de/overlay.css'; root.appendChild(css)
  const tw = document.createElement('link'); tw.rel = 'stylesheet'; tw.href = '/__de/tw.css'; root.appendChild(tw) // стилі бібліотек для мініатюр
  const ui = document.createElement('div'); ui.className = 'de'; root.appendChild(ui)
  document.documentElement.appendChild(host)

  const DE = window.DE = { on: false, sel: null, hover: null, host, root, ui, recs: new Map(), past: [], seq: 0, meta: {}, hooks: {} }
  fetch('/__de/meta.json').then((r) => r.json()).then((m) => { DE.meta = m }).catch(() => {})

  DE.isOwn = (el) => el === host || (el && host.contains(el))
  DE.h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
  DE.esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  DE.emit = (name, arg) => (DE.hooks[name] || []).forEach((f) => f(arg))
  DE.on_ = (name, f) => { (DE.hooks[name] = DE.hooks[name] || []).push(f) }

  /* стабільний селектор: id → data-атрибути → класи без хешів → nth-of-type, поки не стане унікальним */
  const goodClass = (c) => c && !/^(__de|css-|sc-|_|jsx-)/.test(c) && !/[0-9a-f]{5,}|\d{3,}/i.test(c) && c.length < 40
  const part = (el) => {
    if (el.id && !/\d{3,}/.test(el.id)) return '#' + CSS.escape(el.id)
    for (const a of ['data-testid', 'data-id', 'data-block', 'name', 'aria-label']) {
      const v = el.getAttribute(a); if (v && v.length < 50) return `${el.tagName.toLowerCase()}[${a}="${CSS.escape(v)}"]`
    }
    let s = el.tagName.toLowerCase()
    const cls = [...el.classList].filter(goodClass).slice(0, 2)
    if (cls.length) s += '.' + cls.map(CSS.escape).join('.')
    const p = el.parentElement
    if (p) { const same = [...p.children].filter((c) => c.tagName === el.tagName); if (same.length > 1) s += `:nth-of-type(${same.indexOf(el) + 1})` }
    return s
  }
  DE.selector = (el) => {
    const parts = []
    for (let e = el; e && e.nodeType === 1 && e !== document.documentElement; e = e.parentElement) {
      parts.unshift(part(e))
      const s = parts.join(' > ')
      try { if (document.querySelectorAll(s).length === 1) return s } catch { /* далі */ }
      if (parts[0].startsWith('#')) break
    }
    return parts.join(' > ')
  }
  DE.label = (el) => {
    const cls = [...el.classList].filter(goodClass).slice(0, 2).join('.')
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '')
  }
  DE.snippet = (el) => (el.innerText || el.getAttribute('alt') || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 80)
  DE.hint = (el) => { // підказка, де шукати в коді: найближчі атрибути, які люди пишуть руками
    const out = {}
    for (let e = el, i = 0; e && e.nodeType === 1 && i < 4; e = e.parentElement, i++) {
      for (const a of e.attributes) if (/^(id|data-[\w-]+|aria-label|name|role)$/.test(a.name) && !a.name.startsWith('data-de-') && !out[a.name]) out[a.name] = a.value.slice(0, 60)
    }
    return out
  }

  /* журнал: один запис на елемент; before знімається один раз, перед першою зміною */
  DE.rec = (el) => {
    if (!el.__deId) el.__deId = 'b' + (++DE.seq)
    let r = DE.recs.get(el.__deId)
    if (!r) {
      r = { id: el.__deId, el, selector: DE.selector(el), label: DE.label(el), text: DE.snippet(el), hint: DE.hint(el),
        style: {}, before: {}, move: null, textBefore: null, textAfter: null, hidden: false, comment: '', inserted: null }
      DE.recs.set(r.id, r)
    }
    return r
  }
  DE.snap = () => [...DE.recs.values()].map((r) => ({ id: r.id, style: { ...r.style }, move: r.move && { ...r.move }, textAfter: r.textAfter, hidden: r.hidden, comment: r.comment, css: r.el.getAttribute('style'), html: r.textAfter != null ? r.el.innerHTML : null, inDom: r.el.isConnected }))
  DE.commit = () => { DE.past.push(DE.snap()); if (DE.past.length > 100) DE.past.shift() }
  DE.undo = () => {
    const s = DE.past.pop(); if (!s) return
    const ids = new Set(s.map((x) => x.id))
    for (const r of DE.recs.values()) {
      if (!ids.has(r.id)) { if (r.inserted) r.el.remove(); else { r.el.setAttribute('style', r.origCss || ''); if (!r.origCss) r.el.removeAttribute('style') } DE.recs.delete(r.id); continue }
      const x = s.find((y) => y.id === r.id)
      Object.assign(r, { style: x.style, move: x.move, textAfter: x.textAfter, hidden: x.hidden, comment: x.comment })
      if (x.css == null) r.el.removeAttribute('style'); else r.el.setAttribute('style', x.css)
      if (x.html != null) r.el.innerHTML = x.html
      if (r.inserted && !x.inDom) r.el.remove()
    }
    DE.emit('change'); DE.select(DE.sel && DE.sel.isConnected ? DE.sel : null)
  }

  /* застосувати стиль: запамʼятати, як було, і як стало */
  DE.setStyle = (el, prop, val) => {
    const r = DE.rec(el)
    if (r.origCss === undefined) r.origCss = el.getAttribute('style')
    if (!(prop in r.before)) r.before[prop] = getComputedStyle(el).getPropertyValue(prop)
    el.style.setProperty(prop, val, 'important')
    r.style[prop] = val
    DE.emit('change')
  }
  DE.count = () => [...DE.recs.values()].filter((r) => Object.keys(r.style).length || r.move || r.textAfter != null || r.hidden || r.comment || r.inserted).length

  DE.toast = (msg, ms = 2600) => {
    const t = DE.h('div', 'toast', DE.esc(msg)); ui.appendChild(t); setTimeout(() => t.remove(), ms)
  }
  window.addEventListener('beforeunload', (e) => { if (DE.count()) { e.preventDefault(); e.returnValue = '' } })
})()
