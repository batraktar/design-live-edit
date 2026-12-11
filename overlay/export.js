/* design-edit: зібрати правки в JSON і MD та записати у файл проєкту через /__de/save. */
(() => {
  const DE = window.DE; if (!DE || DE.exportReady) return; DE.exportReady = true
  const { ui, h, esc } = DE
  const dlg = h('div', 'dlg'); ui.appendChild(dlg)

  const changed = () => [...DE.recs.values()].filter((r) => Object.keys(r.style).length || r.move || r.textAfter != null || r.hidden || r.comment || r.inserted)

  DE.buildJSON = (note) => ({
    tool: 'design-edit', version: 1, project: DE.meta.project || null, source: DE.meta.target || null,
    page: location.pathname + location.search, title: document.title,
    viewport: { w: innerWidth, h: innerHeight }, at: new Date().toISOString(), note: note || '',
    changes: changed().map((r) => {
      const c = { id: r.id, selector: r.selector, element: r.label, text: r.text, hint: r.hint }
      if (r.inserted) c.insert = r.inserted
      if (r.replacedBy) c.replaced_by = r.replacedBy
      const st = Object.entries(r.style).filter(([p]) => !(r.replacedBy && p === 'display'))
      if (st.length) c.style = Object.fromEntries(st.map(([p, v]) => [p, { from: r.before[p] ?? null, to: v }]))
      if (r.variant) c.variant = r.variant
      if (r.move) c.move = { dx: r.move.dx, dy: r.move.dy, meaning: 'зсунути на dx/dy px відносно поточного місця' }
      if (r.textAfter != null) c.text_change = { from: r.textBefore, to: r.textAfter }
      if (r.hidden) c.remove = true
      if (r.comment) c.comment = r.comment
      return c
    }),
  })

  DE.buildMD = (j) => {
    const L = [`# Правки дизайну: ${j.title || j.page}`, '', `- Проєкт: ${j.project || '—'} · сторінка \`${j.page}\` · вікно ${j.viewport.w}×${j.viewport.h}`, `- Джерело: ${j.source || location.origin} · ${j.at}`]
    if (j.note) L.push('', `> ${j.note.replace(/\n/g, '\n> ')}`)
    L.push('', `Усього правок: ${j.changes.length}. Для Claude: знайди кожен блок у коді за селектором і підказкою, внеси зміну в стилі/розмітку проєкту (не inline), збережи стиль бренду.`, '')
    j.changes.forEach((c, i) => {
      L.push(`## ${i + 1}. ${c.insert ? (c.insert.where === 'replace' ? '' : 'Вставити ') + '«' + c.insert.name + '»' : c.element}${c.text ? ' — «' + c.text.slice(0, 50) + '»' : ''}`, '', `- Селектор: \`${c.selector}\``)
      if (Object.keys(c.hint || {}).length) L.push(`- Підказка в коді: ${Object.entries(c.hint).map(([k, v]) => `\`${k}="${v}"\``).join(', ')}`)
      if (c.insert) L.push(`- ${c.insert.where === 'replace' ? 'Поставити' : 'Вставити'} ${{ before: 'перед', after: 'після', inside: 'всередину', replace: 'замість' }[c.insert.where]} \`${c.insert.anchor}\` («${c.insert.anchorText}»)`, `- Компонент: ${c.insert.source}${c.insert.figma ? ' · Figma ' + (c.insert.figma.url || c.insert.figma.key || '') : ''}`, '', '```html', c.insert.html.trim(), '```')
      if (c.insert?.desc) L.push(`- Що змінено: ${c.insert.desc}. Переробити оригінальний компонент так, щоб виглядав як HTML вище (стилі проєкту, не inline).`)
      if (c.replaced_by) L.push(`- Замінено варіантом «${c.replaced_by}» — див. пункт «Редизайн» нижче`)
      if (c.variant) L.push(`- Варіант: ${c.variant}`)
      if (c.style) L.push('- Стилі:', ...Object.entries(c.style).map(([p, v]) => `  - \`${p}\`: ${v.from ?? '—'} → **${v.to}**`))
      if (c.move) L.push(`- Зсунути: ${c.move.dx}px по горизонталі, ${c.move.dy}px по вертикалі (переробити розкладкою, не translate)`)
      if (c.text_change) L.push(`- Текст: «${c.text_change.from}» → «${c.text_change.to}»`)
      if (c.remove) L.push('- Прибрати блок')
      if (c.comment) L.push(`- 💬 Коментар: ${c.comment}`)
      L.push('')
    })
    return L.join('\n')
  }

  const open = () => {
    const n = changed().length
    dlg.innerHTML = `<div class="card"><h3>Відправити Claude</h3>
      <p>${n ? `Правок: <b>${n}</b>. Файли JSON і MD запишуться в проєкт, Claude їх прочитає й виправить код.` : 'Поки немає жодної правки.'}</p>
      <textarea data-note rows="3" placeholder="Загальний коментар до всієї сторінки (необовʼязково)"></textarea>
      <div class="row"><button data-a="save" class="pri"${n ? '' : ' disabled'}>Зберегти JSON + MD</button><button data-a="md">Скопіювати MD</button><button data-a="json">Скопіювати JSON</button><button data-a="x">Закрити</button></div>
      <pre data-out hidden></pre></div>`
    dlg.classList.add('open')
  }
  dlg.addEventListener('click', async (e) => {
    const b = e.composedPath()[0].closest?.('button'); if (!b) { if (e.composedPath()[0] === dlg) dlg.classList.remove('open'); return }
    const note = dlg.querySelector('[data-note]').value, j = DE.buildJSON(note), md = DE.buildMD(j), out = dlg.querySelector('[data-out]')
    if (b.dataset.a === 'x') dlg.classList.remove('open')
    else if (b.dataset.a === 'md' || b.dataset.a === 'json') {
      const text = b.dataset.a === 'md' ? md : JSON.stringify(j, null, 2)
      try { await navigator.clipboard.writeText(text); DE.toast('Скопійовано') } catch { out.hidden = false; out.textContent = text; DE.toast('Буфер недоступний — текст нижче') }
    } else if (b.dataset.a === 'save') {
      try {
        const r = await fetch('/__de/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ json: j, md }) })
        const p = await r.json(); out.hidden = false
        out.textContent = `Збережено:\n${p.json}\n${p.md}\n\nНапиши Claude: «застосуй правки дизайну» — він прочитає latest.md.`
        DE.toast('Збережено в проєкт ✓', 4000)
      } catch (err) { DE.toast('Не вдалось зберегти: ' + err.message) }
    }
  })
  DE.on_('send', open)
})()
