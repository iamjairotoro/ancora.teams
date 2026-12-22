// Abrir /home en teléfono: /api/lider/inicio y /api/admin/servicios-resumen salen en paralelo con /api/sesion, pero nada se usa hasta que la puerta confirma la MISMA cuenta (lib/home/adelanto.ts). Sin red, datos inventados.
// Correr: `node tests/portal/home-adelanto.test.js`
const { assert, prueba, terminar, correr, stubs, resolver, RAIZ } = require('./_banco')
const { Nodo } = require('./_dom-minimo')
const path = require('path'), fs = require('fs')
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React
const real = n => require(resolver(path.join(RAIZ, n))), plano = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\s+/g, ' ')
stubs['@/lib/supabase'] = { supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } } }
const LISTAS = ['members', 'teams', 'teamPositions', 'teamMembers', 'teamMemberPositions', 'services', 'bloqueos', 'conAcordes']
const INICIO = { ...Object.fromEntries(LISTAS.map(k => [k, []])), ventana: { banda: [], invitaciones: [] }, marca: 'de-u1' }
let W, pedidos
const nuevo = () => { A.descartarAdelanto(); C._reiniciarCache(); pedidos = []; W = { usuario: 'u1', inicio: 200, resumen: 200 } }
const resp = (status, body, h = {}) => ({ ok: status < 300, status, headers: { get: k => h[k] ?? null }, json: async () => body })
const falso = async url => { pedidos.push(String(url).split('?')[0]); if (String(url).includes('/lider/inicio')) { if (W.inicio === 0) throw new Error('red'); return resp(W.inicio, INICIO, { 'X-Usuario-Id': W.usuario }) } return resp(W.resumen, W.resumen === 200 ? { servicios: [{ id: 's1' }] } : { error: 'No autorizado', servicios: [{ id: 'no-debe-salir' }] }) }
globalThis.fetch = falso
const C = real('lib/cache/datosMovil'), A = real('lib/home/adelanto'), { useResumenServicios } = real('components/home/useResumenServicios')
const esperar = () => new Promise(r => setTimeout(r, 5))
async function hook(props) { let e; const raiz = createRoot(new Nodo('div')); const vistos = []; const S = p => { e = useResumenServicios(p.activo, p.persona, p.adelantado); vistos.push(e); return null }
  const pintar = p => act(async () => { raiz.render(React.createElement(S, p)); await esperar() }); await pintar(props); return { get e() { return e }, vistos, pintar, quitar: () => act(async () => raiz.unmount()) } }

correr(async () => {
  await prueba('misma cuenta: las dos salen juntas y una sola vez; se entregan una vez (la segunda, «Reintentar», pide de nuevo)', async () => {
    nuevo(); A.adelantarHome(); A.adelantarHome(); assert.deepEqual(pedidos, ['/api/lider/inicio', '/api/admin/servicios-resumen'])
    assert.equal((await A.tomarInicio('u1')).marca, 'de-u1'); assert.deepEqual(await A.tomarResumen('u1'), [{ id: 's1' }]); assert.equal(await A.tomarInicio('u1'), null); assert.equal(await A.tomarResumen('u1'), null) })
  await prueba('OTRA cuenta, sin cuenta confirmada o respuesta sin identificar: no se entrega NADA de ninguna de las dos', async () => {
    for (const [resp, puerta] of [['u1', 'u2'], ['u1', null], [null, 'u1'], [null, null]]) { nuevo(); W.usuario = resp; A.adelantarHome(); assert.equal(await A.tomarInicio(puerta), null); assert.equal(await A.tomarResumen(puerta), null) } })
  await prueba('401, 403, 503 o sin red: no hay adelanto (nunca un error ni un dato); la pantalla lo pide como siempre', async () => {
    for (const s of [401, 403, 503, 0]) { nuevo(); W.inicio = s; W.resumen = s || 200; A.adelantarHome(); assert.equal(await A.tomarInicio('u1'), null, String(s)); assert.equal(await A.tomarResumen('u1'), null, String(s)) }
    nuevo(); W.resumen = 403; A.adelantarHome(); assert.ok(await A.tomarInicio('u1'), 'el líder sí recibe lo suyo'); assert.equal(await A.tomarResumen('u1'), null) })
  await prueba('descartado (sin permiso, sesión cerrada), caducado, o con algo guardado o la caché vaciada mientras llegaba: no se entrega', async () => {
    nuevo(); A.adelantarHome(); A.descartarAdelanto(); assert.equal(await A.tomarInicio('u1'), null)
    nuevo(); A.adelantarHome(); const p = A.tomarInicio('u1'); A.descartarAdelanto(); assert.equal(await p, null, 'descartado a mitad de camino')
    nuevo(); A.adelantarHome(); C.invalidarCache(); assert.equal(await A.tomarInicio('u1'), null); assert.equal(await A.tomarResumen('u1'), null)
    nuevo(); A.adelantarHome(); const ya = Date.now; Date.now = () => ya() + A.CADUCA_MS + 1; try { assert.equal(await A.tomarInicio('u1'), null) } finally { Date.now = ya } })
  await prueba('el resumen usa lo adelantado sin pedir otra vez; si no hay, pide; al actualizar vuelve a pedir. Un líder (inactivo) no pide ni muestra nada', async () => {
    nuevo(); A.adelantarHome(); const h = await hook({ activo: true, persona: 'a@x.cl', adelantado: () => A.tomarResumen('u1') }); assert.deepEqual(h.e.servicios, [{ id: 's1' }]); assert.equal(h.e.error, null)
    assert.equal(pedidos.filter(x => x.includes('resumen')).length, 1); await act(async () => { h.e.recargar(); await esperar() }); assert.equal(pedidos.filter(x => x.includes('resumen')).length, 2); await h.quitar()
    nuevo(); const h2 = await hook({ activo: true, persona: 'a@x.cl', adelantado: () => A.tomarResumen('u1') }); assert.deepEqual(h2.e.servicios, [{ id: 's1' }]); assert.equal(pedidos.length, 1); await h2.quitar()
    nuevo(); W.resumen = 403; A.adelantarHome(); const h3 = await hook({ activo: false, persona: 'l@x.cl', adelantado: () => A.tomarResumen('u1') }); assert.ok(h3.vistos.every(v => v.servicios === null && v.error === null && !v.cargando)); assert.equal(pedidos.length, 2, 'nada más que lo adelantado'); await h3.quitar() })
  await prueba('/home: adelanta solo en teléfono y solo si la sesión aún no estaba resuelta; nada se carga sin `allowed`; sin permiso se descarta', async () => {
    const h = plano('app/home/page.tsx')
    assert.ok(h.includes("if (puerta.current !== 'ready' && puerta.current !== 'denied' && window.matchMedia('(max-width: 768px)').matches) adelantarHome()")); assert.ok(h.includes('useEffect(() => { if (allowed) loadBase() }, [allowed, loadBase])'))
    assert.ok(h.includes("if (gate.status === 'denied' || (gate.status === 'ready' && !allowed)) descartarAdelanto()")); assert.ok(h.includes('await tomarInicio(usuarioRef.current) ?? await pedirInicio()')); assert.ok(h.includes("usuarioRef.current = gate.status === 'ready' ? gate.userId : null"))
    assert.ok(h.includes("if (gate.status !== 'ready' || !allowed) {"), 'antes de confirmar sesión y rol no se dibuja el Home') })
  terminar(); process.exit(0)
})
