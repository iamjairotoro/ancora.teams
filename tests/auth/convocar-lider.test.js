// El LÍDER convoca a su equipo (prompt 2, commit 2): POST /api/send-invites con la ruta REAL, la autorización REAL (requireOrgAdmin y requireTeamAccess) y funciones de rol con la semántica real de la base.
// REGLA: ningún correo ni push reales. enviarCorreo y sendPushToMember son DOBLES que solo anotan lo que se habría enviado; la base es la simulada del banco de pruebas.
// Comprueba: otro equipo → 403; sin teamId → 403; force o reintento → 403; líder de un equipo archivado → 403; equipo de otra organización → 403; solo se convoca a quienes tienen posición en el equipo del líder;
// el administrador no cambia (con y sin teamId, con y sin force); y el RECLAMO ATÓMICO: llamadas simultáneas (dos líderes, o administrador y líder) nunca notifican dos veces a la misma persona del mismo equipo.
// Correr: `npm run test:auth`.
const { assert, db, ID, S, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'; process.env.NEXT_PUBLIC_APP_URL = 'https://app.ejemplo.test'
const real = n => require(resolver(path.join(RAIZ, n)))
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
const correos = [], pushes = []
const { AsyncLocalStorage } = require('async_hooks'); const sesionDeLaLlamada = new AsyncLocalStorage()      // la sesión es POR LLAMADA: las simultáneas no se la pisan
let post059 = false
const lc = s => String(s || '').toLowerCase()
const emailDe = id => lc((db.members.find(m => m.id === id) || {}).email)
const activo = id => !(db.teams.find(x => x.id === id) || {}).archived_at
const cadena = teamId => { const out = new Set(); let t = db.teams.find(x => x.id === teamId); while (t && !out.has(t.id)) { out.add(t.id); t = db.teams.find(x => x.id === t.parent_team_id) } return out }
const RPC = {
  is_org_admin: a => db.organization_members.some(o => emailDe(o.person_id) === lc(a.p_email) && o.organization_id === a.p_organization_id && ['owner', 'admin'].includes(o.role)),
  is_team_admin: a => { const ch = cadena(a.p_team_id); return db.team_admins.some(t => emailDe(t.member_id) === lc(a.p_email) && t.organization_id === a.p_organization_id && (t.team_id == null || ch.has(t.team_id))) },
  is_team_leader: a => db.team_members.some(t => emailDe(t.member_id) === lc(a.p_email) && t.organization_id === a.p_organization_id && t.team_id === a.p_team_id && t.is_leader === true && (!post059 || activo(t.team_id))),
}
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => { const email = sesionDeLaLlamada.getStore(); return { data: { user: email ? { email } : null } } } }, rpc: async (fn, a) => { assert.ok(RPC[fn], `función desconocida ${fn}`); return { data: RPC[fn](a) } } }) }
stubs['@/lib/auth/libraryAccess'] = { ...stubs['@/lib/auth/libraryAccess'], libraryAccessChecker: () => async () => false }
stubs['@/lib/email'] = { ...real('lib/email'), enviarCorreo: async m => { await Promise.resolve(); correos.push(m); return { ok: true } } }
stubs['@/lib/emailDominio'] = { crearValidadorCorreo: () => async () => ({ estado: 'ok' }) }
stubs['@/lib/push'] = { isVapidReady: () => true, getVapidError: () => null, sendPushToMember: async (id, p) => { await Promise.resolve(); pushes.push({ id, p }); return { subs: 1, delivered: 1 } }, sendPushToMembers: async () => ({}) }
const invites = real('app/api/send-invites/route')
const req = cuerpo => ({ json: async () => cuerpo })
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ORG = () => ID.ORG
const EMAIL = { ME: 'ana@ejemplo.test', O1: 'beto@ejemplo.test', O2: 'cami@ejemplo.test', LIDER_TT: 'tina.lidertecnica@ejemplo.test', LIDER_TA2: 'rosa.lidera2@ejemplo.test', LIDER_ARCH: 'arq.liderarchivado@ejemplo.test', ADMIN_SOLO: 'admin.solo@ejemplo.test' }
const ARCH = U(23)
// Mundo: S1 sin invitaciones. Asignaciones de S1: ME en Alabanza (TA) y en Técnica (TT); O1 en TA; O2 en Bienvenida (TB). Líderes: O1 lidera TA; tina lidera TT; rosa lidera TA; arq lidera el equipo ARCHIVADO; O2 es administradora (y líder de TB).
const preparar = () => {
  mundo(); post059 = false; estado.escrituras.length = 0; estado.fallan.clear(); correos.length = 0; pushes.length = 0
  db.team_admins = []
  db.members.find(m => m.id === ID.ME).email = EMAIL.ME; db.members.find(m => m.id === ID.O1).email = EMAIL.O1; db.members.find(m => m.id === ID.O2).email = EMAIL.O2
  const nuevo = (id, nombre, email) => db.members.push({ id, nombre, apellido: 'Prueba', email, organization_id: ID.ORG })
  nuevo('m-tina', 'Tina', EMAIL.LIDER_TT); nuevo('m-rosa', 'Rosa', EMAIL.LIDER_TA2); nuevo('m-arq', 'Arq', EMAIL.LIDER_ARCH); nuevo('m-admin', 'Admin', EMAIL.ADMIN_SOLO)
  db.team_members.push({ id: 'tm-t', member_id: 'm-tina', team_id: ID.TT, is_leader: true, organization_id: ID.ORG }, { id: 'tm-r', member_id: 'm-rosa', team_id: ID.TA, is_leader: true, organization_id: ID.ORG }, { id: 'tm-a', member_id: 'm-arq', team_id: ARCH, is_leader: true, organization_id: ID.ORG })
  db.organization_members.push({ person_id: 'm-admin', organization_id: ID.ORG, role: 'admin' })
  db.invitations = db.invitations.filter(i => i.service_id !== S(1))
}
const llamar = (email, cuerpo) => sesionDeLaLlamada.run(email, () => invites.POST(req(cuerpo)))
const GENERICO = { error: 'No autorizado' }
const sinEfectos = () => { assert.equal(estado.escrituras.length, 0, 'no escribió: ' + JSON.stringify(estado.escrituras)); assert.equal(correos.length, 0, 'no mandó correos'); assert.equal(pushes.length, 0, 'no mandó push') }
const veces = lista => lista.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {})
const unaSolaVez = () => {
  const c = veces(correos.map(x => `${x.to}|${(String(x.html).match(/confirm\/([^?"]+)/) || [])[1]}`)),
    p = veces(pushes.map(x => `${x.id}|${x.p.tag}`))      // el enlace lleva el token: uno por (persona, equipo)
  for (const [k, n] of Object.entries(c)) assert.equal(n, 1, `correo repetido: ${k}`)
  for (const [k, n] of Object.entries(p)) assert.equal(n, 1, `push repetido: ${k}`)
}
const equiposInvitados = () => [...new Set(db.invitations.filter(i => i.service_id === S(1) && i.sent_at).map(i => i.team_id))].sort()

correr(async () => {
  const S1 = S(1), TA = ID.TA, TT = ID.TT, TB = ID.TB
  console.log('el líder convoca a SU equipo')
  await prueba('el líder de Alabanza convoca a Alabanza: solo a quienes tienen posición de ese equipo, solo invitaciones de ese equipo (aunque ME también esté en Técnica)', async () => {
    preparar(); const r = await llamar(EMAIL.O1, { serviceId: S1, teamId: TA }); assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.deepEqual(correos.map(c => c.to).sort(), [EMAIL.ME, EMAIL.O1].sort()); assert.deepEqual(pushes.map(p => p.id).sort(), [ID.ME, ID.O1].sort())
    assert.deepEqual(equiposInvitados(), [TA]); assert.equal(r.body.resumen.enviados, 2); unaSolaVez()
    assert.ok(estado.escrituras.filter(e => e.tabla === 'invitations' && e.op === 'upsert').every(e => e.valor.team_id === TA))
  })
  await prueba('otro equipo, sin teamId, force o reintento: 403 genérico idéntico y NADA escrito ni enviado (ni invitaciones, ni correos, ni push)', async () => {
    for (const cuerpo of [{ serviceId: S1, teamId: TT }, { serviceId: S1, teamId: TB }, { serviceId: S1 }, { serviceId: S1, teamId: TA, force: true }, { serviceId: S1, teamId: TA, reintentarCorreoDe: ID.ME },
      { serviceId: S1, teamId: 'no-es-uuid' }, { serviceId: S1, teamId: ID.AJ.team }, { serviceId: S1, teamId: 42 }, { serviceId: S1, teamId: ['x'] }]) {
      preparar(); const r = await llamar(EMAIL.O1, cuerpo); assert.equal(r.status, 403, JSON.stringify(cuerpo)); assert.deepEqual(r.body, GENERICO); sinEfectos()
    }
  })
  await prueba('sin sesión → 401; una persona sin rol → 403; el líder de OTRA organización sobre este servicio → 403: nada escrito ni enviado', async () => {
    preparar(); let r = await llamar(null, { serviceId: S1, teamId: TA }); assert.equal(r.status, 401); sinEfectos()
    r = await llamar('ana@ejemplo.test', { serviceId: S1, teamId: TA }); assert.equal(r.status, 403); sinEfectos()
    preparar(); db.services.find(s => s.id === S1).organization_id = ID.ORG2; r = await llamar(EMAIL.O1, { serviceId: S1, teamId: TA }); assert.equal(r.status, 403); sinEfectos()
  })
  for (const modo of [false, true]) {
    await prueba(`el líder de un equipo ARCHIVADO recibe 403 (${modo ? 'con las funciones de la 059' : 'con las funciones de HOY'}); nada escrito ni enviado`, async () => {
      preparar(); post059 = modo; const r = await llamar(EMAIL.LIDER_ARCH, { serviceId: S1, teamId: ARCH }); assert.equal(r.status, 403); assert.deepEqual(r.body, GENERICO); sinEfectos()
      db.banda_assignments.push({ id: 'b-arch', service_id: S1, member_id: ID.ME, team_position_id: U(34), slot_index: 9 }); db.team_positions.find(p => p.id === U(34)).team_id = ARCH
      const r2 = await llamar(EMAIL.LIDER_ARCH, { serviceId: S1, teamId: ARCH }); assert.equal(r2.status, 403); sinEfectos()
    })
  }
  await prueba('el líder de otro equipo (Técnica) convoca SOLO Técnica, y el de Alabanza no puede hacerlo por él', async () => {
    preparar(); const r = await llamar(EMAIL.LIDER_TT, { serviceId: S1, teamId: TT }); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(correos.map(c => c.to), [EMAIL.ME]); assert.deepEqual(equiposInvitados(), [TT])
  })

  await prueba('convocatoria CERRADA (servicio ya pasado): el líder recibe 409 con un texto claro y nada se escribe ni se envía; el administrador no cambia (200)', async () => {
    preparar(); db.invitations = db.invitations.filter(i => i.service_id !== S(9))
    const r = await llamar(EMAIL.O1, { serviceId: S(9), teamId: TA }); assert.equal(r.status, 409); assert.equal(r.body.error, 'La convocatoria de este servicio ya cerró: ya no se puede enviar.'); sinEfectos()
    const a = await llamar(EMAIL.ADMIN_SOLO, { serviceId: S(9), teamId: TA }); assert.equal(a.status, 200, JSON.stringify(a.body)); assert.ok(correos.length > 0, 'el administrador sigue pudiendo')
  })

  console.log('el administrador no cambia')
  await prueba('administrador sin teamId: convoca a todos los equipos; con teamId: solo a ese; el mismo administrador que además lidera otro equipo sigue siendo administrador', async () => {
    preparar(); let r = await llamar(EMAIL.ADMIN_SOLO, { serviceId: S1 }); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(equiposInvitados(), [TA, TB, TT].sort()); assert.equal(correos.length, 4); unaSolaVez()
    preparar(); r = await llamar(EMAIL.ADMIN_SOLO, { serviceId: S1, teamId: TT }); assert.equal(r.status, 200); assert.deepEqual(equiposInvitados(), [TT]); assert.deepEqual(correos.map(c => c.to), [EMAIL.ME])
    preparar(); r = await llamar(EMAIL.O2, { serviceId: S1, teamId: TA }); assert.equal(r.status, 200, 'O2 es administradora aunque solo lidere Bienvenida'); assert.deepEqual(equiposInvitados(), [TA])
  })
  await prueba('administrador: sin force NO repite a quien ya se notificó; con force SÍ reenvía a todos (a propósito); reintentar el correo de una persona sigue siendo del administrador', async () => {
    preparar(); await llamar(EMAIL.ADMIN_SOLO, { serviceId: S1, teamId: TA }); correos.length = 0; pushes.length = 0
    let r = await llamar(EMAIL.ADMIN_SOLO, { serviceId: S1, teamId: TA }); assert.equal(r.status, 200); assert.equal(correos.length, 0); assert.match(r.body.message, /No hay músicos nuevos/)
    r = await llamar(EMAIL.ADMIN_SOLO, { serviceId: S1, teamId: TA, force: true }); assert.equal(r.status, 200); assert.equal(correos.length, 2); assert.equal(pushes.length, 2)
    correos.length = 0; r = await llamar(EMAIL.ADMIN_SOLO, { serviceId: S1, teamId: TA, reintentarCorreoDe: ID.ME }); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(correos.length, 1); assert.equal(pushes.length, 2, 'un reintento no manda push')
  })
  await prueba('el líder, tras su primera convocatoria, no repite a nadie; una persona nueva asignada después sí entra, sola', async () => {
    preparar(); await llamar(EMAIL.O1, { serviceId: S1, teamId: TA }); correos.length = 0; pushes.length = 0
    let r = await llamar(EMAIL.O1, { serviceId: S1, teamId: TA }); assert.equal(r.status, 200); assert.equal(correos.length, 0)
    db.members.push({ id: 'm-nueva', nombre: 'Nueva', apellido: 'Prueba', email: 'nueva@ejemplo.test', organization_id: ID.ORG }); db.banda_assignments.push({ id: 'b-n', service_id: S1, member_id: 'm-nueva', team_position_id: ID.P1, slot_index: 5 })
    r = await llamar(EMAIL.O1, { serviceId: S1, teamId: TA }); assert.equal(r.status, 200); assert.deepEqual(correos.map(c => c.to), ['nueva@ejemplo.test']); assert.equal(pushes.length, 1)
  })

  console.log('reclamo atómico: nadie recibe dos avisos')
  await prueba('dos líderes del MISMO equipo a la vez: cada persona recibe UN correo y UN push; el que llega segundo las ve ya publicadas', async () => {
    preparar(); const [a, b] = await Promise.all([llamar(EMAIL.O1, { serviceId: S1, teamId: TA }), llamar(EMAIL.LIDER_TA2, { serviceId: S1, teamId: TA })])
    assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal(correos.length, 2, 'dos personas, un correo cada una'); assert.equal(pushes.length, 2); unaSolaVez()
    assert.equal(a.body.resumen.enviados + b.body.resumen.enviados, 2)
    const omitidos = [...(a.body.results || []), ...(b.body.results || [])].filter(x => x.estado === 'omitido'); assert.ok(omitidos.every(x => /otra persona/.test(x.motivo)), JSON.stringify(omitidos))
    assert.equal(db.invitations.filter(i => i.service_id === S1 && i.team_id === TA).length, 2, 'una sola invitación por persona y equipo')
  })
  await prueba('administrador (sin teamId) y líder a la vez: cada (persona, equipo) UNA vez en total', async () => {
    preparar(); const [a, b] = await Promise.all([llamar(EMAIL.ADMIN_SOLO, { serviceId: S1 }), llamar(EMAIL.O1, { serviceId: S1, teamId: TA })])
    assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal(correos.length, 4, 'ME en TA y en TT, O1 en TA, O2 en TB'); assert.equal(pushes.length, 4); unaSolaVez()
    assert.deepEqual(equiposInvitados(), [TA, TB, TT].sort())
  })
  await prueba('cinco llamadas simultáneas (líderes y administrador, con y sin teamId): ningún (persona, equipo) repetido', async () => {
    preparar(); const rs = await Promise.all([llamar(EMAIL.O1, { serviceId: S1, teamId: TA }), llamar(EMAIL.LIDER_TA2, { serviceId: S1, teamId: TA }), llamar(EMAIL.LIDER_TT, { serviceId: S1, teamId: TT }), llamar(EMAIL.ADMIN_SOLO, { serviceId: S1 }), llamar(EMAIL.ADMIN_SOLO, { serviceId: S1, teamId: TA })])
    rs.forEach(r => assert.equal(r.status, 200, JSON.stringify(r.body))); assert.equal(correos.length, 4); unaSolaVez()
  })
  await prueba('una invitación que ya existía sin publicar (sent_at nulo) se reclama por actualización: gana UNA llamada y la otra la omite; el resultado del correo se guarda solo en la ganadora', async () => {
    preparar(); db.invitations.push({ id: 'previa', service_id: S1, member_id: ID.O1, team_id: TA, token: 'tok-previa', status: 'pendiente', sent_at: null })
    const [a, b] = await Promise.all([llamar(EMAIL.O1, { serviceId: S1, teamId: TA }), llamar(EMAIL.LIDER_TA2, { serviceId: S1, teamId: TA })])
    assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal(correos.filter(c => c.to === EMAIL.O1).length, 1); unaSolaVez()
    const previa = db.invitations.find(i => i.id === 'previa'); assert.ok(previa.sent_at, 'quedó publicada'); assert.equal(previa.token, 'tok-previa', 'se conservó su token'); assert.equal(previa.email_status, 'enviado')
    assert.equal(db.invitations.filter(i => i.service_id === S1 && i.member_id === ID.O1 && i.team_id === TA).length, 1)
  })
  await prueba('si la base falla al reclamar, esa persona sale como omitida con su motivo y NO se le manda nada', async () => {
    preparar(); estado.fallan.add('invitations'); const r = await llamar(EMAIL.O1, { serviceId: S1, teamId: TA }); estado.fallan.delete('invitations')
    assert.equal(r.status, 200); assert.equal(correos.length, 0); assert.equal(pushes.length, 0); assert.ok(r.body.results.every(x => x.estado === 'omitido'), JSON.stringify(r.body.results))
  })
  terminar()
})
