// Flujo de fecha «Seleccionar equipo» / «Bloquear fecha» (teléfono, Home) — PASO 1: lógica pura, textos, tarjeta de estado dibujada, y que NADA escriba en la base ni cambie el escritorio. Sin base de datos.
// Correr: `node tests/portal/fecha-flujo-paso1.test.js`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const L = require(resolver(path.join(RAIZ, 'lib/portal/fechaFlujo')))
const T = require(resolver(path.join(RAIZ, 'lib/textos/bloqueoFecha'))).TEXTOS_FECHA
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const eq = (...n) => n.map((name, i) => ({ id: 'e' + i, name, color: null }))

correr(async () => {
  await prueba('qué botones se ofrecen: «Seleccionar equipo» solo con 2 o más equipos activos; con 1 o 0, solo «Bloquear fecha»', async () => {
    assert.equal(L.ofreceSeleccionar(eq()), false); assert.equal(L.ofreceSeleccionar(eq('A')), false); assert.equal(L.ofreceSeleccionar(eq('A', 'B')), true) })
  await prueba('confirmar: al menos uno y no todos (servir en todos no bloquea nada)', async () => {
    assert.equal(L.puedeConfirmar(3, 0), false); assert.equal(L.puedeConfirmar(3, 1), true); assert.equal(L.puedeConfirmar(3, 2), true); assert.equal(L.puedeConfirmar(3, 3), false) })
  await prueba('motivo válido: algo escrito de verdad (espacios y caracteres de ancho cero no cuentan), hasta 500', async () => {
    for (const m of ['', '   ', '​‍', '﻿ ⁠']) assert.equal(L.motivoValido(m), false, JSON.stringify(m))
    assert.equal(L.motivoValido('Viaje'), true); assert.equal(L.motivoValido(' x '), true)
    assert.equal(L.motivoValido('a'.repeat(500)), true); assert.equal(L.motivoValido('a'.repeat(501)), false) })
  await prueba('textos: «Sirves en A y B», «A, B y C», neutro si el equipo ya no está activo, tercera persona para los líderes', async () => {
    assert.equal(L.textoSirves(['Producción']), 'Sirves en Producción'); assert.equal(L.textoSirves(['Producción', 'Montaje']), 'Sirves en Producción y Montaje')
    assert.equal(L.unirNombres(['A', 'B', 'C']), 'A, B y C'); assert.equal(L.textoSirves([]), 'Sirves en otro equipo'); assert.equal(L.textoSirveTercera([]), 'Sirve en otro equipo'); assert.equal(L.textoSirveTercera(['Producción']), 'Sirve en Producción') })
  await prueba('conflicto con una asignación existente: avisa («Ya estás en Alabanza ese día.»), sin repetir; vacío si no hay; nunca impide ni quita (la función solo devuelve texto)', async () => {
    assert.equal(L.avisoConflicto(['Alabanza']), 'Ya estás en Alabanza ese día.'); assert.equal(L.avisoConflicto(['Alabanza', 'Alabanza', 'Montaje']), 'Ya estás en Alabanza y Montaje ese día.'); assert.equal(L.avisoConflicto([]), '') })
  await prueba('el interruptor está apagado por defecto y solo «1» lo enciende', async () => {
    assert.equal(L.flujoFechaActivo(() => null), false); assert.equal(L.flujoFechaActivo(() => '0'), false); assert.equal(L.flujoFechaActivo(() => 'true'), false); assert.equal(L.flujoFechaActivo(k => (k === 'ancora.flujoFecha' ? '1' : null)), true) })
  await prueba('textos del mockup tal cual', async () => {
    assert.equal(T.seleccionar, 'Seleccionar equipo'); assert.equal(T.bloquear, 'Bloquear fecha'); assert.equal(T.pregunta, '¿Cómo quedas ese día?')
    assert.equal(T.equiposTitulo('domingo 13'), '¿En qué equipo sirves el domingo 13?'); assert.equal(T.servirasEn(['Producción']), 'Servirás en Producción'); assert.equal(T.confirmarCon(['Producción']), 'Confirmar: Producción')
    assert.equal(T.guardadoVen(['Alabanza', 'Montaje'], 'Sirve en Producción'), 'Alabanza y Montaje ven: «Sirve en Producción».'); assert.equal(T.lideresVen(['Alabanza', 'Producción', 'Montaje']), 'Tus líderes de Alabanza, Producción y Montaje lo ven.')
    assert.equal(T.motivoEtiqueta, 'Motivo (obligatorio)'); assert.equal(T.motivoAyuda, 'Escribe un motivo para poder bloquear.') })
  await prueba('la tarjeta dibujada: «Sirves en Producción y Montaje» con Quitar / Cambiar equipo; «Fecha bloqueada» con motivo y Quitar bloqueo / Editar motivo; libre = nada', async () => {
    const { TarjetaFecha } = require(path.join(RAIZ, 'components/home/HojaFecha.tsx')), eqs = eq('Alabanza', 'Producción', 'Montaje')
    const d = estado => renderToStaticMarkup(React.createElement(TarjetaFecha, { estado, equipos: eqs, onQuitar() {}, onCambiar() {} }))
    const s = d({ tipo: 'sirve', equipoIds: ['e1', 'e2'] }); assert.ok(s.includes('Sirves en Producción y Montaje') && s.includes('Alabanza ven: «Sirve en Producción y Montaje».') && s.includes('Quitar') && s.includes('Cambiar equipo'))
    const b = d({ tipo: 'bloqueada', motivo: 'Viaje familiar' }); assert.ok(b.includes('Fecha bloqueada') && b.includes('Motivo: Viaje familiar') && b.includes('Tus líderes de Alabanza, Producción y Montaje lo ven.') && b.includes('Quitar bloqueo') && b.includes('Editar motivo'))
    assert.equal(d({ tipo: 'libre' }), '') })
  await prueba('PASO 1 no escribe: ni la hoja ni el CSS tocan la red, la base ni el almacenamiento; el panel los monta solo con el interruptor, en memoria y sin llamar a /api/portal/bloqueos desde el flujo nuevo', async () => {
    const hoja = sinCom(leer('components/home/HojaFecha.tsx')), logica = sinCom(leer('lib/portal/fechaFlujo.ts'))
    for (const x of [hoja, logica]) assert.doesNotMatch(x, /fetch\(|portalFetch|supabase|localStorage|sessionStorage|XMLHttpRequest|\/api\//)
    const panel = sinCom(leer('app/portal/_components/inicio/PanelDiaUsuario.tsx')), i = panel.indexOf('{flujo && <>')
    assert.ok(i > 0); const bloqueNuevo = panel.slice(i, panel.indexOf('<HojaBloqueo abierta')); assert.doesNotMatch(bloqueNuevo, /portalFetch|fetch\(|onFilas|onRecargar/)
    assert.match(panel, /flujo \? setHojaF\(true\) : setHoja\(true\)/); assert.match(panel, /useState\(false\), \[simulado, setSimulado\]/) })
  await prueba('solo teléfono y sin colores sueltos: el CSS vive dentro de @media (max-width:768px), con tokens, sin opacidad ni colores fijos ni animaciones propias; filas y botones de 44 px', async () => {
    const css = sinCom(leer('components/home/fecha-flujo.module.css')); assert.equal(css.trim().indexOf('@media (max-width:768px)'), 0, 'todo dentro del @media de teléfono')
    assert.doesNotMatch(css, /opacity|rgba?\(|#[0-9a-fA-F]{3,8}\b|animation|transition|@keyframes/); assert.match(css, /\.fila\{[^}]*min-height:max\(44px, 2\.75rem\)/); assert.match(css, /\.opcion\{[^}]*min-height:max\(44px, 2\.75rem\)/)
    assert.match(css, /\.caja\{[^}]*border:1\.5px solid var\(--anc-borde-control\)/); assert.doesNotMatch(css.replace(/\.punto\{[^}]*\}/, ''), /--anc-team-a/, 'el color del equipo solo en su punto') })
  await prueba('la ventana centrada: el botón apagado es opcional y no cambia a quien no lo usa; HojaBloqueo (el flujo de hoy) queda intacta', async () => {
    const v = leer('components/ventanas/VentanaCentrada.tsx'); assert.match(v, /desactivado\?: boolean/); assert.match(v, /disabled=\{\(controlada && ocupado\) \|\| !!b\.desactivado\}/)
    assert.match(leer('components/home/HojaBloqueo.tsx'), /T\.hojaBloqueoTitulo\(tituloDelDia\(props\.fecha\)\.toLowerCase\(\)\)/) })
  terminar()
})
