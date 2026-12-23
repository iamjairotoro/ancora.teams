// Movimiento, punto 8 (solo teléfono): servicio, equipo y herramienta entran desde la derecha y «‹» los saca hacia la derecha; sin animación con el atrás del sistema; el desplazamiento vuelve a su lugar; en reposo no queda nada.
// Monta el componente REAL con un DOM mínimo (el recorrido en navegador real: tests/e2e-menus/deslizar.js). Correr: `node tests/portal/deslizar-pantallas.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const alAtras = []; globalThis.addEventListener = (tipo, f) => { if (tipo === 'popstate') alAtras.push(f) }; globalThis.removeEventListener = () => {}
const { Nodo } = require('./_dom-minimo')
const path = require('path'), fs = require('fs'), Module = require('module'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React, h = React.createElement
let telefono = true, alto = 9999, observadores = [], reloj = 10000
Object.defineProperty(performance, 'now', { value: () => reloj, configurable: true })
globalThis.matchMedia = () => ({ matches: telefono }); globalThis.scrollY = 0; globalThis.scrollTo = (_, y) => { globalThis.scrollY = Math.min(y, alto) }
globalThis.requestAnimationFrame = f => { queueMicrotask(f); return 1 }; globalThis.cancelAnimationFrame = () => {}
globalThis.ResizeObserver = class { constructor(f) { this.f = f; observadores.push(this) } observe() {} disconnect() { observadores = observadores.filter(o => o !== this) } }
Nodo.prototype.getBoundingClientRect = () => ({ top: 100 - globalThis.scrollY, left: 16 }); Nodo.prototype.remove = function () { if (this.parentNode) this.parentNode.removeChild(this) }
Nodo.prototype.querySelectorAll = () => Object.assign([], { forEach: Array.prototype.forEach })
Nodo.prototype.cloneNode = function () { const c = new Nodo('div'); c.textContent = this.textContent; return c }
Nodo.prototype.addEventListener = function (t, f) { ((this.oyentes ??= {})[t] ??= []).push(f) }; Nodo.prototype.removeEventListener = function (t, f) { if (this.oyentes?.[t]) this.oyentes[t] = this.oyentes[t].filter(x => x !== f) }
const Deslizar = require(path.join(RAIZ, 'components/movil/Deslizar.tsx')).default, O = require(path.join(RAIZ, 'lib/movil/origenNavegacion.ts')), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const montar = async () => { telefono = true; alto = 9999; globalThis.scrollY = 0; reloj += 10000; const caja = new Nodo('div'), raiz = createRoot(caja), ve = (clave, nivel) => act(async () => raiz.render(h(Deslizar, { clave, nivel }, h('b', null, clave)))); await ve('lista', 0)
  const marco = caja.childNodes[0]; return { ve, marco, pantalla: marco.childNodes[0], copia: () => marco.childNodes[1], fin: n => (marco.oyentes?.animationend || []).slice().forEach(f => f({ target: n })), toque: () => (marco.oyentes?.click || []).slice().forEach(f => f({})), cerrar: () => act(async () => raiz.unmount()) } }
const quieto = p => p.marco.childNodes.length === 1 && !('data-desliza' in p.pantalla.attributes)

correr(async () => {
  await prueba('abrir: la nueva entra (ya montada), la anterior queda debajo como copia quieta en el lugar donde se veía, y se empieza arriba; al terminar no queda nada', async () => {
    const p = await montar(); assert.ok(quieto(p), 'al montarse no se anima'); globalThis.scrollY = 300; await p.ve('s1', 1); assert.equal(p.pantalla.textContent, 's1'); assert.equal(p.pantalla.attributes['data-desliza'], 'entra'); const c = p.copia()
    assert.equal(c.textContent, 'lista'); assert.equal(c.attributes['data-desliza-copia'], 'quieta'); assert.equal(c.attributes['aria-hidden'], 'true'); assert.ok('inert' in c.attributes); assert.equal(c.style.top, '-300px'); assert.equal(globalThis.scrollY, 0)
    p.fin(new Nodo('i')); assert.ok(!quieto(p), 'el fin de otra animación de adentro no cuenta'); p.fin(p.pantalla); assert.ok(quieto(p)); await p.cerrar() })
  await prueba('«‹»: la de antes ya está en su sitio y con su desplazamiento; la que se va sale como copia', async () => {
    const p = await montar(); globalThis.scrollY = 300; await p.ve('s1', 1); p.fin(p.pantalla); await p.ve('lista', 0); assert.equal(p.pantalla.textContent, 'lista'); assert.ok(!('data-desliza' in p.pantalla.attributes)); assert.equal(p.copia().attributes['data-desliza-copia'], 'sale'); assert.equal(p.copia().textContent, 's1')
    assert.equal(globalThis.scrollY, 300); p.fin(p.copia()); assert.ok(quieto(p)); await p.cerrar() })
  await prueba('atrás del sistema: sin copia ni atributos, y la lista en su lugar; el «‹» que retrocede en el historial sí se anima', async () => {
    const p = await montar(); globalThis.scrollY = 250; await p.ve('s1', 1); p.fin(p.pantalla); alAtras.forEach(f => f()); await p.ve('lista', 0); assert.ok(quieto(p)); assert.equal(globalThis.scrollY, 250)
    reloj += 5000; await p.ve('s1', 1); p.fin(p.pantalla); O.atrasDesdeBoton(); alAtras.forEach(f => f()); await p.ve('lista', 0); assert.equal(p.copia()?.attributes['data-desliza-copia'], 'sale'); await p.cerrar() })
  await prueba('la lista que todavía carga: espera a tener alto y vuelve a su lugar; si la persona ya tocó o se fue, no se mueve más', async () => {
    const p = await montar(); globalThis.scrollY = 400; await p.ve('s1', 1); p.fin(p.pantalla); alto = 0; await p.ve('lista', 0); assert.equal(globalThis.scrollY, 0); assert.equal(observadores.length, 1); alto = 900; observadores[0].f(); assert.equal(globalThis.scrollY, 400); globalThis.scrollY = 475; observadores[0].f(); assert.equal(globalThis.scrollY, 400, 'algo apareció encima: sigue en su lugar'); await act(async () => { await new Promise(r => setTimeout(r, 650)) }); assert.equal(observadores.length, 0, 'deja de mirar')
    await p.ve('s1', 1); alto = 0; await p.ve('lista', 0); assert.equal(observadores.length, 1); await p.ve('s2', 1); assert.equal(observadores.length, 0); await p.cerrar(); assert.equal(observadores.length, 0) })
  await prueba('tocar otra cosa a mitad de camino: nunca hay más de una copia; un toque en plena entrada la termina; cerrar la pestaña limpia', async () => {
    const p = await montar(); await p.ve('s1', 1); await p.ve('s1/e1', 2); assert.equal(p.marco.childNodes.length, 2); p.toque(); assert.ok(quieto(p)); await p.ve('s1', 1); await p.cerrar() })
  await prueba('sin animación: cambiar de un servicio a otro, datos que se actualizan por detrás, y pantallas anchas', async () => {
    const p = await montar(); await p.ve('s1', 1); p.fin(p.pantalla); await p.ve('s2', 1); assert.ok(quieto(p)); await p.ve('s2', 1); assert.ok(quieto(p)); telefono = false; await p.ve('s2/e', 2); assert.ok(quieto(p)); await p.cerrar() })
  await prueba('el CSS: solo translate (u opacidad con «reducir movimiento»), con los tokens, solo teléfono; en reposo, none', () => {
    const c = leer('app/ancora-movimiento.css').replace(/\/\*[\s\S]*?\*\//g, ''), b = c.slice(c.indexOf('[data-desliza-marco]')); assert.ok(/@media \(max-width:768px\) \{\s*$/.test(c.slice(0, c.indexOf('[data-desliza-marco]'))))
    assert.ok(/@keyframes anc-pantalla-entra \{ from \{ translate:100vw 0 \} to \{ translate:none \} \}/.test(b)); assert.ok(/anc-pantalla-entra var\(--anc-dur-screen\) var\(--anc-ease-drawer\); \}/.test(b), 'sin «forwards»: al terminar no queda translate')
    assert.ok(/reduce\) \{\s*\[data-desliza="entra"\] \{ animation:anc-pantalla-aparece var\(--anc-dur-reduced\) linear !important; \}/.test(b)); assert.ok(/\[data-desliza-copia\] \{[^}]*pointer-events:none/.test(b)); assert.ok(/\.page\{[^}]*overflow-x:clip/.test(leer('components/app.module.css'))) })
  await prueba('lo usan el administrador y el líder; «‹» avisa que es un botón ANTES de retroceder; la lista recuerda el historial abierto', () => {
    const a = leer('app/admin/page.tsx'), l = leer('components/lider-movil/ServiciosLider.tsx'), u = leer('lib/admin/useServicioUrl.ts'); assert.ok(a.includes('telefono===true ? <Deslizar clave={claveDeVista(urlSrv)} nivel={profundidadDe(urlSrv)}>{listaMovil ?')); assert.ok(/<Deslizar clave=.*nivel=\{nivel\}>\{servicioId \?/.test(l))
    assert.ok(/if \(nav\(\)\.empujadas > 0\) atrasDesdeBoton\(\); else navegaDesdeBoton\(\); nav\(\)\.volver\(\)/.test(u)); assert.ok(/navegaDesdeBoton\(\)\s*router\.push\(.*\{ scroll: false \}\)/.test(leer('app/home/servicios/page.tsx'))); assert.ok(leer('components/servicio-movil/ListaServicios.tsx').includes('|| !!p.historialAbierto?.current')) })
  terminar()
})
