// Movimiento, etapa M8 (solo teléfono): al llegar los datos, una copia quieta del esqueleto se desvanece sobre el contenido, que ya está en su sitio. Monta el componente REAL con un DOM mínimo. Correr: `node tests/portal/esqueleto-fundido-m8.test.js`
const { assert, prueba, terminar, correr, stubs, RAIZ } = require('./_banco')
const { Nodo } = require('./_dom-minimo')
const path = require('path'), fs = require('fs'), Module = require('module'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React, h = React.createElement
let telefono, opacidad, rect, copias
globalThis.matchMedia = q => ({ matches: /max-width: 768px/.test(q) && telefono }); globalThis.getComputedStyle = () => ({ opacity: String(opacidad) })
Object.defineProperty(Nodo.prototype, 'isConnected', { get() { let n = this; while (n.parentNode) n = n.parentNode; return n.nodeName === 'DIV' || !!n.raizDePrueba }, configurable: true })
const estilo = () => Object.defineProperty({}, 'setProperty', { value(k, v) { this[k] = v } }), crear = document.createElement; document.createElement = function (...x) { const n = crear.apply(this, x); n.style = estilo(); return n }
Nodo.prototype.getBoundingClientRect = function () { return this.attributes && 'data-funde' in this.attributes ? { top: 7, left: 3, width: 0 } : rect }
Nodo.prototype.cloneNode = function () { const quitados = [], c = new Nodo('div'); c.copia = true; c.quitados = quitados; c.textContent = this.textContent; c.style = {}; c.querySelectorAll = () => []; c.removeAttribute = a => quitados.push(a); copias.push(c); return c }
const M = require(path.join(RAIZ, 'components/movil/Fundido.tsx')), Fundido = M.default
const Esq = () => h('p', { ref: M.useSeFunde() }, 'gris'), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), dormir = ms => new Promise(r => setTimeout(r, ms))
const nuevo = () => { telefono = true; opacidad = 1; rect = { top: 107, left: 23, width: 300 }; copias = [] }
const busca = (n, f) => (f(n) ? n : n.childNodes.map(x => busca(x, f)).find(Boolean)), saliente = c => busca(c, n => n.attributes && 'data-funde' in n.attributes)
async function montar() { const caja = new Nodo('div'), raiz = createRoot(caja), pinta = x => act(async () => raiz.render(x)); await pinta(h(Fundido, null, h(Esq))); return { caja, pinta, listo: () => pinta(h(Fundido, null, h('b', null, 'dato'))), cerrar: () => act(async () => raiz.unmount()) } }

correr(async () => {
  await prueba('al llegar los datos: el contenido está desde el primer instante y encima queda la copia, en el lugar exacto del esqueleto, sin lectores de pantalla; luego se quita sola', async () => {
    nuevo(); const a = await montar(); assert.equal(saliente(a.caja), undefined, 'mientras carga no hay copia'); await a.listo(); assert.ok(a.caja.textContent.includes('dato')); const s = saliente(a.caja); assert.ok(s && s.childNodes[0].copia); assert.equal(s.attributes['aria-hidden'], 'true')
    assert.equal(s.style.top, '100px'); assert.equal(s.style.left, '20px'); for (const q of ['role', 'aria-busy', 'aria-label', 'id']) assert.ok(copias[0].quitados.includes(q), q); assert.equal(copias[0].style.margin, '0')
    await act(async () => { await dormir(650) }); assert.equal(saliente(a.caja), undefined, 'no queda nada'); assert.ok(a.caja.textContent.includes('dato')); await a.cerrar() })
  await prueba('sin copia: escritorio, esqueleto que no llegó a verse, o la zona entera cerrada (se tocó «volver»); y fuera de <Fundido> el esqueleto no hace nada', async () => {
    for (const f of [() => { telefono = false }, () => { opacidad = 0 }]) { nuevo(); const a = await montar(); f(); await a.listo(); assert.equal(copias.length, 0); assert.equal(saliente(a.caja), undefined); await a.cerrar() }
    nuevo(); const a = await montar(); await a.pinta(h('i', null, 'otra pantalla')); assert.equal(saliente(a.caja), undefined); await a.cerrar(); const caja = new Nodo('div'), r = createRoot(caja); copias = []; await act(async () => r.render(h(Esq))); await act(async () => r.render(h('b'))); assert.equal(copias.length, 0) })
  await prueba('el CSS: solo teléfono, solo opacidad, con los tokens; con «reducir movimiento», el fundido corto; no recibe toques', () => {
    const c = leer('app/ancora-movimiento.css').replace(/\/\*[\s\S]*?\*\//g, ''), b = c.slice(c.indexOf('[data-funde]')); assert.ok(/^\[data-funde\] \{ display:none; \}/.test(b)); assert.ok(/@media \(max-width:768px\) \{\s*\[data-funde\] \{[^}]*position:absolute[^}]*pointer-events:none[^}]*var\(--anc-dur-fast\)/.test(b)); assert.ok(/prefers-reduced-motion:reduce\) \{\s*\[data-funde\] \{[^}]*var\(--anc-dur-reduced\)[^}]*!important/.test(b)); assert.ok(/@keyframes anc-esqueleto-sale \{ from \{ opacity:var\(--desde, 1\) \} to \{ opacity:0 \} \}/.test(b)) })
  await prueba('todos los esqueletos de teléfono lo usan y cada pantalla que los cambia por contenido está envuelta', () => {
    for (const f of ['components/servicio-movil/EsqueletoLista.tsx', 'components/servicio-movil/EsqueletoServicio.tsx', 'components/canciones/FichaEsqueleto.tsx', 'app/portal/_components/lectura/LecturaEsqueleto.tsx']) assert.ok(/ref=\{ref\}/.test(leer(f)) && /useSeFunde</.test(leer(f)), f)
    for (const f of ['components/home/HomeAdminMovil.tsx', 'components/servicio-movil/ListaServicios.tsx', 'components/servicio-movil/PantallaHerramienta.tsx', 'components/canciones/CancionesPanel.tsx', 'app/admin/page.tsx', 'app/portal/_components/CancionPortal.tsx', 'app/portal/_components/PortalApp.tsx', 'app/portal/_components/servicio/Servicio.tsx', 'app/portal/_components/canciones/Canciones.tsx', 'app/portal/_components/inicio/InicioTelefono.tsx']) assert.equal((leer(f).match(/<Fundido>/g) || []).length, 1, f)
    assert.equal((leer('components/lider-movil/ServiciosLider.tsx').match(/<Fundido( key=\{servicioId\})?>/g) || []).length, 3) })
  terminar()
})
