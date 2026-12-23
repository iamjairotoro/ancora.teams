import webpush from 'web-push'
import { createAdminSupabase } from '@/lib/supabase/admin'

// push_subscriptions se lee y se limpia SOLO con la llave de servicio: guarda las credenciales de los dispositivos y la migración 067 la cierra para todo lo demás.
// Un error de la base se registra (nunca el endpoint ni las claves del dispositivo) y no corta a quien llama: el correo, la convocatoria y los demás destinatarios siguen.

let configured = false
let vapidReady = false
let vapidError = ''
function ensureConfigured() {
  if (configured) return
  configured = true
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) {
    vapidError = `Faltan las keys — publicKey:${publicKey?'presente('+publicKey.length+' chars)':'AUSENTE'} privateKey:${privateKey?'presente('+privateKey.length+' chars)':'AUSENTE'}`
    console.error('VAPID keys no configuradas:', vapidError)
    return
  }
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:soporte@ancora.cl',
      publicKey,
      privateKey
    )
    vapidReady = true
  } catch (e: any) {
    vapidError = e?.message || String(e)
    console.error('Error configurando VAPID:', vapidError)
  }
}

export function isVapidReady() {
  ensureConfigured()
  return vapidReady
}

export function getVapidError() {
  ensureConfigured()
  return vapidError
}

// Manda una notificación push a un miembro (a todos sus dispositivos suscritos).
// Si no tiene ninguna suscripción activa, simplemente no hace nada (no falla).
// Devuelve cuántas suscripciones había y a cuántas se les entregó realmente; `error` = no se pudieron leer (no es lo mismo que «sin dispositivo»).
export async function sendPushToMember(memberId: string, payload: { title: string; body: string; url?: string; tag?: string }): Promise<{ subs: number; delivered: number; error?: true }> {
  ensureConfigured()
  if (!vapidReady) return { subs: 0, delivered: 0 }
  let db: ReturnType<typeof createAdminSupabase>
  try { db = createAdminSupabase() } catch (e: any) { console.error('[push] sin llave de servicio, no se envían avisos:', e?.message || e); return { subs: 0, delivered: 0, error: true } }
  const { data: subs, error } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('member_id', memberId)
  if (error) { console.error(`[push] no se pudieron leer los dispositivos de ${memberId}:`, error.message); return { subs: 0, delivered: 0, error: true } }
  if (!subs?.length) return { subs: 0, delivered: 0 }

  let delivered = 0
  await Promise.all(subs.map(async (sub) => {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload)
      )
      delivered++
    } catch (err: any) {
      console.error(`Push failed for member ${memberId} sub ${sub.id}: statusCode=${err.statusCode} ${err.body || err.message || err}`)
      // Suscripción vencida o inválida (410/404) — la limpiamos para no seguir intentando
      if (err.statusCode === 410 || err.statusCode === 404) {
        const { error: errorLimpieza } = await db.from('push_subscriptions').delete().eq('id', sub.id)
        if (errorLimpieza) console.error(`[push] no se pudo borrar el dispositivo vencido ${sub.id}:`, errorLimpieza.message)
      }
    }
  }))
  return { subs: subs.length, delivered }
}

export async function sendPushToMembers(memberIds: string[], payload: { title: string; body: string; url?: string; tag?: string }) {
  const results = await Promise.all(memberIds.map(id => sendPushToMember(id, payload)))
  return {
    totalSubs: results.reduce((a, r) => a + r.subs, 0),
    totalDelivered: results.reduce((a, r) => a + r.delivered, 0),
    membersWithNoSub: results.filter(r => r.subs === 0 && !r.error).length,
  }
}
