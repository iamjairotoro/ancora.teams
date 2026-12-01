// El selector de equipos «Todos / Elegir» compartido por las hojas de bloqueo del teléfono (Inicio, Disponibilidad: día y rango): reglas puras (qué se guarda, ayuda), el componente dibujado de verdad (1, 3 y 6 equipos) y que la hoja del Inicio
// conserve lo suyo (motivo opcional, fichas de motivo, botones anc-bt, pie fijo). Sin base de datos. Correr: `node tests/portal/selector-equipos.test.js`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const L = require(resolver(path.join(RAIZ, 'lib/portal/selectorEquipos')))
const Selector = require(path.join(RAIZ, 'app/portal/_components/selector-equipos/SelectorEquipos.tsx')).default
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const eq = n => Array.from({ length: n }, (_, i) => ({ id: 'e' + i, name: 'Equipo ' + i, color: i % 2 ? 'cobalto' : 'fucsia' }))
const dibujar = (n, modo, marcados) => renderToStaticMarkup(React.createElement(Selector, { equipos: eq(n), modo, onModo() {}, marcados, onAlternar() {}, idEtiqueta: 'x' }))

correr(async () => {
  await prueba('qué se guarda: un solo equipo o todos marcados = null (todos, cubre también uno que se sume después); si no, solo los marcados', async () => {
    const t = eq(3).map(e => e.id)
    assert.equal(L.equiposAGuardar(t, t), null); assert.equal(L.equiposAGuardar(['e0'], ['e0']), null); assert.deepEqual(L.equiposAGuardar(t, ['e0', 'e2']), ['e0', 'e2'])
    assert.equal(L.hayQueElegir(1), false); assert.equal(L.hayQueElegir(2), true)
    assert.equal(L.equiposListos(1, 0), true, 'con un solo equipo no hay nada que marcar'); assert.equal(L.equiposListos(3, 0), false); assert.equal(L.equiposListos(3, 1), true) })
  await prueba('la línea de ayuda: vacía con un solo equipo; «Elige al menos un equipo.»; «Se bloqueará en todos tus equipos.»; «Se bloqueará en N equipos.» (1 = «equipo»)', async () => {
    assert.equal(L.ayudaEquipos(1, 1), ''); assert.equal(L.ayudaEquipos(3, 0), 'Elige al menos un equipo.'); assert.equal(L.ayudaEquipos(3, 3), 'Se bloqueará en todos tus equipos.')
    assert.equal(L.ayudaEquipos(6, 2), 'Se bloqueará en 2 equipos.'); assert.equal(L.ayudaEquipos(6, 1), 'Se bloqueará en 1 equipo.')
    assert.equal(L.listaNombres(['Ana']), 'Ana'); assert.equal(L.listaNombres(['Ana', 'Luis', 'Eva']), 'Ana, Luis y Eva') })
  await prueba('el componente: con 1 equipo, «tu equipo» y sin selector; con 3 y 6, «Todos» = resumen con puntos (máximo 4) y nombres; «Elegir» = una ficha por equipo con aria-pressed', async () => {
    const uno = dibujar(1, 'todos', ['e0']); assert.ok(uno.includes('tu equipo') && !uno.includes('radiogroup') && !uno.includes('Elegir'))
    const tres = dibujar(3, 'todos', ['e0', 'e1', 'e2']); assert.ok(tres.includes('Todos') && tres.includes('Elegir') && tres.includes('Equipo 0, Equipo 1 y Equipo 2') && (tres.match(/<i /g) || []).length === 3)
    const seis = dibujar(6, 'todos', eq(6).map(e => e.id)); assert.equal((seis.match(/<i /g) || []).length, 4, 'a lo sumo 4 puntos')
    const fichas = dibujar(6, 'elegir', ['e1']); assert.equal((fichas.match(/aria-pressed/g) || []).length, 6); assert.equal((fichas.match(/aria-pressed="true"/g) || []).length, 1) })
  await prueba('la hoja del Inicio: selector compartido, motivo SIGUE siendo opcional, fichas de motivo y «Otro motivo (opcional)», botones anc-bt, columna con pie fijo, ayuda sobre los botones; guarda sin teamIds en «Todos»', async () => {
    const h = leer('components/home/HojaBloqueo.tsx'), i = leer('components/home/HojaInferior.tsx'), c = leer('components/home/tira-dias.module.css')
    assert.ok(/<SelectorEquipos equipos=\{equipos\}/.test(h) && /ayudaEquipos\(equipos\.length, sel\.marcados\.length\)/.test(h) && /equiposAGuardar\(sel\.todos, sel\.marcados\)/.test(h))
    assert.ok(!/Escribe el motivo|disabled=\{[^}]*texto|disabled=\{[^}]*chip/.test(h), 'el motivo no es obligatorio'); assert.ok(/MOTIVOS_RAPIDOS\.map/.test(h) && /T\.otroMotivo/.test(h))
    assert.ok(/className="anc-bt anc-bt--s anc-bt--c"/.test(h) && /className="anc-bt anc-bt--p anc-bt--c"/.test(h) && /disabled=\{guardando \|\| !listos\}/.test(h), 'botones con las medidas anc-bt; apagado con «Elige al menos un equipo.»')
    assert.ok(/columna \? `\$\{ui\.hoja\} \$\{ui\.hojaColumna\}`/.test(i)); assert.ok(/onCerrar=\{props\.onCerrar\} columna>/.test(h))
    const m = c.slice(c.indexOf('.hojaColumna')); assert.ok(/@media \(max-width:768px\)\{\s*\.hojaColumna/.test(c) && /\.hojaColumna\{ display:flex; flex-direction:column; overflow:hidden; \}/.test(m) && /\.hojaCuerpo\{ flex:1 1 auto; min-height:0; overflow-y:auto;/.test(m) && /\.hojaPie\{ flex:none;/.test(m), 'cuerpo que se desplaza y pie fijo, solo teléfono')
    assert.ok(/\.campo\{ border:1px solid var\(--anc-borde-control\)/.test(m) && /\.chip\{ box-sizing:border-box; border:1px solid var\(--anc-borde-control\)/.test(m), 'campo y fichas de motivo con el borde de control') })
  await prueba('el aviso de la hoja del Inicio se adapta: un solo equipo en singular, «Todos» → «de tus equipos», «Elegir» → «de los equipos elegidos»', async () => {
    const h = leer('components/home/HojaBloqueo.tsx'), X = require(resolver(path.join(RAIZ, 'lib/textos/tiraDias'))).TEXTOS_TIRA
    assert.ok(/equipos\.length < 2 \? T\.hojaBloqueoAviso : sel\.modo === 'todos' \? T\.hojaBloqueoAvisoTodos : T\.hojaBloqueoAvisoElegidos/.test(h))
    assert.equal(X.hojaBloqueoAvisoTodos, 'Tu motivo lo ven los líderes de tus equipos.'); assert.equal(X.hojaBloqueoAvisoElegidos, 'Tu motivo lo ven los líderes de los equipos elegidos.'); assert.equal(X.hojaBloqueoAviso, 'Tu motivo lo ven los líderes de tu equipo.') })
  terminar()
})
