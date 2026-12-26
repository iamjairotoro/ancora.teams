// Etapa 6 de canciones en el teléfono: las pantallas de las partes (la hoja de un lugar, «Nombre de la parte», «Agregar a la estructura», las repeticiones y la tira). La lógica está en orden-partes.test.js. DATOS INVENTADOS; sin red.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx'), b]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup: R } = require(path.join(RAIZ, 'node_modules/react-dom/server')), h = React.createElement
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), C = f => require(path.join(RAIZ, 'components/canciones', f)), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), O = require(path.join(RAIZ, 'lib/ordenPartes.ts'))
const Menu = C('nueva/MenuParte.tsx').default, Nombre = C('nueva/HojaNombreParte.tsx').default, Sel = C('nueva/SelectorParte.tsx'), Acordes = C('ModoAcordes.tsx').default, Tira = C('lectura/TiraPartes.tsx').default
const nada = () => {}, cuantos = (t, x) => t.split(x).length - 1, boton = (m, t) => m.split('<button').slice(1).map(x => x.split('</button>')[0] + '<').find(x => x.includes(`>${t}<`) || x.includes(`aria-label="${t}"`)), apagado = (m, t) => /disabled=""/.test(boton(m, t).split('>')[0])
const menu = (o = {}) => R(h(Menu, { parte: { abrev: 'C', clave: 'c', nombre: 'Coro', repeat: 1 }, lugar: 2, total: 5, veces: 2, puedeAgregar: true, puedeSubir: true, puedeBajar: true, onNombre: nada, onMover: nada, onRepetir: nada, onDuplicar: nada, onQuitar: nada, onCerrar: nada, ...o }))
const TEXTO = 'VERSO 1:\nluz de prueba\n\nCORO:\nuna línea\n\nVERSO 2:\nsol de prueba', doc0 = () => { let d = E.docVacio(TEXTO); for (const [x, g] of [['luz', 1], ['una', 4]]) d = E.ponerAcorde(d, TEXTO.indexOf(x), { g, cal: '' }); return d }
const acordes = doc => R(h(Acordes, { doc, tono: 'G', onCambio: nada, onParte: nada, onIr: nada, onMostrar: nada }))

correr(async () => {
  await prueba('la hoja de un lugar: nombre, «Lugar 2 de 5 · aparece 2 veces», y las seis acciones; cada una se apaga sola cuando no se puede', () => {
    const m = menu(); assert.ok(/role="dialog" aria-modal="true" aria-label="Parte Coro"/.test(m) && m.includes('Lugar 2 de 5 · aparece 2 veces') && m.includes('data-parte="c"'))
    for (const t of ['Cambiar nombre o número', 'Subir', 'Bajar', 'Repetir aquí', 'Duplicar', 'Quitar', 'Cerrar']) assert.equal(apagado(m, t), false, t)
    assert.equal(apagado(menu({ puedeSubir: false }), 'Subir'), true); assert.equal(apagado(menu({ puedeSubir: false }), 'Bajar'), false); assert.equal(apagado(menu({ puedeBajar: false }), 'Bajar'), true)
    const l = menu({ puedeAgregar: false }); assert.ok(apagado(l, 'Repetir aquí') && apagado(l, 'Duplicar') && !apagado(l, 'Quitar'))
    assert.ok(menu({ parte: { abrev: 'C', clave: 'c', nombre: 'Coro', repeat: 1, repetida: true } }).includes('Sale solo este lugar; la letra se queda')); assert.ok(m.includes('Te preguntamos qué hacer con sus repeticiones')); assert.ok(menu({ veces: 1 }).includes('Se va con su letra y sus acordes') && menu({ veces: 1 }).includes('aparece 1 vez<')) })

  await prueba('ninguna hoja usa `data-hoja` a secas: la app lo reserva para las que entran con usePresencia y la dejaría fuera de la pantalla', () => {
    for (const f of ['nueva/MenuParte.tsx', 'nueva/HojaNombreParte.tsx', 'nueva/SelectorParte.tsx']) assert.ok(!/data-hoja[=\s]/.test(leer('components/canciones/' + f)), f) })

  await prueba('«Nombre de la parte»: los diez tipos con su color, el número y cómo se llamará; avisa si ya existe y «Listo» se apaga', () => {
    const d = doc0(), m = R(h(Nombre, { doc: d, parte: 1, veces: 2, onListo: nada, onCerrar: nada })); for (const t of ['Intro', 'Verso', 'Pre-coro', 'Coro', 'Puente', 'Transición', 'Interludio', 'Instrumental', 'Tag', 'Final']) assert.ok(m.includes(`>${t}</span>`), t)
    assert.ok(m.includes('data-parte="tr"') && /aria-pressed="true"[^>]*><span[^>]*data-parte="c"/.test(m) && m.includes('Se llamará «Coro». Cambia en sus 2 lugares.') && !apagado(m, 'Listo') && !m.includes('Numerar todos los versos'))
    const dos = E.docVacio('VERSO 1:\na\n\nVERSO 1:\nb'), x = R(h(Nombre, { doc: dos, parte: 1, veces: 1, onListo: nada, onRenumerar: nada, onCerrar: nada })); assert.ok(x.includes('Ya hay otra parte que se llama «Verso 1». Elige otro número.') && apagado(x, 'Listo') && x.includes('Numerar todos los versos en orden')) })

  await prueba('«Agregar a la estructura» dice dónde queda y ofrece volver a usar las que ya existen', () => {
    const m = R(h(Sel.HojaAgregarParte, { doc: doc0(), reusables: [{ clave: 'CORO#0', abrev: 'C', color: 'c', etiqueta: 'Coro' }], tras: 'Verso 1', onReusar: nada, onElegir: nada, onCerrar: nada }))
    assert.ok(m.includes('Queda justo después de Verso 1.') && m.indexOf('Volver a usar una parte') < m.indexOf('Parte nueva') && m.includes('>Verso 3</span>') && m.includes('>Transición</span>') && !m.includes('disabled')); assert.equal(cuantos(m, '<button'), 1 + 1 + 10) })

  await prueba('modo Acordes: las partes salen en el orden del músico; una repetición se ve entera, dice que es la misma letra y no se edita; el original avisa de sus lugares', () => {
    const m = acordes(O.conOrden(doc0(), [0, 1, 2, 1])), s = m.split('<section').slice(1); assert.equal(s.length, 4); assert.deepEqual(s.map(x => (x.match(/data-lugar="(\d)"/) || [])[1]), ['0', '1', '2', '3']); assert.deepEqual(s.map(x => /data-repeticion/.test(x.split('>')[0])), [false, false, false, true])
    const r = s[3].split('</section>')[0]; assert.ok(r.includes('Se repite: es la misma letra') && r.includes('Editar en Coro') && r.replace(/<[^>]+>/g, '').includes('una línea') && r.includes('>C</span>'), 'letra y acorde'); assert.ok(!/<textarea|data-linea|role="button"/.test(r)); assert.equal(cuantos(r, '<button'), 2, 'su nombre y «Editar en…»')
    assert.ok(s[1].includes('sus 2 lugares') && !s[0].includes('lugares')) })

  await prueba('una parte que el músico no ve sale al final, con el aviso y el botón para agregarla', () => {
    const s = acordes(O.conOrden(doc0(), [0, 1])).split('<section').slice(1); assert.equal(s.length, 3); assert.ok(s[2].includes('El músico no ve esta parte.') && s[2].includes('Agregarla al final') && !/data-lugar/.test(s[2].split('>')[0])); assert.ok(!s[1].includes('no ve')) })

  await prueba('«Copiar los acordes de Verso 1» solo en el verso con letra y sin acordes', () => {
    const s = acordes(doc0()).split('<section').slice(1); assert.ok(s[2].includes('Copiar los acordes de Verso 1')); assert.ok(!s[0].includes('Copiar los') && !s[1].includes('Copiar los')) })

  await prueba('la tira: un círculo por lugar, borde punteado en la repetición y «Coro, lugar 4 de 5» para el lector de pantalla; la lectura no cambia', () => {
    const m = R(h(Tira, { partes: [{ abrev: 'C', clave: 'c', nombre: 'Coro', repeat: 1, etiqueta: 'Coro, lugar 1 de 2' }, { abrev: 'C', clave: 'c', nombre: 'Coro', repeat: 1, repetida: true, etiqueta: 'Coro, lugar 2 de 2' }], activa: 1, onIr: nada })); assert.equal(cuantos(m, 'data-repetida="true"'), 1); assert.ok(m.includes('aria-label="Coro, lugar 2 de 2"'))
    assert.match(leer('components/canciones/lectura/lectura-partes.module.css'), /\.circ\[data-repetida="true"\]\{ border-style:dashed; \}/); assert.ok(R(h(Tira, { partes: [{ abrev: 'C', clave: 'c', nombre: 'Coro', repeat: 3 }], activa: 0, onIr: nada })).includes('aria-label="Coro, 3 veces"')) })

  await prueba('el editor: un solo camino para las acciones (un paso de Deshacer cada una), pregunta antes de quitar la original y no agrega peticiones', () => {
    const f = leer('components/canciones/EditorCancionMovil.tsx'); assert.match(f, /letra\.cerrar\(\); setHist\(h => registrar\(h, m\.doc\)\)/); assert.match(f, /if \(partesTira\[i\]\.repetida\) aplicar\(quitarLugar\(doc, i\)/); assert.match(f, /setDialogo\(n > 1 \? \{ tipo: 'repetida', lugar: i, k, n \} : \{ tipo: 'eliminar', k, nombre: nombreVisto\(k\) \}\)/)
    assert.equal((f.match(/fetch\(/g) || []).length, 2); assert.match(f, /heredarOrden\(crudo\.doc, doc0\)/, 'un borrador de antes no borra el orden propio'); assert.equal((f.match(/<TiraPartes/g) || []).length, 1)
    const css = leer('components/canciones/partes-editor.module.css'); assert.ok(/\.rep\{[^}]*1px dashed/.test(css) && /\.fuera button\{[^}]*min-height:44px/.test(css) && !/#[0-9a-f]{3,6}/i.test(css)) })
  await prueba('con el teléfono girado la tira se oculta: sin eso no se ve ninguna línea de letra', () => { const c = require('fs').readFileSync(require('path').join(__dirname, '../../components/canciones/editor-cancion-movil.module.css'), 'utf8'); assert.match(c, /@media \(orientation:landscape\) and \(max-height:480px\)\{ \.raiz \.tiraEditor\{ display:none; \} \}/) })
  await prueba('un interludio o instrumental puesto desde la barra de Letra queda como la parte activa: la siguiente va detrás de él', () => { const c = require('fs').readFileSync(require('path').join(__dirname, '../../components/canciones/EditorCancionMovil.tsx'), 'utf8'); assert.match(c, /if \(tipo === 'interludio' \|\| tipo === 'instrumental'\) partePuesta\.current = caret/); assert.match(c, /p !== null \? lugares\.indexOf\(parteDeCaret\(doc\.texto, p\)\) : irTras\.current/) })
  terminar()
})
