// GET /api/sesion (los hechos de la sesión para la puerta de /home y /admin) y lib/sesion/resolverSesion.ts. Reglas:
//  · sin sesión verificada (o sin correo) 401, sin tocar la base; la identidad sale SOLO de getUser (la ruta ni lee parámetros ni cuerpo);
//  · las consultas van con la sesión de la persona (createServerSupabase), NUNCA con la llave de servicio: el alcance es el que ya tenía desde el navegador;
//  · un rol es verdadero solo sin error y con `true` exacto; «dueño» solo si además es administrador; una consulta con error deja ese dato en falso y marca `incompleto`; una excepción es 503 sin datos;
//  · las cuatro consultas salen juntas; la respuesta trae SOLO los campos de la lista (si alguien agrega uno, falla), sin caché, y la cabecera Server-Timing solo después de la identidad.
// Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
const dormir = ms => new Promise(r => setTimeout(r, ms))

let w
const nuevo = () => ({ user: { id: 'u1', email: 'Ana@Ejemplo.test' }, rpc: { is_org_admin: () => ({ data: true, error: null }), is_any_team_leader: () => ({ data: false, error: null }), is_org_owner: () => ({ data: true, error: null }) },
  miembros: [{ id: 'm1', email: 'ana@ejemplo.test', nombre: 'Ana' }], errMiembros: null, llamadas: [], args: [], enVuelo: 0, max: 0, from: [] })
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({
  auth: { getUser: async () => { w.llamadas.push('getUser'); return { data: { user: w.user } } } },
  rpc: async (fn, a) => { w.llamadas.push(fn); w.args.push([fn, a]); w.enVuelo++; w.max = Math.max(w.max, w.enVuelo); try { await dormir(5); return w.rpc[fn]() } finally { w.enVuelo-- } },
  from: t => { w.from.push(t); const q = { select: () => q, ilike: () => q, limit: async () => { w.llamadas.push('persona'); w.enVuelo++; w.max = Math.max(w.max, w.enVuelo); try { await dormir(5); return w.errMiembros ? { data: null, error: w.errMiembros } : { data: w.miembros, error: null } } finally { w.enVuelo-- } } }; return q } }) }
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => { throw new Error('/api/sesion NO usa la llave de servicio') } }
const ruta = require(resolver(path.join(RAIZ, 'app/api/sesion/route')))
const fuente = n => fs.readFileSync(path.join(RAIZ, n), 'utf8')
const CAMPOS = ['email', 'incompleto', 'isAnyTeamLeader', 'isOrgAdmin', 'isOrgOwner', 'memberId', 'userId']
const ERR = { data: null, error: { message: 'boom' } }, OK = data => ({ data, error: null })

correr(async () => {
  await prueba('sin sesión o sin correo: 401, no-store, y no se toca la base (ni roles ni personas)', async () => {
    for (const u of [null, { id: 'u1' }, { id: 'u1', email: '' }, { email: 'a@b.test' }]) {
      w = nuevo(); w.user = u; const r = await ruta.GET(); assert.equal(r.status, 401); assert.equal(r.headers['Cache-Control'], 'no-store'); assert.deepEqual(w.llamadas, ['getUser']); assert.ok(!('Server-Timing' in r.headers), 'sin cabecera de tiempos antes de la identidad'); assert.equal(r.body.userId, undefined) } })
  await prueba('administrador y dueño: los hechos de ESA sesión (correo y id verificados), memberId de la persona, solo los campos de la lista y sin caché', async () => {
    w = nuevo(); const r = await ruta.GET(); assert.equal(r.status, 200); assert.equal(r.headers['Cache-Control'], 'no-store')
    assert.deepEqual(Object.keys(r.body).sort(), CAMPOS); assert.deepEqual(r.body, { email: 'Ana@Ejemplo.test', userId: 'u1', memberId: 'm1', isOrgAdmin: true, isOrgOwner: true, isAnyTeamLeader: false, incompleto: false })
    assert.match(r.headers['Server-Timing'] || '', /sesion;dur=/); assert.match(r.headers['Server-Timing'], /lectura;dur=/) })
  await prueba('cada rol por separado: líder (sin administración ni dueño), administrador sin ser dueño, sin ningún rol', async () => {
    const casos = [['líder', { is_org_admin: () => OK(false), is_any_team_leader: () => OK(true), is_org_owner: () => OK(false) }, [false, false, true]],
      ['administrador sin ser dueño', { is_org_admin: () => OK(true), is_any_team_leader: () => OK(false), is_org_owner: () => OK(false) }, [true, false, false]],
      ['sin rol', { is_org_admin: () => OK(false), is_any_team_leader: () => OK(false), is_org_owner: () => OK(false) }, [false, false, false]]]
    for (const [n, rpc, [a, d, l]] of casos) { w = nuevo(); w.rpc = rpc; const { body: b } = await ruta.GET(); assert.deepEqual([b.isOrgAdmin, b.isOrgOwner, b.isAnyTeamLeader], [a, d, l], n); assert.equal(b.incompleto, false, n) } })
  await prueba('una consulta de rol con ERROR: ese dato en falso e `incompleto`; «dueño» sin administrador y valores que no son true exacto NO conceden', async () => {
    const casos = [
      ['admin con error', { is_org_admin: () => ERR, is_any_team_leader: () => OK(false), is_org_owner: () => OK(true) }, [false, false, false], true],
      ['líder con error', { is_org_admin: () => OK(false), is_any_team_leader: () => ERR, is_org_owner: () => OK(false) }, [false, false, false], true],
      ['dueño con error (administrador sí)', { is_org_admin: () => OK(true), is_any_team_leader: () => OK(false), is_org_owner: () => ERR }, [true, false, false], true],
      ['todas con error', { is_org_admin: () => ERR, is_any_team_leader: () => ERR, is_org_owner: () => ERR }, [false, false, false], true],
      ['dueño verdadero pero NO administrador', { is_org_admin: () => OK(false), is_any_team_leader: () => OK(false), is_org_owner: () => OK(true) }, [false, false, false], false],
      ['error y data verdadera a la vez', { is_org_admin: () => ({ data: true, error: { message: 'x' } }), is_any_team_leader: () => ({ data: true, error: { message: 'x' } }), is_org_owner: () => ({ data: true, error: { message: 'x' } }) }, [false, false, false], true],
      ['valores que NO son true exacto (1, «true», objeto)', { is_org_admin: () => OK(1), is_any_team_leader: () => OK('true'), is_org_owner: () => OK({}) }, [false, false, false], false]]
    for (const [n, rpc, [a, d, l], inc] of casos) { w = nuevo(); w.rpc = rpc; const { body: b } = await ruta.GET(); assert.deepEqual([b.isOrgAdmin, b.isOrgOwner, b.isAnyTeamLeader], [a, d, l], n); assert.equal(b.incompleto, inc, n) } })
  await prueba('la búsqueda de la persona: no encontrada o ambigua (dos correos que solo cambian mayúsculas) → memberId null, sin permisos de más; con error → null e `incompleto`; igualdad exacta (no comodines)', async () => {
    w = nuevo(); w.miembros = []; let b = (await ruta.GET()).body; assert.equal(b.memberId, null); assert.equal(b.incompleto, false)
    w = nuevo(); w.miembros = [{ id: 'm1', email: 'ana@ejemplo.test', nombre: 'A' }, { id: 'm2', email: 'ANA@ejemplo.test', nombre: 'B' }]; b = (await ruta.GET()).body; assert.equal(b.memberId, null, 'ambigua'); assert.equal(b.incompleto, false)
    w = nuevo(); w.miembros = [{ id: 'm3', email: 'otra@ejemplo.test', nombre: 'O' }]; b = (await ruta.GET()).body; assert.equal(b.memberId, null, 'otro correo que el comodín dejó pasar')
    w = nuevo(); w.errMiembros = { message: 'boom' }; b = (await ruta.GET()).body; assert.equal(b.memberId, null); assert.equal(b.incompleto, true) })
  await prueba('una EXCEPCIÓN (sin red, cliente caído) en cualquier consulta: 503, sin datos de la persona ni de roles', async () => {
    for (const f of [m => { m.rpc.is_org_admin = () => { throw new Error('red') } }, m => { m.rpc.is_any_team_leader = () => { throw new Error('red') } }, m => { m.rpc.is_org_owner = () => { throw new Error('red') } }]) {
      w = nuevo(); f(w); const r = await ruta.GET(); assert.equal(r.status, 503); assert.equal(r.headers['Cache-Control'], 'no-store'); assert.deepEqual(Object.keys(r.body), ['error']); assert.ok(!JSON.stringify(r.body).includes('u1')) } })
  await prueba('las cuatro consultas salen JUNTAS (hasta 4 a la vez), con el correo VERIFICADO de la sesión y la organización de la app; la identidad sale de getUser', async () => {
    w = nuevo(); await ruta.GET(); assert.equal(w.max, 4); assert.deepEqual(w.llamadas.slice(1).sort(), ['is_any_team_leader', 'is_org_admin', 'is_org_owner', 'persona'])
    for (const [, a] of w.args) { assert.equal(a.p_email, 'Ana@Ejemplo.test'); assert.equal(a.p_organization_id, '00000000-0000-0000-0000-000000000001') } assert.deepEqual(w.from, ['members']) })
  await prueba('el código: la sesión de la persona y nunca la llave de servicio; GET sin parámetros ni cuerpo; los roles solo se comparan con true; el cliente de servicio ni se importa', () => {
    const r = fuente('app/api/sesion/route.ts'), l = fuente('lib/sesion/resolverSesion.ts')
    for (const s of [r, l]) assert.ok(!/createAdminSupabase|supabase\/admin|SERVICE_ROLE/.test(s.replace(/\/\/[^\n]*/g, '')), 'sin llave de servicio')
    assert.ok(/export async function GET\(\) \{/.test(r), 'GET no recibe la petición: ningún parámetro ni cuerpo puede cambiar de quién se habla'); assert.ok(/auth\.getUser\(\)/.test(r) && /createServerSupabase\(\)/.test(r))
    assert.ok(/const isOrgAdmin = !admin\.error && admin\.data === true/.test(l) && /const isAnyTeamLeader = !lider\.error && lider\.data === true/.test(l) && /const isOrgOwner = isOrgAdmin && !dueno\.error && dueno\.data === true/.test(l))
    assert.ok(/status: 401/.test(r) && /status: 503/.test(r)) })
  terminar()
})
