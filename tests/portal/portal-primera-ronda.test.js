// Teléfono: el portal se dibuja con la primera ronda (mi agenda y los servicios); canciones, favoritas y bloqueos llegan después, cada uno con su propia espera. Monta Canciones e InicioTelefono REALES. Sin red, datos inventados.
// Correr: `node tests/portal/portal-primera-ronda.test.js`
const { assert, prueba, terminar, correr, stubs, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs'), Module = require('module'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previa = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b, b + '.tsx', b + '.ts', b + '/index.tsx', b + '/index.ts']) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c } return previa.call(this, req, ...r) }
stubs['@/lib/useTelefonoYa'] = { useTelefonoYa: () => true }; stubs['next/navigation'] = { useRouter: () => ({ push() {}, prefetch() {} }), useSearchParams: () => new URLSearchParams() }
stubs['@/components/home/TiraDias'] = { __esModule: true, default: p => { tira = p; return null } }
let tira
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const ver = (c, p) => renderToStaticMarkup(React.createElement(c, p)), nada = () => {}
const real = f => require(path.join(RAIZ, f)).default, R = require(resolver(path.join(RAIZ, 'lib/portal/primeraRonda')))
const app = fs.readFileSync(path.join(RAIZ, 'app/portal/_components/PortalApp.tsx'), 'utf8').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const cargar = app.slice(app.indexOf('const cargar = useCallback'), app.indexOf('const loadData = useCallback'))

correr(async () => {
  await prueba('solo teléfono, solo la carga inicial y solo sin canción en la dirección; si no, se espera todo como siempre', async () => {
    const b = { esRecarga: false, telefono: true, cancionEnUrl: false }; assert.equal(R.dibujarConPrimeraRonda(b), true)
    for (const x of [{ esRecarga: true }, { telefono: false }, { cancionEnUrl: true }]) assert.equal(R.dibujarConPrimeraRonda({ ...b, ...x }), false, JSON.stringify(x))
    assert.ok(/dibujarConPrimeraRonda\(\{ esRecarga, telefono, cancionEnUrl: new URLSearchParams\(window\.location\.search\)\.has\('cancion'\) \}\)/.test(cargar)) })
  await prueba('PortalApp: primero agenda y servicios, luego se dibuja, luego canciones; sin red a mitad de camino NO reemplaza la pantalla (solo «no cargaron las canciones») y la espera siempre se apaga', async () => {
    const i = cargar.indexOf('setAllServices('), j = cargar.indexOf('if(adelantar){'), k = cargar.indexOf("pedir('/api/all-songs')"); assert.ok(i > 0 && i < j && j < k, 'orden'); assert.ok(/if\(adelantar\)\{[^}]*hayDatos\.current=true; setLoading\(false\) \}/.test(cargar))
    assert.ok(/adelantar\?portalFetch\(token,u\)\.catch\(\(\)=>new Response\(null,\{status:503\}\)\):portalFetch\(token,u\)/.test(cargar)); assert.ok(/finally\{ if\(!esRecarga\) setCancionesCargando\(false\) \}/.test(cargar)); assert.ok(/if\(telefono&&!esRecarga\) setCancionesCargando\(true\)/.test(cargar), 'el escritorio nunca entra en esa espera')
    assert.ok(/if\(!loading&&!cancionesCargando&&cancionId&&/.test(app), 'una canción de la dirección no se descarta mientras el catálogo viene en camino') })
  await prueba('Canciones: mientras carga, NUNCA «no hay canciones», «0 canciones» ni «aún no tienes favoritas», en ninguno de los tres filtros; al llegar, lo de siempre', async () => {
    const C = real('app/portal/_components/canciones/Canciones.tsx'), p = { catalogo: [], favoritas: new Set(), delDomingo: null, onSegmento: nada, texto: '', onTexto: nada, onAbrir: nada, onFavorita: nada }
    for (const segmento of ['todas', 'favoritas', 'domingo']) { const h = ver(C, { ...p, segmento, cargando: true }); assert.ok(!/no hay canciones|0 canciones|no tienes favoritas|Cuando confirmes/.test(h), segmento); assert.ok(/aria-busy="true"/.test(h)) }
    assert.ok(/Todavía no hay canciones/.test(ver(C, { ...p, segmento: 'todas' }))); assert.ok(!/aria-busy/.test(ver(C, { ...p, segmento: 'todas', catalogo: [{ id: '1', nombre: 'Uno' }] }))) })
  await prueba('Inicio: favoritas en camino = su lugar en gris (no «marca canciones…»); bloqueos en camino = la tira no marca NINGÚN día (ni el servicio de un día quizá bloqueado); al llegar, se marca', async () => {
    const I = real('app/portal/_components/inicio/InicioTelefono.tsx'), f = '2099-01-04', srv = { service: { id: 's1', fecha: f, titulo: 'S', hora_inicio: '10:00:00', hora_fin: '12:00:00', tipo: 'servicio' }, team: { id: 't', name: 'A', color: null }, posiciones: ['Bajo'], invitation: { id: 'i', status: 'confirmado', sent_at: '2098-01-01' } }
    const p = { nombre: 'Ana', entradas: [srv], cumpleanos: [], equipos: [], favoritas: [], favoritasCargando: true, bloqueos: { filas: [], equipos: [], estado: 'cargando' }, token: null, onFilasBloqueos: nada, onRecargarBloqueos: nada, onAbrirServicio: nada, onIrServicios: nada, onAbrirCancion: nada, onVerFavoritas: nada }
    const h = ver(I, p); assert.ok(!/Marca canciones con el corazón/.test(h) && /aria-busy="true"/.test(h)); assert.equal(tira.punto(f), null); const antes = tira.clavePanel(f), otroAntes = tira.clavePanel('2099-01-05')
    const listo = { ...p, favoritasCargando: false, bloqueos: { filas: [{ blocked_date: f, team_id: null }], equipos: [], estado: 'ok' } }; assert.ok(/Marca canciones con el corazón/.test(ver(I, listo))); assert.equal(tira.punto(f), 'bloqueado'); assert.notEqual(tira.clavePanel(f), antes); assert.notEqual(tira.clavePanel('2099-01-05'), otroAntes, 'el panel de un día libre también cambia al saberse') })
  await prueba('la tarjeta del día: mientras no se sabe, dice que está revisando y NO ofrece bloquear; Disponibilidad espera sin calendario ni «no pudimos cargar»; Servicios lo avisa', async () => {
    const P = real('app/portal/_components/inicio/PanelDiaUsuario.tsx'), p = e => ({ fecha: '2099-01-04', hoy: '2099-01-01', entradas: [], token: null, bloqueos: { filas: [], equipos: [], estado: e }, onFilas: nada, onRecargar: nada, onAbrirServicio: nada })
    const h = ver(P, p('cargando')); assert.ok(/Revisando si bloqueaste/.test(h) && !/Bloquear esta fecha/.test(h)); const ok = ver(P, p('ok')); assert.ok(!/Revisando/.test(ok) && /Bloquear esta fecha/.test(ok)); assert.ok(!/Revisando/.test(ver(P, p('error'))))
    const D = real('app/portal/_components/disponibilidad/Disponibilidad.tsx'), d = ver(D, { token: null, servicios: [], filas: [], equipos: [], estado: 'cargando', onFilas: nada, onRecargar: nada }); assert.ok(!/No pudimos cargar/.test(d) && !/<button/.test(d) && /role="status"/.test(d))
    assert.ok(/revisandoBloqueos=\{bloqueos\.estado==='cargando'\}/.test(app)) })
  await prueba('las favoritas esperan a las favoritas, no solo al catálogo (que puede llegar antes)', async () => { assert.ok(/esperandoFavoritas=cancionesCargando&&favoriteIds\.size===0/.test(app) && /favoritasCargando=\{esperandoFavoritas\}/.test(app) && /<Canciones cargando=\{esperandoCanciones\|\|\(segmentoCanciones==='favoritas'&&esperandoFavoritas\)\}/.test(app)) })
  await prueba('las canciones del orden se pueden tocar aunque el catálogo no haya llegado; lo que no es canción no cuenta', async () => {
    assert.deepEqual([...R.cancionesDeLosServicios([{ setlist: [{ tipo: 'cancion', song_id: 'a' }, { tipo: 'cancion', song: { id: 'b' } }, { tipo: 'oracion', song_id: 'c' }, null] }, {}])], ['a', 'b']) })
  terminar(); process.exit(0)
})
