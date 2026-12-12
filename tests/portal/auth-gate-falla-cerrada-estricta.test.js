// La puerta de /home y /admin (lib/AuthGateContext.tsx) FALLA CERRADA, con las consultas del ingreso en PARALELO. Se monta el AuthGateProvider REAL con React y un DOM mínimo, con el cliente de Supabase simulado y controlable.
// Regla: ningún error, excepción, respuesta rara ni sesión vencida CONCEDE acceso ni muestra contenido protegido: un rol solo es verdadero si su consulta respondió sin error y con `true` exacto; «dueño» exige además ser administrador;
// sin sesión válida el estado es «denied»; una revisión silenciosa que falla conserva lo que había (no sube ni baja a nadie). Y las consultas salen juntas, sin la de invitaciones (código muerto).
// Correr: `node tests/portal/auth-gate-falla-cerrada-estricta.test.js`. Sin red.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const { Nodo } = require('./_dom-minimo')
const path = require('path'), fs = require('fs'), Module = require('module')
const ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const dormir = ms => new Promise(r => setTimeout(r, ms))

// ── el mundo simulado: cada consulta devuelve lo que se le diga, o lanza ──
const OK = (data) => ({ data, error: null }), ERR = { data: null, error: { message: 'boom' } }
let mundo
const nuevoMundo = () => ({ cargar: () => Promise.resolve(cliente()), sesion: { user: { id: 'u1', email: 'a@ejemplo.test' } }, errSesion: null,
  rpc: { is_org_admin: () => OK(true), is_any_team_leader: () => OK(false), is_org_owner: () => OK(false) }, miembro: () => ({ status: 'found', id: 'm1' }),
  llamadas: [], enVuelo: 0, maxEnVuelo: 0, retener: null, from: 0, aviso: null })
const cliente = () => ({
  auth: { getSession: async () => ({ data: { session: mundo.sesion }, error: mundo.errSesion }), onAuthStateChange: cb => { mundo.aviso = cb; return { data: { subscription: { unsubscribe() {} } } } } },
  rpc: async nombre => { mundo.llamadas.push(nombre); mundo.enVuelo++; mundo.maxEnVuelo = Math.max(mundo.maxEnVuelo, mundo.enVuelo); try { if (mundo.retener) await mundo.retener; return mundo.rpc[nombre]() } finally { mundo.enVuelo-- } },
  from: () => { mundo.from++; throw new Error('el AuthGate ya no consulta tablas (la consulta de invitaciones era código muerto)') } })
const anterior = Module._load
Module._load = function (req, ...r) {
  if (/(^|\/)supabaseBajoDemanda$/.test(req)) return { cargarSupabase: () => mundo.cargar() }
  if (/(^|\/)borradorCancion$/.test(req)) return { almacenLocal: () => 'alm', borrarBorradores: () => {} }
  if (/(^|\/)findMemberByEmail$/.test(req)) return { findMemberByEmail: async () => { mundo.llamadas.push('persona'); mundo.enVuelo++; mundo.maxEnVuelo = Math.max(mundo.maxEnVuelo, mundo.enVuelo); try { if (mundo.retener) await mundo.retener; return mundo.miembro() } finally { mundo.enVuelo-- } } }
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
  await prueba('sin sesión, sesión sin correo, sesión VENCIDA o con error: «denied», nunca «ready», y ni una consulta de roles ni de personas', async () => {
    for (const [sesion, errSesion] of [[null, null], [{ user: {} }, null], [{ user: { email: '' } }, null], [null, { name: 'AuthSessionMissingError' }], [null, { name: 'AuthApiError' }]]) {
      mundo = nuevoMundo(); mundo.sesion = sesion; mundo.errSesion = errSesion
      const m = await montar(); assert.equal(m.ultimo().status, 'denied'); assert.equal(m.listos().length, 0); assert.deepEqual(mundo.llamadas, [], 'no se consulta nada sin sesión'); await m.desmontar() } })
  await prueba('error de RED al renovar la sesión en el ingreso (AuthRetryableFetchError) y no hay sesión: «denied», sin consultar roles', async () => {
    mundo = nuevoMundo(); mundo.sesion = null; mundo.errSesion = { name: 'AuthRetryableFetchError' }
    const m = await montar(); assert.equal(m.ultimo().status, 'denied'); assert.equal(m.listos().length, 0); assert.deepEqual(mundo.llamadas, []); await m.desmontar() })
  await prueba('una consulta de rol FALLA (error): ESE rol queda en falso y nada se concede de más; las otras siguen valiendo; «dueño» sin administrador es falso', async () => {
    const casos = [
      ['admin con error', { is_org_admin: () => ERR, is_any_team_leader: () => OK(false), is_org_owner: () => OK(true) }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['líder con error', { is_org_admin: () => OK(false), is_any_team_leader: () => ERR, is_org_owner: () => OK(false) }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['dueño con error (administrador sí)', { is_org_admin: () => OK(true), is_any_team_leader: () => OK(false), is_org_owner: () => ERR }, { isOrgAdmin: true, isOrgOwner: false, isAnyTeamLeader: false }],
      ['todas con error', { is_org_admin: () => ERR, is_any_team_leader: () => ERR, is_org_owner: () => ERR }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['dueño verdadero pero NO administrador (datos incoherentes)', { is_org_admin: () => OK(false), is_any_team_leader: () => OK(false), is_org_owner: () => OK(true) }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['error y data verdadera a la vez (respuesta rara)', { is_org_admin: () => ({ data: true, error: { message: 'x' } }), is_any_team_leader: () => ({ data: true, error: { message: 'x' } }), is_org_owner: () => ({ data: true, error: { message: 'x' } }) }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['valores que NO son true exacto (1, «true», objeto)', { is_org_admin: () => OK(1), is_any_team_leader: () => OK('true'), is_org_owner: () => OK({}) }, { isOrgAdmin: false, isOrgOwner: false, isAnyTeamLeader: false }],
      ['administrador y dueño reales (camino feliz)', { is_org_admin: () => OK(true), is_any_team_leader: () => OK(false), is_org_owner: () => OK(true) }, { isOrgAdmin: true, isOrgOwner: true, isAnyTeamLeader: false }],
    ]
    for (const [nombre, rpc, esperado] of casos) {
      mundo = nuevoMundo(); mundo.rpc = rpc; const m = await montar(), g = m.ultimo()
      assert.equal(g.status, 'ready', nombre); for (const k of Object.keys(esperado)) assert.equal(g[k], esperado[k], `${nombre}: ${k}`)
      for (const v of m.vistos) assert.ok(v.status !== 'ready' || (!v.isOrgAdmin || esperado.isOrgAdmin), `${nombre}: ningún render intermedio concedió administración`)
      await m.desmontar() } })
  await prueba('una consulta LANZA una excepción (sin red, cliente caído) o la búsqueda de la persona lanza: «denied»; nunca «ready»', async () => {
    for (const [nombre, f] of [['admin', m => { m.rpc.is_org_admin = () => { throw new Error('red') } }], ['líder', m => { m.rpc.is_any_team_leader = () => { throw new Error('red') } }],
      ['dueño', m => { m.rpc.is_org_owner = () => { throw new Error('red') } }], ['persona', m => { m.miembro = () => { throw new Error('red') } }]]) {
      mundo = nuevoMundo(); f(mundo); const m = await montar(); assert.equal(m.ultimo().status, 'denied', nombre); assert.equal(m.listos().length, 0, nombre); await m.desmontar() } })
  await prueba('la búsqueda de la persona da error o no la encuentra: se entra SIN persona (memberId null) pero sin ningún permiso de más', async () => {
    for (const r of [{ status: 'error', message: 'x' }, { status: 'not-found' }, { status: 'ambiguous' }]) {
      mundo = nuevoMundo(); mundo.rpc = { is_org_admin: () => OK(false), is_any_team_leader: () => OK(false), is_org_owner: () => OK(false) }; mundo.miembro = () => r
      const m = await montar(), g = m.ultimo(); assert.equal(g.status, 'ready'); assert.equal(g.memberId, null); assert.ok(sinAcceso(g)); await m.desmontar() } })
  await prueba('las consultas salen JUNTAS (hasta 4 a la vez), no una tras otra; y el estado ya no trae el token del portal ni consulta tablas', async () => {
    mundo = nuevoMundo(); let soltar; mundo.retener = new Promise(r => { soltar = r })
    const m = await montar(); await act(async () => { await dormir(50) })
    assert.equal(m.ultimo().status, 'loading', 'mientras responden no hay acceso'); assert.equal(mundo.maxEnVuelo, 4, 'roles (3) y persona a la vez'); assert.deepEqual(mundo.llamadas.slice().sort(), ['is_any_team_leader', 'is_org_admin', 'is_org_owner', 'persona'])
    await act(async () => { soltar(); await dormir(50) }); const g = m.ultimo(); assert.equal(g.status, 'ready'); assert.equal('portalToken' in g, false, 'sin portalToken'); assert.equal(mundo.from, 0, 'sin consultas a tablas'); await m.desmontar() })
  await prueba('revisión SILENCIOSA (volver de segundo plano) con fallas: conserva lo que había, no sube ni baja a nadie', async () => {
    const fallas = [['error de admin', m => { m.rpc.is_org_admin = () => ERR }], ['error de líder', m => { m.rpc.is_any_team_leader = () => ERR }], ['error de dueño', m => { m.rpc.is_org_owner = () => ERR }],
      ['excepción de red', m => { m.rpc.is_org_admin = () => { throw new Error('red') } }], ['persona con error', m => { m.miembro = () => ({ status: 'error', message: 'x' }) }]]
    for (const [nombre, f] of fallas) {
      mundo = nuevoMundo(); mundo.rpc = { is_org_admin: () => OK(true), is_any_team_leader: () => OK(false), is_org_owner: () => OK(true) }
      const m = await montar(); const antes = JSON.stringify(m.ultimo()); assert.equal(m.ultimo().isOrgOwner, true)
      f(mundo); await revisar(); assert.equal(JSON.stringify(m.ultimo()), antes, `${nombre}: sigue exactamente igual`); await m.desmontar() } })
  await prueba('revisión silenciosa: una sesión que de verdad terminó quita el acceso («denied»); un rol que de verdad cambió a falso (sin error) baja; uno que de verdad subió, sube', async () => {
    mundo = nuevoMundo(); let m = await montar(); mundo.sesion = null; await revisar(); assert.equal(m.ultimo().status, 'denied'); await m.desmontar()
    mundo = nuevoMundo(); m = await montar(); assert.equal(m.ultimo().isOrgAdmin, true); mundo.rpc.is_org_admin = () => OK(false); mundo.rpc.is_org_owner = () => OK(false); await revisar(); assert.ok(sinAcceso(m.ultimo())); await m.desmontar() })
  await prueba('la lógica de acceso sigue ÚNICAMENTE en el servidor de base: el código no concede nada por defecto (ninguna rama pone un rol en verdadero sin comparar con true)', async () => {
    const g = fs.readFileSync(path.join(RAIZ, 'lib/AuthGateContext.tsx'), 'utf8')
    assert.ok(/const isOrgAdmin = !e1 && esAdmin === true, isAnyTeamLeader = !e2 && esLider === true/.test(g)); assert.ok(/const isOrgOwner = isOrgAdmin && !e3 && esDueno === true/.test(g))
    assert.ok(/\} catch \{ fallar\(\); return \}/.test(g), 'una excepción en el ingreso es «denied»'); assert.ok(!/portalToken|from\('invitations'\)/.test(g), 'sin la consulta muerta')
  })
  terminar(); process.exit(0)
})
