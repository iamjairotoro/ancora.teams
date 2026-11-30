// Resume las mediciones de contraste que guarda cap.js con CONTRASTE=1 (<id>__<ancho>__<tema>.contraste.json). Uso: node tests/e2e-menus/contraste.js <carpeta con las capturas (se recorre entera)> [salida.md]
// Lista, de peor a mejor, lo que NO cumple (texto normal ≥ 4,5:1; texto grande —≥ 18 px, o ≥ 14 px en negrita— ≥ 3:1; bordes e íconos ≥ 3:1), repetido una sola vez por (elemento, colores, tema) con las pantallas donde sale, y al final los totales por tipo y estado.
const fs = require('fs'), path = require('path')
const dir = path.resolve(process.argv[2] || '.'), salida = process.argv[3]
const buscar = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? buscar(path.join(d, e.name)) : e.name.endsWith('.contraste.json') ? [path.join(d, e.name)] : [])
const archivos = buscar(dir).sort()
const claves = new Map(); const tot = {}; let omitidas = 0, mediciones = 0, capturasVacias = 0
const nombres = (mapa, c) => (mapa[c] || []).filter(n => /^--(anc|w|v3|card|bg|ink)/.test(n)).slice(0, 3).join(' · ') || '—'
for (const f of archivos) {
  const [id, ancho, tema] = path.basename(f).replace('.contraste.json', '').split('__'); let d; try { d = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { d = null }
  if (!d || !d.filas || !d.filas.length) { capturasVacias++; continue }
  for (const x of d.filas) {
    if (x.estado === 'elegido' && /segmentado_(txt|ico|opcion)/.test(x.el)) { omitidas++; continue } // el fondo de la opción elegida es una pieza HERMANA (.pieza, --anc-ink) que el medidor no ve: se calcula aparte (#FFF sobre #0A0A0A = 19,8:1; #2C2C2C sobre #F5F5F5 = 11,9:1)
    mediciones++; const k = `${x.kind}|${x.estado}`; tot[k] = tot[k] || { n: 0, mal: 0 }; tot[k].n++
    if (x.ratio >= x.min) continue; tot[k].mal++
    const clave = [x.kind, x.el, x.txt, x.fg, x.bg, tema].join('|')
    if (!claves.has(clave)) claves.set(clave, { ...x, tema, pantallas: new Set(), tokFg: nombres(d.tokens, x.fg), tokBg: nombres(d.tokens, x.bg) })
    claves.get(clave).pantallas.add(id)
  }
}
const lista = [...claves.values()].sort((a, b) => a.ratio / a.min - b.ratio / b.min)
const f2 = n => String(n.toFixed(2)).replace('.', ',')
const esc = t => String(t).replace(/\|/g, '\\|')
let md = `| # | Pantalla(s) | Elemento | Tipo / estado | Texto o marca | Colores (primer plano sobre fondo) | Tokens | Razón | Mínimo | Tema |\n|---|---|---|---|---|---|---|---|---|---|\n`
lista.forEach((x, i) => { const p = [...x.pantallas]; md += `| ${i + 1} | ${p.slice(0, 3).join(', ')}${p.length > 3 ? ` (+${p.length - 3})` : ''} | \`${esc(x.el)}\` | ${x.kind} / ${x.estado}${x.size ? ` · ${x.size} px${x.bold ? ' negrita' : ''}` : ''}${x.imagen ? ' · fondo con imagen' : ''} | ${esc(x.txt)} | ${x.fg} sobre ${x.bg} | ${esc(x.tokFg)} sobre ${esc(x.tokBg)} | **${f2(x.ratio)}** : 1 | ${x.min} | ${x.tema} |\n` })
let resumen = `Capturas medidas: ${archivos.length - capturasVacias} (sin datos: ${capturasVacias}). Mediciones: ${mediciones} (omitidas por pieza hermana: ${omitidas}). No cumplen: ${lista.length} combinaciones distintas.\n\n| Tipo / estado | Medidas | No cumplen |\n|---|---|---|\n`
for (const [k, v] of Object.entries(tot).sort()) resumen += `| ${k.replace('|', ' / ')} | ${v.n} | ${v.mal} |\n`
const out = resumen + '\n' + md
if (salida) fs.writeFileSync(salida, out); else console.log(out)
