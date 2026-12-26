// Lee los PDF de una carpeta con el MISMO importador de la app y dice solo CONTEOS: nunca muestra títulos, letra ni nombres de archivo. No escribe nada.
// Uso: node scripts/canciones/contar-pdf.js /ruta/a/la/carpeta
const fs = require('fs'), path = require('path'), RAIZ = path.join(__dirname, '../..'), ts = require('typescript'), Module = require('module')
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022' } }).outputText, f)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { return previo.call(this, req.startsWith('@/') ? path.join(RAIZ, req.slice(2) + '.ts') : req, ...r) }
const L = require(RAIZ + '/lib/importar/leerPdf.ts'), C = require(RAIZ + '/lib/importar/cancionPdf.ts'), E = require(RAIZ + '/lib/editorAcordes.ts'), G = require(RAIZ + '/lib/admin/guardarAcordes.ts'), A = require(RAIZ + '/lib/acordes.ts')
const sinEspacios = t => t.replace(/[\s\-–]+/g, '').toLowerCase()
async function contar(archivo) {
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs'), paginas = await L.leerPaginas(lib, new Uint8Array(fs.readFileSync(archivo)))
  const c = C.interpretar(paginas), n = C.contarLeida(c), tono = c.datos.tono || c.tonoSugerido || 'G', imp = C.aDocumento(c, tono), sec = E.aSecciones(imp.doc)
  // nada se pierde: cada renglón del PDF tiene que estar en algún lugar (un dato, un título de parte, la letra, los acordes, las notas o lo que se muestra aparte)
  const crudos = paginas.flatMap(p => p.renglones.flatMap(r => r.t.trim().split(/\s+/))).filter(t => /^\(?[A-G]/.test(t) && C.esAcorde(t)).length
  const donde = sinEspacios([...Object.values(c.datos), ...c.sueltas, ...c.partes.flatMap(p => [...(p.orig ? p.orig.filas : []), ...p.lineas.flatMap(l => l.orig.filas)].map(f => f.map(t => t.t).join('')))].join('\n'))
  const perdidos = paginas.flatMap(p => p.renglones).filter(r => !donde.includes(sinEspacios(r.t)) && !Object.values(c.datos).some(v => sinEspacios(r.t).includes(sinEspacios(v)))).length
  const leidos = C.acordesDe(c), docAc = [], vuelta = E.desdeSecciones(imp.doc.texto, sec.map(s => s.lineas))
  for (const s of sec) for (const l of s.lineas) for (const x of l.kind === 'lyric' ? l.segments : l.items) if (x.acorde) docAc.push(A.aLetra(x.acorde, tono))
  return { paginas: paginas.length, ...n, acordesEnRenglonesDeAcordes: leidos.length, tokensConFormaDeAcorde: crudos, renglonesPerdidos: perdidos, lineasSueltas: c.sueltas.length, datos: Object.keys(c.datos), sugiereTono: !!c.tonoSugerido,
    seccionesParaGuardar: sec.length, acordesParaGuardar: docAc.length, lineasQueAceptaElServidor: sec.every(s => s.lineas.every(G.lineaValida)), letraYAcordesCoinciden: G.textosCoinciden(imp.doc.texto, sec), vuelveIgual: JSON.stringify(vuelta) === JSON.stringify(imp.doc), estructura: imp.propia ? imp.propia.length : sec.length }
}
module.exports = { contar }
if (require.main === module) (async () => { let n = 0; for (const f of fs.readdirSync(process.argv[2]).filter(x => /\.pdf$/i.test(x)).sort()) { n++; try { console.log(`PDF ${n}`, JSON.stringify(await contar(path.join(process.argv[2], f)))) } catch (e) { console.log(`PDF ${n}`, e.motivo || e.stack) } } })()
