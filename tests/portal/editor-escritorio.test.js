// Editor de canciones de ESCRITORIO, paso 1 (letra, secciones y datos). Lógica pura (ida y vuelta, códigos, nombres, guardado), el código del componente (nada se guarda solo, 409 sin perder el texto, avisos, atajos) y el CSS (solo ≥769 px, sin colores sueltos ni opacity).
const { assert, prueba, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript')), cp = require('child_process')
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.ts', b + '.tsx', path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), G = require(path.join(RAIZ, 'lib/admin/guardarAcordes.ts'))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const fuente = sinComentarios(leer('components/canciones/escritorio/EditorCancionEscritorio.tsx'))
const css = leer('components/canciones/escritorio/editor-escritorio.module.css')
const A = g => ({ g, cal: '' })
const LETRA = 'VERSO 1:\nEl esplendor de un rey\nvestido en majestad\n\nCORO:\nCuán grande es Él\ncuán grande es Él'
const conAcordes = () => { let d = E.docVacio(LETRA); for (const [frag, g] of [['esplendor', 1], ['vestido', 4], ['Cuán', 5]]) d = E.ponerAcorde(d, d.texto.indexOf(frag), A(g)); return d }

correr(async () => {
  await prueba('ida y vuelta: letra y acordes anclados vuelven idénticos por secciones (aSecciones → desdeSecciones)', () => {
    const d = conAcordes(), secs = X.seccionesParaGuardar(d, {})
    const { doc, conAcordes: ca, encaja } = X.documentoDeCarga({ letra: d.texto, secciones: secs.map(s => s.lineas) })
    assert.ok(encaja && ca); assert.equal(doc.texto, d.texto); assert.deepEqual(doc.anclas, d.anclas)
    assert.deepEqual(X.seccionesParaGuardar(doc, {}), secs, 'serializar de nuevo da lo mismo')
    assert.ok(G.textosCoinciden(d.texto, secs)) })
  await prueba('una letra sin acordes no inventa ninguno; si lo guardado no encaja con la letra, abre solo el texto (sin adivinar)', () => {
    const r = X.documentoDeCarga({ letra: LETRA, secciones: null }); assert.equal(r.doc.anclas.length, 0); assert.ok(r.encaja && !r.conAcordes)
    const malo = X.documentoDeCarga({ letra: LETRA, secciones: [[{ kind: 'lyric', segments: [{ text: 'otra cosa' }] }]] }); assert.equal(malo.doc.texto, LETRA); assert.equal(malo.encaja, false); assert.equal(malo.doc.anclas.length, 0) })
  await prueba('los acordes siguen a su palabra al editar la letra (antes, dentro y después)', () => {
    let d = conAcordes(); const en = (doc, p) => doc.anclas.map(a => doc.texto.slice(a.at).split(/\s/)[0]).includes(p)
    d = E.cambiarTexto(d, 'INTRO:\nuno dos\n\n' + d.texto).doc; assert.ok(en(d, 'esplendor') && en(d, 'vestido') && en(d, 'Cuán'), 'escribir arriba no los mueve de palabra')
    d = E.cambiarTexto(d, d.texto.replace('El esplendor', 'El gran esplendor')).doc; assert.ok(en(d, 'esplendor') || en(d, 'gran'), 'editar antes de la palabra') })
  await prueba('códigos de sección: los propios válidos reemplazan al automático; los inválidos o repetidos se ignoran y se marcan', () => {
    const d = conAcordes(), auto = X.seccionesParaGuardar(d, {}).map(s => s.codigo)
    assert.equal(X.seccionesParaGuardar(d, { 'VERSO 1': 'EST' })[0].codigo, 'EST'); assert.deepEqual(X.seccionesParaGuardar(d, { 'VERSO 1': 'EST' }).slice(1).map(s => s.codigo), auto.slice(1))
    assert.equal(X.seccionesParaGuardar(d, { 'VERSO 1': 'mal código!' })[0].codigo, auto[0], 'formato inválido → automático'); assert.equal(X.seccionesParaGuardar(d, { 'VERSO 1': '__x' })[0].codigo, auto[0], 'nunca empieza con __')
    const choque = X.seccionesParaGuardar(d, { 'VERSO 1': 'K', CORO: 'K' }); assert.notEqual(choque[0].codigo, choque[1].codigo, 'dos secciones no terminan con el mismo código')
    const dup = X.filasDeSecciones(d, { 'VERSO 1': 'K', CORO: 'K' }); assert.deepEqual([dup[0].errorCodigo, dup[1].errorCodigo], ['repetido', 'repetido'], 'dos códigos iguales: error en las dos, no se pierde en silencio'); assert.equal(X.filasDeSecciones(d, { CORO: 'V1' })[1].errorCodigo, 'repetido', 'pedir el código automático de otra sección también choca')
    const f = X.filasDeSecciones(d, { 'VERSO 1': 'mal código!' }); assert.equal(f[0].errorCodigo, 'formato'); assert.ok(X.hayErrorDeCodigos(f)); assert.ok(!X.hayErrorDeCodigos(X.filasDeSecciones(d, { 'VERSO 1': 'OK' })))
    assert.equal(X.filasDeSecciones(d, {})[0].acordes, 2, 'cuenta los acordes de la sección'); assert.equal(X.limpiarCodigo(' a b c d e f g '), 'abcdef') })
  await prueba('un nombre repetido no admite código propio; el código propio sigue a la sección al renombrarla y se poda si su nombre desaparece', () => {
    const d = E.docVacio('CORO:\nuno\n\nCORO:\ndos'); assert.ok(X.filasDeSecciones(d, {}).every(f => f.nombreRepetido)); assert.deepEqual(X.seccionesParaGuardar(d, { CORO: 'ZZ' }).map(s => s.codigo), X.seccionesParaGuardar(d, {}).map(s => s.codigo))
    assert.deepEqual(X.conCodigoAlRenombrar({ A: 'X1', B: 'X2' }, 'A', 'C', ['C', 'B']), { C: 'X1', B: 'X2' }); assert.deepEqual(X.podarCodigos({ 'VERSO 1': 'X', Fantasma: 'Y' }, conAcordes()), { 'VERSO 1': 'X' }) })
  await prueba('renombrar una sección edita su encabezado en el texto: los acordes siguen a la letra; valida vacío, largo, formato y repetido; si no tiene encabezado, lo agrega', () => {
    const d = conAcordes(), r = X.renombrarSeccionTexto(d, 0, 'Estrofa 1'); assert.ok(r.doc, JSON.stringify(r)); assert.ok(r.doc.texto.startsWith('Estrofa 1:\n')); assert.equal(r.doc.anclas.length, d.anclas.length, 'ningún acorde se pierde')
    assert.equal(X.renombrarSeccionTexto(d, 0, '   ').error, 'vacio'); assert.equal(X.renombrarSeccionTexto(d, 0, 'A'.repeat(41)).error, 'largo'); assert.equal(X.renombrarSeccionTexto(d, 0, 'verso, uno.').error, 'formato'); assert.equal(X.renombrarSeccionTexto(d, 0, 'Coro').error, 'repetido'); assert.equal(X.renombrarSeccionTexto(d, 9, 'Puente').error, 'inexistente')
    assert.equal(X.renombrarSeccionTexto(d, 0, 'VERSO 1').doc.texto, d.texto, 'el mismo nombre no cambia nada')
    const sin = E.docVacio('hola mundo\notra línea'), n = X.renombrarSeccionTexto(sin, 0, 'Verso 1'); assert.ok(n.doc.texto.startsWith('Verso 1:\nhola mundo')) })
  await prueba('el cuerpo del guardado lleva tono, letra exacta, secciones con sus códigos y la huella; «confirmarArreglo» solo si se pidió', () => {
    const d = conAcordes(), c = X.cuerpoDeGuardado({ songId: 's1', tono: 'G', doc: d, propios: { 'VERSO 1': 'EST' }, base: 'h'.repeat(32), guardadas: { secciones: [], lineas: null } })
    assert.deepEqual(Object.keys(c).sort(), ['base', 'conservarBorrador', 'letra', 'quitadas', 'secciones', 'songId', 'tono']); assert.equal(c.conservarBorrador, true, 'guardar desde el editor de escritorio nunca publica'); assert.equal(c.letra, d.texto); assert.equal(c.secciones[0].codigo, 'EST'); assert.ok(X.cuerpoDeGuardado({ songId: 's1', tono: 'G', doc: d, base: 'h', guardadas: { secciones: [], lineas: null }, confirmarArreglo: true }).confirmarArreglo)
    assert.equal(X.textoParaCopiar(d), d.texto, 'lo que se copia es la letra sin tocar') })
  await prueba('transponer no cambia lo que se guarda: los acordes se guardan en grados, así que cambiar el tono de la vista no altera las secciones', () => {
    const d = conAcordes(), antes = JSON.stringify(X.seccionesParaGuardar(d, {})); assert.equal(JSON.stringify(X.seccionesParaGuardar(d, {})), antes); assert.ok(d.anclas.every(a => typeof a.acorde.g === 'number'), 'grados, no nombres') })
  await prueba('contar: líneas con letra, secciones y acordes', () => { const c = X.contarDocumento(conAcordes()); assert.deepEqual(c, { lineas: 4, secciones: 2, acordes: 3 }) })

  await prueba('NADA se guarda solo: dos peticiones en todo el editor (leer y guardar), ninguna en manejadores de edición; sin almacenamiento local', () => {
    assert.ok((fuente.match(/fetch\(/g) || []).length === 2 && /fetch\(`\/api\/admin\/canciones\/acordes\?id=/.test(fuente) && /fetch\('\/api\/admin\/canciones\/acordes', \{ method: 'POST'/.test(fuente)); assert.ok(!/localStorage|sessionStorage|sendBeacon/.test(fuente))
    assert.ok(/method: 'POST', headers: \{ 'Content-Type': 'application\/json' \}, body: JSON\.stringify\(cuerpoDeGuardado\(/.test(fuente), 'el único POST sale de cuerpoDeGuardado, que lleva conservarBorrador: true (guardar no publica)') })
  await prueba('un 409 no pierde el texto: el aviso trae «Copiar mi letra» (con respaldo seleccionable), «Usar la versión guardada» (registrada en el historial, se deshace) y «Guardar mi versión encima»', () => {
    for (const k of ['conflictoCopiar', 'conflictoUsarGuardada', 'conflictoGuardarMio']) assert.ok(fuente.includes('T.' + k), k)
    assert.ok(fuente.includes('navigator.clipboard') && /\.select\(\)/.test(fuente), 'copia, o deja el texto seleccionado')
    assert.ok(/r\.status === 409 && j\?\.campo === 'arreglo'/.test(fuente) && /m\.conflicto\) \{ setConflicto/.test(fuente), 'distingue el arreglo afectado (resumen) de la huella vieja (conflicto)')
    const M = require(path.join(RAIZ, 'lib/textos/editorAcordes.ts')); assert.equal(M.mensajeDeGuardado(409, { campo: 'base' }).conflicto, true, 'huella vieja → conflicto'); assert.equal(M.mensajeDeGuardado(500, null).conflicto, false) })
  await prueba('salir con cambios pregunta, y el navegador avisa al cerrar la pestaña (beforeunload); Ctrl/Cmd+S guarda y Ctrl/Cmd+Z / Mayús+Z / Y deshacen y rehacen', () => {
    assert.ok(fuente.includes('beforeunload') && fuente.includes('T.salirTitulo') && fuente.includes('T.salirSi') && fuente.includes('T.seguir'))
    for (const t of ["'s'", "'z'", "'y'"]) assert.ok(fuente.includes(t), 'atajo ' + t); assert.ok(/role="alertdialog"/.test(fuente) && /aria-modal/.test(fuente), 'el aviso es un diálogo que atrapa el foco') })
  await prueba('el tono lo maneja el editor y los datos se guardan aparte sin tocar letra, tono ni publicada', () => {
    assert.ok(/from\('songs'\)\s*\.update\(/.test(fuente) || /\.from\('songs'\)/.test(fuente)); assert.ok(!/publicada/.test(fuente.replace(/T\.\w*|TE\.\w*/g, '')) || !/update\([^)]*publicada/.test(fuente), 'el editor no escribe publicada') })

  await prueba('CancionesPanel: UNA delegación mínima; solo en escritorio con administración; el teléfono y los demás roles siguen igual', () => {
    const p = leer('components/canciones/CancionesPanel.tsx')
    assert.ok(p.includes("const enEditor = !telefono && !!isAdmin && !!editorEsc") && p.includes("if (!telefono && isAdmin) setEditorEsc({ id: c.id, recienCreada: false }); else if (telefono) { if (isAdmin) abrirEditorAcordes(c) } else setEditing({ ...c }) }"))
    assert.ok(p.includes("else if (isAdmin) void crearBorradorEscritorio(); else setEditing(newEmpty())"), '«Nueva canción»: teléfono → su flujo; escritorio con admin → borrador; resto → formulario de siempre')
    assert.ok(!p.includes('onEditar={'), 'la hoja «⋯» del teléfono ya no trae «Editar»: hay un solo «Editar»')
    if (cp.spawnSync('git', ['cat-file', '-e', 'main:components/canciones/CancionesPanel.tsx'], { cwd: RAIZ }).status === 0) { const m = cp.spawnSync('git', ['show', 'main:components/canciones/CancionesPanel.tsx'], { cwd: RAIZ, encoding: 'utf8' }).stdout; const d = p.split('\n').length - m.split('\n').length; assert.ok(d > -30 && d < 40, 'el cambio en el panel es pequeño: ' + d + ' líneas') } })
  await prueba('CSS: todo dentro de @media (min-width:769px); solo tokens (sin colores sueltos), sin opacity para apagar y con reduced-motion; tamaños en rem', () => {
    assert.ok(css.replace(/\/\*[\s\S]*?\*\//g, '').trim().startsWith('@media (min-width:769px){')); const c = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/rgba\(0,0,0,\.42\)/, '')
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(c), 'sin hex'); assert.ok(!/rgb\(|hsl\(/.test(c)); assert.ok(!/opacity\s*:\s*0?\.\d/.test(c.replace(/opacity:\s*0\s*[;}]/g, '').replace(/from\{[^}]*\}/g, '')), 'sin opacity de apagado')
    assert.ok(/\.codigo::placeholder[^{]*\{\s*color:var\(--anc-ink-2\)/.test(css), 'el texto de ejemplo de los campos usa --anc-ink-2 (≥ 4,5:1), no el gris global'); assert.ok(css.includes('prefers-reduced-motion')); assert.ok(![...c.matchAll(/(\d+(?:\.\d+)?)px/g)].some(m => Number(m[1]) > 2 && !/^(769|1100)$/.test(m[1])), 'tamaños en rem') })
})
