// GET /api/lider/inicio (todo /home en una llamada), lib/lider/inicio.ts y lib/lider/pedirInicio.ts. Reglas:
//  · sin sesión 401; parámetros mal formados 400; sin rol de administrador ni de líder 403 (el mismo genérico); un error al comprobar el rol 503 y NO concede; en ninguno de esos casos se lee ni una tabla;
//  · personas y convocatorias se leen con la llave de servicio, limitadas a la organización y solo DESPUÉS de comprobar el rol; todo lo demás, con la sesión de la persona: cada rol recibe lo que la base le entrega (el líder: service_position_slots y organization_members vacíos, y solo su equipo en team_members);
//  · NINGUNA consulta pide `*` ni `token`; /home ya no lee team_tools (nunca la usaba); las columnas son las de la lista;
//  · el próximo servicio se elige igual que en el navegador (hora de pared), `servicio` fuerza uno, el segundo es el siguiente; las ventanas y las canciones con acordes salen como antes;
//  · una consulta esencial que falla es 503 (la pantalla muestra «Reintentar»); las secundarias quedan vacías, como antes.
// Correr: `npm run test:auth`.
process.env.TZ = 'America/Santiago'
const { assert, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => crearDb(W, true) }

// ── una base simulada: cada tabla devuelve sus filas (con filtros eq/is/in/order) y deja constancia de cada consulta ──
let sesion, log
const filtrar = (filas, fs_) => fs_.reduce((acc, f) => acc.filter(f), filas)
function crearDb(w, servicio = false) {
  const q = t => { const st = { t, cols: '', filtros: [], orden: null }
    const api = { select: c => { st.cols = c; return api }, eq: (k, v) => { if (k === 'organization_id') st.org = true; st.filtros.push(r => r[k] === v); return api }, limit: () => api, ilike: (k, v) => { st.filtros.push(r => String(r[k] || '').toLowerCase() === v.toLowerCase()); return api }, is: (k, v) => { st.filtros.push(r => (r[k] ?? null) === v); return api }, in: (k, arr) => { st.filtros.push(r => arr.includes(r[k])); return api },
      order: (k, o) => { st.orden = [k, !o || o.ascending !== false]; return api },
      then: (ok, ko) => { log.push({ t, cols: st.cols, servicio, org: st.org === true }); let filas = filtrar(w.tablas[t] || [], st.filtros); if (st.orden) { const [k, asc] = st.orden; filas = filas.slice().sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)) }
        const error = w.errores[t] ? { message: 'boom' } : null; return Promise.resolve(error ? { data: null, error } : { data: filas, error: null }).then(ok, ko) } }
    return api }
  return { auth: { getUser: async () => ({ data: { user: sesion } }) }, from: q,
    rpc: (fn, a) => { log.push({ rpc: fn, a }); if (w.lanza === fn) throw new Error('red'); if (fn === 'team_blocks_in_range_v2') return Promise.resolve({ data: w.tablas.bloqueos || [], error: w.errores.bloqueos ? { message: 'x' } : null })
      return Promise.resolve(w.rpc[fn] || { data: null, error: { message: 'x' } }) } }
}
let W
stubs['@/lib/supabase-server'] = { createServerSupabase: () => crearDb(W) }
const ruta = require(resolver(path.join(RAIZ, 'app/api/lider/inicio/route'))), lib = require(resolver(path.join(RAIZ, 'lib/lider/inicio'))), ped = require(resolver(path.join(RAIZ, 'lib/lider/pedirInicio')))
const fuente = n => fs.readFileSync(path.join(RAIZ, n), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const OK = d => ({ data: d, error: null })
const PARAMS = { ahora: '2026-12-13T09:00:00', desde: '2026-09-13', hasta: '2026-12-13', bloqueosDesde: '2025-11-08', bloqueosHasta: '2029-02-10' }
const pedir = (extra = {}, quitar = []) => { const p = { ...PARAMS, ...extra }; for (const k of quitar) delete p[k]; const u = new URL('http://x/api/lider/inicio'); for (const [k, v] of Object.entries(p)) if (v !== null) u.searchParams.set(k, v); return ruta.GET({ nextUrl: u }) }
const S = { id: n => U(100 + n) }, SV = [
  { id: S.id(1), fecha: '2026-12-06', titulo: 'Pasado', hora_inicio: '10:00:00', hora_fin: '12:00:00', tipo: 'servicio', kind: 'service' },
  { id: S.id(2), fecha: '2026-12-13', titulo: 'Hoy', hora_inicio: '10:00:00', hora_fin: '12:00:00', tipo: 'servicio', kind: 'service' },
  { id: S.id(3), fecha: '2026-12-13', titulo: 'Ensayo de hoy', hora_inicio: '19:00:00', hora_fin: '21:00:00', tipo: 'ensayo', kind: 'rehearsal' },
  { id: S.id(4), fecha: '2026-12-20', titulo: 'Siguiente', hora_inicio: '10:00:00', hora_fin: null, tipo: 'servicio', kind: 'service' },
  { id: S.id(5), fecha: '2026-12-27', titulo: 'Tercero', hora_inicio: '10:00:00', hora_fin: '12:00:00', tipo: 'servicio', kind: 'service' }]
const ORG = '00000000-0000-0000-0000-000000000001'
const mundo = (rol = 'admin') => {
  const admin = rol === 'admin', lider = rol === 'lider'
  return { rol, errores: {}, lanza: null, rpc: { is_org_admin: OK(admin), is_any_team_leader: OK(lider) }, tablas: {
    members: [{ id: U(1), nombre: 'Ana', email: 'a@e.test', organization_id: ORG }, { id: U(2), nombre: 'Beto', organization_id: ORG }, { id: U(3), nombre: 'De otra organización', organization_id: U(98) }], teams: [{ id: U(10), organization_id: '00000000-0000-0000-0000-000000000001', name: 'Alabanza', archived_at: null, sort_order: 1 }],
    team_positions: [{ id: U(20), organization_id: '00000000-0000-0000-0000-000000000001', team_id: U(10), archived_at: null, sort_order: 1 }],
    team_members: [{ id: U(30), organization_id: '00000000-0000-0000-0000-000000000001', member_id: U(1), team_id: U(10), is_leader: true }], team_member_positions: [{ team_member_id: U(30), team_position_id: U(20) }],
    services: [...SV.map(s => ({ ...s, organization_id: ORG })), { id: U(199), fecha: '2026-12-13', titulo: 'De otra organización', hora_inicio: '08:00:00', hora_fin: '23:00:00', tipo: 'servicio', organization_id: U(98) }], bloqueos: [{ team_id: U(10), member_id: U(2), blocked_date: '2026-12-20' }],
    organization_members: admin ? [{ organization_id: '00000000-0000-0000-0000-000000000001', person_id: U(1), role: 'owner' }] : [],      // el líder no puede leerla (política de la base): vacía
    banda_assignments: [{ id: U(40), service_id: S.id(2), team_position_id: U(20), slot_index: 1, member_id: U(1) }, { id: U(41), service_id: S.id(4), team_position_id: U(20), slot_index: 1, member_id: U(2) }, { id: U(42), service_id: S.id(1), team_position_id: U(20), member_id: U(2) }],
    service_position_slots: admin ? [{ id: U(50), service_id: S.id(2), team_position_id: U(20), slots_needed: 2 }, { id: U(51), service_id: S.id(4), team_position_id: U(20), slots_needed: 3 }] : [],      // el líder no puede leerla: vacía
    invitations: [{ id: U(60), service_id: S.id(2), member_id: U(1), team_id: U(10), status: 'confirmado' }, { id: U(61), service_id: S.id(4), member_id: U(2), team_id: U(10), status: 'pendiente' }, { id: U(62), service_id: S.id(1), member_id: U(2), team_id: U(10), status: 'declinado' }],
    service_blocks: [{ id: U(70), service_id: S.id(2), orden: 2, tipo: 'cancion', song_id: U(90) }, { id: U(71), service_id: S.id(2), orden: 1, tipo: 'bloque', song_id: null }, { id: U(72), service_id: S.id(2), orden: 3, tipo: 'cancion', song_id: U(91) }],
    song_sections: [{ song_id: U(90) }, { song_id: U(90) }] } }
}
const leidas = () => log.filter(l => l.t).map(l => l.t)

correr(async () => {
  await prueba('sin sesión: 401 y no se lee nada; correo ausente igual', async () => {
    for (const u of [null, { id: 'u1' }, { id: 'u1', email: '' }]) { W = mundo(); log = []; sesion = u; const r = await pedir(); assert.equal(r.status, 401); assert.equal(r.headers['Cache-Control'], 'no-store'); assert.deepEqual(log, []); assert.ok(!('Server-Timing' in r.headers)) } })
  await prueba('parámetros mal formados: 400 y no se lee ni una tabla (ahora, fechas, servicio, ventanas desmedidas o al revés)', async () => {
    const malos = [{ ahora: '2026-12-13 09:00:00' }, { ahora: 'hoy' }, { ahora: '2026-12-13T09:00' }, { desde: '2026-13-01' }, { desde: '2026-02-30' }, { hasta: "2026-12-13'); drop" }, { bloqueosDesde: '' }, { servicio: 'no-es-un-id' },
      { desde: '2020-01-01' }, { desde: '2026-12-14', hasta: '2026-12-13' }, { bloqueosDesde: '2000-01-01' }]
    for (const m of malos) { W = mundo(); log = []; sesion = { id: 'u1', email: 'a@e.test' }; const r = await pedir(m); assert.equal(r.status, 400, JSON.stringify(m)); assert.deepEqual(leidas(), [], JSON.stringify(m)) }
    for (const k of ['ahora', 'desde', 'hasta', 'bloqueosDesde', 'bloqueosHasta']) { W = mundo(); log = []; sesion = { id: 'u1', email: 'a@e.test' }; assert.equal((await pedir({}, [k])).status, 400, 'falta ' + k) } })
  await prueba('sin rol (ni administrador ni líder): 403 genérico y no se lee nada; error o excepción al comprobar el rol: 503 y no concede', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }
    W = mundo('nadie'); log = []; let r = await pedir(); assert.equal(r.status, 403); assert.deepEqual(r.body, { error: 'No autorizado' }); assert.deepEqual(leidas(), [])
    for (const f of [w => { w.rpc.is_org_admin = { data: null, error: { message: 'x' } } }, w => { w.rpc.is_any_team_leader = { data: null, error: { message: 'x' } } }, w => { w.lanza = 'is_org_admin' }, w => { w.lanza = 'is_any_team_leader' }]) {
      W = mundo('admin'); f(W); log = []; r = await pedir(); assert.equal(r.status, 503); assert.deepEqual(Object.keys(r.body), ['error']); assert.deepEqual(leidas(), []) }
    W = mundo('nadie'); W.rpc.is_org_admin = OK(1); W.rpc.is_any_team_leader = OK('true'); log = []; assert.equal((await pedir()).status, 403, 'solo true exacto') })
  await prueba('administrador y líder entran; la persona sale de la sesión; los roles se comprueban con su correo y la organización de la app', async () => {
    for (const rol of ['admin', 'lider']) { W = mundo(rol); log = []; sesion = { id: 'u1', email: 'Ana@E.test' }; const r = await pedir(); assert.equal(r.status, 200, rol); assert.equal(r.headers['Cache-Control'], 'no-store'); assert.equal(r.headers['X-Usuario-Id'], 'u1', 'el id de quien pregunta, sacado de la sesión'); assert.match(r.headers['Server-Timing'], /sesion;dur=/)
      for (const l of log.filter(l => l.rpc && l.rpc !== 'team_blocks_in_range_v2')) { assert.equal(l.a.p_email, 'Ana@E.test'); assert.equal(l.a.p_organization_id, '00000000-0000-0000-0000-000000000001') } } })
  await prueba('MISMO ALCANCE POR ROL: se entrega exactamente lo que la base da a la sesión; el líder recibe vacío en service_position_slots y organization_members (roles), no se amplía nada', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }
    W = mundo('admin'); let { body: a } = await pedir(); W = mundo('lider'); let { body: l } = await pedir()
    assert.deepEqual(a.roles.map(r => [r.person_id, r.role]), [[U(1), 'owner']]); assert.deepEqual(l.roles, [], 'un líder no puede leer organization_members: vacío, no null')
    assert.equal(a.proximo.slots.length, 1); assert.deepEqual(l.proximo.slots, [], 'service_position_slots vacío para el líder'); assert.deepEqual(l.segundo.slots, [])
    assert.deepEqual(Object.keys(a).sort(), Object.keys(l).sort(), 'la misma forma para los dos roles'); assert.equal('teamTools' in a, false, 'team_tools ya no se lee ni se devuelve')
    W = mundo('lider'); W.tablas.team_members = []; assert.deepEqual((await pedir()).body.teamMembers, [], 'lo que la base no entrega, la ruta no lo inventa') })
  await prueba('NINGUNA consulta pide `*` ni `token`; team_tools no se lee; todas las columnas son las de la lista; la llave de servicio, solo para personas y convocatorias', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }; W = mundo('admin'); log = []; await pedir()
    for (const l of log.filter(l => l.t)) { assert.ok(!/\*/.test(l.cols), `${l.t}: ${l.cols}`); assert.ok(!/token/i.test(l.cols), `${l.t} pide token`); assert.ok(l.cols.length > 0, `${l.t} sin columnas`) }
    assert.ok(!leidas().includes('team_tools')); const usadas = new Set(leidas()); for (const t of ['members', 'teams', 'team_positions', 'team_members', 'team_member_positions', 'services', 'organization_members', 'banda_assignments', 'service_position_slots', 'invitations', 'service_blocks', 'song_sections']) assert.ok(usadas.has(t), t)
    for (const v of Object.values(lib.COLUMNAS_INICIO)) { assert.ok(!/\*|token/i.test(v), v) }
    assert.deepEqual([...new Set(log.filter(l => l.t && l.servicio).map(l => l.t))].sort(), ['invitations', 'members']); assert.ok(log.filter(l => l.t === 'invitations').every(l => l.servicio), 'ninguna convocatoria con la sesión')
    for (const l of log.filter(l => ['members', 'services'].includes(l.t))) assert.ok(l.org, `${l.t}: solo su organización`)
    const { body: b } = await pedir(); assert.ok(!JSON.stringify(b).includes('De otra organización'), 'ni personas ni servicios de otra organización'); assert.equal(b.proximo.servicioId, S.id(2))
    assert.ok(!/members.*dirección|direccion|genero|estado_civil|chart_prefs|instrumentos|fecha_aniversario|letra|lyrics/i.test(lib.COLUMNAS_INICIO.members + lib.COLUMNAS_INICIO.banda + lib.COLUMNAS_INICIO.bloques), 'sin datos que /home no muestra') })
  await prueba('el próximo servicio: el primero que no es ensayo y todavía no terminó (hora de pared); sin hora de fin vale 14:00; si todos pasaron, el último; el segundo es el siguiente', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }
    for (const [ahora, prox, seg] of [['2026-12-13T09:00:00', 2, 4], ['2026-12-13T11:59:59', 2, 4], ['2026-12-13T12:00:00', 4, 5], ['2026-12-13T15:00:00', 4, 5], ['2026-12-20T14:00:00', 5, null], ['2026-12-31T00:00:00', 5, null], ['2026-01-01T00:00:00', 1, 2]]) {
      W = mundo('admin'); const { body } = await pedir({ ahora }); assert.equal(body.proximo.servicioId, S.id(prox), ahora); assert.equal(body.segundo ? body.segundo.servicioId : null, seg ? S.id(seg) : null, ahora) } })
  await prueba('«servicio» fuerza cuál es el próximo (el segundo es el siguiente); un id que no existe, o un ensayo, cae al cálculo normal', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }; W = mundo('admin'); let { body } = await pedir({ servicio: S.id(4) }); assert.equal(body.proximo.servicioId, S.id(4)); assert.equal(body.segundo.servicioId, S.id(5)); assert.deepEqual(body.proximo.invitaciones.map(i => i.id), [U(61)])
    ;({ body } = await pedir({ servicio: U(999) })); assert.equal(body.proximo.servicioId, S.id(2)); ;({ body } = await pedir({ servicio: S.id(3) })); assert.equal(body.proximo.servicioId, S.id(2), 'un ensayo no es «próximo servicio»') })
  await prueba('el detalle sale del servicio elegido (banda con la persona, cupos, convocatoria sin token, bloques en orden con el nombre de la canción) y las canciones con acordes', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }; W = mundo('admin'); log = []; const { body: b } = await pedir()
    assert.deepEqual(b.proximo.banda.map(x => x.id), [U(40)]); assert.deepEqual(b.proximo.slots.map(x => x.id), [U(50)]); assert.deepEqual(b.proximo.invitaciones.map(x => x.id), [U(60)]); assert.deepEqual(b.proximo.bloques.map(x => x.id), [U(71), U(70), U(72)], 'ordenados por «orden»')
    assert.deepEqual(b.conAcordes, [U(90)], 'solo las canciones que tienen secciones, sin repetir'); assert.deepEqual(b.segundo.banda.map(x => x.id), [U(41)])
    const sec = log.find(l => l.t === 'song_sections'); assert.ok(sec, 'se consultan las secciones'); W = mundo('admin'); W.tablas.service_blocks = [{ id: U(71), service_id: S.id(2), orden: 1, tipo: 'bloque', song_id: null }]; log = []; const r2 = await pedir(); assert.ok(!leidas().includes('song_sections'), 'sin canciones, no se consulta'); assert.deepEqual(r2.body.conAcordes, []) })
  await prueba('las ventanas: banda e invitaciones de los servicios (no ensayos) dentro de «desde/hasta»; sin servicios en la ventana, vacío y sin consultas; bloqueos de la función de la base', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }; W = mundo('admin'); let { body: b } = await pedir(); assert.deepEqual(b.ventana.banda.map(x => x.id).sort(), [U(40), U(42)].sort(), 'solo servicios de la ventana: el de dentro de 7 días queda fuera'); assert.deepEqual(b.ventana.invitaciones.map(x => x.id).sort(), [U(60), U(62)].sort())
    ;({ body: b } = await pedir({ desde: '2026-12-13', hasta: '2026-12-13' })); assert.deepEqual(b.ventana.invitaciones.map(i => i.service_id), [S.id(2)], 'solo el servicio de ese día; el ensayo no cuenta')
    W = mundo('admin'); log = []; ;({ body: b } = await pedir({ desde: '2020-01-01', hasta: '2020-02-01' })); assert.deepEqual(b.ventana, { banda: [], invitaciones: [] }); assert.deepEqual(b.bloqueos.map(x => x.member_id), [U(2)]); const bl = log.find(l => l.rpc === 'team_blocks_in_range_v2'); assert.deepEqual(bl.a, { p_from: PARAMS.bloqueosDesde, p_to: PARAMS.bloqueosHasta }) })
  await prueba('consulta ESENCIAL que falla (personas, equipos, posiciones, integrantes, servicios): 503 (la pantalla muestra «Reintentar»); las secundarias quedan vacías o null, como antes', async () => {
    sesion = { id: 'u1', email: 'a@e.test' }
    for (const t of ['members', 'teams', 'team_positions', 'team_members', 'services']) { W = mundo('admin'); W.errores[t] = true; const r = await pedir(); assert.equal(r.status, 503, t); assert.deepEqual(Object.keys(r.body), ['error']) }
    W = mundo('admin'); W.errores.organization_members = true; W.errores.team_member_positions = true; W.errores.bloqueos = true; W.errores.banda_assignments = true; W.errores.invitations = true; W.errores.service_blocks = true
    const r = await pedir(); assert.equal(r.status, 200); assert.equal(r.body.roles, null, 'error al leer roles: null (sin etiqueta), no []'); assert.deepEqual(r.body.teamMemberPositions, []); assert.deepEqual(r.body.proximo.banda, []); assert.deepEqual(r.body.proximo.invitaciones, []); assert.deepEqual(r.body.ventana, { banda: [], invitaciones: [] }) })
  await prueba('lib: proximoServicio es el mismo criterio que usaba el navegador (comparación de fecha y hora locales) en miles de casos al azar', () => {
    const viejo = (lista, now) => { const s = lista.filter(x => x.tipo !== 'ensayo'); if (!s.length) return null; return s.find(x => new Date(x.hora_fin ? x.fecha + 'T' + x.hora_fin : x.fecha + 'T14:00:00') > now) || s[s.length - 1] }
    let seed = 7; const azar = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
    const dosD = n => String(n).padStart(2, '0'), horas = [null, '10:00:00', '12:30:00', '14:00:00', '21:15:00', '09:00']
    for (let i = 0; i < 3000; i++) {
      const lista = Array.from({ length: azar(6) }, (_, k) => ({ id: k, fecha: `2026-${dosD(5 + azar(3))}-${dosD(1 + azar(27))}`, hora_fin: horas[azar(horas.length)], tipo: azar(4) === 0 ? 'ensayo' : 'servicio' })).sort((a, b) => (a.fecha > b.fecha ? 1 : -1))
      const now = new Date(2026, 4 + azar(3), 1 + azar(27), azar(24), azar(60), azar(60)); assert.equal(lib.proximoServicio(lista, ped.ahoraDePared(now))?.id, viejo(lista, now)?.id, JSON.stringify([lista, ped.ahoraDePared(now)])) } })
  await prueba('lado del navegador: ahoraDePared y ventanaRespuestas son las cuentas de siempre; pedirInicio manda todos los parámetros, sin caché, y falla ante respuestas malas', async () => {
    assert.equal(ped.ahoraDePared(new Date(2026, 11, 3, 4, 5, 6)), '2026-12-03T04:05:06'); const v = ped.ventanaRespuestas(new Date('2026-12-13T15:00:00Z')); assert.deepEqual(v, { desde: '2026-09-13', hasta: '2026-12-13' })
    const llamadas = []; const buena = { members: [], teams: [], teamPositions: [], teamMembers: [], teamMemberPositions: [], services: [], bloqueos: [], conAcordes: [], ventana: { banda: [], invitaciones: [] } }
    let resp = { ok: true, status: 200, json: async () => buena }; globalThis.fetch = async (u, i) => { llamadas.push([u, i]); return resp }
    await ped.pedirInicio(); const url = new URL('http://x' + llamadas[0][0]); assert.equal(url.pathname, '/api/lider/inicio'); for (const k of ['ahora', 'desde', 'hasta', 'bloqueosDesde', 'bloqueosHasta']) assert.ok(url.searchParams.get(k), k); assert.equal(url.searchParams.get('servicio'), null)
    assert.equal(llamadas[0][1].cache, 'no-store'); assert.equal(llamadas[0][1].credentials, 'same-origin'); await ped.pedirInicio(S.id(4)); assert.equal(new URL('http://x' + llamadas[1][0]).searchParams.get('servicio'), S.id(4))
    for (const mala of [{ ok: false, status: 503, json: async () => ({}) }, { ok: true, status: 200, json: async () => null }, { ok: true, status: 200, json: async () => ({ ...buena, members: 'x' }) }, { ok: true, status: 200, json: async () => ({ ...buena, ventana: null }) }]) { resp = mala; await assert.rejects(ped.pedirInicio()) } })
  await prueba('la pantalla: /home pide todo con pedirInicio, ya no consulta tablas con el cliente del navegador en la carga (ni invitations con `*`, ni team_tools), y vuelve a pedir si el servidor eligió otro próximo servicio', () => {
    const h = fuente('app/home/page.tsx'); const base = h.slice(h.indexOf('const loadBase = useCallback'), h.indexOf('useEffect(() => { if (allowed) loadBase() }'))
    assert.ok(base.includes('await pedirInicio()') && !/supabase\./.test(base), 'loadBase no habla con Supabase'); assert.ok(!/from\('invitations'\)\.select\('\*'\)|\.select\('\*/.test(h), 'sin select(*) en /home'); assert.ok(!/team_tools|setTeamTools/.test(h))
    assert.ok(!/\btoken\b/.test(h), 'sin token en /home'); assert.ok(/reintentado\.current !== nextService\.id/.test(h) && /pedirInicio\(nextService\.id\)/.test(h), 'reintento por servicio, una sola vez')
    const reads = [...h.matchAll(/supabase\s*\.from\('([a-z_]+)'\)/g)].map(m => m[1]); assert.deepEqual(reads.sort(), ['banda_assignments', 'invitations'], 'solo quedan las dos lecturas por persona de la ficha (columnas explícitas)') })
  terminar()
})
