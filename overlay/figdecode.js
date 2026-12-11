/* design-edit: розбір буфера Figma («Copy to clipboard» / Ctrl+C у Figma) прямо в браузері.
   Формат: text/html з <!--(figmeta)base64(/figmeta)--> і <!--(figma)base64(/figma)-->;
   друге — архів fig-kiwi: «fig-kiwi» + версія + чанки [схема kiwi (deflate-raw), повідомлення (zstd або deflate-raw)].
   Бібліотеки: vendor/kiwi.js (kiwi-schema, MIT, Evan Wallace), vendor/fzstd.js (MIT, Arjun Barrett). */
(() => {
  const FIG = (window.DEFIG = window.DEFIG || {})
  const b64 = (s) => Uint8Array.from(atob(s.replace(/\s+/g, '')), (c) => c.charCodeAt(0))

  const inflateRaw = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
  const unpack = async (u8) => (u8[0] === 0x28 && u8[1] === 0xb5 && u8[2] === 0x2f && u8[3] === 0xfd ? window.fzstd.decompress(u8) : inflateRaw(u8))

  /* повертає { meta, message } або null, якщо в тексті немає даних Figma */
  FIG.decode = async (html) => {
    const data = html.match(/\(figma\)([A-Za-z0-9+/=\s]+?)\(\/figma\)/), metaM = html.match(/\(figmeta\)([A-Za-z0-9+/=\s]+?)\(\/figmeta\)/)
    if (!data || !window.kiwi || !window.fzstd) return null
    let meta = {}
    try { meta = JSON.parse(new TextDecoder().decode(b64(metaM[1]))) } catch { /* без метаданих теж малюємо */ }
    const buf = b64(data[1]), magic = new TextDecoder().decode(buf.subarray(0, 8))
    if (magic !== 'fig-kiwi') return null
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), chunks = []
    for (let o = 12; o + 4 <= buf.length;) { const n = dv.getUint32(o, true); o += 4; chunks.push(buf.subarray(o, o + n)); o += n }
    if (chunks.length < 2) return null
    const schema = window.kiwi.compileSchema(window.kiwi.decodeBinarySchema(await unpack(chunks[0])))
    return { meta, message: schema.decodeMessage(await unpack(chunks[1])) }
  }

  /* мережа вектора Figma → шлях SVG (вершини, сегменти з дотичними) */
  FIG.vectorPath = (blob) => {
    if (!blob) return ''
    const dv = new DataView(blob.buffer, blob.byteOffset, blob.byteLength)
    const nv = dv.getUint32(0, true), ns = dv.getUint32(4, true)
    let o = 12; const vx = []
    for (let i = 0; i < nv; i++, o += 12) vx.push([dv.getFloat32(o + 4, true), dv.getFloat32(o + 8, true)])
    const r = (n) => Math.round(n * 100) / 100
    let d = '', last = -1
    for (let i = 0; i < ns; i++, o += 28) {
      const a = dv.getUint32(o + 4, true), b = dv.getUint32(o + 16, true)
      const t1 = [dv.getFloat32(o + 8, true), dv.getFloat32(o + 12, true)], t2 = [dv.getFloat32(o + 20, true), dv.getFloat32(o + 24, true)]
      const A = vx[a], B = vx[b]; if (!A || !B) continue
      if (a !== last) d += `M${r(A[0])} ${r(A[1])}`
      d += (t1[0] || t1[1] || t2[0] || t2[1]) ? `C${r(A[0] + t1[0])} ${r(A[1] + t1[1])} ${r(B[0] + t2[0])} ${r(B[1] + t2[1])} ${r(B[0])} ${r(B[1])}` : `L${r(B[0])} ${r(B[1])}`
      last = b
    }
    return d
  }
})()
