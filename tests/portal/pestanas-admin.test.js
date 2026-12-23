// Movimiento, punto 7 (solo teléfono): las pestañas de /admin, /home y el líder entran con el fundido del portal (M6), solo al CAMBIAR de pestaña. Monta el componente REAL con un DOM mínimo. Correr: `node tests/portal/pestanas-admin.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const alAtras = []; globalThis.addEventListener = (tipo, f) => { if (tipo === 'popstate') alAtras.push(f) }; globalThis.removeEventListener = () => {}
const { Nodo } = require('./_dom-minimo')
const path = require('path'), fs = require('fs'), Module = require('module'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React, h = React.createElement
Nodo.prototype.removeEventListener = () => {}
const RUTA = path.join(RAIZ, 'components/movil/EntradaPestana.tsx'), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), estilo = () => Object.defineProperty({}, 'setProperty', { value(k, v) { this[k] = v } })
const crear = document.createElement; document.createElement = function (...x) { const n = crear.apply(this, x); n.style = estilo(); return n }
let reloj = 10000; const real = performance.now.bind(performance); Object.defineProperty(performance, 'now', { value: () => reloj, configurable: true })
const nueva = () => { reloj += 10000; delete require.cache[RUTA]; return require(RUTA).default }
const pagina = E => { const caja = new Nodo('div'), raiz = createRoot(caja); return { ve: (clave, x) => act(async () => raiz.render(h(E, { clave }, h('b', null, x ?? clave)))), capa: () => caja.childNodes[0], texto: () => caja.textContent, cerrar: () => act(async () => raiz.unmount()) } }
const entra = p => 'data-entra' in p.capa().attributes, atras = () => alAtras.forEach(f => f())
const O = require(path.join(RAIZ, 'lib/movil/origenNavegacion.ts'))

correr(async () => {
  await prueba('al abrir la app no hay fundido; al cambiar de pestaña sí, y lo anterior ya no está (sin salida que esperar)', async () => {
    const p = pagina(nueva()); await p.ve('setlist'); assert.equal(entra(p), false); reloj += 5000; await p.ve('personas'); assert.equal(entra(p), true); assert.equal(p.texto(), 'personas'); await p.cerrar() })
  await prueba('no se repite cuando los datos se actualizan por detrás: la envoltura es la misma y no vuelve a marcarse', async () => {
    const p = pagina(nueva()); await p.ve('setlist'); reloj += 5000; await p.ve('personas', 'viejo'); const c = p.capa(); reloj += 3000; await p.ve('personas', 'nuevo'); assert.equal(p.capa(), c); assert.equal(p.texto(), 'nuevo'); await p.cerrar() })
  await prueba('dos toques seguidos: gana el último, al instante y con su propio fundido desde el principio', async () => {
    const p = pagina(nueva()); await p.ve('setlist'); reloj += 5000; await p.ve('personas'); reloj += 40; await p.ve('canciones'); assert.equal(p.texto(), 'canciones'); assert.equal(entra(p), true); assert.equal(p.capa().style['--anc-avance'], undefined); await p.cerrar() })
  await prueba('pestaña en otra ruta: la pantalla que llega SIGUE el fundido del título (no lo empieza de nuevo); si llega tarde, entra sin fundido', async () => {
    for (const [ms, esperado] of [[70, '-70ms'], [900, null]]) { const E = nueva(), a = pagina(E); await a.ve('home'); reloj += 5000; await a.ve('setlist', 'título'); reloj += ms; await a.cerrar(); const b = pagina(E); await b.ve('setlist', 'lista')
      assert.equal(entra(b), esperado !== null); if (esperado) assert.equal(b.capa().style['--anc-avance'], esperado); await b.cerrar() } })
  await prueba('con el atrás del sistema no se anima (iOS ya deslizó la pantalla); con un botón de la app, sí', async () => {
    const E = nueva(), a = pagina(E); await a.ve('home'); await a.cerrar(); reloj += 5000; atras(); const b = pagina(E); await b.ve('setlist'); assert.equal(entra(b), false); await b.cerrar()
    reloj += 5000; atras(); O.navegaDesdeBoton(); assert.equal(O.fueGestoDelSistema(), false); reloj += 5000; O.atrasDesdeBoton(); atras(); assert.equal(O.fueGestoDelSistema(), false); atras(); assert.equal(O.fueGestoDelSistema(), true, 'el siguiente atrás ya es del sistema'); reloj += 2000; assert.equal(O.fueGestoDelSistema(), false, 'caduca') })
  await prueba('una sola regla de CSS con el portal; en escritorio la envoltura no existe para el diseño; al terminar se quita la marca', () => {
    const c = leer('app/ancora-movimiento.css').replace(/\/\*[\s\S]*?\*\//g, ''); assert.equal((c.match(/animation:anc-pestana-entra/g) || []).length, 1); assert.equal((c.match(/\.portal-content-wrap > \*, \[data-pestana\]\[data-entra\] \{/g) || []).length, 2)
    assert.ok(/\[data-pestana\] \{ display:contents; \}\s*@media \(max-width:768px\) \{ \[data-pestana\] \{ display:block; \} \}/.test(c)); assert.ok(/onAnimationEnd=\{alTerminar\}/.test(leer('components/movil/EntradaPestana.tsx'))) })
  await prueba('lo usan /admin (Personas y Admins son la misma pantalla: no se vuelve a montar), /home y las tres pantallas del líder', () => {
    assert.ok(leer('app/admin/page.tsx').includes("<EntradaPestana clave={tab==='admins' ? 'personas' : tab}>")); assert.ok(leer('app/home/page.tsx').includes('<EntradaPestana clave={destino}>{saliendo ?'))
    for (const k of ['servicios', 'personas', 'resumen']) assert.ok(leer(`app/home/${k}/page.tsx`).includes(`{listo && <EntradaPestana clave="${k}">`), k) })
  Object.defineProperty(performance, 'now', { value: real, configurable: true })
  terminar()
})
