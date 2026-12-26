// Genera docs/escritura-acordes.html: la tabla para que un músico revise cómo se ESCRIBIRÍAN los acordes (sostenido o bemol). Es solo una propuesta: la regla vive aquí, en este script, y la app no la usa.
// La columna «hoy» sale del código real (aLetra, lib/acordes.ts), no de una copia. Uso: node scripts/documentos/escritura-acordes.js [salida.html]
const path = require('path'), fs = require('fs'), RAIZ = path.join(__dirname, '../..'), ts = require('typescript')
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022' } }).outputText, f)
const A = require(RAIZ + '/lib/acordes.ts'), T = require(RAIZ + '/lib/tonos.ts'), C = require(RAIZ + '/lib/chords.ts')

const LETRAS = 'CDEFGAB', BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, MAYOR = [0, 2, 4, 5, 7, 9, 11]
const VALIDAS = new Set(['A', 'A#', 'Bb', 'B', 'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab'])                                                 // los nombres que la app sabe leer: no hay E♯, B♯, C♭ ni F♭
// paso (0–11 desde la tónica mayor) → [grado guardado, alteración guardada] y el grado del que TOMA LA LETRA al escribirse
const PASOS = [[1], [2, 'b'], [2], [3, 'b'], [3], [4], [5, 'b'], [5], [6, 'b'], [6], [7, 'b'], [7]]
const BEMOL = [1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7], SOSTENIDO = [1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7]
const mod = n => ((n % 12) + 12) % 12
/** La nota de altura `i` escrita con la letra `l`; null si haría falta un nombre que la app no usa. */
const conLetra = (i, l) => { const d = mod(i - BASE[l]), n = d === 0 ? l : d === 1 ? l + '#' : d === 11 ? l + 'b' : null; return n && VALIDAS.has(n) ? n : null }
const letraMas = (l, n) => LETRAS[(LETRAS.indexOf(l) + n + 7) % 7]
function datos(tono) {
  const menor = T.esTonoMenor(tono), raiz = tono.replace(/m$/, ''), tonica = mod(C.indexOf(raiz) + (menor ? 3 : 0))
  return { tonica, letra: menor ? letraMas(raiz[0], 2) : raiz[0] }                        // un tono menor se mide desde su relativo mayor, como hace hoy la app
}
const hoy = (tono, p, cal, b) => A.aLetra({ g: PASOS[p][0], ...(PASOS[p][1] ? { alt: PASOS[p][1] } : {}), cal, ...(b === undefined ? {} : { bajo: { g: PASOS[b][0], ...(PASOS[b][1] ? { alt: PASOS[b][1] } : {}) } }) }, tono)
/** LA PROPUESTA. Fundamental: 3, 6 y 7 bajadas con bemol; el resto de las notas de fuera del tono, y todos los disminuidos, con sostenido. Bajo: según su lugar en el acorde. */
function propuesta(tono, p, cal, sobre) {
  const { tonica, letra } = datos(tono), dim = cal === 'dim', bemol = !dim && [3, 8, 10].includes(p), g = (bemol ? BEMOL : SOSTENIDO)[p]
  const r = (p === 1 && cal === '' ? null : conLetra(tonica + p, letraMas(letra, g - 1))) ?? hoy(tono, p, '')      // el segundo grado bajado mayor está por decidir: queda como hoy
  if (sobre === undefined) return r + cal
  const [semis, grado] = sobre, i = tonica + p + semis
  return r + cal + '/' + (conLetra(i, letraMas(r[0], grado - 1)) ?? LETRAS.split('').find(l => BASE[l] === mod(i)) ?? hoy(tono, mod(p + semis), ''))
}
const COLS = [
  ['Mayor', '', [[4, 3], [7, 5], [10, 7], [11, 7]], ['con 3ª', 'con 5ª', 'con 7ª', 'con 7ª mayor']],
  ['Menor', 'm', [[3, 3], [7, 5], [10, 7]], ['con 3ª', 'con 5ª', 'con 7ª']],
  ['Disminuido', 'dim', [[3, 3], [6, 5], [10, 7]], ['con 3ª', 'con 5ª', 'con 7ª']],
]
const bonito = s => s.replace(/dim/g, '°').replace(/#/g, '♯').replace(/b/g, '♭')
const NOMBRE_PASO = ['1', '♯1 / ♭2', '2', '♭3', '3', '4', '♯4 / ♭5', '5', '♭6', '6', '♭7', '7']
const celdas = tono => PASOS.map((_, p) => COLS.map(([, cal, bajos]) => [undefined, ...bajos].map(b => ({ antes: hoy(tono, p, cal, b ? mod(p + b[0]) : undefined), nuevo: propuesta(tono, p, cal, b), duda: p === 1 && cal === '' }))))
module.exports = { propuesta, hoy, celdas, PASOS, COLS }
if (require.main !== module) return

// Una tabla por cada uno de los doce tonos de la app, en su orden (si dos se escribieran EXACTAMENTE igual compartirían tabla: se comprueba, no se supone).
const grupos = new Map()
for (const t of T.TONOS) { const k = JSON.stringify(celdas(t)), g = grupos.get(k); if (!g) grupos.set(k, [t]); else if (!g.includes(t)) g.push(t) }
const lista = [...grupos.values()]
const cambiosDe = t => { const v = []; for (const f of celdas(t)) for (const c of f) for (const x of c) if (x.antes !== x.nuevo) v.push(x); return v }
const fam = t => { const v = []; celdas(t).forEach((f, p) => f.forEach((c, k) => { if (c[0].antes !== c[0].nuevo) v.push([p, k, c[0]]) })); return v }
const nombreGrupo = g => g.map(bonito).join(' · ')
const celda = x => `<td class="${x.antes !== x.nuevo ? 'cambia' : ''}${x.duda ? ' duda' : ''}"><b>${bonito(x.nuevo)}${x.duda ? ' ?' : ''}</b>${x.antes !== x.nuevo ? `<small>hoy ${bonito(x.antes)}</small>` : ''}</td>`
const tabla = g => { const t = g[0], n = cambiosDe(t).length; return `<section class="tono"><h3>${nombreGrupo(g)}<span>${n ? `${n} de 156 cambian` : 'No cambia nada'}</span></h3><table><thead><tr><th rowspan="2">Grado</th>${COLS.map(c => `<th colspan="${c[2].length + 1}" class="g">${c[0]}</th>`).join('')}</tr><tr>${COLS.map(c => `<th class="g">solo</th>${c[3].map(b => `<th>${b}</th>`).join('')}`).join('')}</tr></thead><tbody>${celdas(t).map((f, p) => `<tr class="${[0, 2, 4, 5, 7, 9, 11].includes(p) ? '' : 'fuera'}"><th>${NOMBRE_PASO[p]}</th>${f.map(c => c.map(celda).join('')).join('')}</tr>`).join('')}</tbody></table></section>` }
const G = 'G', ej = (t, p, cal, b) => `<b>${bonito(propuesta(t, p, cal, b))}</b>`, ejH = (t, p, cal, b) => bonito(hoy(t, p, cal, b ? mod(p + b[0]) : undefined))
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>¿Sostenido o bemol?</title><style>
@page{size:A4 landscape;margin:11mm}*{box-sizing:border-box}body{font:15px/1.5 -apple-system,"Helvetica Neue",Arial,sans-serif;color:#1c1b1a;background:#fff;margin:0 auto;padding:24px;max-width:1180px}
h1{font-size:30px;line-height:1.15;margin:0 0 6px}h2{font-size:20px;margin:26px 0 8px}h3{font-size:17px;margin:0 0 6px;display:flex;gap:12px;align-items:baseline}h3 span{font-size:12px;font-weight:400;color:#6a6560}p{margin:0 0 10px;max-width:78ch}ol,ul{margin:0 0 10px;padding-left:22px;max-width:86ch}li{margin:5px 0}
.ancho{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border:1px solid #ddd8d2;padding:2px 5px;text-align:center;height:29px;line-height:1.15;white-space:nowrap}th{background:#f6f3ef;font-weight:600}td b{font-weight:500}td small{display:block;font-size:9.5px;color:#7a4a10}tr.fuera th{color:#7a4a10}
.cambia{background:#ffe7bd}.cambia b{font-weight:700}.duda{background:#ffd3d0;outline:2px dashed #b3261e;outline-offset:-3px}.duda b{font-weight:700}.tono{margin:0 0 20px;break-inside:avoid}.clave{display:inline-block;padding:1px 8px;border:1px solid #ddd8d2;font-size:13px}.casilla{display:inline-block;width:14px;height:14px;border:1.5px solid #1c1b1a;vertical-align:-2px;margin:0 5px 0 14px}.resp{display:block;margin-top:3px}
.res td,.res th{text-align:left;white-space:normal;height:auto;padding:5px 8px;font-size:13.5px}@media print{body{padding:0;font-size:12.5px;max-width:none}.pag{break-before:page}table{font-size:10px}th,td{height:21px}td small{font-size:7.5px}.res td,.res th{font-size:11px;padding:3px 7px}}
</style></head><body>
<h1>¿Sostenido o bemol?</h1>
<p>Una propuesta para que la app de Áncora escriba los acordes como los escribe un músico. <b>Todavía no se aplica nada:</b> primero la revisa alguien de Alabanza.</p>
<p>La app usa doce tonos, con un solo nombre por nota: ${T.TONOS.map(bonito).join(', ')}.</p>
<h2>Qué pasa hoy</h2>
<p>La app elige sostenidos o bemoles solo por el tono. En G todo sale con sostenido, así que donde el PDF dice B♭ la app escribe ${ejH(G, 3, '')}. En F todo sale con bemol: A/C♯ se lee ${ejH('F', 4, '', [4, 3])}. Suena igual, pero se lee raro.</p>
<h2>La regla propuesta</h2>
<ol>
<li><b>Los acordes propios del tono no cambian.</b></li>
<li><b>Tercera, sexta y séptima bajadas: con bemol.</b> En G: ${ej(G, 3, '')}, ${ej(G, 8, '')} y ${ej(G, 10, '')}. En D: ${ej('D', 3, '')}, ${ej('D', 8, '')} y ${ej('D', 10, '')}.</li>
<li><b>Las demás notas de fuera del tono: con sostenido.</b> En G: ${ej(G, 1, 'm')} y ${ej(G, 6, 'm')}.</li>
<li><b>Los disminuidos de fuera del tono: con sostenido</b>, porque suelen ir de paso hacia arriba. En G: ${ej(G, 8, 'dim')} hacia Am. En F: ${ej('F', 1, 'dim')} hacia Gm.</li>
<li><b>El bajo sigue a su acorde</b>, no al tono: ${ej(G, 9, '', [4, 3])}, ${ej('C', 0, '', [10, 7])}, ${ej('F', 4, '', [4, 3])}, ${ej('Bb', 4, '', [4, 3])}.</li>
</ol>
<h2>Canciones en tono menor</h2>
<p>Los selectores ya no ofrecen tonos menores, salvo que la canción ya esté en uno. Esas canciones usan la tabla de su relativo mayor: Em se escribe como G, y Dm como F. Lo que se espera en menor sale bien: en Dm, ${ej('Dm', 4, '', [4, 3])} y ${ej('Dm', 8, 'dim')}; en Am, ${ej('Am', 10, '')} y ${ej('Am', 8, 'dim')}; en Em, ${ej('Em', 4, '', [4, 3])} y ${ej('Em', 8, 'dim')}.</p>
<h2>Lo que necesitamos que decidas</h2>
<ol>
<li><b>El segundo grado bajado mayor.</b> En G, ¿${bonito(hoy(G, 1, ''))} o A♭? Hoy depende del tono: en G sale con sostenido y en F con bemol (${bonito(hoy('F', 1, ''))}). Muchos lo escriben siempre con bemol. En las tablas está como hoy, en rojo y con «?». <span class="resp"><span class="casilla"></span>Con bemol <span class="casilla"></span>Con sostenido</span></li>
<li><b>El menor sobre la tercera o la sexta bajada.</b> En G, la regla da ${bonito(propuesta(G, 3, 'm'))} y ${bonito(propuesta(G, 8, 'm'))}. ¿Está bien, o los prefieres con sostenido? <span class="resp"><span class="casilla"></span>Con bemol <span class="casilla"></span>Con sostenido</span></li>
<li><b>El disminuido sobre la séptima bajada.</b> En C, la regla da ${bonito(propuesta('C', 10, 'dim'))}. <span class="resp"><span class="casilla"></span>Con sostenido <span class="casilla"></span>Con bemol (B♭°)</span></li>
<li><b>El cuarto grado de G♭.</b> En teoría es C♭. Hoy la app escribe ${bonito(hoy('Gb', 5, ''))}, que suena igual y es más fácil de leer. En la tabla está como hoy. <span class="resp"><span class="casilla"></span>B <span class="casilla"></span>C♭</span></li>
<li><b>¿Ves algo más en las tablas que no escribirías así?</b> Anótalo con su tono.</li>
</ol>
<h2 class="pag">Resumen: qué acordes cambian en cada tono</h2>
<p>Sin contar los bajos, que están en las tablas. «Hoy → propuesta».</p>
<div class="ancho"><table class="res"><thead><tr><th>Tono</th><th>Mayores</th><th>Menores</th><th>Disminuidos</th></tr></thead><tbody>${lista.map(g => { const f = fam(g[0]); return `<tr><th>${nombreGrupo(g)}</th>${[0, 1, 2].map(k => `<td>${f.filter(x => x[1] === k).map(x => `${bonito(x[2].antes)} → <b>${bonito(x[2].nuevo)}</b>`).join(', ') || '—'}</td>`).join('')}</tr>` }).join('')}</tbody></table></div>
<h2>Límites</h2>
<ul><li>La app no usa E♯, B♯, C♭ ni F♭: escribe F, C, B y E. Por eso en G♭ el cuarto grado se lee ${bonito(hoy('Gb', 5, ''))}, y en E♭ el sexto bajado se lee ${bonito(propuesta('Eb', 8, ''))}. Eso queda como hoy.</li><li>La app no guarda cómo estaba escrito en el PDF: siempre aplica la regla.</li><li>Lo que suena no cambia, ni tampoco los números (1, ♭7, 6m).</li></ul>
<h2 class="pag">Las tablas completas</h2>
<p><span class="clave cambia">Naranja: cambia respecto de hoy</span> <span class="clave duda">Rojo con «?»: por decidir</span> &nbsp;° es disminuido.</p>
${lista.map(g => `<div class="ancho">${tabla(g)}</div>`).join('\n')}
</body></html>
`
const salida = process.argv[2] || path.join(RAIZ, 'docs/escritura-acordes.html')
fs.writeFileSync(salida, html)
console.log(lista.map(g => `${g.join(' ')}: ${cambiosDe(g[0]).length}`).join('\n'))
