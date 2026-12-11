/* design-edit: великий перегляд компонента — ширина екрана, фон, код, гортання стрілками, вставка. */
(() => {
  const DE = window.DE; if (!DE || DE.modalReady) return; DE.modalReady = true
  const { ui, h, esc } = DE
  const m = h('div', 'modal', ''); ui.appendChild(m)
  let list = [], i = 0, onInsert = null, width = 'auto', bg = 'item', code = false
  const WIDTHS = [['auto', 'Як є'], ['375', 'Телефон'], ['768', 'Планшет'], ['1200', 'Комп’ютер']]
  const BGS = [['item', 'Рідний'], ['#ffffff', 'Світлий'], ['#111318', 'Темний'], ['page', 'Як сайт']]

  const bgOf = (it) => bg === 'item' ? (it.bg || '#fff') : bg === 'page' ? getComputedStyle(document.body).backgroundColor : bg
  const seg = (arr, cur, key) => `<div class="seg">${arr.map(([k, l]) => `<button data-${key}="${k}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`

  const render = () => {
    const it = list[i]; if (!it) return close()
    m.innerHTML = `<div class="mbox" role="dialog" aria-label="${esc(it.name)}">
      <header><div><b>${esc(it.name)}</b><small>${esc(it.source)}${it.author ? ' · автор ' + esc(it.author) : ''}${it.license ? ' · ' + esc(it.license) : ''} · ${i + 1} з ${list.length}</small></div>
        <span class="sp"></span>${it.url ? `<a href="${esc(it.url)}" target="_blank" rel="noopener">Оригінал ↗</a>` : ''}<button data-a="x" title="Esc">✕</button></header>
      <div class="mtools"><span>Ширина</span>${seg(WIDTHS, width, 'w')}<span>Фон</span>${seg(BGS, bg, 'bg')}<button data-a="code" class="${code ? 'on' : ''}">&lt;/&gt; Код</button></div>
      <div class="mstage" style="background:${esc(bgOf(it))}"><button class="nav l" data-a="prev" title="←">‹</button>
        <div class="mframe" style="${width === 'auto' ? '' : `width:${width}px`}">${it.image && it.kind !== 'html' ? `<img src="${it.image}" alt="">` : it.html}</div>
        <button class="nav r" data-a="next" title="→">›</button></div>
      ${code ? `<div class="mcode"><button data-a="copy">Скопіювати</button><pre>${esc(it.html)}</pre></div>` : ''}
      <footer>${(it.tags || []).slice(0, 8).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}<span class="sp"></span>
        <span class="where">${DE.sel ? 'біля: <b>' + esc(DE.label(DE.sel)) + '</b>' : 'спершу виділи блок на сторінці'}</span>
        <button data-ins="before">Вставити над</button><button data-ins="after" class="pri">Вставити під</button><button data-ins="inside">Всередину</button></footer></div>`
    m.classList.add('open')
    fit()
  }
  /* «Як є»: компонент у своїй ширині, зменшений, якщо не влазить у вікно */
  const fit = () => requestAnimationFrame(() => {
    const st = m.querySelector('.mstage'), fr = m.querySelector('.mframe'); if (!st || !fr) return
    fr.style.transform = 'none'
    if (width !== 'auto') return // задана ширина — показуємо в реальному розмірі, зі скролом
    const k = Math.min(1, (st.clientWidth - 120) / fr.scrollWidth, (st.clientHeight - 40) / fr.scrollHeight)
    fr.style.transform = k < 1 ? `scale(${k})` : 'none'
  })
  const close = () => { m.classList.remove('open'); m.innerHTML = '' }
  const go = (d) => { i = (i + d + list.length) % list.length; render() }

  DE.openModal = (items, idx, insertFn) => { list = items; i = idx; onInsert = insertFn; render() }
  m.addEventListener('click', async (e) => {
    const t = e.composedPath()[0]
    if (t === m) return close() // клік по затемненню
    const b = t.closest?.('button'); if (!b) return
    const d = b.dataset
    if (d.a === 'x') close(); else if (d.a === 'prev') go(-1); else if (d.a === 'next') go(1)
    else if (d.a === 'code') { code = !code; render() }
    else if (d.a === 'copy') { await navigator.clipboard.writeText(list[i].html).catch(() => {}); DE.toast('Код скопійовано') }
    else if (d.w) { width = d.w; render() } else if (d.bg) { bg = d.bg; render() }
    else if (d.ins) { if (!DE.sel) { DE.toast('Спершу виділи блок на сторінці'); return } onInsert(list[i], d.ins); close() }
  })
  window.addEventListener('keydown', (e) => {
    if (!m.classList.contains('open')) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); go(1) }
  }, true)
})()
