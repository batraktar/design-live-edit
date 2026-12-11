/* design-edit: режим правок (E), наведення, вибір кліком, перетягування, ширина, клавіші. */
(() => {
  const DE = window.DE; if (!DE || DE.selectReady) return; DE.selectReady = true
  const { ui, h } = DE
  const hov = h('div', 'box hov'), selb = h('div', 'box sel'), tag = h('div', 'tag')
  const grip = h('div', 'grip', '✥'), rsz = h('div', 'rsz')
  selb.append(tag, grip, rsz); ui.append(hov, selb)

  const place = (box, el) => {
    if (!el || !el.isConnected) { box.style.display = 'none'; return }
    const r = el.getBoundingClientRect()
    Object.assign(box.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' })
  }
  DE.redraw = () => { place(hov, DE.on && DE.hover !== DE.sel ? DE.hover : null); place(selb, DE.on ? DE.sel : null); if (DE.sel) tag.textContent = DE.label(DE.sel) + '  ' + Math.round(DE.sel.getBoundingClientRect().width) + '×' + Math.round(DE.sel.getBoundingClientRect().height) }
  window.addEventListener('scroll', () => DE.redraw(), true)
  window.addEventListener('resize', () => DE.redraw())

  DE.select = (el) => { DE.sel = el; DE.redraw(); DE.emit('select', el) }
  DE.toggle = (v) => {
    DE.on = v ?? !DE.on
    document.documentElement.classList.toggle('__de-on', DE.on)
    if (!DE.on) { DE.hover = null }
    DE.redraw(); DE.emit('mode', DE.on)
  }

  const pickable = (el) => el && el.nodeType === 1 && !DE.isOwn(el) && el !== document.body && el !== document.documentElement
  document.addEventListener('mouseover', (e) => { if (!DE.on || !pickable(e.target)) return; DE.hover = e.target; DE.redraw() }, true)
  for (const ev of ['click', 'mousedown', 'mouseup', 'dblclick', 'submit', 'auxclick']) {
    document.addEventListener(ev, (e) => {
      if (!DE.on || DE.isOwn(e.target) || (DE.editing && DE.editing.contains(e.target))) return
      e.preventDefault(); e.stopPropagation()
      if (ev === 'click' && pickable(e.target)) DE.select(e.target)
      if (ev === 'dblclick' && pickable(e.target)) DE.editText(e.target)
    }, true)
  }

  /* редагування тексту подвійним кліком: тільки елементи без вкладених блоків */
  DE.editText = (el) => {
    if ([...el.children].some((c) => getComputedStyle(c).display !== 'inline')) { DE.toast('Тут вкладені блоки — двічі клікни саме по тексту'); return }
    const r = DE.rec(el); DE.commit()
    if (r.textBefore == null) r.textBefore = el.innerText
    el.contentEditable = 'true'; el.focus(); DE.editing = el
    const done = () => {
      el.contentEditable = 'false'; DE.editing = null
      if (el.innerText !== r.textBefore) r.textAfter = el.innerText
      DE.emit('change'); el.removeEventListener('blur', done)
    }
    el.addEventListener('blur', done)
  }

  /* перетягування за ✥ і ширина за правий край — через translate, щоб не ламати потік сторінки */
  let drag = null
  const start = (e, mode) => {
    if (!DE.sel) return
    e.preventDefault(); e.stopPropagation(); DE.commit()
    const r = DE.rec(DE.sel), m = r.move || { dx: 0, dy: 0 }
    drag = { mode, x: e.clientX, y: e.clientY, dx: m.dx, dy: m.dy, w: DE.sel.getBoundingClientRect().width, r }
    if (r.origCss === undefined) r.origCss = DE.sel.getAttribute('style')
    if (mode === 'w' && !('width' in r.before)) r.before.width = getComputedStyle(DE.sel).width
    if (mode === 'move' && !('translate' in r.before)) r.before.translate = getComputedStyle(DE.sel).translate
  }
  grip.addEventListener('pointerdown', (e) => start(e, 'move'))
  rsz.addEventListener('pointerdown', (e) => start(e, 'w'))
  window.addEventListener('pointermove', (e) => {
    if (!drag) return
    const el = DE.sel, snap = (v) => (e.shiftKey ? v : Math.round(v / 4) * 4)
    if (drag.mode === 'move') {
      const dx = snap(drag.dx + e.clientX - drag.x), dy = snap(drag.dy + e.clientY - drag.y)
      drag.r.move = { dx, dy }; el.style.setProperty('translate', `${dx}px ${dy}px`, 'important')
    } else {
      const w = Math.max(20, snap(drag.w + e.clientX - drag.x)); drag.r.style.width = w + 'px'; el.style.setProperty('width', w + 'px', 'important')
    }
    DE.redraw()
  })
  window.addEventListener('pointerup', () => { if (drag) { drag = null; DE.emit('change'); DE.emit('select', DE.sel) } })

  window.addEventListener('keydown', (e) => {
    if (DE.editing || e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || DE.isOwn(e.target) && e.composedPath()[0].matches?.('input,textarea,select')) return
    const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey
    if (k === 'e' && !mod) { DE.toggle(); return }
    if (!DE.on) return
    if (mod && k === 'z') { e.preventDefault(); DE.undo(); return }
    if (!DE.sel) return
    if (k === 'escape') DE.select(null)
    else if (k === 'arrowup' && e.altKey && DE.sel.parentElement && DE.sel.parentElement !== document.body) { e.preventDefault(); DE.select(DE.sel.parentElement) }
    else if (k === 'arrowdown' && e.altKey && DE.sel.firstElementChild) { e.preventDefault(); DE.select(DE.sel.firstElementChild) }
    else if (k.startsWith('arrow') && !e.altKey) {
      e.preventDefault(); DE.commit()
      const r = DE.rec(DE.sel), st = e.shiftKey ? 8 : 1, m = r.move || { dx: 0, dy: 0 }
      if (r.origCss === undefined) r.origCss = DE.sel.getAttribute('style')
      const d = { arrowleft: [-st, 0], arrowright: [st, 0], arrowup: [0, -st], arrowdown: [0, st] }[k]
      r.move = { dx: m.dx + d[0], dy: m.dy + d[1] }; DE.sel.style.setProperty('translate', `${r.move.dx}px ${r.move.dy}px`, 'important')
      DE.redraw(); DE.emit('change'); DE.emit('select', DE.sel)
    } else if (k === 'backspace' || k === 'delete') { e.preventDefault(); DE.hide(DE.sel) }
  }, true)

  DE.hide = (el) => {
    DE.commit(); const r = DE.rec(el)
    if (r.origCss === undefined) r.origCss = el.getAttribute('style')
    r.hidden = !r.hidden
    if (r.hidden) el.style.setProperty('outline', '2px dashed #FF4D6D', 'important'), el.style.setProperty('opacity', '.18', 'important')
    else { el.style.removeProperty('outline'); el.style.removeProperty('opacity') }
    DE.emit('change'); DE.redraw()
  }
})()
