/* design-edit: «Додати своє» — вставка з буфера: копія з Figma (figcomponents тощо), HTML-код, посилання, картинка. */
(() => {
  const DE = window.DE; if (!DE || DE.pasteReady) return; DE.pasteReady = true
  const { esc } = DE
  let got = null // що лежить у зоні вставки

  const b64json = (s) => { try { return JSON.parse(decodeURIComponent(escape(atob(s.trim())))) } catch { return null } }
  /* Figma кладе в буфер text/html з коментарями (figmeta) і (figma); у figmeta — fileKey і pasteID */
  const parse = async (dt) => {
    const html = dt.getData('text/html') || '', text = (dt.getData('text/plain') || '').trim()
    const meta = html.match(/\(figmeta\)([A-Za-z0-9+/=]+)/), img = [...dt.items].find((i) => i.type.startsWith('image/'))
    const r = { kind: 'html', html: '', figma: null, image: null, url: '' }
    if (meta) {
      r.kind = 'figma'; r.figma = { meta: b64json(meta[1]) || {}, size: html.length }; r.figmaClip = html
      try { const d = await window.DEFIG?.decode(html); r.render = d && window.DEFIG.render(d.message) } catch (err) { console.warn('[design-edit] Figma не розібрався', err) }
      if (r.render) r.name = r.render.name
    }
    if (img) { const f = img.getAsFile(); r.image = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(f) }); if (!meta) r.kind = 'image' }
    if (!meta && !img) {
      if (/^https?:\/\/\S+$/.test(text)) { r.kind = 'url'; r.url = text }
      else if (/<[a-z][\s\S]*>/i.test(text)) r.html = text
      else if (html && !/^<meta/i.test(html.trim())) r.html = html.replace(/^[\s\S]*?<body[^>]*>|<\/body>[\s\S]*$/gi, '').replace(/<!--(Start|End)Fragment-->/g, '')
      else { r.kind = 'none' }
    }
    return r
  }

  const placeholder = (name, note, image) => `<div style="font-family:Inter,system-ui,sans-serif;display:grid;place-items:center;gap:8px;min-height:120px;padding:14px;border:2px dashed #0D99FF;border-radius:14px;background:rgba(13,153,255,.06);color:#0B5FA5;text-align:center">${image ? `<img src="${image}" alt="" style="max-width:100%;max-height:260px;border-radius:8px">` : ''}<b style="font-size:14px">${esc(name)}</b><small style="font-size:12px;opacity:.8">${esc(note)}</small></div>`

  DE.renderPaste = () => `<section class="paste">
      <div class="drop" tabindex="0" data-drop>${got ? describe(got) : '<b>Клікни сюди й натисни ⌘V</b><small>Приймаю: «Copy to clipboard» з figcomponents та інших Figma-сайтів, HTML-код (uiverse, HyperUI, Flowbite…), посилання на компонент, скриншот або картинку</small>'}</div>
      <label class="f"><span>Назва</span><input data-name placeholder="напр. Календар iOS" value="${esc(got?.name || '')}"></label>
      <label class="f"><span>Теги</span><input data-tags placeholder="календар, дата, форма"></label>
      <label class="f"><span>Звідки</span><input data-from placeholder="посилання на сторінку компонента" value="${esc(got?.url || '')}"></label>
      <div class="row"><button class="pri" data-a="add"${got ? '' : ' disabled'}>Зберегти в бібліотеку</button><button data-a="clear">Очистити</button></div>
      <p class="hint">Копія з Figma малюється тут же: розміри, кольори, тексти, тіні, іконки. Шрифти беруться з комп'ютера, тож можуть трохи відрізнятись. Після «Відправити» Claude перенесе компонент у код проєкту в його стилі.</p></section>`
  const describe = (g) => ({
    figma: g.render ? `<div class="pvmini figpv">${g.render.html}</div><small>✓ «${esc(g.render.name)}» з Figma · ${Math.round(g.render.width)}×${Math.round(g.render.height)} · намальовано з даних Figma</small>`
      : `<b>✓ Компонент із Figma</b><small>${g.figma.meta.fileKey ? 'файл ' + esc(g.figma.meta.fileKey) : 'без ключа файлу'} · не вдалось намалювати — встав ще скриншот</small>`,
    image: `<img src="${g.image}" alt=""><small>Картинка: Claude зробить такий самий блок кодом</small>`,
    url: `<b>✓ Посилання</b><small>${esc(g.url)}</small>`,
    html: `<div class="pvmini">${g.html}</div><small>HTML-код, ${g.html.length} символів</small>`,
  }[g.kind] || '<b>Не розпізнав. Скопіюй ще раз.</b>')

  DE.pasteEvent = async (e, rerender) => {
    const t = e.composedPath()[0]
    if (e.type === 'paste' && t.closest?.('[data-drop]')) {
      e.preventDefault(); const r = await parse(e.clipboardData)
      if (r.kind === 'none') { DE.toast('У буфері немає компонента'); return true }
      if (got && got.kind === 'figma' && r.kind === 'image') got.image = r.image; else got = r
      rerender(); return true
    }
    const a = t.closest?.('button')?.dataset.a
    if (e.type !== 'click' || !a) return false
    if (a === 'clear') { got = null; rerender(); return true }
    if (a === 'add' && got) {
      const root = t.closest('.paste'), name = root.querySelector('[data-name]').value.trim() || ({ figma: 'Компонент з Figma', image: 'З картинки', url: 'За посиланням', html: 'Свій компонент' }[got.kind])
      const src = root.querySelector('[data-from]').value.trim(), tags = root.querySelector('[data-tags]').value.split(',').map((s) => s.trim()).filter(Boolean)
      const item = { name, tags: [...tags, got.kind], kind: got.kind, url: src || got.url || '', image: got.image || null, figma: got.figma ? { fileKey: got.figma.meta.fileKey || null, pasteID: got.figma.meta.pasteID || null } : null,
        html: got.kind === 'html' ? got.html : got.render ? got.render.html : placeholder(name, got.kind === 'url' ? 'за посиланням: ' + (src || got.url) : got.kind === 'figma' ? 'Компонент з Figma — Claude перенесе в код' : 'Claude зробить кодом за картинкою', got.image) }
      t.disabled = true; t.textContent = 'Зберігаю…'
      let res = null
      try { res = await fetch('/__de/catalog/add', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item, figmaClip: got.figmaClip || null }) }) } catch (err) { console.error('[design-edit]', err) }
      if (!res?.ok) { t.disabled = false; t.textContent = 'Зберегти в бібліотеку'; DE.toast('Не зберіглось: ' + (res ? 'сервер відповів ' + res.status : 'немає звʼязку з редактором — він запущений?')); return true }
      got = null; DE.toast(`«${name}» є в бібліотеці (джерело «Мої»)`); DE.emit('catalog-reload'); rerender('lib'); return true
    }
    return false
  }
})()
