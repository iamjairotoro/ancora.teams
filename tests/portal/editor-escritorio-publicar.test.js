// Editor de canciones de ESCRITORIO, paso 3 (revisar y publicar): la vista previa usa la hoja REAL del músico con lo que hay en pantalla; el checklist dice qué falta; publicar es explícito (botón, confirmación) y cambia SOLO songs.publicada; guardar nunca publica.
const { assert, prueba, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.ts', b + '.tsx', path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const P = require(path.join(RAIZ, 'lib/editorPublicarEscritorio.ts')), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), L = require(path.join(RAIZ, 'lib/portal/acordesCancion.ts'))
const sinCom = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const paso = sinCom(leer('components/canciones/escritorio/PasoPublicar.tsx')), editor = sinCom(leer('components/canciones/escritorio/EditorCancionEscritorio.tsx')), panel = sinCom(leer('components/canciones/CancionesPanel.tsx')), css = leer('components/canciones/escritorio/paso-publicar.module.css')
const LETRA = 'VERSO 1:\nEl esplendor de un rey\nvestido en majestad\n\nCORO:\nCuán grande es Él\ncuán grande es Él'
const doc0 = () => E.docVacio(LETRA), en = (d, f, k = 0) => d.texto.indexOf(f) + k

correr(async () => {
  await prueba('la vista previa: sin tono o sin letra no hay hoja; con las dos, las secciones salen en orden con su nombre y sus acordes', () => {
    assert.equal(P.hojaDeVistaPrevia(doc0(), {}, '', null), null, 'sin tono'); assert.equal(P.hojaDeVistaPrevia(E.docVacio(''), {}, 'G', null), null, 'sin letra')
    let d = E.ponerAcorde(doc0(), en(doc0(), 'esplendor'), { g: 1, cal: '' }); const h = P.hojaDeVistaPrevia(d, {}, 'G', null)
    assert.equal(h.tono, 'G'); assert.deepEqual(h.secciones.map(s => s.name), ['VERSO 1', 'CORO']); assert.ok(h.secciones[0].lineas[0].segments.some(s => s.acorde), 'el acorde puesto aparece'); assert.ok(h.secciones.every(s => s.repeat === 1)) })
  await prueba('con un arreglo guardado, la vista previa sigue el arreglo (repeticiones y orden) uniendo por el código de la sección', () => {
    const d = doc0(), secs = X.seccionesParaGuardar(d, {})
    const actual = { secciones: [{ id: 'a', codigo: secs[0].codigo, nombre: 'VERSO 1' }, { id: 'b', codigo: secs[1].codigo, nombre: 'CORO' }], arreglo: [{ sectionId: 'a' }, { sectionId: 'b', repeat: 2 }, { sectionId: 'a' }] }
    const h = P.hojaDeVistaPrevia(d, {}, 'G', actual); assert.deepEqual(h.secciones.map(s => [s.name, s.repeat]), [['VERSO 1', 1], ['CORO', 2], ['VERSO 1', 1]]) })
  await prueba('es la hoja REAL: sale de armarHojaAcordes (la misma función de la lectura del músico) y se dibuja con HojaAcordes, sin copias', () => {
    const lib = sinCom(leer('lib/editorPublicarEscritorio.ts')); assert.ok(lib.includes("from '@/lib/portal/acordesCancion'") && lib.includes('armarHojaAcordes('))
    assert.ok(paso.includes("from '@/components/canciones/HojaAcordes'") && /<HojaAcordes /.test(paso))
    const d = E.ponerAcorde(doc0(), en(doc0(), 'vestido'), { g: 5, cal: '' }), secs = X.seccionesParaGuardar(d, {})
    const igual = L.armarHojaAcordes({ tono: 'G', arreglo: null, secciones: secs.map((s, i) => ({ id: 'n' + i, code: s.codigo, name: s.nombre, sort_order: i })), variantes: secs.map((s, i) => ({ section_id: 'n' + i, label: 'Principal', lines: s.lineas, is_default: true, formato: 2 })) })
    assert.deepEqual(P.hojaDeVistaPrevia(d, {}, 'G', null), igual) })
  await prueba('el checklist: título, tono, letra y «todo guardado» son obligatorios; «acordes» solo avisa; solo un borrador se puede publicar', () => {
    const base = { titulo: 'Cuán grande es Él', tono: 'G', doc: E.ponerAcorde(doc0(), en(doc0(), 'esplendor'), { g: 1, cal: '' }), sinGuardar: false }
    const it = o => P.checklistDePublicacion({ ...base, ...o }), ok = (o, borrador = true) => P.puedePublicar(it(o), borrador)
    assert.deepEqual(it({}).map(x => [x.clave, x.ok, x.requerido]), [['titulo', true, true], ['tono', true, true], ['letra', true, true], ['acordes', true, false], ['guardado', true, true]])
    assert.equal(ok({}), true); assert.equal(ok({ titulo: '  ' }), false, 'sin título'); assert.equal(ok({ tono: '' }), false, 'sin tono'); assert.equal(ok({ tono: 'H#' }), false, 'tono inválido'); assert.equal(ok({ doc: E.docVacio('') }), false, 'sin letra')
    assert.equal(ok({ doc: E.docVacio('VERSO 1:\n(instrumental)') }), false, 'solo «(instrumental)» no es letra'); assert.equal(ok({ sinGuardar: true }), false, 'con cambios sin guardar')
    assert.equal(ok({ doc: doc0() }), true, 'sin acordes solo avisa'); assert.equal(it({ doc: doc0() }).find(x => x.clave === 'acordes').ok, false); assert.equal(ok({}, false), false, 'una canción ya publicada no se publica otra vez') })
  await prueba('publicar es EXPLÍCITO: el paso 3 no escribe nada; el botón abre una confirmación; solo «Publicar» del diálogo llama a onPublicar, y eso cambia únicamente songs.publicada', () => {
    assert.ok(!/fetch\(|localStorage|sessionStorage|supabase|useLecturaAcordes/.test(paso), 'el paso 3 no escribe ni guarda (la notación ABC/123 de la vista previa es local)')
    assert.ok(/onPublicar=\{\(\) => \{ setErrPublicar\(null\); setDialogo\(\{ tipo: 'publicar' \}\) \}\}/.test(editor), 'el botón solo abre la confirmación')
    assert.equal((editor.match(/onPublicar\(songId\)/g) || []).length, 1, 'una sola llamada'); assert.ok(/const publicar = async \(\) => \{[\s\S]*?onPublicar\(songId\)/.test(editor)); assert.ok(/onClick: \(\) => \{ void publicar\(\) \}/.test(editor), 'la llamada sale del botón «Publicar» del diálogo')
    assert.ok(!/void publicar\(\)/.test(editor.replace(/onClick: \(\) => \{ void publicar\(\) \}/, '')), 'nada más la dispara')
    assert.ok(/if \(!onPublicar \|\| publicando \|\| !draft\) return/.test(editor), 'solo un borrador, y una vez')
    assert.ok(/supabase\.from\('songs'\)\.update\(\{ publicada: true \}\)\.eq\('id', id\)/.test(panel), 'lo único que cambia es songs.publicada')
    assert.ok(/botones=\{dialogo\.tipo === 'publicar'/.test(editor.replace(/\s+/g, ' ').replace(/botones=\{ ?dialogo/, 'botones={dialogo')) || /dialogo\.tipo === 'publicar'\s*\?\s*\[\{ texto: TE\.cancelar/.test(editor)) })
  await prueba('guardar nunca publica (el editor manda conservarBorrador) y la pestaña «3 · Revisar y publicar» solo existe si quien lo monta puede publicar', () => {
    assert.equal(X.cuerpoDeGuardado({ songId: 'x', tono: 'G', doc: doc0(), propios: {}, base: 'b'.repeat(32), guardadas: { secciones: [], lineas: null } }).conservarBorrador, true)
    assert.ok(/\.\.\.\(onPublicar \? \[\{ valor: 'publicar' as const, texto: T\.paso3 \}\] : \[\]\)/.test(editor)); assert.ok(/<PasoPublicar /.test(editor)) })
  await prueba('«Arreglar» lleva a donde se arregla: título y tono (campos de la cabecera), letra y acordes (pasos) y Guardar (pide guardar, no guarda solo)', () => {
    assert.deepEqual(P.DESTINO, { titulo: 'titulo', tono: 'tono', letra: 'letra', acordes: 'acordes', guardado: 'guardar' })
    assert.ok(/destino === 'guardar'\) \{ pedirGuardar\(\); return \}/.test(editor)) })
  await prueba('CSS del paso 3: dentro de @media (min-width:769px); sin colores sueltos ni opacity; tamaños en rem; el estado no depende solo del color (icono y palabra)', () => {
    const c = css.replace(/\/\*[\s\S]*?\*\//g, '').trim(); assert.ok(c.startsWith('@media (min-width:769px){')); assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(c) && !/rgb\(|hsl\(/.test(c) && !/opacity/.test(c))
    assert.ok(![...c.matchAll(/(\d+(?:\.\d+)?)px/g)].some(m => Number(m[1]) > 2 && !/^(769|1100)$/.test(m[1])), 'tamaños en rem')
    assert.ok(/<Check size|<X size|<AlertTriangle size/.test(paso) && paso.includes('T.checkOk') && paso.includes('T.checkFalta') && paso.includes('T.checkAviso'), 'icono y palabra') })
})
