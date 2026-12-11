/* design-edit: панель компонентів — Бібліотека (catalog/*.json) · З цього сайту · Додати своє; вставка біля вибраного блоку. */
(() => {
  const DE = window.DE; if (!DE || DE.compsReady) return; DE.compsReady = true
  const { ui, h, esc } = DE
  const pane = h('aside', 'insp comps'); ui.appendChild(pane)
  let lib = null, site = null, tab = 'lib', q = '', src = 'all', cat = 'all', limit = 40, shown = []

  const load = async (force) => {
    if (lib && !force) return lib
    try { lib = (await (await fetch('/__de/catalog.json', { cache: 'no-store' })).json()).items } catch { lib = [] }
    return lib
  }
  const pool = async () => (tab === 'site' ? (site = site || DE.harvest()) : await load())
  const match = (it, words) => { const hay = `${it.name} ${(it.tags || []).join(' ')} ${it.category || ''} ${it.source}`.toLowerCase(); return words.every((w) => hay.includes(w)) }
  const where = () => (DE.sel ? 'Стане біля: <b>' + esc(DE.label(DE.sel)) + '</b>' : 'Спершу клікни блок на сторінці — компонент стане біля нього.')

  const render = async (to) => {
    if (to) tab = to
    const tabs = `<div class="tabs">${[['lib', 'Бібліотека'], ['site', 'З цього сайту'], ['add', '＋ Додати своє']].map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>`
    if (tab === 'add') { pane.innerHTML = `<header><b>Компоненти</b><button data-a="close">✕</button>${tabs}</header>${DE.renderPaste()}`; pane.classList.add('open'); return }
    const all = await pool(), words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const sources = [...new Set(all.map((i) => i.source))], cats = [...new Set(all.map((i) => i.category).filter(Boolean))]
    const found = shown = all.filter((i) => (src === 'all' || i.source === src) && (cat === 'all' || i.category === cat) && match(i, words))
    const chip = (k, cur, l, attr) => `<button data-${attr}="${esc(k)}" class="${k === cur ? 'on' : ''}">${esc(l)}</button>`
    pane.innerHTML = `<header><b>Компоненти</b><button data-a="close">✕</button>${tabs}</header>
      <section><input data-q placeholder="${tab === 'site' ? 'Пошук серед елементів цього сайту…' : 'Пошук: кнопка, картка, ціни, таблиця, футер…'}" value="${esc(q)}">
      <div class="sel2">${cats.length > 1 ? `<select data-cat><option value="all">Усі типи (${cats.length})</option>${cats.sort().map((c) => `<option${c === cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
      ${sources.length > 1 ? `<select data-src><option value="all">Усі джерела</option>${sources.map((s) => `<option${s === src ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>` : ''}</div>
      <p class="hint">${found.length} шт. · ${where()}</p></section>
      <div class="grid">${found.slice(0, limit).map((it) => `<div class="card" data-i="${all.indexOf(it)}">
        <div class="pv" data-open title="Відкрити великим"${it.bg ? ` style="background:${esc(it.bg)}"` : ''}><div class="pvin">${it.html}</div></div>
        <div class="meta"><b title="${esc(it.name)}">${esc(it.name)}</b><small>${esc(it.source)}${it.license ? ' · ' + esc(it.license) : ''}${it.figma ? ' · Figma' : ''}</small></div>
        <div class="row"><button data-big title="Відкрити великим">⤢</button><button data-w="before" title="Вставити над вибраним блоком">Над</button><button data-w="after" title="Вставити під вибраним блоком">Під</button><button data-w="inside" title="Покласти всередину вибраного блоку">Всередину</button></div></div>`).join('')
        || `<p class="empty">${tab === 'site' ? 'На цій сторінці нічого не зібрав.' : 'Нічого не знайшов. Спробуй інше слово або «＋ Додати своє».'}</p>`}</div>
      ${found.length > limit ? '<div class="more"><button data-a="more">Показати ще</button></div>' : ''}`
    pane.classList.add('open')
    fit()
    const inp = pane.querySelector('[data-q]'); if (inp && document.activeElement === DE.host) { inp.focus(); inp.setSelectionRange(q.length, q.length) }
  }

  /* мініатюра: компонент рендериться у справжню ширину й зменшується, щоб влізти цілком */
  const fit = () => requestAnimationFrame(() => pane.querySelectorAll('.pv').forEach((pv) => {
    const inn = pv.firstElementChild, W = pv.clientWidth - 12, H = pv.clientHeight - 12
    inn.style.transform = 'none'; inn.style.width = 'max-content'
    let w = Math.min(inn.scrollWidth, 1280); if (w < 40) w = W
    inn.style.width = w + 'px'
    const k = Math.min(1, W / w, H / Math.max(inn.scrollHeight, 1))
    inn.style.transform = `translate(${(W - w * k) / 2 + 6}px, ${Math.max(6, (H - inn.scrollHeight * k) / 2 + 6)}px) scale(${k})`
  }))

  const insert = (it, w) => {
    const at = DE.sel; if (!at) { DE.toast('Спершу вибери блок на сторінці'); return }
    DE.commit()
    const tpl = document.createElement('template'); tpl.innerHTML = it.html.trim()
    const el = tpl.content.childElementCount === 1 ? tpl.content.firstElementChild : Object.assign(document.createElement('div'), { innerHTML: it.html })
    el.setAttribute('data-de-inserted', it.name)
    if (w === 'before') at.before(el); else if (w === 'after') at.after(el); else at.appendChild(el)
    const r = DE.rec(el)
    r.inserted = { name: it.name, source: it.source, license: it.license || null, url: it.url || null, figma: it.figma || null, image: it.image ? 'є картинка в каталозі' : null,
      kind: it.kind || 'html', from: it.from || null, where: w, anchor: DE.selector(at), anchorText: DE.snippet(at), html: it.html.length < 20000 ? it.html : it.html.slice(0, 20000) + '…' }
    r.selector = DE.selector(el); r.origCss = null
    DE.emit('change'); DE.select(el); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    DE.toast(`Вставлено «${it.name}» ${{ before: 'над', after: 'під', inside: 'всередину' }[w]} блоком`)
  }

  for (const ev of ['click', 'paste']) pane.addEventListener(ev, async (e) => {
    const t0 = e.composedPath()[0] // після await шлях події вже порожній
    if (await DE.pasteEvent(e, render)) return
    if (ev !== 'click') return
    const card = t0.closest?.('.card')
    if (card && (t0.closest('[data-open]') || t0.closest('[data-big]'))) { const all = await pool(); DE.openModal(shown, shown.indexOf(all[+card.dataset.i]), insert); return }
    const b = t0.closest?.('button'); if (!b) return
    const d = b.dataset
    if (d.a === 'close') pane.classList.remove('open')
    else if (d.tab) { limit = 40; q = ''; cat = 'all'; src = 'all'; if (d.tab === 'site') site = null; render(d.tab) }
    else if (d.src) { src = d.src; limit = 40; render() } else if (d.cat) { cat = d.cat; limit = 40; render() }
    else if (d.a === 'more') { limit += 40; render() }
    else if (d.w) { const all = await pool(); insert(all[+b.closest('.card').dataset.i], d.w) }
  })
  pane.addEventListener('change', (e) => { const t = e.composedPath()[0]; if (t.tagName !== 'SELECT') return; if ('cat' in t.dataset) cat = t.value; else if ('src' in t.dataset) src = t.value; else return; limit = 40; render() })
  let tmr; pane.addEventListener('input', (e) => { const t = e.composedPath()[0]; if ('q' in t.dataset) { q = t.value; limit = 40; clearTimeout(tmr); tmr = setTimeout(() => render(), 160) } })
  DE.on_('comps', () => { if (pane.classList.contains('open')) pane.classList.remove('open'); else render() })
  DE.on_('catalog-reload', () => { lib = null; src = 'Мої'; cat = 'all'; q = '' }) // одразу показати щойно збережене
  DE.on_('select', () => { const hint = pane.querySelector('.hint'); if (hint && tab !== 'add') hint.innerHTML = hint.innerHTML.replace(/·.*$/s, '· ' + where()) })
})()
