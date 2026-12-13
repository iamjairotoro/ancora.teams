// La puerta de /home y /admin (lib/AuthGateContext.tsx) FALLA CERRADA con los hechos de la sesión pedidos en UNA llamada a /api/sesion. Se monta el AuthGateProvider REAL con React y un DOM mínimo, con el cliente de Supabase
// y /api/sesion simulados y controlables. Regla: ningún error, excepción, respuesta rara ni sesión vencida CONCEDE acceso ni muestra contenido protegido: sin sesión válida, o sin respuesta válida del servidor, el estado es «denied»;
// un rol solo es verdadero con `true` exacto y «dueño» exige además ser administrador; una revisión silenciosa que falla conserva lo que había (no sube ni baja a nadie).
// Las reglas de las consultas del lado del servidor (error de un rol, valores raros, persona sin encontrar…) las prueba tests/auth/sesion-ruta.test.js.
// Correr: `node tests/portal/auth-gate-falla-cerrada-estricta.test.js`. Sin red.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const { Nodo } = require('./_dom-minimo')
const path = require('path'), fs = require('fs'), Module = require('module')
const ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const dormir = ms => new Promise(r => setTimeout(r, ms))

// ── el mundo simulado: la sesión local, y lo que responde /api/sesion (o lanza) ──
let mundo
const cuerpo = (extra = {}) => ({ email: 'a@ejemplo.test', userId: 'u1', memberId: 'm1', isOrgAdmin: true, isOrgOwner: false, isAnyTeamLeader: false, incompleto: false, ...extra })
const nuevoMundo = () => ({ cargar: () => Promise.resolve(cliente()), sesion: { user: { id: 'u1', email: 'a@ejemplo.test' } }, errSesion: null,
  servidor: () => ({ status: 200, body: cuerpo() }), pedidos: [], enVuelo: 0, maxEnVuelo: 0, retener: null, from: 0, rpc: 0, aviso: null })
const cliente = () => ({
  auth: { getSession: async () => ({ data: { session: mundo.sesion }, error: mundo.errSesion }), onAuthStateChange: cb => { mundo.aviso = cb; return { data: { subscription: { unsubscribe() {} } } } } },
  rpc: () => { mundo.rpc++; throw new Error('el AuthGate ya no consulta roles desde el navegador') },
  from: () => { mundo.from++; throw new Error('el AuthGate ya no consulta tablas') } })
globalThis.fetch = async (url, init) => {
  mundo.pedidos.push({ url, init }); mundo.enVuelo++; mundo.maxEnVuelo = Math.max(mundo.maxEnVuelo, mundo.enVuelo)
  try { if (mundo.retener) await mundo.retener; const r = mundo.servidor(); return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => { if (r.jsonRoto) throw new SyntaxError('json'); return r.body } } } finally { mundo.enVuelo-- } }
const anterior = Module._load
Module._load = function (req, ...r) {
  if (/(^|\/)supabaseBajoDemanda$/.test(req)) return { cargarSupabase: () => mundo.cargar() }
  if (/(^|\/)borradorCancion$/.test(req)) return { almacenLocal: () => 'alm', borrarBorradores: () => {} }
  return anterior.call(this, req, ...r)
}
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React
const { AuthGateProvider, useAuthGate } = require(path.join(RAIZ, 'lib/AuthGateContext.tsx'))

async function montar() {
  const vistos = []; const Sonda = () => { const g = useAuthGate(); vistos.push(g); return null }
  const raiz = createRoot(new Nodo('div')); await act(async () => { raiz.render(React.createElement(AuthGateProvider, null, React.createElement(Sonda))) })
  await act(async () => { await dormir(60) })
  return { vistos, ultimo: () => vistos[vistos.length - 1], listos: () => vistos.filter(v => v.status === 'ready'), desmontar: () => act(async () => raiz.unmount()) }
}
const sinAcceso = g => g.status === 'ready' ? !g.isOrgAdmin && !g.isOrgOwner && !g.isAnyTeamLeader : g.status !== 'ready'
const revisar = async () => { await act(async () => { mundo.aviso('SIGNED_IN') }); await act(async () => { await dormir(60) }) }

correr(async () => {
  await prueba('sin sesión, sesión sin correo, sesión VENCIDA o con error: «denied», nunca «ready», y NI UNA llamada al servidor', async () => {
    for (const [sesion, errSesion] of [[null, null], [{ user: {} }, null], [{ user: { email: '' } }, null], [null, { name: 'AuthSessionMissingError' }], [null, { name: 'AuthApiError' }]]) {
      mundo = nuevoMundo(); mundo.sesion = sesion; mundo.errSesion = errSesion
      const m = await montar(); assert.equal(m.ultimo().status, 'denied'); assert.equal(m.listos().length, 0); assert.deepEqual(mundo.pedidos, [], 'no se pide nada sin sesión'); await m.desmontar() } })
  await prueba('error de RED al renovar la sesión en el ingreso (AuthRetryableFetchError) y no hay sesión: «denied», sin llamar al servidor', async () => {
    mundo = nuevoMundo(); mundo.sesion = null; mundo.errSesion = { name: 'AuthRetryableFetchError' }
    const m = await montar(); assert.equal(m.ultimo().status, 'denied'); assert.equal(m.listos().length, 0); assert.deepEqual(mundo.pedidos, []); await m.desmontar() })
  await prueba('el servidor NO responde bien (401, 403, 500, 503, sin red, JSON roto, cuerpo vacío o raro, correo ausente) en el ingreso: «denied»; nunca «ready»', async () => {
    const malos = [['401', () => ({ status: 401, body: { error: 'No autorizado' } })], ['403', () => ({ status: 403, body: cuerpo() })], ['500', () => ({ status: 500, body: cuerpo() })], ['503', () => ({ status: 503, body: cuerpo() })],
      ['sin red', () => { throw new TypeError('Failed to fetch') }], ['JSON roto', () => ({ status: 200, jsonRoto: true })], ['null', () => ({ status: 200, body: null })], ['cadena', () => ({ status: 200, body: 'ok' })],
      ['sin correo', () => ({ status: 200, body: cuerpo({ email: undefined }) })], ['correo vacío', () => ({ status: 200, body: cuerpo({ email: '' }) })], ['sin id', () => ({ status: 200, body: cuerpo({ userId: undefined }) })]]
    for (const [nombre, srv] of malos) { mundo = nuevoMundo(); mundo.servidor = srv; const m = await montar(); assert.equal(m.ultimo().status, 'denied', nombre); assert.equal(m.listos().length, 0, nombre); await m.desmontar() } })
  await prueba('el servidor responde por OTRA cuenta que la de la sesión local: «denied» (nunca se muestran roles ajenos)', async () => {
    mundo = nuevoMundo(); mundo.servidor = () => ({ status: 200, body: cuerpo({ userId: 'u2', email: 'otra@ejemplo.test', isOrgAdmin: true, isOrgOwner: true }) })
    const m = await montar(); assert.equal(m.ultimo().status, 'denied'); assert.equal(m.listos().length, 0); await m.desmontar() })
  await prueba('roles: solo `true` exacto concede; valores raros, «incompleto» y «dueño» sin administrador no conceden de más; el camino feliz sí funciona', async () => {
    const casos = [
      ['valores que NO son true exacto (1, «true», objeto)', { isOrgAdmin: 1, isAnyTeamLeader: 'true', isOrgOwner: {} }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['dueño verdadero pero NO administrador (datos incoherentes)', { isOrgAdmin: false, isOrgOwner: true, isAnyTeamLeader: false }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['dueño sin administrador aunque sea líder', { isOrgAdmin: false, isOrgOwner: true, isAnyTeamLeader: true }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: true }],
      ['todo falso', { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['campos de rol ausentes', { isOrgAdmin: undefined, isOrgOwner: undefined, isAnyTeamLeader: undefined }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['incompleto (el servidor avisa que una consulta falló): entra con lo que se confirmó, el resto en falso', { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false, incompleto: true }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['administrador y dueño reales (camino feliz)', { isOrgAdmin: true, isOrgOwner: true }, { isOrgAdmin: true, isOrgOwner: true, isAnyTeamLeader: false }],
      ['líder real', { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: true }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: true }],
    ]
    for (const [nombre, extra, esperado] of casos) {
      mundo = nuevoMundo(); mundo.servidor = () => ({ status: 200, body: cuerpo(extra) }); const m = await montar(), g = m.ultimo()
      assert.equal(g.status, 'ready', nombre); for (const k of Object.keys(esperado)) assert.equal(g[k], esperado[k], `${nombre}: ${k}`)
      for (const v of m.vistos) assert.ok(v.status !== 'ready' || (!v.isOrgAdmin || esperado.isOrgAdmin), `${nombre}: ningún render intermedio concedió administración`)
      await m.desmontar() } })
  await prueba('la persona: un id raro o vacío no se acepta (memberId null) y sin persona se entra SIN ningún permiso de más', async () => {
    for (const memberId of [null, '', 123, {}, undefined]) {
      mundo = nuevoMundo(); mundo.servidor = () => ({ status: 200, body: cuerpo({ memberId, isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }) })
      const m = await montar(), g = m.ultimo(); assert.equal(g.status, 'ready'); assert.equal(g.memberId, null); assert.ok(sinAcceso(g)); await m.desmontar() } })
  await prueba('UNA sola llamada, a /api/sesion, con la sesión del navegador y sin caché; ninguna consulta a Supabase desde el navegador (ni roles ni tablas); y el estado no trae el token del portal', async () => {
    mundo = nuevoMundo(); let soltar; mundo.retener = new Promise(r => { soltar = r })
    const m = await montar(); await act(async () => { await dormir(50) })
    assert.equal(m.ultimo().status, 'loading', 'mientras responde no hay acceso'); assert.equal(mundo.pedidos.length, 1); assert.equal(mundo.pedidos[0].url, '/api/sesion')
    assert.equal(mundo.pedidos[0].init.cache, 'no-store'); assert.equal(mundo.pedidos[0].init.credentials, 'same-origin')
    await act(async () => { soltar(); await dormir(50) }); const g = m.ultimo(); assert.equal(g.status, 'ready'); assert.equal('portalToken' in g, false, 'sin portalToken'); assert.equal(mundo.from, 0, 'sin consultas a tablas'); assert.equal(mundo.rpc, 0, 'sin roles desde el navegador'); assert.equal(mundo.pedidos.length, 1)
    assert.equal(g.email, 'a@ejemplo.test'); assert.equal(g.userId, 'u1'); await m.desmontar() })
  await prueba('revisión SILENCIOSA (volver de segundo plano) con fallas: conserva lo que había, no sube ni baja a nadie', async () => {
    const fallas = [['401', () => ({ status: 401, body: {} })], ['503', () => ({ status: 503, body: {} })], ['sin red', () => { throw new TypeError('Failed to fetch') }], ['JSON roto', () => ({ status: 200, jsonRoto: true })],
      ['incompleto', () => ({ status: 200, body: cuerpo({ isOrgAdmin: false, isOrgOwner: false, incompleto: true }) })], ['«incompleto» ausente', () => ({ status: 200, body: (({ incompleto, ...r }) => r)(cuerpo({ isOrgAdmin: false })) })],
      ['otra cuenta', () => ({ status: 200, body: cuerpo({ userId: 'u9', isOrgAdmin: false }) })]]
    for (const [nombre, f] of fallas) {
      mundo = nuevoMundo(); mundo.servidor = () => ({ status: 200, body: cuerpo({ isOrgAdmin: true, isOrgOwner: true }) })
      const m = await montar(); const antes = JSON.stringify(m.ultimo()); assert.equal(m.ultimo().isOrgOwner, true)
      mundo.servidor = f; await revisar(); assert.equal(JSON.stringify(m.ultimo()), antes, `${nombre}: sigue exactamente igual`); await m.desmontar() } })
  await prueba('revisión silenciosa: una sesión que de verdad terminó quita el acceso («denied»); un rol que de verdad cambió a falso (respuesta completa) baja; uno que de verdad subió, sube', async () => {
    mundo = nuevoMundo(); mundo.servidor = () => ({ status: 200, body: cuerpo({ isOrgAdmin: true, isOrgOwner: true }) }); let m = await montar(); mundo.sesion = null; await revisar(); assert.equal(m.ultimo().status, 'denied'); await m.desmontar()
    mundo = nuevoMundo(); mundo.servidor = () => ({ status: 200, body: cuerpo({ isOrgAdmin: true, isOrgOwner: true }) }); m = await montar(); assert.equal(m.ultimo().isOrgAdmin, true)
    mundo.servidor = () => ({ status: 200, body: cuerpo({ isOrgAdmin: false, isOrgOwner: false }) }); await revisar(); assert.ok(sinAcceso(m.ultimo()))
    mundo.servidor = () => ({ status: 200, body: cuerpo({ isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: true }) }); await revisar(); assert.equal(m.ultimo().isAnyTeamLeader, true); await m.desmontar() })
  await prueba('el código de la puerta no concede nada por defecto: solo compara con true, una excepción de la llamada es «denied», y no habla con Supabase para los roles', async () => {
    const g = fs.readFileSync(path.join(RAIZ, 'lib/AuthGateContext.tsx'), 'utf8')
    assert.ok(/const isOrgAdmin = datos\.isOrgAdmin === true, isAnyTeamLeader = datos\.isAnyTeamLeader === true/.test(g)); assert.ok(/const isOrgOwner = isOrgAdmin && datos\.isOrgOwner === true/.test(g))
    assert.ok(/const incompleto = datos\.incompleto !== false/.test(g), '«incompleto» ausente o raro cuenta como incompleto'); assert.ok(/datos\.userId !== userId/.test(g), 'la respuesta debe ser de la misma cuenta')
    assert.ok(/\} catch \{ datos = null \}/.test(g)); assert.ok(/\{ fallar\(\); return \}/.test(g)); assert.ok(!/\.rpc\(|findMemberByEmail|portalToken|from\('invitations'\)/.test(g), 'sin consultas a Supabase para los roles, ni la consulta muerta')
  })
  terminar(); process.exit(0)
})
