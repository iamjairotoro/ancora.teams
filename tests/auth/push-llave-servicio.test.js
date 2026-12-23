// lib/push.ts: los dispositivos se leen y se limpian con la llave de servicio, y un error de la base se registra sin cortar a quien llama. NADA se envía de verdad: `web-push` es un simulacro. Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
const enviados = [], log = [], registro = []
let filas = [], fallaLeer = null, fallaBorrar = null, sinLlave = false, respuesta = () => {}
stubs['web-push'] = { setVapidDetails: () => {}, sendNotification: async (sub, cuerpo) => { enviados.push({ sub, cuerpo }); const e = respuesta(sub); if (e) throw e } }
stubs['@supabase/supabase-js'] = { createClient: () => { throw new Error('lib/push.ts NO crea su propio cliente') } }
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => { if (sinLlave) throw new Error('falta la llave'); return { from: t => ({
  select: cols => ({ eq: async (c, v) => { log.push({ t, op: 'select', cols }); return fallaLeer ? { data: null, error: { message: fallaLeer } } : { data: filas.filter(f => f[c] === v), error: null } } }),
  delete: () => ({ eq: async (c, v) => { log.push({ t, op: 'delete', id: v }); return { error: fallaBorrar ? { message: fallaBorrar } : null } } }) }) } } }
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'publica-de-prueba'; process.env.VAPID_PRIVATE_KEY = 'privada-de-prueba'
const push = require(resolver(path.join(RAIZ, 'lib/push')))
const { estadoDePush } = require(resolver(path.join(RAIZ, 'lib/convocatoria')))
const AVISO = { title: 'Prueba', body: 'Prueba' }, disp = (id, member_id) => ({ id, member_id, endpoint: 'https://ejemplo.test/SECRETO-' + id, p256dh: 'SECRETO-p-' + id, auth: 'SECRETO-a-' + id })
const limpiar = () => { enviados.length = log.length = registro.length = 0; fallaLeer = fallaBorrar = null; sinLlave = false; respuesta = () => {}; filas = [disp('d1', 'm1'), disp('d2', 'm1'), disp('d3', 'm2')] }

correr(async () => {
  const original = console.error; console.error = (...a) => registro.push(a.map(String).join(' '))
  try {
    await prueba('lee con la llave de servicio solo las columnas que usa y envía a los dispositivos de ESA persona', async () => { limpiar()
      assert.deepEqual(await push.sendPushToMember('m1', AVISO), { subs: 2, delivered: 2 }); assert.deepEqual(log, [{ t: 'push_subscriptions', op: 'select', cols: 'id, endpoint, p256dh, auth' }])
      assert.deepEqual(enviados.map(e => e.sub.endpoint.slice(-2)), ['d1', 'd2']); assert.equal(registro.length, 0)
      assert.ok(!/ANON_KEY|createClient/.test(fs.readFileSync(path.join(RAIZ, 'lib/push.ts'), 'utf8')), 'sin llave pública') })
    await prueba('error al leer: queda registrado, no se envía nada y no corta a los demás', async () => { limpiar(); fallaLeer = 'permission denied'
      assert.deepEqual(await push.sendPushToMembers(['m1', 'm2'], AVISO), { totalSubs: 0, totalDelivered: 0, membersWithNoSub: 0 }); assert.equal(estadoDePush(await push.sendPushToMember('m1', AVISO)), 'falló', 'el panel no dice «sin dispositivo»'); assert.equal(registro.filter(x => /no se pudieron leer.*permission denied/.test(x)).length, 3); assert.equal(enviados.length, 0) })
    await prueba('sin la llave de servicio: se registra y no lanza', async () => { limpiar(); sinLlave = true; assert.deepEqual(await push.sendPushToMember('m1', AVISO), { subs: 0, delivered: 0, error: true }); assert.ok(/sin llave de servicio/.test(registro[0])) })
    await prueba('dispositivo vencido (410 o 404): se borra solo ese; si no se puede borrar, se registra; otro error no borra nada', async () => {
      for (const codigo of [410, 404]) { limpiar(); respuesta = s => (s.endpoint.endsWith('d1') ? { statusCode: codigo } : null); assert.deepEqual(await push.sendPushToMember('m1', AVISO), { subs: 2, delivered: 1 }); assert.deepEqual(log.filter(l => l.op === 'delete').map(l => l.id), ['d1']); assert.ok(!registro.some(x => /no se pudo borrar/.test(x))) }
      limpiar(); fallaBorrar = 'permission denied'; respuesta = () => ({ statusCode: 410 }); await push.sendPushToMember('m2', AVISO); assert.ok(registro.some(x => /no se pudo borrar el dispositivo vencido d3.*permission denied/.test(x)))
      limpiar(); respuesta = () => ({ statusCode: 500, body: 'x' }); await push.sendPushToMember('m2', AVISO); assert.equal(log.filter(l => l.op === 'delete').length, 0) })
    await prueba('lo que se registra nunca lleva el endpoint ni las claves del dispositivo', async () => { limpiar(); fallaBorrar = 'x'; respuesta = () => ({ statusCode: 410, message: 'vencida' }); await push.sendPushToMember('m1', AVISO); assert.ok(registro.length >= 4 && !registro.join(' ').includes('SECRETO')) })
  } finally { console.error = original }
  terminar()
})
