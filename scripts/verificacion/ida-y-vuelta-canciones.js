// Ida y vuelta EN MEMORIA de todas las canciones de la base por el modelo del editor de escritorio. SOLO LEE: nunca escribe en la base (no importa `ejecutar`; usa únicamente `leerEstado`, `construirCarga` y `planificar`).
// Para cada canción: lee su estado, abre el documento del editor (texto + acordes anclados), lo serializa de vuelta (aSecciones / seccionesParaGuardar) y comprueba que lo que se guardaría es IDÉNTICO a lo guardado:
//   · la letra (texto exacto),
//   · las líneas de cada sección (acordes incluidos) contra la variante viva,
//   · y que el plan de escrituras de `planificar` sea el de «sin cambios» (ninguna variante nueva ni respaldo; a lo más, el tono/letra que ya son iguales).
// Uso: node scripts/verificacion/ida-y-vuelta-canciones.js   (lee .env.local; no imprime claves)
const path = require('path'), fs = require('fs'), Module = require('module')
const RAIZ = path.resolve(__dirname, '../..'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
try { for (const l of fs.readFileSync(path.join(RAIZ, '.env.local'), 'utf8').split('\n')) { const m = /^([A-Z0-9_]+)=(.*)$/.exec(l.trim()); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') } } catch { /* sin .env.local */ }
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.ts', b + '.tsx', path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const { createClient } = require(path.join(RAIZ, 'node_modules/@supabase/supabase-js'))
const G = require(path.join(RAIZ, 'lib/admin/guardarAcordes.ts')), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), V = require(path.join(RAIZ, 'lib/variantesAcordes.ts')), I = require(path.join(RAIZ, 'lib/identidadPartes.ts'))

const SOLO_LEER = new Set(['select'])
async function main() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) { console.log('FALTAN las variables de Supabase (.env.local): no se puede leer la base.'); process.exit(2) }
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { data: canciones, error } = await admin.from('songs').select('id, nombre').order('nombre')
  if (error) { console.log('No se pudo leer songs:', error.message); process.exit(2) }
  const filas = []
  let vaciasSinFilas = 0, identicas = 0, vacias = 0, conAcordes = 0, conProblema = 0
  for (const c of canciones) {
    const estado = await G.leerEstado(admin, c.id)
    if (!estado) { filas.push({ nombre: c.nombre, resultado: 'NO SE PUDO LEER' }); conProblema++; continue }
    const carga = G.construirCarga(estado)
    const { doc, conAcordes: ca, encaja } = X.documentoDeCarga({ letra: carga.letra, secciones: carga.secciones })
    const letraIgual = doc.texto === carga.letra.replace(/\r/g, '')
    const secs = X.seccionesParaGuardar(doc, {})
    const problemas = []
    if (!letraIgual) problemas.push('la letra no vuelve igual')
    if (!G.textosCoinciden(doc.texto, secs)) problemas.push('letra y secciones no coinciden')
    // contra lo guardado: cada sección activa, su variante viva
    const act = G.activas(estado)
    let comparadas = 0
    if (carga.secciones) {
      if (secs.length !== act.length) problemas.push(`secciones: ${secs.length} al volver, ${act.length} guardadas`)
      secs.forEach((s, i) => { const viva = act[i] ? V.elegirVariante(act[i].variantes) : null; if (viva && viva.formato === 2) { comparadas++; if (!G.mismasLineas(viva.lines, s.lineas)) problemas.push(`sección ${i + 1} («${s.nombre}») cambia`) } })
    }
    // el plan de guardado con TODO igual: no debe escribir variantes ni respaldos de lo que ya está
    let ops = []
    try { ops = G.planificar(estado, { songId: c.id, tono: carga.tono, letra: doc.texto, ...I.conIdentidad(carga.secciones && encaja ? E.conPartes(doc, act.map(s => s.id)) : doc, secs, act.map(s => ({ id: s.id, nombre: s.name })), carga.secciones), base: carga.huella }, new Date('2026-12-07T12:00:00Z'), (() => { let n = 0; return () => 'id' + (++n) + '00000000' })()) } catch (e) { problemas.push('planificar falló: ' + e.message) }
    const escrituras = ops.filter(o => !(o.tabla === 'songs' && o.paso === 4)).map(o => `${o.paso}:${o.tipo}:${o.tabla}`)
    const cambiaSongs = ops.find(o => o.tabla === 'songs' && o.paso === 4 && o.tipo === 'update')
    const sinCambios = escrituras.length === 0
    if (!sinCambios && carga.letra.trim()) problemas.push('el plan escribiría: ' + escrituras.join(', '))
    const vacia = !carga.letra.trim() && !act.length
    // una «vacía» de verdad: sin letra, y SIN filas de secciones ni de variantes (ni siquiera dadas de baja)
    const filasSec = estado.secciones.length, filasVar = estado.secciones.reduce((n, x) => n + x.variantes.length, 0)
    if (vacia && (filasSec || filasVar)) problemas.push(`vacía pero con ${filasSec} secciones y ${filasVar} variantes`)
    if (vacia) { vaciasSinFilas += (filasSec || filasVar) ? 0 : 1 }
    if (vacia) vacias++
    if (ca) conAcordes++
    const ok = problemas.length === 0
    if (ok && !vacia) identicas++
    if (!ok) conProblema++
    filas.push({ nombre: c.nombre, letra: carga.letra.length, secciones: act.length, acordes: doc.anclas.length, interludios: doc.interludios.length, origen: carga.origen, encaja, comparadas, resultado: vacia ? 'vacía (nada que comparar)' : ok ? 'IDÉNTICA' : 'DIFERENCIAS: ' + problemas.join('; ') })
  }
  console.log('Canción'.padEnd(34), 'letra', 'secc', 'acord', 'inter', 'origen'.padEnd(9), 'resultado')
  for (const f of filas) console.log(String(f.nombre).trim().slice(0, 33).padEnd(34), String(f.letra ?? '').padStart(5), String(f.secciones ?? '').padStart(4), String(f.acordes ?? '').padStart(5), String(f.interludios ?? '').padStart(5), String(f.origen ?? '').padEnd(9), f.resultado)
  console.log(`\nVacías sin ninguna fila de secciones ni de variantes: ${vaciasSinFilas} de ${vacias}.`)
  console.log(`${canciones.length} canciones: ${identicas} con contenido y vuelta IDÉNTICA, ${vacias} vacías, ${conAcordes} con acordes anclados, ${conProblema} con diferencias.`)
  process.exit(conProblema ? 1 : 0)
}
main().catch(e => { console.log('FALLÓ:', e && e.message); process.exit(2) })
