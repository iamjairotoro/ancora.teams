// Ida y vuelta de las canciones de un RESPALDO LOCAL por el modelo del editor (teléfono y escritorio). No se conecta a ninguna base: abre SOLO songs.json, song_sections.json y song_section_variants.json de la carpeta que se le pasa.
// Lo que comprueba, canción por canción: abrirla y serializarla sin editar devuelve la misma letra (carácter por carácter), el mismo tono, las mismas líneas con sus acordes y el mismo arreglo, y el plan de guardado no escribe ninguna sección ni variante.
// Privacidad: imprime solo conteos y el número de orden de la canción; nunca letra, títulos ni acordes.
// Uso: node scripts/verificacion/ida-y-vuelta-respaldo.js <carpeta del respaldo>
const path = require('path'), fs = require('fs'), Module = require('module')
const RAIZ = path.resolve(__dirname, '../..'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.ts', b + '.tsx', path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const G = require(path.join(RAIZ, 'lib/admin/guardarAcordes.ts')), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), V = require(path.join(RAIZ, 'lib/variantesAcordes.ts')), I = require(path.join(RAIZ, 'lib/identidadPartes.ts'))

/** Los problemas de UNA canción al abrirla y volver a armarla sin editar (lista vacía = vuelve igual). `estado` es el de leerEstado. */
function revisar(estado) {
  const problemas = [], carga = G.construirCarga(estado), act = G.activas(estado), tel = carga.secciones ? E.desdeSecciones(carga.letra, carga.secciones) : null
  const doc = tel ?? E.docVacio(carga.letra), caminos = { 'teléfono': E.aSecciones(doc), escritorio: X.seccionesParaGuardar(X.documentoDeCarga({ letra: carga.letra, secciones: carga.secciones }).doc) }, guardadas = act.map(s => ({ id: s.id, nombre: s.name }))
  const vacia = !carga.letra.trim() && !act.length
  if (doc.texto !== (estado.song.letra ?? '')) problemas.push('la letra cambia')
  if ((carga.tono || null) !== (estado.song.tono_original || null)) problemas.push('el tono cambia')
  if (carga.secciones && !tel) problemas.push('los acordes guardados no se cargan')
  if (carga.guardadas) problemas.push('la letra y las secciones guardadas no coinciden')
  if (carga.origen === 'formato1') problemas.push('acordes en formato antiguo')
  if (!vacia && !act.length) problemas.push('letra sin secciones guardadas')
  for (const [nombre, secs] of Object.entries(caminos)) {
    if (!G.textosCoinciden(doc.texto, secs)) problemas.push(`${nombre}: la letra y las secciones no coinciden`)
    if (secs.length !== act.length) problemas.push(`${nombre}: ${secs.length} secciones al volver, ${act.length} guardadas`)
    secs.forEach((s, i) => { const viva = act[i] ? V.elegirVariante(act[i].variantes) : null; if (viva && !G.mismasLineas(viva.lines, s.lineas)) problemas.push(`${nombre}: la sección ${i + 1} cambia`) })
    // de quién es cada parte: lo que manda el editor nuevo, y lo que deduce el servidor si el cuerpo no trae identidad (una pestaña de antes)
    const marcado = tel ? E.conPartes(tel, act.map(s => s.id)) : doc, con = I.conIdentidad(marcado, secs, guardadas, carga.secciones), sin = G.emparejar(estado, { secciones: secs })
    if (con.quitadas.length || con.secciones.some((s, i) => s.id !== act[i]?.id)) problemas.push(`${nombre}: una parte pierde su identidad`)
    if (!sin.ok || sin.ids.some((id, i) => id !== act[i]?.id)) problemas.push(`${nombre}: sin identidad, el servidor no reconoce todas las partes`)
    let n = 0
    const ops = G.planificar(estado, { songId: estado.song.id, tono: carga.tono, letra: doc.texto, ...con, base: carga.huella, conservarBorrador: true }, new Date('2026-12-23T12:00:00Z'), () => 'id' + String(++n).padStart(8, '0'))
    const otras = ops.filter(o => o.paso !== 4)
    if (otras.length) problemas.push(`${nombre}: el guardado escribiría ${otras.length} filas además de la canción`)
  }
  return { vacia, problemas, acordes: doc.anclas.length, compases: doc.interludios.length, secciones: act.length, conArreglo: !!estado.song.default_arrangement }
}
module.exports = { revisar }

if (require.main === module) {
  const dir = process.argv[2]
  if (!dir) { console.log('Falta la carpeta del respaldo.'); process.exit(2) }
  const leer = n => { const j = JSON.parse(fs.readFileSync(path.join(dir, n + '.json'), 'utf8')); return Array.isArray(j) ? j : j.rows ?? j.data }
  const songs = leer('songs'), secs = leer('song_sections'), vars = leer('song_section_variants'), t = { iguales: 0, vacias: 0, mal: 0, acordes: 0, compases: 0, secciones: 0, arreglo: 0 }
  songs.sort((a, b) => String(a.id).localeCompare(String(b.id))).forEach((song, i) => {
    const r = revisar({ song, secciones: secs.filter(s => s.song_id === song.id).map(s => ({ ...s, variantes: vars.filter(v => v.section_id === s.id) })) })
    t.acordes += r.acordes; t.compases += r.compases; t.secciones += r.secciones; if (r.conArreglo) t.arreglo++
    if (r.problemas.length) { t.mal++; console.log(`Canción ${i + 1}: ${r.problemas.join('; ')}`) } else if (r.vacia) t.vacias++; else t.iguales++
  })
  console.log(`${songs.length} canciones: ${t.iguales} con letra vuelven iguales, ${t.vacias} sin letra (nada que cambiar), ${t.mal} con diferencias.`)
  console.log(`En total: ${t.secciones} secciones activas, ${t.acordes} acordes, ${t.compases} líneas de compases, ${t.arreglo} con arreglo propio.`)
  process.exit(t.mal ? 1 : 0)
}
