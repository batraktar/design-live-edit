/* design-edit: верхня смужка й інспектор вибраного блоку (властивості, швидкі варіанти, коментар). */
(() => {
  const DE = window.DE; if (!DE || DE.panelReady) return; DE.panelReady = true
  const { ui, h, esc } = DE

  const bar = h('div', 'bar', `<button data-a="mode" class="mode">✎ Правки <kbd>E</kbd></button>
    <button data-a="comps">⊕ Компоненти</button><button data-a="list">☰ Правки: <b data-n>0</b></button>
    <button data-a="undo" title="⌘Z">↶</button><span class="sp"></span><button data-a="send" class="pri">Відправити Claude</button>`)
  const insp = h('aside', 'insp'), list = h('aside', 'insp list')
  ui.append(bar, insp, list)

  /* швидкі варіанти — набори стилів, які можна застосувати до будь-якого блоку одним кліком */
  const VARIANTS = {
    'Без фону': { background: 'transparent', 'box-shadow': 'none', border: '0' },
    'Картка': { background: '#fff', 'border-radius': '16px', 'box-shadow': '0 1px 2px rgba(16,24,40,.06), 0 8px 24px -8px rgba(16,24,40,.16)', padding: '16px' },
    'Скло': { background: 'rgba(255,255,255,.12)', 'backdrop-filter': 'blur(14px)', border: '1px solid rgba(255,255,255,.28)', 'border-radius': '16px' },
    'Контур': { background: 'transparent', border: '1.5px solid currentColor', 'border-radius': '12px' },
    'Пігулка': { 'border-radius': '999px', padding: '6px 14px' },
    'Акцент': { background: 'linear-gradient(180deg,#3F92EA,#006EE3)', color: '#fff', 'border-radius': '12px', 'box-shadow': '0 8px 18px -8px rgba(0,110,227,.7)' },
    'Тінь 3D': { 'box-shadow': '0 2px 0 rgba(255,255,255,.4) inset, 0 18px 40px -12px rgba(0,0,0,.35)' },
    'Щільніше': { padding: '8px', gap: '6px' }, 'Просторіше': { padding: '24px', gap: '16px' },
  }

  const renderInsp = (el) => {
    if (!el || !DE.on) { insp.classList.remove('open'); return }
    const r = DE.recs.get(el.__deId), rect = el.getBoundingClientRect()
    insp.innerHTML = `<header><b>${esc(DE.label(el))}</b><small>${Math.round(rect.width)}×${Math.round(rect.height)}${r?.move ? ` · зсув ${r.move.dx},${r.move.dy}` : ''}</small>
        <div class="txt">${esc(DE.snippet(el)) || '<i>без тексту</i>'}</div>
        <div class="row"><button data-a="parent" title="Виділити більший блок, у якому лежить цей (Alt+↑)">↑ Більший блок</button><button data-a="child" title="Виділити перший елемент усередині (Alt+↓)">↓ Всередину</button>
        <button data-a="text">✎ Текст</button><button data-a="hide">${r?.hidden ? '◉ Показати' : '◌ Сховати'}</button><button data-a="reset">⟲ Скинути</button></div></header>
      <section><h4>Коментар для Claude</h4><textarea data-a="comment" rows="3" placeholder="Що тут не так і як має бути…">${esc(r?.comment || '')}</textarea></section>
      ${DE.renderRedesign ? DE.renderRedesign(el) : ''}
      ${DE.renderFields(el)}
      <section><details><summary>Стиль блоку: фон, тінь, рамка</summary><div class="chips">${Object.keys(VARIANTS).map((k) => `<button data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div></details></section>
      <section><details><summary>Для досвідчених: свій CSS</summary><div class="f"><input data-raw placeholder="напр. letter-spacing: .02em"></div></details></section>`
    insp.classList.add('open')
  }

  for (const ev of ['pointerover', 'pointerout']) insp.addEventListener(ev, (e) => { if (DE.sel && DE.redesignEvent) DE.redesignEvent(e, DE.sel) })
  for (const ev of ['change', 'input', 'pointerdown', 'click']) insp.addEventListener(ev, (e) => {
    const el = DE.sel; if (!el) return
    if (ev === 'click' && DE.redesignEvent?.(e, el)) return
    if (DE.fieldEvent(e, el, () => renderInsp(el))) return
    const t = e.composedPath()[0]
    if (ev === 'input' && t.dataset.a === 'comment') { DE.rec(el).comment = t.value; DE.emit('change') }
    if (ev === 'change' && 'raw' in t.dataset) {
      const m = t.value.match(/^\s*([a-z-]+)\s*:\s*(.+?);?\s*$/i); if (!m) { DE.toast('Формат: властивість: значення'); return }
      DE.commit(); DE.setStyle(el, m[1].toLowerCase(), m[2]); renderInsp(el); DE.redraw()
    }
  })
  insp.addEventListener('click', (e) => {
    const t = e.composedPath()[0].closest?.('button'); const el = DE.sel; if (!t || !el) return
    const a = t.dataset.a
    if (t.dataset.v) { DE.commit(); for (const [p, v] of Object.entries(VARIANTS[t.dataset.v])) DE.setStyle(el, p, v); DE.rec(el).variant = t.dataset.v; renderInsp(el); DE.redraw() }
    else if (a === 'parent' && el.parentElement && el.parentElement !== document.body) DE.select(el.parentElement)
    else if (a === 'child' && el.firstElementChild) DE.select(el.firstElementChild)
    else if (a === 'text') DE.editText(el)
    else if (a === 'hide') DE.hide(el)
    else if (a === 'reset') {
      const r = DE.recs.get(el.__deId); if (!r) return
      DE.commit(); if (r.inserted) { el.remove(); DE.recs.delete(r.id); DE.select(null); DE.emit('change'); return }
      if (r.origCss == null) el.removeAttribute('style'); else el.setAttribute('style', r.origCss)
      if (r.textBefore != null) el.innerText = r.textBefore
      Object.assign(r, { style: {}, before: {}, move: null, textAfter: null, hidden: false, variant: null }); DE.emit('change'); renderInsp(el); DE.redraw()
    }
  })

  /* список усіх правок: клік — перейти до блоку */
  const renderList = () => {
    const rows = [...DE.recs.values()].filter((r) => Object.keys(r.style).length || r.move || r.textAfter != null || r.hidden || r.comment || r.inserted)
    list.innerHTML = `<header><b>Правки (${rows.length})</b><button data-a="close">✕</button></header>` + (rows.length ? rows.map((r) => `<div class="li" data-id="${r.id}">
      <b>${esc(r.inserted ? '＋ ' + r.inserted.name : r.label)}</b><small>${esc([Object.keys(r.style).join(', '), r.move && 'зсув', r.textAfter != null && 'текст', r.hidden && 'сховати', r.comment && '💬'].filter(Boolean).join(' · '))}</small>
      ${r.comment ? `<div class="cm">${esc(r.comment)}</div>` : ''}</div>`).join('') : '<p class="empty">Поки нічого. Увімкни правки (E) і клікни блок.</p>')
  }
  list.addEventListener('click', (e) => {
    const p = e.composedPath()[0]
    if (p.closest?.('[data-a="close"]')) { list.classList.remove('open'); return }
    const li = p.closest?.('.li'); if (!li) return
    const r = DE.recs.get(li.dataset.id); if (r?.el.isConnected) { if (!DE.on) DE.toggle(true); r.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); DE.select(r.el) }
  })

  bar.addEventListener('click', (e) => {
    const a = e.composedPath()[0].closest?.('button')?.dataset.a
    if (a === 'mode') DE.toggle()
    else if (a === 'undo') DE.undo()
    else if (a === 'list') { renderList(); list.classList.toggle('open') }
    else if (a === 'comps') { if (!DE.on) DE.toggle(true); DE.emit('comps') }
    else if (a === 'send') DE.emit('send')
  })

  DE.on_('select', renderInsp)
  DE.on_('mode', (on) => { bar.classList.toggle('on', on); if (!on) insp.classList.remove('open'); else renderInsp(DE.sel) })
  DE.on_('change', () => { bar.querySelector('[data-n]').textContent = DE.count(); if (list.classList.contains('open')) renderList() })
})()
