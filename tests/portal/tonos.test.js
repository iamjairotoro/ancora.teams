// Los tonos (etapa C): la lista compartida con tonos menores, el formato igual al de las restricciones de la base (054b), el 400 de /api/service-blocks y el aviso de error al guardar una canción. Sin base ni servidor. Correr: `node tests/portal/tonos.test.js`.
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), Module = require('module')
const RAIZ = path.resolve(__dirname, '..', '..'), ts = require(path.join(RAIZ, 'node_modules', 'typescript'))
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022' } }).outputText, file)
const { TONOS, TONOS_MENORES, TONO_FORMATO, esTonoValido, tonoVisto, opcionesDeTono, tonosDelMismoModo } = require(path.join(RAIZ, 'lib/tonos.ts'))
require.extensions['.tsx'] = require.extensions['.ts']; const alias = Module._resolveFilename; Module._resolveFilename = function (r, ...x) { return alias.call(this, r.startsWith('@/') ? path.join(RAIZ, r.slice(2)) : r, ...x) }
const { indexOf } = require(path.join(RAIZ, 'lib/chords.ts')), { aLetra, aGrado } = require(path.join(RAIZ, 'lib/acordes.ts')), { construirCarga } = require(path.join(RAIZ, 'lib/admin/guardarAcordes.ts')), { datosDesdeCancion, payloadDatos } = require(path.join(RAIZ, 'lib/nuevaCancion.ts')), { cambiosDe } = require(path.join(RAIZ, 'lib/datosCancionCliente.ts')), { decidirBorrador } = require(path.join(RAIZ, 'lib/borradorCancion.ts')), { tonoDeLectura } = require(path.join(RAIZ, 'lib/lecturaAcordes.ts')), { leerTono, sugerirTono } = require(path.join(RAIZ, 'lib/importar/cancionPdf.ts'))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('los tonos')
t('doce tonos, en el orden pedido y con un solo nombre por nota; los menores siguen siendo los 17 de siempre', () => {
  assert.deepEqual([...TONOS], ['A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab']); assert.equal(new Set(TONOS.map(indexOf)).size, 12)
  assert.equal(TONOS_MENORES.length, 17); assert.equal(new Set(TONOS_MENORES).size, 17); for (const x of [...TONOS, ...TONOS_MENORES]) assert.ok(esTonoValido(x), x) })
t('un tono de antes se ve con su equivalente: es la MISMA nota; los menores y los doce quedan como están', () => {
  assert.deepEqual(['A#', 'C#', 'D#', 'F#', 'G#'].map(tonoVisto), ['Bb', 'Db', 'Eb', 'Gb', 'Ab']); assert.equal(tonoVisto(null), ''); assert.equal(tonoVisto(''), '')
  for (const x of TONOS_MENORES) assert.equal(tonoVisto(x), x); for (const x of TONOS) assert.equal(tonoVisto(x), x)
  for (const x of 'ABCDEFG'.split('').flatMap(l => [l, l + '#', l + 'b'])) { assert.ok(TONOS.includes(tonoVisto(x)), x); if (indexOf(x) >= 0) assert.equal(indexOf(tonoVisto(x)), indexOf(x), x) } })
t('el selector nunca queda vacío: lo que muestra está siempre entre sus opciones, con cualquier tono que admita la base', () => {
  for (const l of 'ABCDEFG') for (const a of ['', '#', 'b']) for (const m of ['', 'm']) { const x = l + a + m, o = opcionesDeTono(x); assert.ok(o.includes(tonoVisto(x)), x); assert.equal(new Set(o).size, o.length, x); if (!m) assert.deepEqual([...o], [...TONOS], x) }
  assert.deepEqual([...opcionesDeTono()], [...TONOS]); assert.deepEqual([...opcionesDeTono('', null, undefined, 'F#')], [...TONOS]); assert.deepEqual([...opcionesDeTono('G', 'Em')], [...TONOS, ...TONOS_MENORES], 'una canción en menor conserva los menores'); assert.deepEqual([...tonosDelMismoModo('F#')], [...TONOS]) })
t('los grados y lo que suena no cambian: cada grado da la misma nota en el nombre de antes y en el nuevo', () => {
  for (const x of ['A#', 'C#', 'D#', 'F#', 'G#']) for (const g of [1, 2, 3, 4, 5, 6, 7]) for (const alt of [undefined, 'b', '#']) { const a = { g, ...(alt ? { alt } : {}), cal: '' }, de = aLetra(a, x), y = aLetra(a, tonoVisto(x)); assert.equal(indexOf(de), indexOf(y), `${x} ${g}`); assert.deepEqual(aGrado(y, tonoVisto(x)), aGrado(de, x)) }
  assert.equal(aLetra({ g: 4, cal: '' }, 'Gb'), 'B', 'el cuarto grado de Gb se escribe B, como hoy') })
t('abrir no es editar: una canción guardada en F# se abre en Gb, con la MISMA huella y sin nada que guardar', () => {
  const e = t => ({ song: { id: 'c', organization_id: 'o', tono_original: t, letra: '', default_arrangement: null }, secciones: [] })
  const c = construirCarga(e('F#')); assert.equal(c.tono, 'Gb'); assert.equal(c.huella, '610cc230eac2dd989cca7f6b7417e67c', 'la huella es la de antes: los borradores siguen valiendo'); assert.notEqual(construirCarga(e('G')).huella, c.huella)
  const d = datosDesdeCancion({ nombre: 'X', tono_original: 'F#' }); assert.equal(d.tono, 'Gb'); assert.deepEqual(cambiosDe(payloadDatos(d), payloadDatos({ ...d })), {}); assert.deepEqual(cambiosDe(payloadDatos(d), payloadDatos({ ...d, bpm: '70' })), { bpm: 70 })
  const doc = { texto: '', anclas: [], interludios: [] }; assert.equal(decidirBorrador({ v: 1, songId: 'c', doc, tono: 'F#', propia: null, en: 1, base: 'x' }, { doc, tono: 'Gb', huella: 'y' }), 'ninguno') })
t('el músico lee con el nombre nuevo, en el original y en el servicio', () => {
  assert.deepEqual(tonoDeLectura({ original: 'F#' }), { tono: 'Gb', origen: 'original' }); assert.deepEqual(tonoDeLectura({ original: 'G', servicio: 'C#' }), { tono: 'Db', origen: 'servicio' }); assert.equal(tonoDeLectura({ original: 'Gb', servicio: 'F#' }).origen, 'original', 'es el mismo tono'); assert.equal(tonoDeLectura({ original: 'F#', servicio: 'F#' }).origen, 'original'); assert.equal(tonoDeLectura({ original: 'Em', servicio: 'F#m' }).tono, 'F#m') })
t('importar: «Tono: F#» entra como Gb; el tono sugerido también es uno de los doce', () => { assert.equal(leerTono('F#'), 'Gb'); assert.equal(leerTono('Sol sostenido'), 'Ab'); assert.equal(leerTono('F#m'), 'F#m'); assert.equal(sugerirTono(['F#', 'B', 'C#', 'D#m', 'F#']), 'Gb') })
t('el formato es el de las restricciones de la base (054b, que vive en acordes-datos-b): letra A–G, # o b, m, o vacío', () => { assert.equal(TONO_FORMATO.source, '^([A-G][#b]?m?)?$') })
t('acepta vacío y tonos con # o b y menores', () => { for (const v of ['', 'C', 'F#', 'Bb', 'Am', 'C#m', 'Ebm', 'G']) assert.ok(esTonoValido(v), v) })
t('rechaza espacios, minúsculas, nombres en español, barras, otras letras y lo que no es texto', () => {
  for (const v of [' C', 'C ', 'c', 'am', 'Sol', 'Do', 'G/A', 'C/E', 'H', 'Cmaj7', 'C7', 'C##', 'Cbb', 'Mm', 'C\n']) assert.ok(!esTonoValido(v), JSON.stringify(v))
  for (const v of [null, undefined, 5, {}, []]) assert.ok(!esTonoValido(v), String(v)) })
console.log('la ruta y las pantallas')
t('/api/service-blocks responde 400 si el tono no es válido (acepta null y el formato; PATCH y POST usan la misma validación)', () => {
  const r = leer('app/api/service-blocks/route.ts').replace(/\s+/g, ' ')
  assert.ok(r.includes("import { esTonoValido } from '@/lib/tonos'")); assert.ok(r.includes('tono: v => v === null || esTonoValido(v)'), 'el validador del tono')
  assert.equal((r.match(/const mal = invalidos\(datos\); if \(mal\.length\) return error400\(/g) || []).length, 2, 'las dos rutas que escriben validan') })
t('todos los selectores usan la lista compartida y muestran el nombre visto; no queda otra lista suelta de notas', () => {
  const fuentes = require('child_process').execSync('git ls-files app components lib', { cwd: RAIZ, encoding: 'utf8' }).split('\n').filter(f => /\.tsx?$/.test(f) && fs.existsSync(path.join(RAIZ, f)))
  for (const f of fuentes) if (!['lib/tonos.ts', 'lib/chords.ts'].includes(f)) assert.ok(!/['"]A#['"]\s*,|['"]C#['"]\s*,\s*['"]D/.test(leer(f)), f)
  const usan = fuentes.filter(f => /opcionesDeTono\(/.test(leer(f)) && f !== 'lib/tonos.ts').sort()
  assert.deepEqual(usan, ['components/OrdenDelServicio.tsx', 'components/ServicePanel.tsx', 'components/canciones/CancionesPanel.tsx', 'components/canciones/EditorCancionMovil.tsx', 'components/canciones/FichaDatosHoja.tsx', 'components/canciones/NuevaCancionMovil.tsx', 'components/canciones/escritorio/EditorCancionEscritorio.tsx', 'components/canciones/importar/ImportarCancion.tsx', 'components/orden/HojaBloqueOrden.tsx'])
  const o = leer('components/OrdenDelServicio.tsx'); assert.ok(o.includes('value={tonoVisto(block.tono)} onChange') && o.includes("useState(tonoVisto(block.tono))")); assert.ok(leer('components/orden/HojaBloqueOrden.tsx').includes('useState(tonoVisto(block.tono))')); assert.ok(leer('components/canciones/CancionesPanel.tsx').includes('value={tonoVisto(editing.tono_original)}')) })
t('CancionesPanel revisa el error al guardar: no cierra el formulario, avisa y distingue el tono', () => {
  const c = leer('components/canciones/CancionesPanel.tsx').replace(/\s+/g, ' ')
  assert.ok(c.includes('const { error } = editing.id ?')); assert.ok(/if \(error\) \{ setErrorGuardar\(/.test(c)); assert.ok(/tono_original_formato/.test(c)); assert.ok(c.includes('!esTonoValido(payload.tono_original ?? \'\')'))
  assert.ok(/errorGuardar && <div className="anc-legalWarn" role="alert"/.test(c)); assert.ok(c.indexOf('if (error) { setErrorGuardar(') < c.indexOf('setSaving(false); setEditing(null); onRefreshSongs()'), 'primero el error, luego cerrar')
  const x = leer('lib/textos/cancionesAdmin.ts'); assert.ok(/tonoNoValido: '[^']+'/.test(x) && /errorAlGuardar: '[^']+'/.test(x)) })
console.log(`\n${n} comprobaciones OK`)
