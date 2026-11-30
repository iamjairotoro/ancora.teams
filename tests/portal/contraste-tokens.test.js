// Razones de contraste de los PARES de tokens (auditoría de contraste, 29-nov-2026): calcula WCAG con los valores de app/ancora-tokens-v5.css (claro y oscuro) y falla si un par baja de su mínimo.
// Se amplía en cada tanda de la auditoría (botones apagados, bordes de control, color de equipo…). Solo colores opacos: un token con alfa se compone sobre su fondo.
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), css = fs.readFileSync(path.join(R, 'app/ancora-tokens-v5.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
const bloque = ini => { const i = css.indexOf(ini); assert.ok(i >= 0, 'no está el bloque ' + ini); let d = 0, j = css.indexOf('{', i); const a = j; for (; j < css.length; j++) { if (css[j] === '{') d++; else if (css[j] === '}' && --d === 0) break } return css.slice(a + 1, j) }
const vars = b => Object.fromEntries([...b.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]))
const CLARO = vars(bloque(':root{')), OSCURO = vars(bloque(':root:not([data-theme="light"])'))
const rgb = h => { const m = h.match(/^#([0-9a-f]{6})$/i); assert.ok(m, 'color no opaco: ' + h); const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] }
const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) }
const razon = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const val = (tema, v) => { const m = tema === 'claro' ? { ...CLARO } : { ...CLARO, ...OSCURO }; const x = m[v]; assert.ok(x, `${tema}: falta ${v}`); return x }
// [primer plano, fondo, mínimo, para qué]
const PARES = [
  ['--anc-ink', '--anc-panel-solid', 4.5, 'texto principal sobre tarjeta'], ['--anc-ink', '--anc-bg', 4.5, 'texto principal sobre la página'],
  ['--anc-ink-2', '--anc-panel-solid', 4.5, 'texto secundario sobre tarjeta'], ['--anc-ink-3', '--anc-panel-solid', 4.5, 'texto terciario sobre tarjeta'],
  ['--anc-ink-2', '--anc-sunk', 4.5, 'botón APAGADO (texto --anc-ink-2 sobre --anc-sunk), tanda 1'], ['--anc-ink', '--anc-sunk', 4.5, 'texto sobre fondo hundido'],
  ['--anc-panel-solid', '--anc-ink', 4.5, 'opción elegida del selector (texto del color de la tarjeta sobre la pieza --anc-ink)'],
]
for (const tema of ['claro', 'oscuro']) for (const [fg, bg, min, para] of PARES) t(`${tema}: ${fg} sobre ${bg} ≥ ${min} · ${para}`, () => { const r = razon(val(tema, fg), val(tema, bg)); assert.ok(r >= min, `${r.toFixed(2)}:1 < ${min}`) })
const leer = f => fs.readFileSync(path.join(R, f), 'utf8').replace(/\s+/g, ' ')
t('tanda 1: la ficha de persona fija su color con --anc-ink SOLO en teléfono (≤768 px); «Guardar bloqueo» del rango usa el botón apagado legible con candado; «Termina» no se sale (minmax(0,1fr)); el botón del rango tiene etiqueta corta', () => {
  assert.match(leer('app/person-drawer.css'), /@media \(max-width:768px\)\{ \.anc-dHead, \.anc-dBody\{ color:var\(--anc-ink\); \}/)
  const d = leer('app/portal/_components/disponibilidad/Disponibilidad.tsx')
  assert.ok(d.includes('className={`anc-bt anc-bt--p ${bq.boton}`} style={{marginBottom:\'0.5rem\'}} onClick={()=>saveRange()}') && d.includes('<span className="anc-bt__txt">Guardar bloqueo</span>'))
  assert.ok(d.includes("telefono?'minmax(0,1fr) minmax(0,1fr)':'1fr 1fr'") && d.includes('<span className="anc-bt__txt">Bloquear un rango</span>') && !d.includes('(ej. vacaciones)</span>'))
  assert.match(leer('app/portal/_components/disponibilidad/bloqueo-telefono.module.css'), /\.boton:global\(\.anc-bt\):disabled\{ opacity:1; background:var\(--anc-sunk\); color:var\(--anc-ink-2\)/)
})
console.log(`${n} comprobaciones OK`)
