// Las canciones ya abiertas en esta sesión (portal y ficha de la administración, solo teléfono): se ven al instante y se actualizan por detrás. En memoria, por persona y organización; se borran con un 401/403, al guardar, al cerrar sesión y al
// cambiar de cuenta. Monta la pantalla y el hook REALES. Sin red, datos inventados. Correr: `node tests/portal/canciones-memoria.test.js`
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
let telefono = true; stubs['@/lib/useTelefonoYa'] = { useTelefonoYa: () => telefono }
const h = React.createElement; for (const f of ['./AudioCancion', './AdjuntosCancion', './tipografia/PanelTipografia', './tipografia/VentanaTipografia', '@/components/adjuntos/PantallaAdjuntos', '@/components/Presente']) stubs[f] = { __esModule: true, default: () => null }
stubs['./lectura/LecturaEsqueleto'] = { __esModule: true, default: () => h('b', null, 'ESPERA') }; stubs['./lectura/LecturaCancion'] = { __esModule: true, default: p => { dibujos.push(p.acordes); return h('b', null, p.acordes.texto, p.actualizando ? ' (punto)' : '') } }
stubs['./tipografia/useTipografiaLetra'] = { useTipografiaLetra: () => ({ prefs: {}, elegir() {}, errPrefs: false }) }; stubs['@/components/canciones/LyricSheet'] = { LyricSheet: p => h('b', null, p.letra) }
let dibujos, R, gets; const dormir = ms => new Promise(r => setTimeout(r, ms))
const servidor = async (url, init) => { gets.push((init && init.method || 'GET') + ' ' + url); const w = R; if (w.espera) await w.espera; if (w.red) throw new Error('sin red'); return { ok: w.status < 300, status: w.status, json: async () => w.body } }
globalThis.fetch = servidor; globalThis.scrollY = 0; globalThis.scrollTo = () => {}
const C = require(resolver(path.join(RAIZ, 'lib/cache/datosMovil'))), K = require(resolver(path.join(RAIZ, 'lib/cache/cancionMovil')))
const Pantalla = require(path.join(RAIZ, 'app/portal/_components/CancionPortal.tsx')).default, F = require(resolver(path.join(RAIZ, 'components/canciones/useFichaAcordes')))
const hoja = (t, id = 's1') => ({ song: { id, nombre: 'Canción ' + id, letra: 'x' }, acordes: { texto: t }, adjuntos: [], audios: [] }), clave = (id = 's1', p = 'm1', o = 'o1') => C.claveDeCache(p, o, 'portal', K.recursoCancion(id))
const nuevo = () => { C._reiniciarCache(); globalThis.fetch = servidor; dibujos = []; gets = []; telefono = true; sesion = { userId: 'u1', isOrgAdmin: true }; R = { status: 200, body: hoja('Uno') } }
const lento = () => { let soltar; return { espera: new Promise(r => { soltar = r }), soltar: () => soltar() } }
async function abrir(id = 's1', k = clave(id)) { const caja = new Nodo('div'), raiz = createRoot(caja), pinta = (i, kk) => raiz.render(h(Pantalla, { token: null, song: { id: i, nombre: 'N', artista: 'A' }, claveMemoria: kk, onVolver() {}, onOcultarMenu() {}, audioActivo: null, onReproducirAudio() {} }))
  await act(async () => pinta(id, k)); return { texto: () => caja.textContent, cambiar: (i, kk) => act(async () => pinta(i, kk)), cerrar: () => act(async () => raiz.unmount()) } }
const soltarYver = async l => act(async () => { l.soltar(); await dormir(3) })

correr(async () => {
  await prueba('la segunda vez se ve al instante (desde el primer dibujo), con el punto, y luego lo nuevo; si llega lo mismo, la hoja no cambia', async () => {
    nuevo(); const a = await abrir(); assert.ok(a.texto().includes('Uno')); await a.cerrar(); let l = lento(); R = { status: 200, body: hoja('Uno'), espera: l.espera }; dibujos = []; const b = await abrir(); assert.ok(b.texto().includes('Uno (punto)') && !b.texto().includes('ESPERA')); const primera = dibujos[dibujos.length - 1]; await soltarYver(l); assert.ok(!b.texto().includes('punto')); assert.equal(dibujos[dibujos.length - 1], primera, 'la misma hoja'); await b.cerrar()
    l = lento(); R = { status: 200, body: hoja('Dos'), espera: l.espera }; const c = await abrir(); assert.ok(c.texto().includes('Uno')); await soltarYver(l); assert.ok(c.texto().includes('Dos')); await c.cerrar(); assert.equal(gets.length, 3, 'siempre se pregunta al servidor') })
  await prueba('otra persona, otra organización, otra canción o sin clave (escritorio): se espera, no se ve lo recordado', async () => {
    for (const [id, k] of [['s1', clave('s1', 'm2')], ['s1', clave('s1', 'm1', 'o2')], ['s2', clave('s2')], ['s1', null]]) { nuevo(); await (await abrir()).cerrar(); const l = lento(); R.espera = l.espera; const b = await abrir(id, k); assert.ok(b.texto().includes('ESPERA') && !b.texto().includes('Uno'), String(k)); await soltarYver(l); await b.cerrar() }
    nuevo(); await (await abrir('s1', null)).cerrar(); assert.equal(C.leerCache(clave()), null) })
  await prueba('401, 403 o 404 al actualizar: deja de verse y se olvida; sin red o con un 500 se queda lo que había', async () => {
    for (const s of [401, 403, 404]) { nuevo(); C.guardarCache('otra', 1, C.generacionActual()); await (await abrir()).cerrar(); R = { status: s, body: hoja('NO') }; const b = await abrir(); assert.ok(!/Uno|NO/.test(b.texto()), String(s)); assert.equal(C.leerCache(clave()), null); assert.equal(C.leerCache('otra'), s === 404 ? 1 : null); await b.cerrar() }
    for (const w of [{ status: 500, body: {} }, { red: true }]) { nuevo(); await (await abrir()).cerrar(); R = w; const b = await abrir(); assert.ok(b.texto().includes('Uno') && !b.texto().includes('punto')); assert.ok(C.leerCache(clave())); await b.cerrar() } })
  await prueba('pasar de una canción a otra: la respuesta tardía de la primera no se pinta en la segunda', async () => {
    nuevo(); const l = lento(); R = { status: 200, body: hoja('Uno'), espera: l.espera }; const a = await abrir(); R = { status: 200, body: hoja('Otra', 's2') }; await a.cambiar('s2', clave('s2')); assert.ok(a.texto().includes('Otra')); await soltarYver(l); assert.ok(a.texto().includes('Otra') && !a.texto().includes('Uno')); await a.cerrar() })
  await prueba('cerrar sesión o guardar algo en el portal vacía lo recordado; la «última visita» no; una pantalla que sí escucha la sesión de Google se suma aunque el portal haya entrado antes', async () => {
    nuevo(); const soltar = C.usarInvalidacion(), k = clave(), poner = () => { C.guardarCache(k, 1, C.generacionActual()); assert.equal(C.leerCache(k), 1) }; R = { status: 200, body: {} }; const post = async u => { await window.fetch(u, { method: 'POST' }); await dormir(1) }
    poner(); await post('/api/portal/visita'); assert.equal(C.leerCache(k), 1); for (const u of ['/api/portal/salir', '/api/portal/favoritos', '/api/portal/visitas-otra']) { poner(); await post(u); assert.equal(C.leerCache(k), null, u) }
    let avisa = null, bajas = 0; const otra = C.usarInvalidacion(f => { avisa = f; return () => { bajas++ } }); assert.ok(avisa); C.usarInvalidacion(() => { throw new Error('una sola escucha') })(); poner(); avisa('SIGNED_OUT', null); assert.equal(C.leerCache(k), null); otra(); soltar(); await dormir(C.GRACIA_DESINSTALAR_MS + 50); assert.equal(bajas, 1); assert.equal(window.fetch, servidor)
    const app = fs.readFileSync(path.join(RAIZ, 'app/portal/_components/PortalApp.tsx'), 'utf8'); assert.ok(app.includes('telefonoYa?usarInvalidacion():undefined') && app.includes('if(personaAnterior.current&&personaAnterior.current!==personaId) limpiarCache()') && /claveCancion=telefonoYa&&cancionId\?claveDeCache\(personaId,member\?\.organization_id/.test(app)); assert.equal((app.match(/<CancionPortal claveMemoria=\{claveCancion\}/g) || []).length, 2) })
  await prueba('la ficha de la administración: al instante la segunda vez, por persona; 403 la retira; en escritorio no se recuerda nada', async () => {
    const usar = async () => { let d; const S = () => { d = F.useFichaAcordes('s1', true); return null }, raiz = createRoot(new Nodo('div')); await act(async () => raiz.render(h(S))); return { d: () => d, cerrar: () => act(async () => raiz.unmount()) } }, cuerpo = { cancion: { a: 1 }, hojaFicha: { hoja: 'H' } }
    nuevo(); R.body = cuerpo; await (await usar()).cerrar(); let l = lento(); R = { status: 200, body: cuerpo, espera: l.espera }; let b = await usar(); assert.equal(b.d().hojaFicha.hoja, 'H'); assert.equal(b.d().actualizando, true); await soltarYver(l); assert.equal(b.d().actualizando, false); await b.cerrar()
    R = { status: 403, body: cuerpo }; b = await usar(); assert.equal(b.d().hojaFicha, null); assert.equal(b.d().listo, true); await b.cerrar()
    for (const cambio of [() => { sesion = { userId: 'u2', isOrgAdmin: true } }, () => { sesion = null }]) { nuevo(); R.body = cuerpo; await (await usar()).cerrar(); cambio(); l = lento(); R.espera = l.espera; b = await usar(); assert.equal(b.d().listo, false); await soltarYver(l); await b.cerrar() }
    nuevo(); telefono = false; R.body = cuerpo; await (await usar()).cerrar(); l = lento(); R.espera = l.espera; b = await usar(); assert.equal(b.d().listo, false); await soltarYver(l); assert.equal(b.d().hojaFicha.hoja, 'H'); await b.cerrar() })
  terminar()
})
