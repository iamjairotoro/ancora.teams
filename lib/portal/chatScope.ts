// Qué chats PUEDE ver una persona en el portal (punto 49). Solo servidor: lo usa
// /api/portal/chat (lectura y envío) para devolver o aceptar únicamente lo que le corresponde.
//
//   · 'team'          el chat general del equipo.
//   · <id de servicio> los servicios y ensayos de su organización que AÚN NO TERMINAN (hora de Chile) a los que está
//                      convocada y no declinó (la regla vive en lib/portal/accesoChat.ts).
//   · 'dm_<a>_<b>'    sus mensajes directos: solo los hilos donde ella es una de las dos personas.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { companerosDeEquipo } from '@/lib/portal/companeros'
import { entraAlChat, type InvitacionChat } from '@/lib/portal/accesoChat'
import { servicioTerminado } from '@/lib/servicioTerminado'

/** Forma de un id de persona o de servicio dentro de un chat (uuid en producción). */
export const CHAT_ID_RE = /^[A-Za-z0-9-]{1,64}$/

export const dmChatId = (a: string, b: string) => 'dm_' + [a, b].sort().join('_')

/** Extrae a la otra persona de 'dm_<a>_<b>' si `me` es una de las dos; si no, null. */
export function dmPartnerOf(chatId: string, me: string): string | null {
  if (!chatId.startsWith('dm_')) return null
  const parts = chatId.slice(3).split('_')
  if (parts.length !== 2 || !parts.every(p => CHAT_ID_RE.test(p))) return null
  const [a, b] = parts
  if (a === b) return null
  if (a === me) return b
  if (b === me) return a
  return null
}

export type ChatScope = {
  serviceIds: string[]
  servicios: ServicioDelChat[]   // los mismos, con lo que la lista de chats muestra
  dmPartnerIds: string[]
  coMemberIds: string[]   // comparten un servicio con ella
  teamMateIds: string[]   // comparten un EQUIPO con ella (team_members de su misma organización)
  orgId: string | null    // organización de la persona (members.organization_id)
}

export type ServicioDelChat = { id: string; fecha: string; titulo: string | null; tipo: string | null }
type Svc = { id: string; fecha: string; hora_inicio: string | null; hora_fin: string | null; tipo: string | null }
// El chat cierra a la hora de TÉRMINO del servicio en America/Santiago (con su cambio de horario), nunca a la del servidor (UTC). Sin hora de término, a las 14:00; si el término no es posterior al inicio, termina al día siguiente.
const sigueAbierto = (s: Svc) => !servicioTerminado(s.fecha, s.hora_fin, new Date(), s.hora_inicio)

/** Una lectura que falla NO es «sin acceso»: se lanza, y la ruta responde 503 (así nadie ve «ya no tienes acceso» por un corte). */
export function leido<T>(r: { data: T; error?: unknown }): T {
  if (r.error) throw new Error('chat: no se pudo leer')
  return r.data
}

/** ¿Puede entrar AHORA al chat de este servicio o ensayo? 'cerrado' = estaba convocada, pero el servicio ya terminó. */
export async function accesoAServicio(admin: SupabaseClient, me: string, serviceId: string): Promise<'si' | 'cerrado' | 'no'> {
  const [svcRes, meRes, asgRes, invRes] = await Promise.all([
    admin.from('services').select('id, fecha, hora_inicio, hora_fin, tipo, organization_id').eq('id', serviceId).maybeSingle(),
    admin.from('members').select('organization_id').eq('id', me).maybeSingle(),
    admin.from('banda_assignments').select('service_id').eq('member_id', me).eq('service_id', serviceId),
    admin.from('invitations').select('service_id, sent_at, status').eq('member_id', me).eq('service_id', serviceId),
  ])
  const svc = leido(svcRes) as (Svc & { organization_id: string | null }) | null, orgId = leido(meRes)?.organization_id
  if (!svc || !orgId || svc.organization_id !== orgId) return 'no'
  if (!entraAlChat(svc.tipo, (leido(asgRes) || []).length > 0, (leido(invRes) || []) as InvitacionChat[])) return 'no'
  return sigueAbierto(svc) ? 'si' : 'cerrado'
}

/** ¿Las dos personas son de la misma organización? */
export async function mismaOrganizacion(admin: SupabaseClient, a: string, b: string): Promise<boolean> {
  const ms = (leido(await admin.from('members').select('id, organization_id').in('id', [a, b])) || []) as { id: string; organization_id: string | null }[]
  const de = (id: string) => ms.find(m => m.id === id)?.organization_id
  return !!de(a) && de(a) === de(b)
}

export async function loadChatScope(admin: SupabaseClient, me: string): Promise<ChatScope> {
  const orgId: string | null = leido(await admin.from('members').select('organization_id').eq('id', me).maybeSingle())?.organization_id ?? null
  const [svcRes, asgRes, invRes, sentRes, recvRes] = await Promise.all([
    orgId ? admin.from('services').select('id, fecha, hora_inicio, hora_fin, tipo, titulo').eq('organization_id', orgId) : Promise.resolve({ data: [], error: null }),
    admin.from('banda_assignments').select('service_id').eq('member_id', me),
    admin.from('invitations').select('service_id, sent_at, status').eq('member_id', me),
    admin.from('messages').select('recipient_member_id').eq('member_id', me).order('created_at', { ascending: false }).limit(1000),
    admin.from('messages').select('member_id, recipient_member_id').eq('recipient_member_id', me).order('created_at', { ascending: false }).limit(1000),
  ])
  const assigned = new Set((leido(asgRes) || []).map((r: { service_id: string }) => r.service_id))
  const mias = (leido(invRes) || []) as (InvitacionChat & { service_id: string })[]
  const servicios = ((leido(svcRes) || []) as (Svc & { titulo: string | null })[])
    .filter(s => sigueAbierto(s) && entraAlChat(s.tipo, assigned.has(s.id), mias.filter(i => i.service_id === s.id)))
    .map(({ id, fecha, titulo, tipo }) => ({ id, fecha, titulo, tipo }))
  const serviceIds = servicios.map(s => s.id)

  const partners = new Set<string>()
  for (const r of (leido(sentRes) || []) as { recipient_member_id: string | null }[]) if (r.recipient_member_id && r.recipient_member_id !== me) partners.add(r.recipient_member_id)
  for (const r of (leido(recvRes) || []) as { member_id: string; recipient_member_id: string | null }[]) if (r.recipient_member_id === me && r.member_id !== me) partners.add(r.member_id)

  // Los directos, también dentro de su organización.
  const dePartners = orgId && partners.size ? await admin.from('members').select('id').in('id', Array.from(partners)).eq('organization_id', orgId) : { data: [], error: null }
  const dmPartnerIds = ((leido(dePartners) || []) as { id: string }[]).map(m => m.id)

  // Quienes comparten un servicio con ella (asignados o convocados a él): solo para poder
  // mostrar nombres y ofrecerlos al iniciar un mensaje directo.
  const co = new Set<string>()
  if (serviceIds.length) {
    const [a, i] = await Promise.all([
      admin.from('banda_assignments').select('member_id').in('service_id', serviceIds),
      admin.from('invitations').select('member_id, sent_at').in('service_id', serviceIds),
    ])
    for (const r of (a.data || []) as { member_id: string | null }[]) if (r.member_id) co.add(r.member_id)
    for (const r of (i.data || []) as { member_id: string; sent_at: string | null }[]) if (r.sent_at) co.add(r.member_id)
  }
  co.delete(me)

  // Quienes comparten un equipo con ella (no archivado), SOLO dentro de su organización (lib/portal/companeros.ts; también lo usan los cumpleaños del Inicio).
  const teamMateIds = await companerosDeEquipo(admin, me, orgId)
  return { serviceIds, servicios, dmPartnerIds, coMemberIds: Array.from(co), teamMateIds, orgId }
}
