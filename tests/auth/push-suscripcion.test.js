// /api/portal/push (guardar y quitar la suscripción de avisos de UN dispositivo): la persona sale de la identidad, nunca del cuerpo; nadie registra, lee ni borra la suscripción de otra; lo que no es una
// suscripción válida no escribe nada; sin sesión → 401. Contra la «base» simulada del banco. NO envía ningún aviso (esta ruta no envía: solo guarda). Correr: `node tests/auth/push-suscripcion.test.js`
const { assert, db, ID, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path')
stubs['@/lib/auth/requirePortalIdentity'] = { requirePortalIdentity: async () => estado.sinSesion ? { ok: false, response: { status: 401, body: { error: 'No autorizado' } } } : ({ ok: true, identity: { memberId: ID.ME, via: 'google' } }), portalJson: (b, status = 200) => ({ status, body: JSON.parse(JSON.stringify(b)) }) }
const { POST, DELETE } = require(resolver(path.join(RAIZ, 'app/api/portal/push/route')))
const req = cuerpo => ({ json: async () => cuerpo, headers: { get: () => null } })
const E = n => `https://web.push.apple.com/${'x'.repeat(10)}${n}`, SUB = n => ({ endpoint: E(n), keys: { p256dh: 'p'.repeat(20), auth: 'a'.repeat(10) } })
const preparar = () => { mundo(); estado.sinSesion = false; estado.escrituras.length = 0; db.push_subscriptions = [{ id: 'sub-o1', member_id: ID.O1, endpoint: E('otro'), p256dh: 'p', auth: 'a' }, { id: 'sub-yo-1', member_id: ID.ME, endpoint: E('yo1'), p256dh: 'p', auth: 'a' }, { id: 'sub-yo-2', member_id: ID.ME, endpoint: E('yo2'), p256dh: 'p', auth: 'a' }] }
const de = id => db.push_subscriptions.filter(s => s.member_id === id).map(s => s.endpoint).sort()

correr(async () => {
  await prueba('POST guarda la suscripción de QUIEN tiene la sesión, aunque el cuerpo traiga el id de otra persona', async () => {
    preparar(); const r = await POST(req({ subscription: SUB('nueva'), memberId: ID.O1, member_id: ID.O1 })); assert.equal(r.status, 200)
    const nueva = db.push_subscriptions.find(s => s.endpoint === E('nueva')); assert.equal(nueva.member_id, ID.ME, 'queda con la persona de la sesión')
    assert.deepEqual(de(ID.O1), [E('otro')], 'la otra persona no recibió nada'); assert.ok(estado.escrituras.filter(e => e.tabla === 'push_subscriptions').every(e => e.valor.member_id === ID.ME)) })
  await prueba('POST con algo que no es una suscripción válida (http, localhost, IP, sin llaves, demasiado largo, no-objeto) → 400 y NADA escrito', async () => {
    preparar(); const malas = [null, 'x', {}, { subscription: null }, { subscription: { endpoint: 'http://web.push.apple.com/x', keys: SUB(1).keys } }, { subscription: { endpoint: 'https://localhost/x', keys: SUB(1).keys } }, { subscription: { endpoint: 'https://10.0.0.1/x', keys: SUB(1).keys } }, { subscription: { endpoint: 'https://app.localhost/x', keys: SUB(1).keys } }, { subscription: { endpoint: 'https://db.internal/x', keys: SUB(1).keys } }, { subscription: { endpoint: 'https://impresora.local/x', keys: SUB(1).keys } },
      { subscription: { endpoint: 'https://[::1]/x', keys: SUB(1).keys } }, { subscription: { endpoint: 'https://u:p@web.push.apple.com/x', keys: SUB(1).keys } }, { subscription: { endpoint: E(1) } }, { subscription: { endpoint: E(1), keys: { p256dh: '', auth: 'a' } } },
      { subscription: { endpoint: E(1), keys: { p256dh: 'p', auth: 'a'.repeat(300) } } }, { subscription: { endpoint: 'https://web.push.apple.com/' + 'x'.repeat(3000), keys: SUB(1).keys } }]
    for (const m of malas) assert.equal((await POST(req(m))).status, 400, JSON.stringify(m).slice(0, 80)); assert.equal(estado.escrituras.length, 0) })
  await prueba('sin sesión → 401 y nada se escribe ni se borra (POST y DELETE)', async () => {
    preparar(); estado.sinSesion = true; const antes = JSON.stringify(db.push_subscriptions)
    assert.equal((await POST(req({ subscription: SUB('nueva') }))).status, 401); assert.equal((await DELETE(req({ endpoint: E('yo1') }))).status, 401); assert.equal(estado.escrituras.length, 0); assert.equal(JSON.stringify(db.push_subscriptions), antes) })
  await prueba('DELETE con endpoint quita solo ESE dispositivo de la persona; no toca otros suyos ni, aunque el endpoint sea de otra persona, el de ella', async () => {
    preparar(); assert.equal((await DELETE(req({ endpoint: E('yo1') }))).status, 200); assert.deepEqual(de(ID.ME), [E('yo2')], 'el otro dispositivo suyo sigue'); assert.deepEqual(de(ID.O1), [E('otro')])
    assert.equal((await DELETE(req({ endpoint: E('otro') }))).status, 200); assert.deepEqual(de(ID.O1), [E('otro')], 'el endpoint de otra persona no se borra'); assert.deepEqual(de(ID.ME), [E('yo2')]) })
  await prueba('DELETE sin endpoint quita todas las suyas y ninguna ajena; un endpoint que no es texto → 400 sin borrar', async () => {
    preparar(); for (const e of [5, {}, ['x'], 'x'.repeat(3000)]) assert.equal((await DELETE(req({ endpoint: e }))).status, 400); assert.equal(de(ID.ME).length, 2, 'nada se borró')
    assert.equal((await DELETE(req({ memberId: ID.O1 }))).status, 200); assert.deepEqual(de(ID.ME), []); assert.deepEqual(de(ID.O1), [E('otro')], 'el cuerpo no puede apuntar a otra persona') })
  await prueba('la ruta no sabe enviar avisos (solo guarda y borra)', async () => {
    const fuente = require('fs').readFileSync(path.join(RAIZ, 'app/api/portal/push/route.ts'), 'utf8'); assert.ok(!/lib\/push'|sendPush|web-push|sendNotification/.test(fuente)) })
  terminar()
})
