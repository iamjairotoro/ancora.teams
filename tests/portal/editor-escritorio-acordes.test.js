// Editor de canciones de ESCRITORIO, paso 2 (acordes), primera parte: leer lo que se escribe como acorde (con «?» si no se lee), la vista por línea (una celda por carácter), el resaltado de la palabra, y que poner un acorde cambie SOLO los acordes (el texto y lo guardado coinciden). Más el código del componente y su CSS.
const { assert, prueba, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.ts', b + '.tsx', path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const V = require(path.join(RAIZ, 'lib/editorAcordesEscritorio.ts')), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), A = require(path.join(RAIZ, 'lib/acordes.ts'))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const fuente = sinComentarios(leer('components/canciones/escritorio/PasoAcordes.tsx')), css = leer('components/canciones/escritorio/paso-acordes.module.css')
const LETRA = 'VERSO 1:\nEl esplendor de un rey\nvestido en majestad\n\nCORO:\nCuán grande es Él\n(instrumental)'
const doc0 = () => E.docVacio(LETRA), en = (d, frag, k = 0) => d.texto.indexOf(frag) + k

correr(async () => {
  await prueba('leer lo que se escribe: «Am» y «D/F#» se traducen a grados del tono; «♯» y «♭» valen; vacío, texto raro y falta de tono NO pasan', () => {
    const am = V.leerAcordeEscrito('Am', 'G'); assert.ok(am.ok); assert.deepEqual(am.acorde, { g: 2, cal: 'm' })
    const d = V.leerAcordeEscrito(' D/F♯ ', 'G'); assert.ok(d.ok); assert.equal(A.aLetra(d.acorde, 'G'), 'D/F#')
    assert.ok(V.leerAcordeEscrito('B♭', 'F').ok); assert.ok(V.leerAcordeEscrito('Gsus4', 'G').ok)
    assert.deepEqual(V.leerAcordeEscrito('', 'G'), { ok: false, motivo: 'vacio' }); assert.deepEqual(V.leerAcordeEscrito('   ', 'G'), { ok: false, motivo: 'vacio' })
    for (const raro of ['hola', 'x2', 'N.C.', 'Amen', '??']) assert.deepEqual(V.leerAcordeEscrito(raro, 'G'), { ok: false, motivo: 'ilegible' }, raro)
    assert.deepEqual(V.leerAcordeEscrito('Am', ''), { ok: false, motivo: 'sinTono' }); assert.deepEqual(V.leerAcordeEscrito('Am', 'H#'), { ok: false, motivo: 'sinTono' }) })
  await prueba('la lista del tono: los 7 acordes de la escala, con el del propio tono como principal; sin tono válido, vacía', () => {
    const g = V.acordesDelTono('G'); assert.deepEqual(g.map(x => x.letra), ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim']); assert.deepEqual(g.filter(x => x.principal).map(x => x.letra), ['G'])
    assert.deepEqual(V.acordesDelTono('Em').filter(x => x.principal).map(x => x.letra), ['Em']); assert.deepEqual(V.acordesDelTono(''), []) })
  await prueba('la vista: una celda por carácter de cada línea de letra (más una al final); sin encabezados, sin «(instrumental)»; clicable solo sobre una letra o un acorde ya puesto', () => {
    const v = V.vistaDeAcordes(doc0()); assert.equal(v.secciones.length, 2); assert.equal(v.conLetra, true)
    assert.deepEqual(v.secciones[0].lineas.map(l => l.texto), ['El esplendor de un rey', 'vestido en majestad']); assert.deepEqual(v.secciones[1].lineas.map(l => l.texto), ['Cuán grande es Él'])
    assert.equal(v.secciones[1].instrumentales.length, 1, '«(instrumental)» no lleva franja')
    const l = v.secciones[0].lineas[0]; assert.equal(l.celdas.length, l.texto.length + 1); assert.equal(l.celdas[4].ch, 's'); assert.equal(l.celdas[4].at, l.ini + 4)
    assert.equal(l.celdas[4].clicable, true); assert.equal(l.celdas[3].clicable, true); assert.equal(l.celdas[l.texto.indexOf(' ')].clicable, false, 'un espacio no se pulsa'); assert.equal(l.celdas[l.texto.length].clicable, false, 'el final solo si ya hay un acorde')
    const d = E.ponerAcorde(doc0(), l.fin, { g: 1, cal: '' }); const f = V.vistaDeAcordes(d).secciones[0].lineas[0]; assert.equal(f.celdas[f.texto.length].clicable, true, 'un acorde al final se ve y se puede cambiar') })
  await prueba('una canción sin letra no tiene vista; los compases (interludios) se cuentan y no se tocan', () => {
    assert.equal(V.vistaDeAcordes(E.docVacio('')).conLetra, false); assert.equal(V.vistaDeAcordes(E.docVacio('VERSO 1:\n(instrumental)')).conLetra, false)
    const d = { ...doc0(), interludios: [{ at: 3, items: [{ texto: '|' }] }] }; assert.equal(V.vistaDeAcordes(d).interludios, 1) })
  await prueba('tramoDe: la palabra completa que contiene el lugar (hasta su última letra); null sobre un espacio, un encabezado o un pasaje instrumental', () => {
    const d = doc0(), i = en(d, 'esplendor', 3), t = V.tramoDe(d, i); assert.equal(t.palabra, 'esplendor'); assert.equal(d.texto.slice(t.desde, t.hasta), 'esplendor')
    assert.equal(V.tramoDe(d, en(d, ' esplendor')), null, 'un espacio'); assert.equal(V.tramoDe(d, 2), null, 'el encabezado'); assert.equal(V.tramoDe(d, en(d, '(instrumental)', 2)), null, 'instrumental')
    assert.deepEqual(V.iniciosEnLinea(d, en(d, 'vestido')).map(x => d.texto.slice(x, x + 4)), ['vest', 'en m', 'maje']) })
  await prueba('poner un acorde cambia SOLO los acordes: el texto es idéntico, se guarda en la letra exacta y vuelve por la ida y vuelta; sobre un encabezado o una línea vacía no se puede', () => {
    let d = E.docVacio(LETRA.replace('\n(instrumental)', '')); const t0 = d.texto   // sin «(instrumental)» dentro de la sección con letra: ese caso no vuelve de lo guardado (lo avisa el editor, «acordes antiguos»)
    for (const [frag, k, acorde] of [['esplendor', 0, 'G'], ['esplendor', 5, 'D'], ['vestido', 0, 'Em'], ['grande', 2, 'Am']]) { const r = V.leerAcordeEscrito(acorde, 'G'); d = E.ponerAcorde(d, en(d, frag, k), r.acorde); assert.ok(d, frag) }
    assert.equal(d.texto, t0, 'el texto no cambia'); assert.equal(d.anclas.length, 4)
    const secs = X.seccionesParaGuardar(d, {}); const { doc: vuelta, conAcordes } = X.documentoDeCarga({ letra: d.texto, secciones: secs.map(s => s.lineas) })
    assert.ok(conAcordes); assert.deepEqual(vuelta.anclas, d.anclas, 'ida y vuelta idéntica')
    assert.equal(E.ponerAcorde(d, 3, { g: 1, cal: '' }), null, 'sobre el encabezado'); assert.equal(E.ponerAcorde(d, en(d, '\n\nCORO') + 1, { g: 1, cal: '' }), null, 'sobre la línea vacía')
    assert.equal(E.ponerAcorde(doc0(), en(doc0(), '(instrumental)', 2), { g: 1, cal: '' }), null, 'sobre «(instrumental)»')
    const cambiado = E.ponerAcorde(d, en(d, 'esplendor', 0), { g: 4, cal: '' }); assert.equal(cambiado.anclas.length, 4, 'cambiar uno no agrega otro'); assert.equal(A.aLetra(cambiado.anclas.find(a => a.at === en(d, 'esplendor', 0)).acorde, 'G'), 'C') })
  await prueba('cada acorde puesto es un paso del historial (se deshace de a uno) y los de antes siguen donde estaban al editar la letra', () => {
    let h = E.nuevoHistorial(doc0()); const a1 = E.ponerAcorde(h.presente, en(h.presente, 'esplendor'), { g: 1, cal: '' }); h = E.registrar(h, a1)
    const a2 = E.ponerAcorde(h.presente, en(h.presente, 'vestido'), { g: 5, cal: '' }); h = E.registrar(h, a2)
    assert.equal(h.presente.anclas.length, 2); h = E.deshacer(h); assert.equal(h.presente.anclas.length, 1, 'Deshacer quita solo el último'); h = E.rehacer(h); assert.equal(h.presente.anclas.length, 2)
    const d2 = E.cambiarTexto(h.presente, 'INTRO:\nuno\n\n' + h.presente.texto).doc; assert.equal(d2.anclas.length, 2); assert.ok(d2.anclas.every(a => /^(esplendor|vestido)/.test(d2.texto.slice(a.at))), 'siguen sobre su palabra') })

  await prueba('PasoAcordes: no guarda ni habla con el servidor (sin fetch, sin almacenamiento) y solo cambia el documento por ponerAcorde', () => {
    assert.ok(!/fetch\(|localStorage|sessionStorage|supabase/.test(fuente)); assert.ok(/ponerAcorde\(doc, caja, a\)/.test(fuente)); assert.ok(!/anclas:\s*\[/.test(fuente.replace(/doc\.anclas/g, '')), 'no arma anclas a mano') })
  await prueba('la caja: Enter pone, Esc cierra (sin soltar el evento al editor), Tab pone y pasa a la palabra siguiente; un texto que no se lee se marca con «?» y NO se puede poner', () => {
    assert.ok(/e\.key === 'Escape'[^}]*stopPropagation/.test(fuente)); assert.ok(/e\.key === 'Enter'[^}]*ponerEscrito/.test(fuente)); assert.ok(/e\.key === 'Tab' && !e\.shiftKey/.test(fuente) && fuente.includes('siguientePalabra('))
    assert.ok(fuente.includes('if (ilegible) { e.preventDefault(); return }'), 'Tab no suelta un texto raro'); assert.ok(/disabled=\{!lectura\.ok\}/.test(fuente), 'el botón «Poner» se apaga con texto que no se lee'); assert.ok(/interrogante/.test(fuente) && /role="alert"/.test(fuente) && /aria-invalid=\{ilegible\}/.test(fuente))
    assert.ok(/if \(!tonoN\) \{ onElegirTono\(\); return \}/.test(fuente), 'sin tono no se abre la caja: se lleva a elegirlo') })
  await prueba('accesibilidad: cada celda es un botón con nombre (la palabra), la caja es un diálogo con etiqueta y foco, y el aviso de «acorde puesto» se anuncia', () => {
    assert.ok(/aria-label=\{c\.acorde \? T\.celdaCambiar/.test(fuente) && /role="dialog" aria-label=/.test(fuente) && /aria-live="polite"/.test(fuente) && /entrada\.current\?\.focus\(\)/.test(fuente)); assert.ok(/setTimeout\(\(\) => celda\(at\)\?\.focus\(\), 0\)/.test(fuente), 'al cerrar, el foco vuelve a la letra') })
  await prueba('CSS del paso 2: todo dentro de @media (min-width:769px); sin colores sueltos ni opacity para apagar (solo el «+» que aparece al pasar el ratón); con reduced-motion; el texto de ejemplo y las fichas apagadas con colores del sistema', () => {
    assert.ok(css.replace(/\/\*[\s\S]*?\*\//g, '').trim().startsWith('@media (min-width:769px){')); const c = css.replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(c) && !/rgb\(|hsl\(/.test(c)); assert.ok(!/opacity\s*:\s*0?\.\d/.test(c) && (c.match(/opacity/g) || []).length === 3, 'opacity solo en el «+»: 0, su transición y 1'); assert.ok(css.includes('prefers-reduced-motion'))
    assert.ok(/\.ficha:disabled\{[^}]*color:var\(--anc-ink-2\)/.test(css) && /\.entrada::placeholder\{ color:var\(--anc-ink-2\)/.test(css))
    assert.ok(![...c.matchAll(/(\d+(?:\.\d+)?)px/g)].some(m => Number(m[1]) > 2 && !/^(769|1100)$/.test(m[1])), 'tamaños en rem') })
  await prueba('el editor conecta el paso 2: ya no muestra «llega en la próxima entrega» y le pasa el documento, el tono y las filas', () => {
    const e = sinComentarios(leer('components/canciones/escritorio/EditorCancionEscritorio.tsx')); assert.ok(!e.includes('paso2Pronto')); assert.ok(/<PasoAcordes doc=\{doc\} tono=\{tono\} filas=\{filas\} onCambiar=\{d => poner\(d\)\}/.test(e)) })
})
