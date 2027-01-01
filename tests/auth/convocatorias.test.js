// Paso 0a del punto 50, commit 3: send-invites, send-ensayo-invites y reassignment-notify (convocatorias y reinvitación).
// Comprueba: sin sesión → 401 y sin escribir ni enviar nada; sesión sin permiso o de otra organización → 403; ids de otra organización → no se convoca ni se escribe a nadie ajeno; el camino correcto sigue funcionando.
const { assert, db, ID, S, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path')
const real = n => require(resolver(path.join(RAIZ, n)))
const correos = [], pushes = []; let quien = 'admin'      // admin = administrador de la organización #1; otro = sesión sin permiso; nadie = sin sesión
stubs['@/lib/auth/authorize'] = { requireOrgAdmin: async org => quien === 'nadie' ? { ok: false, response: { status: 401, body: { error: 'No autorizado' } } } : quien === 'admin' && org === ID.ORG ? { ok: true, email: 'admin@ejemplo.test' } : { ok: false, response: { status: 403, body: { error: 'No autorizado' } } } }
stubs['@/lib/auth/libraryAccess'] = { ...stubs['@/lib/auth/libraryAccess'], libraryAccessChecker: () => async () => false }
stubs['@/lib/email'] = { ...real('lib/email'), enviarCorreo: async m => { correos.push(m); return { ok: true } } }
stubs['@/lib/emailDominio'] = { crearValidadorCorreo: () => async () => ({ estado: 'ok' }) }
stubs['@/lib/push'] = { isVapidReady: () => true, getVapidError: () => null, sendPushToMember: async (id, p) => { pushes.push({ id, p }); return { subs: 1, delivered: 1 } }, sendPushToMembers: async () => ({}) }
process.env.NEXT_PUBLIC_APP_URL = 'https://app.ejemplo.test'
const ruta = n => real(`app/api/${n}/route`)
const invites = ruta('send-invites'), ensayo = ruta('send-ensayo-invites'), reasig = ruta('reassignment-notify')
const req = cuerpo => ({ json: async () => cuerpo })
const preparar = () => { mundo(); quien = 'admin'; estado.escrituras.length = 0; correos.length = 0; pushes.length = 0 }
const sinEfectos = () => { assert.equal(estado.escrituras.length, 0, 'no escribió nada'); assert.equal(correos.length, 0, 'no mandó correos'); assert.equal(pushes.length, 0, 'no mandó push') }

correr(async () => {
  const S1 = S(1), E1 = S(6)
  console.log('send-invites')
  await prueba('sin sesión → 401; sesión sin permiso → 403; administrador de OTRA organización sobre este servicio → 403: nada escrito ni enviado', async () => {
    for (const q of ['nadie', 'otro']) { preparar(); quien = q; const r = await invites.POST(req({ serviceId: S1, force: true })); assert.equal(r.status, q === 'nadie' ? 401 : 403); sinEfectos() }
    preparar(); db.services.find(s => s.id === S1).organization_id = ID.ORG2; assert.equal((await invites.POST(req({ serviceId: S1, force: true }))).status, 403); sinEfectos() })
  await prueba('un serviceId que no es uuid → 400 sin consultar; inexistente → 404', async () => {
    preparar(); assert.equal((await invites.POST(req({ serviceId: "x' or '1'='1" }))).status, 400); assert.equal((await invites.POST(req({}))).status, 400)
    assert.equal((await invites.POST(req({ serviceId: '00000000-0000-0000-0000-00000000ffff' }))).status, 404); sinEfectos() })
  await prueba('administrador de la organización: convoca a las personas asignadas de su organización; una persona de otra organización asignada por error NO recibe invitación ni correo', async () => {
    preparar(); db.banda_assignments.push({ id: 'bx', service_id: S1, member_id: ID.AJ.member, team_position_id: ID.P1, slot_index: 3 }); db.members.find(m => m.id === ID.AJ.member).email = 'ajena@ejemplo.test'
    db.members.find(m => m.id === ID.ME).email = 'ana@ejemplo.test'
    const r = await invites.POST(req({ serviceId: S1, force: true, teamId: ID.TA })); assert.equal(r.status, 200, JSON.stringify(r.body))
    const a = r.body.results.map(x => x.memberId); assert.ok(a.includes(ID.ME)); assert.ok(!a.includes(ID.AJ.member), 'la persona de otra organización no entra')
    assert.ok(estado.escrituras.filter(e => e.tabla === 'invitations' && e.op === 'upsert').every(e => e.valor.member_id !== ID.AJ.member)); assert.ok(!correos.some(c => c.to === 'ajena@ejemplo.test')); assert.ok(correos.some(c => c.to === 'ana@ejemplo.test')) })

  console.log('send-ensayo-invites')
  await prueba('sin sesión → 401; sesión sin permiso → 403; ensayo de otra organización → 403: nada escrito ni enviado', async () => {
    for (const q of ['nadie', 'otro']) { preparar(); quien = q; assert.equal((await ensayo.POST(req({ serviceId: E1 }))).status, q === 'nadie' ? 401 : 403); sinEfectos() }
    preparar(); db.services.find(s => s.id === E1).organization_id = ID.ORG2; assert.equal((await ensayo.POST(req({ serviceId: E1 }))).status, 403); sinEfectos() })
  // Personas inventadas SIN el campo antiguo de instrumentos; nadie convocado todavía al ensayo E1 salvo quien se indique.
  const mundoEnsayo = () => { preparar(); db.invitations = db.invitations.filter(i => i.service_id !== E1); const m = (id, nombre, extra = {}) => ({ id, nombre, apellido: 'Prueba', email: `${nombre.toLowerCase()}@ejemplo.test`, organization_id: ID.ORG, ...extra })
    db.members = db.members.filter(x => x.id === ID.AJ.member); Object.assign(db.members[0], { email: 'ajena@ejemplo.test', instrumentos: ['Voz'] }); db.members.push(m(ID.ME, 'Admin', { instrumentos: [] }), m(ID.O1, 'Nueva'), m(ID.O2, 'Sonido', { instrumentos: ['Sonido'] }), m(ID.O3, 'Sincorreo', { email: '' })) }
  const a = () => correos.map(c => c.to).sort(), filas = id => db.invitations.filter(i => i.service_id === E1 && i.member_id === id)
  const pedir = cuerpo => ensayo.POST(req({ serviceId: E1, ...cuerpo }))
  await prueba('cualquier persona de la organización se puede convocar, tenga o no instrumentos: el propio administrador, una persona nueva y una de Sonido; solo a quienes se pidió', async () => { mundoEnsayo()
    const r = await pedir({ memberIds: [ID.ME, ID.O1, ID.O2] }); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(a(), ['admin@ejemplo.test', 'nueva@ejemplo.test', 'sonido@ejemplo.test']); assert.equal(pushes.length, 3)
    for (const id of [ID.ME, ID.O1, ID.O2]) { assert.equal(filas(id).length, 1); assert.ok(filas(id)[0].sent_at && filas(id)[0].team_id === null) }
    assert.ok(!JSON.stringify(r.body).includes('tk-'), 'la respuesta no lleva tokens') })
  await prueba('un id de OTRA organización (o que no existe) rechaza TODA la petición: 403, nada escrito ni enviado, tampoco a los demás; también en reenviarA', async () => {
    for (const c of [{ memberIds: [ID.ME, ID.AJ.member] }, { memberIds: [ID.ME], reenviarA: [ID.AJ.member] }, { memberIds: [ID.ME, '00000000-0000-4000-8000-00000000ffff'] }]) { mundoEnsayo(); assert.equal((await pedir(c)).status, 403, JSON.stringify(c)); sinEfectos() }
    mundoEnsayo(); assert.equal((await pedir({ reintentarCorreoDe: ID.AJ.member })).status, 404); sinEfectos() })
  await prueba('sin personas (o con ids que no son uuid) → 400: nunca se entiende como «a todos»', async () => { for (const c of [{}, { memberIds: [] }, { memberIds: 'x' }, { memberIds: ['nope'] }]) { mundoEnsayo(); assert.equal((await pedir(c)).status, 400, JSON.stringify(c)); sinEfectos() } })
  await prueba('un líder o cualquiera sin rol de administrador → 403, sin efectos; un servicio que no es ensayo → 404', async () => { mundoEnsayo(); quien = 'otro'; assert.equal((await pedir({ memberIds: [ID.ME] })).status, 403); sinEfectos(); mundoEnsayo(); assert.equal((await ensayo.POST(req({ serviceId: S1, memberIds: [ID.ME] }))).status, 404); sinEfectos() })
  await prueba('a quien ya está convocado no se le reenvía nada por venir en la lista; sí con reenviarA, y su respuesta no se toca', async () => { mundoEnsayo()
    db.invitations.push({ id: 'ya', service_id: E1, member_id: ID.ME, team_id: null, token: 'tk-ya', status: 'confirmado', sent_at: '2026-10-01' }); let r = await pedir({ memberIds: [ID.ME] }); assert.equal(r.status, 200); assert.equal(r.body.results.length, 0); assert.ok(/no se envió nada/.test(r.body.message)); sinEfectos()
    r = await pedir({ memberIds: [ID.ME, ID.O1] }); assert.deepEqual(a(), ['nueva@ejemplo.test']); assert.equal(filas(ID.ME)[0].sent_at, '2026-10-01')
    correos.length = 0; r = await pedir({ reenviarA: [ID.ME] }); assert.deepEqual(a(), ['admin@ejemplo.test']); assert.equal(filas(ID.ME).length, 1); assert.equal(filas(ID.ME)[0].status, 'confirmado'); assert.notEqual(filas(ID.ME)[0].sent_at, '2026-10-01') })
  await prueba('doble toque: dos peticiones a la vez (o una tras otra) mandan UN correo y UN aviso por persona, y la segunda no muestra un problema; también al reenviar', async () => { mundoEnsayo()
    let rs = await Promise.all([pedir({ memberIds: [ID.ME, ID.O1] }), pedir({ memberIds: [ID.ME, ID.O1] })]); await pedir({ memberIds: [ID.ME, ID.O1] }); assert.deepEqual(a(), ['admin@ejemplo.test', 'nueva@ejemplo.test']); assert.equal(pushes.length, 2); assert.equal(filas(ID.ME).length, 1); assert.equal(rs.flatMap(r => r.body.results).length, 2)
    correos.length = 0; db.invitations.find(i => i.service_id === E1 && i.member_id === ID.ME).sent_at = '2026-10-01'; rs = await Promise.all([pedir({ reenviarA: [ID.ME] }), pedir({ reenviarA: [ID.ME] })]); assert.equal(correos.length, 1); assert.equal(rs.flatMap(r => r.body.results).length, 1) })
  await prueba('una convocatoria creada pero sin enviar cuenta como nueva', async () => { mundoEnsayo(); db.invitations.push({ id: 'b', service_id: E1, member_id: ID.ME, team_id: null, token: 'tk-b', status: 'pendiente', sent_at: null }); await pedir({ memberIds: [ID.ME] }); assert.equal(correos.length, 1); assert.equal(filas(ID.ME).length, 1); assert.ok(filas(ID.ME)[0].sent_at) })
  await prueba('sin correo: queda «omitido», no se crea ni se publica su convocatoria (por eso no entra al chat) y no recibe aviso', async () => { mundoEnsayo(); const r = await pedir({ memberIds: [ID.O3] }); assert.equal(r.status, 200); assert.equal(r.body.results[0].estado, 'omitido'); assert.equal(filas(ID.O3).length, 0); assert.equal(correos.length + pushes.length, 0) })
  await prueba('si no se puede leer a quién convocar → 503 sin enviar nada', async () => { mundoEnsayo(); estado.fallan.add('invitations'); try { assert.equal((await pedir({ memberIds: [ID.ME] })).status, 503) } finally { estado.fallan.clear() } sinEfectos() })
  await prueba('serviceId que no es uuid → 400', async () => { preparar(); assert.equal((await ensayo.POST(req({ serviceId: 'nope' }))).status, 400); sinEfectos() })

  console.log('reassignment-notify')
  await prueba('sin sesión → 401; sesión sin permiso → 403; servicio de otra organización → 403: no reinicia ninguna invitación', async () => {
    for (const q of ['nadie', 'otro']) { preparar(); quien = q; assert.equal((await reasig.POST(req({ memberId: ID.ME, serviceId: S1, teamId: ID.TA }))).status, q === 'nadie' ? 401 : 403); sinEfectos() }
    preparar(); db.services.find(s => s.id === S1).organization_id = ID.ORG2; assert.equal((await reasig.POST(req({ memberId: ID.ME, serviceId: S1, teamId: ID.TA }))).status, 403); sinEfectos() })
  await prueba('una persona o un equipo de OTRA organización → 403 sin escribir ni enviar; ids malos o cuerpo roto → 400', async () => {
    preparar(); assert.equal((await reasig.POST(req({ memberId: ID.AJ.member, serviceId: S1, teamId: ID.TA }))).status, 403); assert.equal((await reasig.POST(req({ memberId: ID.ME, serviceId: S1, teamId: ID.AJ.team }))).status, 403); sinEfectos()
    assert.equal((await reasig.POST(req({ memberId: 'x', serviceId: S1, teamId: ID.TA }))).status, 400); assert.equal((await reasig.POST(req(null))).status, 400); assert.equal((await reasig.POST(req({ memberId: ID.ME }))).status, 400); sinEfectos() })
  await prueba('camino correcto: el administrador reinvita a alguien de su organización (reinicia la invitación, manda correo y push)', async () => {
    preparar(); db.members.find(m => m.id === ID.ME).email = 'ana@ejemplo.test'; db.invitations.find(i => i.service_id === S1 && i.member_id === ID.ME).status = 'declinado'
    const r = await reasig.POST(req({ memberId: ID.ME, serviceId: S1, teamId: ID.TA })); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.ok(/reinvit/.test(r.body.message), r.body.message)
    assert.ok(estado.escrituras.some(e => e.tabla === 'invitations' && e.op === 'update' && e.valor.status === 'pendiente')); assert.equal(correos.length, 1); assert.equal(pushes.length, 1) })
  await prueba('quien YA confirmó sigue confirmado: reinvitar no lo devuelve a pendiente ni le manda nada', async () => {
    preparar(); const i = db.invitations.find(i => i.service_id === S1 && i.member_id === ID.ME); i.status = 'confirmado'
    const r = await reasig.POST(req({ memberId: ID.ME, serviceId: S1, teamId: ID.TA })); assert.equal(r.status, 200); assert.ok(/sigue confirmado/.test(r.body.message)); assert.equal(i.status, 'confirmado'); sinEfectos() })
  terminar()
})
