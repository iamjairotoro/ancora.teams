// El checklist en teléfono recuerda lo último visto en esta sesión (lib/cache/checklistMovil.ts, memoriaMovil.ts): se ve al instante y se actualiza por detrás. Lo recordado vive en memoria, separado por persona, organización y rol,
// y se borra al cerrar sesión, al cambiar de cuenta, con cada escritura y con un 401 o 403. Monta la pantalla REAL con un DOM mínimo. Sin red, datos inventados. Correr: `node tests/portal/checklist-memoria.test.js`
const { assert, prueba, terminar, correr, stubs, resolver, RAIZ } = require('./_banco')
const { Nodo } = require('./_dom-minimo')
const path = require('path'), fs = require('fs'), Module = require('module'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previa = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b, b + '.tsx', b + '.ts']) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c } return previa.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React
stubs['lucide-react'] = new Proxy({}, { get: () => () => null })
let sesion = null, alSesion = null

stubs['@/lib/AuthGateContext'] = { useSesionLista: () => sesion }
const clienteFalso = { auth: { onAuthStateChange: f => { alSesion = f; return { data: { subscription: { unsubscribe() { alSesion = null } } } } } } }
stubs['@/lib/supabaseBajoDemanda'] = { cargarSupabase: async () => clienteFalso }
globalThis.requestAnimationFrame = () => 0; globalThis.cancelAnimationFrame = () => {}; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {}; globalThis.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} }); globalThis.scrollY = 0
Nodo.prototype.closest = () => null; Nodo.prototype.querySelectorAll = () => []; Nodo.prototype.querySelector = () => null; Nodo.prototype.contains = () => false
let ociosas = []; globalThis.requestIdleCallback = f => ociosas.push(f); globalThis.cancelIdleCallback = id => { ociosas[id - 1] = null }
const libre = () => { const x = ociosas; ociosas = []; x.forEach(f => f && f()) }

const vista = (texto, checked = false) => ({ checklistId: 'c1', sinChecklist: false, listos: 0, total: 1, posiciones: [{ positionId: 'p1', nombre: 'Voz', estado: 'confirmada', confirmadas: ['Ana'], pendientes: [], elegibles: [], listos: 0, total: 1, grupos: [{ id: null, titulo: null, items: [{ id: 'i1', texto, checked, marca: null, encargado: null }] }] }] })
let W, gets, posts
const servidor = async (url, init) => { const post = init && init.method === 'POST'; (post ? posts : gets).push(String(url)); const w = post ? W.post : W.get; if (w.espera) await w.espera; return { ok: w.status < 300, status: w.status, json: async () => w.body } }
const C = require(resolver(path.join(RAIZ, 'lib/cache/datosMovil'))), K = require(resolver(path.join(RAIZ, 'lib/cache/checklistMovil'))), M = require(resolver(path.join(RAIZ, 'lib/cache/memoriaMovil')))
const Checklist = require(path.join(RAIZ, 'components/servicio-movil/ChecklistLider.tsx')).default
const ana = { userId: 'u1', isOrgAdmin: true }, dormir = ms => new Promise(r => setTimeout(r, ms))
const nuevo = () => { C._reiniciarCache(); globalThis.fetch = servidor; gets = []; posts = []; sesion = ana; W = { get: { status: 200, body: vista('Cables') }, post: { status: 200, body: vista('Cables', true) } } }
async function abrir() { const caja = new Nodo('div'), raiz = createRoot(caja), primero = []; await act(async () => { raiz.render(React.createElement(Checklist, { servicioId: 's1', herramientaId: 'h1', nombre: 'Montaje' })); }); return { texto: () => caja.textContent, caja, cerrar: () => act(async () => raiz.unmount()) } }
const lento = () => { let soltar; const espera = new Promise(r => { soltar = r }); return { espera, soltar } }
const clave = (p = 'u1', o = '00000000-0000-0000-0000-000000000001', r = 'admin') => C.claveDeCache(p, o, r, K.recursoChecklist('s1', 'h1'))
const busca = (n, f) => (f(n) ? n : n.childNodes.map(x => busca(x, f)).find(Boolean))

correr(async () => {
  await prueba('primera vez: se espera; la segunda se ve AL INSTANTE lo último visto, con el punto «actualizando», y luego lo nuevo', async () => {
    nuevo(); const a = await abrir(); assert.ok(a.texto().includes('Cables')); await a.cerrar()
    const l = lento(); W.get = { status: 200, body: vista('Cables y atriles'), espera: l.espera }; const b = await abrir(); assert.ok(b.texto().includes('Cables') && !b.texto().includes('atriles'), 'lo recordado, sin esperar'); assert.ok(busca(b.caja, n => n.attributes && n.attributes.role === 'status' && n.nodeName === 'I'), 'el punto discreto'); assert.equal(gets.length, 2, 'y pide lo nuevo')
    await act(async () => { l.soltar(); await dormir(5) }); assert.ok(b.texto().includes('Cables y atriles')); assert.ok(!busca(b.caja, n => n.nodeName === 'I')); await b.cerrar() })
  await prueba('otra persona, otra organización u otro rol NO ven lo recordado; sin sesión lista no se recuerda nada', async () => {
    nuevo(); const a = await abrir(); await a.cerrar(); assert.ok(C.leerCache(clave())); for (const k of [clave('u2'), clave('u1', 'o2'), clave('u1', undefined, 'lider')]) assert.equal(C.leerCache(k), null)
    for (const otra of [{ userId: 'u2', isOrgAdmin: true }, { userId: 'u1', isOrgAdmin: false }, null]) { sesion = otra; const l = lento(); W.get.espera = l.espera; const b = await abrir(); assert.ok(!b.texto().includes('Cables'), JSON.stringify(otra)); await b.cerrar(); l.soltar(); await dormir(2) }
    assert.equal(C.claveDeCache(null, 'o', 'admin', 'x'), null); assert.equal(C.claveDeCache('u1', null, 'admin', 'x'), null) })
  await prueba('401 o 403 al actualizar: se borra lo recordado de TODO y deja de verse en pantalla; un 500 no borra nada', async () => {
    for (const s of [401, 403]) { nuevo(); C.guardarCache('otra', 1, C.generacionActual()); const a = await abrir(); await a.cerrar(); W.get = { status: s, body: {} }; const b = await abrir(); assert.ok(!b.texto().includes('Cables'), String(s)); assert.equal(C.leerCache(clave()), null); assert.equal(C.leerCache('otra'), null); await b.cerrar() }
    nuevo(); const a = await abrir(); await a.cerrar(); W.get = { status: 500, body: {} }; const b = await abrir(); assert.ok(b.texto().includes('Cables')); assert.ok(C.leerCache(clave())); await b.cerrar() })
  await prueba('el vigilante: cierre de sesión, cambio de cuenta, cualquier escritura y un 401/403 de CUALQUIER ruta (o de la base) vacían lo recordado; una lectura buena no', async () => {
    nuevo(); const soltar = C.usarInvalidacion(M.escucharSesion); await dormir(1); const poner = () => { C.guardarCache(clave(), 1, C.generacionActual()); assert.equal(C.leerCache(clave()), 1) }
    poner(); alSesion('INITIAL_SESSION', { user: { id: 'u1' } }); alSesion('TOKEN_REFRESHED', { user: { id: 'u1' } }); assert.equal(C.leerCache(clave()), 1, 'la misma cuenta')
    alSesion('SIGNED_IN', { user: { id: 'u2' } }); assert.equal(C.leerCache(clave()), null, 'otra cuenta'); poner(); alSesion('SIGNED_OUT', { user: { id: 'u2' } }); assert.equal(C.leerCache(clave()), null, 'cerró sesión')
    poner(); await window.fetch('/api/x'); await dormir(1); assert.equal(C.leerCache(clave()), 1)
    for (const s of [401, 403]) for (const u of ['/api/x', 'https://x.supabase.co/rest/v1/services']) { poner(); W.get = { status: s, body: {} }; const enVuelo = C.generacionActual(); await window.fetch(u); await dormir(1); assert.equal(C.leerCache(clave()), null, s + ' ' + u); assert.equal(C.guardarCache(clave(), 2, enVuelo), false, 'lo que estaba en vuelo no se guarda') }
    poner(); await window.fetch('/api/x', { method: 'POST' }); await dormir(1); assert.equal(C.leerCache(clave()), null); soltar(); await dormir(C.GRACIA_DESINSTALAR_MS + 100); assert.equal(window.fetch, servidor) })
  await prueba('marcar un ítem: lo recordado pasa a ser lo que respondió el servidor, y la actualización que venía en camino no lo pisa', async () => {
    nuevo(); const v = C.usarInvalidacion(M.escucharSesion); const a = await abrir(); await a.cerrar(); const l = lento(); W.get = { status: 200, body: vista('VIEJO'), espera: l.espera }; const b = await abrir()
    const fila = busca(b.caja, n => n.attributes && n.attributes.role === 'checkbox'); assert.ok(fila, 'la casilla'); const props = fila[Object.keys(fila).find(k => k.startsWith('__reactProps'))]
    await act(async () => { props.onClick({ stopPropagation() {}, preventDefault() {} }); await dormir(5) }); assert.equal(posts.length, 1); await act(async () => { l.soltar(); await dormir(5) })
    assert.ok(!b.texto().includes('VIEJO')); assert.equal(C.leerCache(clave()).posiciones[0].grupos[0].items[0].checked, true); assert.ok(!busca(b.caja, n => n.nodeName === 'I'), 'el punto se apaga'); await b.cerrar(); v() })
  await prueba('abrir el equipo precarga su checklist con el teléfono libre; tocarlo mientras viene en camino usa ESA petición (no dos)', async () => {
    nuevo(); const l = lento(); W.get.espera = l.espera; const raiz = createRoot(new Nodo('div')); const Eq = () => { M.usePrecargaChecklist('s1', ['h1']); return null }; await act(async () => raiz.render(React.createElement(Eq)))
    assert.equal(gets.length, 0, 'primero se dibuja'); libre(); assert.equal(gets.length, 1); const b = await abrir(); assert.equal(gets.length, 1, 'la misma petición'); await act(async () => { l.soltar(); await dormir(5) }); assert.ok(b.texto().includes('Cables')); await b.cerrar(); await act(async () => raiz.unmount())
    const r2 = createRoot(new Nodo('div')); await act(async () => r2.render(React.createElement(Eq))); libre(); assert.equal(gets.length, 1, 'ya está en memoria: no se pide'); await act(async () => r2.unmount())
    sesion = null; const r3 = createRoot(new Nodo('div')); await act(async () => r3.render(React.createElement(Eq))); libre(); assert.equal(gets.length, 1, 'sin sesión lista no precarga'); await act(async () => r3.unmount()) })
  await prueba('nada en disco, y el vigilante solo en teléfono con la sesión lista (las cinco páginas)', async () => {
    for (const f of ['lib/cache/datosMovil.ts', 'lib/cache/checklistMovil.ts', 'lib/cache/memoriaMovil.ts', 'lib/home/adelanto.ts']) assert.ok(!/localStorage\.|sessionStorage\.|indexedDB|document\.cookie/.test(fs.readFileSync(path.join(RAIZ, f), 'utf8')), f)
    for (const p of ['app/home/page.tsx', 'app/home/servicios/page.tsx', 'app/home/personas/page.tsx', 'app/home/resumen/page.tsx', 'app/admin/page.tsx']) assert.ok(fs.readFileSync(path.join(RAIZ, p), 'utf8').includes("useMemoriaMovil(telefono === true && gate.status === 'ready')"), p) })
  terminar(); process.exit(0)
})
