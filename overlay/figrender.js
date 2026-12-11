/* design-edit: дерево вузлів Figma → HTML з inline-стилями (той самий вигляд, що в Figma).
   Абсолютне позиціонування за transform/size; заливки, рамки, заокруглення, тіні, тексти, іконки (SVG). */
(() => {
  const FIG = (window.DEFIG = window.DEFIG || {})
  const key = (g) => g && `${g.sessionID}:${g.localID}`
  const px = (n) => `${Math.round(n * 100) / 100}px`
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const rgba = (c, op = 1) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${Math.round(c.a * op * 1000) / 1000})`
  const vis = (p) => p && p.visible !== false
  const WEIGHT = { thin: 100, extralight: 200, light: 300, regular: 400, book: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, heavy: 800, black: 900 }

  const paint = (p) => {
    if (p.type === 'SOLID') return rgba(p.color, p.opacity ?? 1)
    if (/GRADIENT/.test(p.type) && p.stops?.length) {
      const st = p.stops.map((s) => `${rgba(s.color, p.opacity ?? 1)} ${Math.round(s.position * 100)}%`).join(',')
      return p.type === 'GRADIENT_RADIAL' ? `radial-gradient(${st})` : `linear-gradient(180deg,${st})`
    }
    if (p.type === 'IMAGE') return 'rgba(148,163,184,.35)' // картинку буфер не несе — сіре місце
    return ''
  }
  const bg = (fills) => {
    const l = (fills || []).filter(vis).map(paint).filter(Boolean).reverse() // у Figma верхня заливка остання
    if (!l.length) return ''
    const solid = l.filter((x) => !/gradient/.test(x))
    return l.length === 1 && solid.length === 1 ? `background:${l[0]}` : `background:${l.map((x) => (/gradient/.test(x) ? x : `linear-gradient(${x},${x})`)).join(',')}`
  }
  const radius = (n) => {
    if (n.type === 'ELLIPSE') return 'border-radius:50%'
    if (n.rectangleCornerRadiiIndependent) return `border-radius:${[n.rectangleTopLeftCornerRadius, n.rectangleTopRightCornerRadius, n.rectangleBottomRightCornerRadius, n.rectangleBottomLeftCornerRadius].map((v) => px(v || 0)).join(' ')}`
    return n.cornerRadius ? `border-radius:${px(n.cornerRadius)}` : ''
  }
  const shadows = (n) => {
    const out = [], stroke = (n.strokePaints || []).find(vis)
    if (stroke && n.strokeWeight > 0 && n.type !== 'TEXT' && !n.vectorData) out.push(`inset 0 0 0 ${px(n.strokeWeight)} ${paint(stroke)}`)
    for (const e of (n.effects || []).filter(vis)) {
      if (e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW') out.push(`${e.type === 'INNER_SHADOW' ? 'inset ' : ''}${px(e.offset.x)} ${px(e.offset.y)} ${px(e.radius)} ${px(e.spread || 0)} ${rgba(e.color)}`)
    }
    const f = (n.effects || []).filter(vis), blur = f.find((e) => e.type === 'FOREGROUND_BLUR' || e.type === 'LAYER_BLUR'), bb = f.find((e) => e.type === 'BACKGROUND_BLUR')
    return [out.length ? `box-shadow:${out.join(',')}` : '', blur ? `filter:blur(${px(blur.radius / 2)})` : '', bb ? `backdrop-filter:blur(${px(bb.radius / 2)})` : ''].join(';')
  }
  const textCss = (n) => {
    const fam = n.fontName?.family || 'system-ui', style = (n.fontName?.style || 'Regular').toLowerCase().replace(/[\s-]/g, '')
    const w = n.textData?.fontMetaData?.[0]?.fontWeight || WEIGHT[style.replace('italic', '') || 'regular'] || 400
    const lh = n.lineHeight, ls = n.letterSpacing, fill = (n.fillPaints || []).find(vis)
    const al = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'justify' }[n.textAlignHorizontal] || 'left'
    const va = { TOP: 'flex-start', CENTER: 'center', BOTTOM: 'flex-end' }[n.textAlignVertical] || 'flex-start'
    return [`font-family:"${fam}",${/sf pro|inter|roboto/i.test(fam) ? '-apple-system,' : ''}system-ui,sans-serif`, `font-size:${px(n.fontSize || 14)}`, `font-weight:${w}`,
      /italic/.test(style) ? 'font-style:italic' : '', fill ? `color:${paint(fill)}` : '',
      lh?.units === 'PIXELS' ? `line-height:${px(lh.value)}` : lh?.units === 'PERCENT' ? `line-height:${lh.value / 100}` : '',
      ls?.value ? `letter-spacing:${ls.units === 'PERCENT' ? ls.value / 100 + 'em' : px(ls.value)}` : '',
      n.textCase === 'UPPER' ? 'text-transform:uppercase' : n.textCase === 'LOWER' ? 'text-transform:lowercase' : '',
      `text-align:${al}`, `display:flex;flex-direction:column;justify-content:${va}`, n.textAutoResize === 'WIDTH_AND_HEIGHT' ? 'white-space:pre' : 'white-space:pre-wrap'].filter(Boolean).join(';')
  }

  FIG.render = (msg) => {
    const nodes = msg.nodeChanges || [], kids = new Map(), byKey = new Map()
    for (const n of nodes) { byKey.set(key(n.guid), n); const p = key(n.parentIndex?.guid); if (p) (kids.get(p) || kids.set(p, []).get(p)).push(n) }
    for (const l of kids.values()) l.sort((a, b) => (a.parentIndex.position < b.parentIndex.position ? -1 : 1))
    const page = nodes.find((n) => n.type === 'CANVAS' && !n.internalOnly)
    const tops = (kids.get(key(page?.guid)) || []).filter((n) => n.visible !== false)
    if (!tops.length) return null
    const minX = Math.min(...tops.map((n) => n.transform?.m02 || 0)), minY = Math.min(...tops.map((n) => n.transform?.m12 || 0))
    const W = Math.max(...tops.map((n) => (n.transform?.m02 || 0) - minX + (n.size?.x || 0))), H = Math.max(...tops.map((n) => (n.transform?.m12 || 0) - minY + (n.size?.y || 0)))

    const node = (n, dx = 0, dy = 0) => {
      if (n.visible === false) return ''
      const t = n.transform || {}, s = n.size || { x: 0, y: 0 }
      const rot = (t.m01 || t.m10) ? `transform:matrix(${t.m00},${t.m10},${t.m01},${t.m11},0,0);transform-origin:0 0` : ''
      const base = [`position:absolute;left:${px((t.m02 || 0) - dx)};top:${px((t.m12 || 0) - dy)};width:${px(s.x)};height:${px(s.y)}`, rot,
        n.opacity != null && n.opacity < 1 ? `opacity:${Math.round(n.opacity * 1000) / 1000}` : ''].filter(Boolean).join(';')
      const name = esc(n.name || n.type)
      if (n.type === 'TEXT') return `<div data-fig="${name}" style="${base};${textCss(n)}">${esc(n.textData?.characters ?? n.textData?.characters ?? '')}</div>`
      if (n.vectorData?.vectorNetworkBlob != null) {
        const d = FIG.vectorPath(msg.blobs?.[n.vectorData.vectorNetworkBlob]?.bytes), fill = (n.fillPaints || []).find(vis), st = (n.strokePaints || []).find(vis)
        const ns = n.vectorData.normalizedSize || s
        return `<svg data-fig="${name}" style="${base};overflow:visible" viewBox="0 0 ${ns.x} ${ns.y}" preserveAspectRatio="none"><path d="${d}" fill="${fill ? paint(fill) : 'none'}" fill-rule="evenodd"${st && n.strokeWeight ? ` stroke="${paint(st)}" stroke-width="${n.strokeWeight}" stroke-linecap="${(n.strokeCap || 'NONE') === 'ROUND' ? 'round' : 'butt'}"` : ''}/></svg>`
      }
      if (n.type === 'LINE') { const st = (n.strokePaints || []).find(vis); return `<div data-fig="${name}" style="${base};height:0;border-top:${px(n.strokeWeight || 1)} solid ${st ? paint(st) : '#000'}"></div>` }
      const clip = n.type !== 'GROUP' && n.frameMaskDisabled === false ? 'overflow:hidden' : ''
      const inner = (kids.get(key(n.guid)) || []).map((c) => node(c)).join('')
      return `<div data-fig="${name}" style="${[base, bg(n.fillPaints), radius(n), shadows(n), clip].filter(Boolean).join(';')}">${inner}</div>`
    }
    const html = tops.map((n) => node(n, minX, minY)).join('')
    return { html: `<div data-fig-root="${esc(tops[0].name || 'Figma')}" style="position:relative;width:${px(W)};height:${px(H)};flex:none">${html}</div>`, name: tops[0].name, width: W, height: H, count: nodes.length }
  }
})()
