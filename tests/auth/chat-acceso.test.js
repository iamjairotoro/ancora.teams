// Quién entra al chat de un servicio o ensayo: leer, escribir, el resumen (no leídos) y los avisos usan la MISMA regla (lib/portal/accesoChat.ts). Y Admin › Chats: solo chats grupales de la organización.
// Datos inventados; no envía nada. Correr: `npm run test:auth`.
const { assert, db, ID, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
let yo = null, sesion = null; const push = []
stubs['@/lib/auth/requirePortalIdentity'] = { portalJson: (body, status = 200) => ({ status, body: JSON.parse(JSON.stringify(body)) }),
  requirePortalIdentity: async () => (yo ? { ok: true, identity: { memberId: yo } } : { ok: false, response: { status: 401, body: {} } }) }
stubs['@/lib/auth/authorize'] = { requireOrgAdminDeLaSesion: async () => (sesion ? { ok: true, email: 'x', organizationId: sesion } : { ok: false, response: { status: 403, body: {} } }) }
stubs['@/lib/push'] = { isVapidReady: () => true, getVapidError: () => null, sendPushToMembers: async ids => { push.push(ids); return { totalSubs: 0, totalDelivered: 0, membersWithNoSub: 0 } } }
process.env.INTERNAL_API_SECRET = 'secreto-de-prueba'
const cargar = f => require(resolver(path.join(RAIZ, f)))
const { entraAlChat } = cargar('lib/portal/accesoChat'), chat = cargar('app/api/portal/chat/route'), avisa = cargar('app/api/chat-notify/route'), panel = cargar('app/api/admin/chats/route')
const U = n => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`
const ENS = U(1), SER = U(2), ENS2 = U(3), PAS = U(4), P = Object.fromEntries(['conv', 'confirmo', 'declino', 'noconv', 'sinEnviar', 'doble', 'soloInv', 'admin', 'otra'].map((k, i) => [k, U(20 + i)]))
const MSG = { general: U(60), ens: U(61), ser: U(62), dm: U(63), gen2: U(64), ens2: U(65), intruso: U(66) }
function armar() {
  mundo(); estado.fallan.clear(); estado.escrituras.length = 0; push.length = 0; yo = null; sesion = null
  db.members = Object.entries(P).map(([k, id]) => ({ id, nombre: k, apellido: 'Ap', organization_id: k === 'otra' ? ID.ORG2 : ID.ORG }))
  const svc = (id, tipo, fecha, organization_id = ID.ORG) => ({ id, tipo, fecha, hora_fin: '12:00:00', titulo: 't', organization_id })
  db.services = [svc(ENS, 'ensayo', '2099-01-01'), svc(SER, 'servicio', '2099-01-02'), svc(ENS2, 'ensayo', '2099-01-01', ID.ORG2), svc(PAS, 'ensayo', '2020-01-01')]
  let n = 0; const inv = (s, m, status, team_id = null, sent_at = 'x') => ({ id: 'i' + ++n, service_id: s, member_id: P[m], status, team_id, sent_at })
  db.invitations = [inv(ENS, 'conv', 'pendiente'), inv(ENS, 'confirmo', 'confirmado'), inv(ENS, 'declino', 'declinado'), inv(ENS, 'sinEnviar', 'pendiente', null, null), inv(ENS, 'otra', 'pendiente'), inv(PAS, 'conv', 'pendiente'), inv(ENS2, 'conv', 'pendiente'),
    inv(SER, 'conv', 'pendiente', 'A'), inv(SER, 'confirmo', 'confirmado', 'A'), inv(SER, 'declino', 'declinado', 'A'), inv(SER, 'sinEnviar', 'pendiente', 'A', null), inv(SER, 'doble', 'declinado', 'A'), inv(SER, 'doble', 'pendiente', 'B'), inv(SER, 'soloInv', 'pendiente', 'A'), inv(SER, 'otra', 'pendiente', 'A')]
  db.banda_assignments = ['conv', 'confirmo', 'declino', 'sinEnviar', 'doble', 'noconv', 'otra'].map(m => ({ service_id: SER, member_id: P[m] })).concat({ service_id: PAS, member_id: P.soloInv })      // soloInv: asignada en OTRO servicio
  const m = (id, a, service_id, recipient_member_id = null, i = 0) => ({ id, member_id: P[a], service_id, recipient_member_id, content: 'texto-' + id.slice(-2), created_at: `2026-12-0${i + 1}` })
  db.messages = [m(MSG.general, 'conv', null), m(MSG.ens, 'conv', ENS, null, 1), m(MSG.ser, 'conv', SER, null, 2), m(MSG.dm, 'conv', null, P.confirmo, 3), m(MSG.gen2, 'otra', null, null, 4), m(MSG.ens2, 'otra', ENS2, null, 5), m(MSG.intruso, 'otra', ENS, null, 6)]
  db.team_members = []; db.organizations = [{ id: ID.ORG, nombre: 'Org' }, { id: ID.ORG2, nombre: 'Otra' }]; db.chat_presence = []
}
const leer = (quien, id) => { yo = quien && P[quien]; return chat.GET({ nextUrl: { searchParams: new URLSearchParams(id ? { chat: id } : {}) } }) }
const enviar = (quien, id) => { yo = quien && P[quien]; return chat.POST({ json: async () => ({ chat: id, content: 'hola' }) }) }
const avisados = async (serviceId, de) => { push.length = 0; const r = await avisa.POST({ headers: { get: () => 'secreto-de-prueba' }, json: async () => ({ serviceId, senderMemberId: P[de], content: 'x' }) }); assert.equal(r.status, 200); return (push[0] || []).slice().sort() }

correr(async () => {
  await prueba('la regla: ensayo = convocatoria enviada y no declinada; servicio = además asignada; basta una convocatoria vigente', () => {
    const e = (status, sent_at = 'x') => ({ status, sent_at })
    for (const [r, ...a] of [[true, 'ensayo', false, [e('pendiente')]], [true, 'ensayo', false, [e('confirmado')]], [false, 'ensayo', true, [e('declinado')]], [false, 'ensayo', true, []], [false, 'ensayo', true, [e('pendiente', null)]],
      [true, 'servicio', true, [e('declinado'), e('pendiente')]], [false, 'servicio', true, [e('declinado')]], [false, 'servicio', false, [e('confirmado')]], [false, null, false, [e('confirmado')]]]) assert.equal(entraAlChat(...a), r, JSON.stringify(a)) })
  const ENTRAN = { [ENS]: ['conv', 'confirmo'], [SER]: ['conv', 'confirmo', 'doble'] }
  await prueba('leer, escribir, el resumen y los avisos dicen lo mismo para cada persona (convocada, no convocada, declinó, sin enviar, doble equipo, administrador, otra organización)', async () => {
    for (const [id, entran] of Object.entries(ENTRAN)) {
      for (const q of Object.keys(P)) { armar(); const si = entran.includes(q)
        const r = await leer(q, id); assert.equal(r.status, si ? 200 : 403, `leer ${q}`); if (!si) { assert.equal(r.body.motivo, 'sin-acceso'); assert.equal(r.body.messages, undefined) }
        const antes = db.messages.length, w = await enviar(q, id); assert.equal(w.status, si ? 200 : 403, `escribir ${q}`); assert.equal(db.messages.length, antes + (si ? 1 : 0))
        const s = await leer(q); assert.equal(s.body.chats.some(c => c.id === id), si, `resumen ${q}`) }
      armar(); assert.deepEqual(await avisados(id, 'admin'), entran.map(q => P[q]).sort(), 'avisos'); assert.ok(!(await avisados(id, 'conv')).includes(P.conv), 'nunca a quien escribe') } })
  await prueba('sin sesión → 401 al leer, al escribir y en el resumen', async () => { armar(); for (const r of [await leer(null, ENS), await leer(null), await enviar(null, ENS)]) assert.equal(r.status, 401) })
  await prueba('declinar cierra el chat al instante y volver a estar convocada lo abre', async () => {
    armar(); assert.equal((await leer('conv', ENS)).status, 200); const i = db.invitations[0]; i.status = 'declinado'; assert.equal((await leer('conv', ENS)).status, 403); assert.ok(!(await leer('conv')).body.chats.some(c => c.id === ENS)); i.status = 'confirmado'; assert.equal((await leer('conv', ENS)).status, 200) })
  await prueba('un ensayo de otra organización → 403 aunque haya una convocatoria; uno que ya terminó → 403 «cerrado», y no aparece en el resumen', async () => {
    armar(); assert.equal((await leer('conv', ENS2)).body.motivo, 'sin-acceso'); const r = await leer('conv', PAS); assert.equal(r.status, 403); assert.equal(r.body.motivo, 'cerrado'); assert.equal((await leer('noconv', PAS)).body.motivo, 'sin-acceso', 'a quien nunca entró no se le dice que cerró')
    assert.deepEqual((await leer('conv')).body.chats.filter(c => c.kind === 'service').map(c => c.id).sort(), [ENS, SER].sort()) })
  await prueba('una lectura que falla → 503 (nunca «sin acceso», ni un hilo vacío, ni un envío)', async () => {
    for (const t of ['services', 'invitations', 'banda_assignments', 'members']) { armar(); const n = db.messages.length; estado.fallan.add(t); assert.equal((await leer('conv', ENS)).status, 503, t); assert.equal((await enviar('conv', ENS)).status, 503, t); assert.equal((await leer('conv')).status, 503, t); assert.equal(db.messages.length, n) }
    armar(); estado.fallan.add('messages'); assert.equal((await leer('conv', ENS)).status, 503); assert.equal((await leer('conv', 'team')).status, 503); assert.equal((await leer('conv', 'dm_' + [P.conv, P.confirmo].sort().join('_'))).status, 503) })
  await prueba('avisos: si no se puede leer quién está convocado → 503 y no se avisa a nadie', async () => {
    for (const t of ['invitations', 'banda_assignments']) { armar(); estado.fallan.add(t); const r = await avisa.POST({ headers: { get: () => 'secreto-de-prueba' }, json: async () => ({ serviceId: SER, senderMemberId: P.admin, content: 'x' }) }); assert.equal(r.status, 503, t); assert.equal(push.length, 0) } })
  await prueba('directos: con alguien de la organización sí; de otra, ni leer ni escribir ni en la lista; un hilo ajeno, 403', async () => {
    armar(); const dm = (a, b) => 'dm_' + [P[a], P[b]].sort().join('_'); assert.equal((await leer('conv', dm('conv', 'confirmo'))).body.messages.length, 1); assert.equal((await leer('conv', dm('conv', 'noconv'))).status, 200, 'uno nuevo se puede abrir')
    db.messages.push({ id: 'x', member_id: P.otra, recipient_member_id: P.conv, service_id: null, content: 'y', created_at: '2026-12-09' }); assert.equal((await leer('conv', dm('conv', 'otra'))).status, 403); assert.equal((await enviar('conv', dm('conv', 'otra'))).status, 403)
    assert.deepEqual((await leer('conv')).body.chats.filter(c => c.kind === 'dm').map(c => c.partnerId), [P.confirmo]); assert.equal((await leer('noconv', dm('conv', 'confirmo'))).status, 403) })

  console.log('la hora de cierre (America/Santiago)')
  const Real = Date, con = async (iso, tz, f) => { const antes = process.env.TZ, t = Real.parse(iso); process.env.TZ = tz; global.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(t) } static now() { return t } }; try { return await f() } finally { global.Date = Real; if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes } }
  const cierra = async (que, fecha, hora_inicio, hora_fin, cierre) => { const t = Real.parse(cierre), min = n => new Real(t + n * 60000).toISOString()
    for (const tz of ['UTC', 'America/Santiago', 'Asia/Tokyo']) for (const [n, abierto] of [[-1, true], [0, false]]) for (const id of [ENS, SER]) {
      armar(); Object.assign(db.services.find(s => s.id === id), { fecha, hora_inicio, hora_fin })
      await con(min(n), tz, async () => { const r = await leer('conv', id), w = await enviar('conv', id), s = (await leer('conv')).body.chats.find(c => c.id === id), d = `${que} · ${tz} · ${n} min`
        assert.deepEqual([r.status, w.status, !!s], abierto ? [200, 200, true] : [403, 403, false], d); if (abierto) assert.deepEqual(s.servicio, { id, fecha, titulo: 't', tipo: id === ENS ? 'ensayo' : 'servicio' }, d); else assert.equal(r.body.motivo, 'cerrado', d) }) } }
  await prueba('cierra a la hora de término de Chile, en verano (UTC-3) y en invierno (UTC-4), sin importar la zona del servidor', async () => {
    await cierra('verano', '2026-12-27', '10:00:00', '14:00:00', '2026-12-27T17:00:00Z'); await cierra('invierno', '2026-07-12', '10:00:00', '14:00:00', '2026-07-12T18:00:00Z') })
  await prueba('los días de cambio de hora: la víspera, el mismo domingo y un servicio que cruza esa medianoche', async () => {
    await cierra('sábado del retroceso', '2026-04-04', '19:00:00', '21:00:00', '2026-04-05T00:00:00Z'); await cierra('domingo del retroceso', '2026-04-05', '10:00:00', '14:00:00', '2026-04-05T18:00:00Z'); await cierra('cruza el retroceso', '2026-04-04', '22:00:00', '01:00:00', '2026-04-05T05:00:00Z')
    await cierra('sábado del adelanto', '2026-09-05', '19:00:00', '21:00:00', '2026-09-06T01:00:00Z'); await cierra('domingo del adelanto', '2026-09-06', '10:00:00', '14:00:00', '2026-09-06T17:00:00Z'); await cierra('cruza el adelanto', '2026-09-05', '22:00:00', '01:30:00', '2026-09-06T04:30:00Z'); await cierra('termina a medianoche en el adelanto', '2026-09-05', '20:00:00', '00:00:00', '2026-09-06T04:00:00Z') })
  await prueba('cruza la medianoche → cierra al día siguiente a la hora de término; sin hora de término → 14:00 (del día siguiente si empieza a las 14:00 o después)', async () => {
    await cierra('fin de año', '2026-12-31', '22:00:00', '01:00:00', '2027-01-01T04:00:00Z'); await cierra('sin término', '2026-12-27', '10:00:00', null, '2026-12-27T17:00:00Z'); await cierra('sin horas', '2026-12-27', null, null, '2026-12-27T17:00:00Z'); await cierra('de noche sin término', '2026-12-26', '19:00:00', null, '2026-12-27T17:00:00Z') })
  await prueba('el portal dibuja el chat de un servicio que cruza la medianoche aunque la agenda ya no lo traiga', () => {
    const t = fs.readFileSync(path.join(RAIZ, 'app/portal/_components/PortalApp.tsx'), 'utf8'); assert.ok(t.includes('chatsDelServidor.filter(c=>!services.some(s=>s.service.id===c.id))')); assert.ok(t.includes('setChatsDelServidor((data.chats as any[]).map(c=>c.servicio).filter(Boolean))')); assert.equal((t.match(/\.concat\(chatsTrasMedianoche\)/g) || []).length, 2, 'en la lista y en la cabecera') })

  console.log('Admin › Chats')
  const borrar = id => panel.DELETE({ json: async () => ({ id }) })
  await prueba('sin administrador → no lee ni borra; con administrador llegan SOLO los grupales de su organización, del más nuevo al más viejo, sin ningún directo ni columnas de más', async () => {
    armar(); assert.equal((await panel.GET()).status, 403); assert.equal((await borrar(MSG.ens)).status, 403); assert.equal(db.messages.length, 7); sesion = ID.ORG; const r = await panel.GET(); assert.equal(r.status, 200)
    assert.deepEqual(r.body.messages.map(m => m.id), [MSG.intruso, MSG.ser, MSG.ens, MSG.general]); assert.ok(!JSON.stringify(r.body).includes(MSG.dm)); assert.deepEqual(Object.keys(r.body.messages[1]).sort(), ['content', 'created_at', 'id', 'member', 'member_id', 'service', 'service_id'])
    assert.deepEqual(r.body.messages[1].service, { fecha: '2099-01-02', titulo: 't', tipo: 'servicio' }); assert.deepEqual(r.body.messages[1].member, { nombre: 'conv', apellido: 'Ap' }) })
  await prueba('borra los grupales de su organización (general, servicio y ensayo); un directo, uno de otra organización o uno que no existe → el mismo 404 sin borrar; id mal formado → 400', async () => {
    armar(); sesion = ID.ORG; const no = []; for (const id of [MSG.dm, MSG.gen2, MSG.ens2, U(99)]) { const r = await borrar(id); assert.equal(r.status, 404); no.push(JSON.stringify(r.body)) } assert.equal(new Set(no).size, 1); assert.equal(db.messages.length, 7)
    for (const id of ['x', null, undefined, [MSG.ens]]) assert.equal((await borrar(id)).status, 400); for (const id of [MSG.general, MSG.ens, MSG.ser, MSG.intruso]) assert.equal((await borrar(id)).status, 200); assert.equal(db.messages.length, 3); assert.equal((await borrar(MSG.ens)).status, 404) })
  await prueba('si la base falla → 503 al leer y al borrar', async () => { armar(); sesion = ID.ORG; estado.fallan.add('messages'); assert.equal((await panel.GET()).status, 503); assert.equal((await borrar(MSG.ens)).status, 503)
    estado.fallan.clear(); estado.fallan.add('services'); assert.equal((await borrar(MSG.ens)).status, 503); assert.equal(db.messages.length, 7) })

  console.log('las pantallas')
  const f = n => fs.readFileSync(path.join(RAIZ, n), 'utf8')
  await prueba('el panel ya no toca la base desde el navegador, no tiene «Directos», consulta solo con la pestaña visible y se detiene al salir', () => {
    const t = f('components/ChatModerationPanel.tsx'); assert.ok(!/lib\/supabase|supabase\.|[Dd]irectos'|recipient/.test(t)); assert.ok(/visibilityState === 'visible'\) void load\(\)/.test(t)); assert.ok(/clearInterval\(iv\); document\.removeEventListener\('visibilitychange', tick\)/.test(t))
    assert.ok(/r\?\.ok \|\| r\?\.status === 404\) \{ vuelta\.current\+\+/.test(t), 'solo quita el mensaje si se borró'); assert.ok(/else await avisar\(TEXTOS_CHAT\.noSeElimino\)/.test(t)); assert.ok(/if \(mia === vuelta\.current\)/.test(t)) })
  await prueba('el portal: perder el acceso muestra el mensaje y quita el campo de envío; no marca leído ni avisa presencia; la lista sale de lo que permite el servidor', () => {
    const t = f('app/portal/_components/PortalApp.tsx'), v = f('app/portal/_components/chats/VistaChat.tsx'); assert.ok(/if\(sinAccesoRef\.current\) return\n\s+markChatRead\(chatOpen\); updatePresence\(chatOpen\)/.test(t)); assert.equal((t.match(/res\?\.status===403 && await perdiElChat\(res,/g) || []).length, 2)
    assert.ok(t.includes('servicios={chatServicesVisibles.map(')); assert.ok(t.includes('chatServices.filter(s=>!chatsPermitidos||chatsPermitidos.has(s.service.id))')); assert.ok(/\[member\?\.id, token, claveChats\]/.test(t)); assert.ok(t.includes('[tab, chatOpen, member?.id]'), 'con el chat abierto por enlace o recarga, el hilo carga al conocer a la persona'); assert.ok(v.includes('{!sinAcceso && <div className={ui.compositor}>') && v.includes('{sinAcceso.titulo}')) })
  terminar()
})
