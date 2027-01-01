// Cambio de posición después de aceptar: sigue confirmado, un solo aviso por tanda de ajustes, a quién le llega, y quién apaga la etiqueta. Datos inventados; nada se envía.
// Correr: `npm run test:auth`.
const { assert, db, ID, S, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
const real = n => require(resolver(path.join(RAIZ, n))), leer = n => fs.readFileSync(path.join(RAIZ, n), 'utf8')
const pushes = []; let lidera = [], admin = false, mia = ID.ME, sinSesion = false
stubs['@/lib/push'] = { sendPushToMember: async (id, p) => { pushes.push({ id, ...p }); return { subs: 1, delivered: 1 } } }
const { from } = require('../portal/_banco'), R = (s, b) => ({ status: s, body: b })
stubs['@/lib/lider/escritura'] = { entrar: async (req, campos) => { const b = await req.json(); return sinSesion ? { fallo: R(401, {}) } : Object.keys(b).some(k => !campos.includes(k)) ? { fallo: R(400, {}) } : { a: { admin: { from } }, b } },
  esId: v => typeof v === 'string' && v.length > 8, servicioDe: async (_a, id) => db.services.find(s => s.id === id) || null, cerrado: s => !!s.cerrado, puedeEnEquipo: (_a, t) => admin || lidera.includes(t),
  prohibido: () => R(403, {}), rechazo: s => R(s, {}), falloDeBase: () => R(503, {}), listo: b => R(200, { ok: true, ...b }), registrar: () => {} }
stubs['@/lib/auth/requirePortalIdentity'] = { portalJson: (b, s = 200) => R(s, b), requirePortalIdentity: async () => (mia ? { ok: true, identity: { memberId: mia } } : { ok: false, response: R(401, {}) }) }
const aviso = real('app/api/posicion-aviso/route'), vista = real('app/api/portal/posicion-vista/route'), C = real('lib/convocatoriaEstado'), T = real('lib/textos/posicion')
const S1 = S(1), avisar = b => aviso.POST({ json: async () => b }), ver = b => vista.POST({ json: async () => b })
const inv = () => db.invitations.find(i => i.service_id === S1 && i.member_id === ID.ME && i.team_id === ID.TA)
const preparar = (o = {}) => { mundo(); pushes.length = 0; estado.escrituras.length = 0; estado.fallan.clear(); admin = true; lidera = []; mia = ID.ME; sinSesion = false
  Object.assign(inv(), { status: 'confirmado', sent_at: '2026-10-01T10:00:00Z', needs_reassignment_confirm: true, confirmed_position_ids: ['vieja'], ...o }) }
const pedir = () => avisar({ servicio: S1, personas: [ID.ME, ID.ME] })

correr(async () => {
  await prueba('la regla: sigue confirmada; «Posición actualizada» solo si confirmó, le cambiaron la posición y hoy tiene una en ese equipo', async () => {
    const e = (status, flag, posiciones) => ({ invitation: { status, needs_reassignment_confirm: flag }, posiciones })
    assert.deepEqual([e('confirmado', true, ['Bajo']), e('confirmado', false, ['Bajo']), e('confirmado', true, []), e('pendiente', true, ['Bajo']), e('declinado', true, ['Bajo'])].map(C.posicionActualizada), [true, false, false, false, false]) })
  await prueba('el aviso: una notificación por persona, con la posición de hoy y el día, al enlace de su servicio; no toca ninguna respuesta', async () => {
    preparar(); const r = await pedir(); assert.deepEqual([r.status, r.body.avisados], [200, 1]); assert.equal(pushes.length, 1); const p = pushes[0]
    assert.equal(p.id, ID.ME); assert.equal(p.title, 'Cambió tu posición'); assert.match(p.body, /^Ahora sirves en .+ el (lunes|martes|miércoles|jueves|viernes|sábado|domingo) \d+ de [a-z]+\.$/); assert.equal(p.url, `/portal?servicio=${S1}&equipo=${ID.TA}`); assert.equal(estado.escrituras.length, 0) })
  await prueba('sin aviso: pendiente, dijo que no, sin cambio, sin notificar todavía, quedó sin posición, o servicio pasado', async () => {
    for (const o of [{ status: 'pendiente' }, { status: 'declinado' }, { needs_reassignment_confirm: false }, { sent_at: null }]) { preparar(o); assert.equal((await pedir()).body.avisados, 0, JSON.stringify(o)); assert.equal(pushes.length, 0) }
    preparar(); db.banda_assignments = db.banda_assignments.filter(b => b.member_id !== ID.ME); assert.equal((await pedir()).body.avisados, 0); preparar(); db.services.find(s => s.id === S1).cerrado = true; assert.equal((await pedir()).body.avisados, 0); assert.equal(pushes.length, 0) })
  await prueba('permisos: un líder solo avisa por SU equipo; sin sesión 401; servicio ajeno 403; datos malos 400; base caída 503', async () => {
    preparar(); admin = false; lidera = [ID.TT]; assert.equal((await pedir()).body.avisados, 0); lidera = [ID.TA]; assert.equal((await pedir()).body.avisados, 1)
    sinSesion = true; assert.equal((await pedir()).status, 401); sinSesion = false; assert.equal((await avisar({ servicio: 'no-existe-este', personas: [ID.ME] })).status, 403)
    for (const b of [{ servicio: S1, personas: [] }, { servicio: S1 }, { servicio: 'x', personas: [ID.ME] }, { servicio: S1, personas: Array(61).fill(ID.ME) }, { servicio: S1, personas: [ID.ME], texto: 'otro' }]) assert.equal((await avisar(b)).status, 400)
    estado.fallan.add('invitations'); assert.equal((await pedir()).status, 503) })
  await prueba('al abrir el servicio se apaga SU marca y guarda lo que tiene hoy; nunca cambia la respuesta ni toca a otra persona', async () => {
    preparar(); const otras = () => JSON.stringify(db.invitations.filter(i => i !== inv())), antes = otras(); assert.equal((await ver({ servicio: S1 })).status, 200)
    const hoy = db.banda_assignments.filter(b => b.service_id === S1 && b.member_id === ID.ME && db.team_positions.find(p => p.id === b.team_position_id)?.team_id === ID.TA).map(b => b.team_position_id).sort()
    assert.equal(inv().status, 'confirmado'); assert.equal(inv().needs_reassignment_confirm, false); assert.deepEqual(inv().confirmed_position_ids, hoy); assert.equal(otras(), antes)
    estado.escrituras.length = 0; await ver({ servicio: S1 }); assert.equal(estado.escrituras.length, 0, 'sin marca no escribe')
    for (const status of ['pendiente', 'declinado']) { preparar({ status }); await ver({ servicio: S1 }); assert.equal(inv().status, status); assert.equal(estado.escrituras.length, 0) }
    preparar(); mia = null; assert.equal((await ver({ servicio: S1 })).status, 401); mia = ID.ME; assert.equal((await ver({ servicio: 'x' })).status, 400); assert.equal(inv().needs_reassignment_confirm, true) })
  await prueba('varios ajustes seguidos: UN pedido con todas las personas a los 20 s de quietud; al salir de la app se manda enseguida; cada servicio por su lado', async () => {
    const oy = {}, pedidos = []; let relojes = [], n = 0; const g = { s: global.setTimeout, c: global.clearTimeout, f: global.fetch, w: global.window, d: global.document }
    global.setTimeout = (fn, ms) => { relojes.push({ id: ++n, fn, ms }); return n }; global.clearTimeout = id => { relojes = relojes.filter(r => r.id !== id) }; global.fetch = async (u, o) => { pedidos.push([u, JSON.parse(o.body)]); return {} }
    global.window = { addEventListener: (e, f) => { oy[e] = f } }; global.document = { visibilityState: 'visible', addEventListener: (e, f) => { oy[e] = f } }
    try { const A = real('lib/posicion/avisarCambio'); A.anotarCambioDePosicion('s1', [null, undefined]); assert.equal(relojes.length, 0)
      A.anotarCambioDePosicion('s1', ['a', null]); A.anotarCambioDePosicion('s1', ['b', 'a']); A.anotarCambioDePosicion('s1', ['a']); assert.equal(relojes.length, 1); assert.equal(relojes[0].ms, 20000); assert.equal(pedidos.length, 0)
      relojes[0].fn(); assert.deepEqual(pedidos, [['/api/posicion-aviso', { servicio: 's1', personas: ['a', 'b'] }]])
      A.anotarCambioDePosicion('s1', ['a']); A.anotarCambioDePosicion('s2', ['c']); oy.visibilitychange(); assert.equal(pedidos.length, 1); global.document.visibilityState = 'hidden'; oy.visibilitychange(); assert.deepEqual(pedidos.slice(1).map(p => p[1].servicio), ['s1', 's2']); oy.pagehide(); assert.equal(pedidos.length, 3)
    } finally { global.setTimeout = g.s; global.clearTimeout = g.c; global.fetch = g.f; global.window = g.w; global.document = g.d } })
  await prueba('todos los caminos que asignan avisan: el panel del admin (celular y computador) y el del líder; textos con una o varias posiciones', async () => {
    for (const f of ['app/admin/page.tsx', 'components/lider-movil/EquipoPropio.tsx']) assert.match(leer(f), /anotarCambioDePosicion\(/, f)
    assert.equal(T.textoCambioPosicion(['Bajo'], 'domingo 3 de enero'), 'Ahora sirves en Bajo el domingo 3 de enero.'); assert.equal(T.textoCambioPosicion(['Bajo', 'Voz', 'Bajo', 'Luces'], 'x'), 'Ahora sirves en Bajo, Voz y Luces el x.') })
  terminar()
})
