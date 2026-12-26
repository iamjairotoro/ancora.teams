// Teléfono, tocar el menú desde /home: los destinos se precargan cuando el teléfono está libre y el toque responde al instante (lib/salidaInmediata.ts). React real con un DOM mínimo, sin red.
// Correr: `node tests/portal/precarga-menu.test.js`
const { assert, prueba, terminar, correr, stubs, resolver, RAIZ } = require('./_banco')
const { Nodo, doc } = require('./_dom-minimo')
const path = require('path'), fs = require('fs')
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React
const plano = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\s+/g, ' ')
let bajadas = [], idas = [], falla = false
const router = { prefetch: h => { if (falla) throw new Error('sin red'); bajadas.push(h) }, push: h => idas.push(h) }
stubs['next/navigation'] = { useRouter: () => router }
let ociosas = []; globalThis.requestIdleCallback = f => ociosas.push(f); globalThis.cancelIdleCallback = id => { ociosas[id - 1] = null }
const libre = () => { const x = ociosas; ociosas = []; x.forEach(f => f && f()) }
let alVolver = []; doc.addEventListener = (e, f) => { if (e === 'visibilitychange') alVolver.push(f) }; doc.removeEventListener = (e, f) => { alVolver = alVolver.filter(x => x !== f) }
const S = require(resolver(path.join(RAIZ, 'lib/salidaInmediata'))), { PENDIENTE_RUTA_MS } = require(resolver(path.join(RAIZ, 'lib/portal/menuOptimista')))
const montar = async f => { const raiz = createRoot(new Nodo('div')); const pintar = p => act(async () => raiz.render(React.createElement(f, p))); return { pintar, quitar: () => act(async () => raiz.unmount()) } }

correr(async () => {
  await prueba('no precarga nada mientras no hay rutas (cargando o escritorio); con ellas, solo cuando el teléfono está libre y con la dirección EXACTA (con ?tab=)', async () => {
    const m = await montar(({ r }) => { S.usePrecarga(r); return null }); await m.pintar({ r: [] }); libre(); assert.deepEqual(bajadas, [])
    await m.pintar({ r: ['/admin?tab=setlist', '/admin?tab=personas'] }); assert.deepEqual(bajadas, [], 'todavía ocupado'); libre(); assert.deepEqual(bajadas, ['/admin?tab=setlist', '/admin?tab=personas'])
    await m.pintar({ r: ['/admin?tab=setlist', '/admin?tab=personas'] }); libre(); assert.equal(bajadas.length, 2, 'volver a dibujar no repite')
    doc.visibilityState = 'visible'; alVolver.forEach(f => f()); libre(); assert.equal(bajadas.length, 4, 'al volver a la app se renueva')
    await m.quitar(); assert.equal(alVolver.length, 0); libre(); assert.equal(bajadas.length, 4) })
  await prueba('si precargar falla, no se rompe nada', async () => { falla = true; const m = await montar(() => { S.usePrecarga(['/x']); return null }); await m.pintar({}); libre(); falla = false; await m.quitar() })
  await prueba('tocar: se sabe al instante qué título mostrar y se navega UNA vez; si la ruta no llega, vuelve sola; tocar el ítem propio la devuelve', async () => {
    let s; const m = await montar(() => { s = S.useSalidaInmediata(); return null }); await m.pintar({}); assert.equal(s.saliendo, null)
    const real = globalThis.setTimeout; let vence = null; globalThis.setTimeout = (f, ms, ...r) => (ms === PENDIENTE_RUTA_MS ? (vence = f, 0) : real(f, ms, ...r))
    await act(async () => s.salir('Servicios', '/admin?tab=setlist')); globalThis.setTimeout = real; assert.equal(s.saliendo, 'Servicios'); assert.deepEqual(idas, ['/admin?tab=setlist'])
    await act(async () => vence()); assert.equal(s.saliendo, null, 'venció el tope')
    await act(async () => s.salir('Personas', '/home/personas')); await act(async () => s.quedarse()); assert.equal(s.saliendo, null); await m.quitar() })
  await prueba('/home: solo en teléfono, con rol y con la pantalla ya cargada; el administrador precarga /admin y el líder sus pantallas; el escritorio dibuja lo de siempre', async () => {
    const h = plano('app/home/page.tsx')
    assert.ok(h.includes("usePrecarga(telefono === true && allowed && baseLoaded ? (viewerIsAdmin ? ITEMS_MENU.filter(i => i.key !== 'home').map(i => `/admin?tab=${i.key}`) : ITEMS_MENU_LIDER.filter(i => i.key !== 'home').map(i => i.href)) : [])"))
    assert.ok(h.includes('const homeMovil = <EntradaPestana clave={destino}>{saliendo ? <PantallaDeSalida titulo={saliendo} /> : ( <HomeAdminMovil') && h.includes('telefono ? <SoloLectura activo={deGuardado || resumenAdmin.deGuardado}>{homeMovil}</SoloLectura> : <Home {...homeProps} />')) })
  terminar(); process.exit(0)
})
