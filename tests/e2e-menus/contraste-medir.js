// Medición de contraste EN LA PÁGINA (se evalúa en el navegador de pruebas desde cap.js con CONTRASTE=1; no cambia nada de la página). Recorre cada texto visible, resuelve su fondo efectivo subiendo por los ancestros (compone los
// fondos transparentes, uno sobre otro, hasta el fondo de la página) y calcula la razón de contraste WCAG con los colores CALCULADOS por el navegador. También mide placeholders, bordes de botones/campos y trazos de íconos dentro de botones.
// Devuelve JSON: { tokens: {color → [nombres de variable CSS]}, filas: [{ el, txt, kind, fg, bg, ratio, min, size, bold, estado }] } con TODAS las mediciones (el agregador filtra las que no cumplen).
module.exports = `(()=>{
  const parse = c => { const m = String(c).match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 } }
  const over = (f, b) => { const a = f.a + b.a * (1 - f.a); return a === 0 ? { r: 0, g: 0, b: 0, a: 0 } : { r: (f.r * f.a + b.r * b.a * (1 - f.a)) / a, g: (f.g * f.a + b.g * b.a * (1 - f.a)) / a, b: (f.b * f.a + b.b * b.a * (1 - f.a)) / a, a } }
  const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b) }
  const ratio = (a, b) => { const x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + 0.05) / (lo + 0.05) }
  const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
  const pagina = over(parse(getComputedStyle(document.body).backgroundColor) || { r: 0, g: 0, b: 0, a: 0 }, over(parse(getComputedStyle(document.documentElement).backgroundColor) || { r: 0, g: 0, b: 0, a: 0 }, { r: 255, g: 255, b: 255, a: 1 }))
  const opacidad = el => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o }
  const visible = el => { const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; if (r.bottom < 0 || r.top > innerHeight * 3) return false; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false } return opacidad(el) > 0.05 }
  // fondo efectivo de un elemento: los fondos de él y de sus ancestros, compuestos de abajo hacia arriba. Un degradado o una imagen de fondo se marcan («imagen») porque no se pueden resolver a un solo color.
  const fondo = el => { const caps = []; let img = false; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); const c = parse(s.backgroundColor); if (s.backgroundImage && s.backgroundImage !== 'none') img = true; if (c && c.a > 0) caps.push(c); if (c && c.a >= 1) break }
    let b = pagina; for (let i = caps.length - 1; i >= 0; i--) b = over(caps[i], b); return { c: b, img } }
  const desc = el => { const t = el.tagName.toLowerCase(), cl = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '', al = el.getAttribute('aria-label'); return t + cl + (al ? '[' + al.slice(0, 24) + ']' : '') }
  const dentroDe = (el, sel) => !!el.closest(sel)
  const estado = el => dentroDe(el, 'button:disabled,[aria-disabled="true"],input:disabled') ? 'apagado' : dentroDe(el, 'a[href]') ? 'enlace' : dentroDe(el, '[aria-pressed="true"],[aria-checked="true"],[aria-selected="true"],[aria-current]') ? 'elegido' : dentroDe(el, '[aria-pressed="false"],[aria-checked="false"],[aria-selected="false"]') ? 'no elegido' : dentroDe(el, '[data-team],[class*="badge"],[class*="insignia"],[class*="chip"],[class*="ficha"],[class*="pill"]') ? 'insignia/ficha' : 'normal'
  const filas = []
  const dentroDeBoton = el => !!el.closest('button,[role=button],a[href],[role=radio],[role=switch],[role=tab]')
  // 1) texto
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const txt = n.nodeValue.replace(/\\s+/g, ' ').trim(); if (!txt) continue
    const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !visible(el)) continue
    const s = getComputedStyle(el), f = parse(s.color); if (!f) continue
    const fo = fondo(el), fg = over({ ...f, a: f.a * opacidad(el) }, fo.c), size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight, 10) >= 700
    const grande = size >= 18 || (size >= 14 && bold), r = ratio(fg, fo.c)
    filas.push({ el: desc(el), txt: txt.slice(0, 40), kind: 'texto', fg: hex(fg), bg: hex(fo.c), ratio: +r.toFixed(2), min: grande ? 3 : 4.5, size: +size.toFixed(1), bold, estado: estado(el), imagen: fo.img || undefined })
  }
  // 2) placeholders
  for (const el of document.querySelectorAll('input[placeholder],textarea[placeholder]')) { if (!visible(el) || el.value) continue
    const s = getComputedStyle(el, '::placeholder'), f = parse(s.color); if (!f) continue; const fo = fondo(el), fg = over({ ...f, a: f.a * opacidad(el) }, fo.c), size = parseFloat(getComputedStyle(el).fontSize)
    filas.push({ el: desc(el), txt: el.getAttribute('placeholder').slice(0, 40), kind: 'placeholder', fg: hex(fg), bg: hex(fo.c), ratio: +ratio(fg, fo.c).toFixed(2), min: size >= 18 ? 3 : 4.5, size: +size.toFixed(1), bold: false, estado: 'placeholder', imagen: fo.img || undefined }) }
  // 3) bordes de campos y botones con borde visible, y trazos de íconos dentro de botones (comunican estado: ≥ 3:1)
  for (const el of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea,select,button,[role=radio],[role=switch]')) { if (!visible(el)) continue
    const s = getComputedStyle(el), bw = parseFloat(s.borderTopWidth) || 0, bc = parse(s.borderTopColor); if (!bw || !bc || bc.a === 0) continue
    const par = el.parentElement ? fondo(el.parentElement) : { c: pagina }, bcol = over({ ...bc, a: bc.a * opacidad(el) }, par.c)
    filas.push({ el: desc(el), txt: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30), kind: 'borde', fg: hex(bcol), bg: hex(par.c), ratio: +ratio(bcol, par.c).toFixed(2), min: 3, size: 0, bold: false, estado: estado(el) }) }
  for (const sv of document.querySelectorAll('button svg,[role=button] svg,a[href] svg')) { if (!visible(sv)) continue
    const pint = [...sv.querySelectorAll('path,circle,line,polyline,polygon,rect,ellipse')].map(e => getComputedStyle(e)).find(q => (q.stroke !== 'none' && parse(q.stroke) && parse(q.stroke).a > 0) || (q.fill !== 'none' && parse(q.fill) && parse(q.fill).a > 0)), s = pint || getComputedStyle(sv), st = parse(s.stroke), fi = parse(s.fill), c = (st && st.a > 0 && s.stroke !== 'none') ? st : (fi && fi.a > 0 && s.fill !== 'none') ? fi : parse(s.color); if (!c) continue
    const fo = fondo(sv.parentElement || sv), fg = over({ ...c, a: c.a * opacidad(sv) }, fo.c)
    filas.push({ el: desc(sv.closest('button,[role=button],a') || sv), txt: '(ícono)', kind: 'ícono', fg: hex(fg), bg: hex(fo.c), ratio: +ratio(fg, fo.c).toFixed(2), min: 3, size: 0, bold: false, estado: estado(sv), imagen: fo.img || undefined }) }
  // tokens: color calculado → nombres de variables CSS de :root con ese valor (para proponer ajustes por token)
  const tokens = {}, rs = getComputedStyle(document.documentElement), nombres = new Set()
  for (const hoja of document.styleSheets) { let reglas; try { reglas = hoja.cssRules } catch { continue } const rec = rr => { for (const r of rr) { if (r.style) for (const p of r.style) if (p.startsWith('--')) nombres.add(p); if (r.cssRules) rec(r.cssRules) } }; rec(reglas) }
  const sonda = document.createElement('i'); document.body.appendChild(sonda)
  for (const nm of nombres) { const v = rs.getPropertyValue(nm).trim(); if (!v || !/^(#|rgb|hsl|color-mix)/.test(v)) continue; sonda.style.color = ''; sonda.style.color = v; const c = parse(getComputedStyle(sonda).color); if (!c || c.a < 1) continue; (tokens[hex(c)] = tokens[hex(c)] || []).push(nm) }
  sonda.remove()
  return JSON.stringify({ tokens, filas })
})()`
