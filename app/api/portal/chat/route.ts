// Chat del portal (punto 49, commits 3 y 4). El navegador ya no consulta ni escribe `messages` ni
// `members` con la llave pública: este endpoint devuelve únicamente lo que la persona identificada
// puede ver y solo deja escribir donde puede leer (ver lib/portal/chatScope.ts).
//
//   GET  /api/portal/chat            → resumen: sus chats, el último mensaje de cada uno y las
//                                      personas necesarias para mostrar nombres.
//   GET  /api/portal/chat?chat=<id>  → hilo de UN chat (los últimos 100 mensajes, en orden), solo
//                                      si el chat es suyo; si no, 403 (con `motivo` en los de servicio y ensayo).
//   POST /api/portal/chat {chat, content} → envía un mensaje. El remitente sale de la IDENTIDAD,
//                                      nunca del cuerpo. Texto recortado, 1 a 2000 caracteres.
// Leer, escribir y el resumen (de donde salen los no leídos) usan la MISMA regla. Si una lectura falla se responde 503: nunca «sin acceso» ni un hilo vacío.
// El navegador consulta cada ~5 s el hilo abierto y cada 45 s el resumen, solo con la pestaña visible.
import { apodosDe } from '@/lib/comunidad/disponible'
import { MSG } from '@/lib/textos/mensajes'
import { NextRequest } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { portalJson, requirePortalIdentity } from '@/lib/auth/requirePortalIdentity'
import { TEXTOS_CHAT } from '@/lib/textos/chat'
import { accesoAServicio, CHAT_ID_RE, dmChatId, dmPartnerOf, leido, loadChatScope, mismaOrganizacion } from '@/lib/portal/chatScope'

export const dynamic = 'force-dynamic'

const THREAD_LIMIT = 100
const SELECT = '*, member:members!member_id(nombre, avatar_url)'
type Member = { nombre?: string; avatar_url?: string | null; organization_id?: string | null }
type Msg = { created_at: string; member_id: string; content: string; member?: Member | null }

const newest = (rows: Msg[], n: number) =>
  rows.slice().sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0)).slice(-n)

const strip = (rows: Msg[]): Msg[] => rows.map(m => ({ ...m, member: m.member ? { nombre: m.member.nombre, avatar_url: m.member.avatar_url } : m.member }))

/**
 * El chat general («team») es UN solo hilo para toda la base (messages no tiene organization_id):
 * se devuelven SOLO los mensajes cuyo REMITENTE pertenece a la organización de la persona. Sin
 * organización conocida no se devuelve nada. Primero con un filtro en la base (unión interna);
 * si esa consulta falla, con el mismo filtro hecho acá sobre los últimos mensajes.
 */
async function teamThread(admin: SupabaseClient, orgId: string | null, n: number): Promise<Msg[]> {
  if (!orgId) return []
  const withOrg = '*, member:members!member_id!inner(nombre, avatar_url, organization_id)'
  const inner = await admin.from('messages').select(withOrg)
    .is('service_id', null).is('recipient_member_id', null).eq('member.organization_id', orgId)
    .order('created_at', { ascending: false }).limit(n)
  if (!inner.error) return newest(strip((inner.data || []) as Msg[]), n)
  const data = leido(await admin.from('messages').select('*, member:members!member_id(nombre, avatar_url, organization_id)')
    .is('service_id', null).is('recipient_member_id', null)
    .order('created_at', { ascending: false }).limit(n * 5))
  return newest(strip(((data || []) as Msg[]).filter(m => m.member?.organization_id === orgId)), n)
}

/** Últimos `n` mensajes de UN chat, en orden ascendente. `chat` ya está autorizado. */
async function thread(admin: SupabaseClient, me: string, chat: string, n: number, orgId: string | null): Promise<Msg[]> {
  const base = () => admin.from('messages').select(SELECT).order('created_at', { ascending: false }).limit(n)
  if (chat === 'team') return teamThread(admin, orgId, n)
  const partner = dmPartnerOf(chat, me)
  if (partner) {
    const [a, b] = await Promise.all([
      base().eq('member_id', me).eq('recipient_member_id', partner),
      base().eq('member_id', partner).eq('recipient_member_id', me),
    ])
    return newest([...(leido(a) || []), ...(leido(b) || [])] as Msg[], n)
  }
  return newest((leido(await base().eq('service_id', chat).is('recipient_member_id', null)) || []) as Msg[], n)
}

async function orgOf(admin: SupabaseClient, me: string): Promise<string | null> {
  return leido(await admin.from('members').select('organization_id').eq('id', me).maybeSingle())?.organization_id ?? null
}

const noDisponible = (e: unknown) => {
  console.error('[chat]', (e as Error)?.message || e)
  return portalJson({ error: MSG.servicioNoDisponible }, 503)
}
/** La respuesta a quien no puede entrar al chat de un servicio o ensayo; null = puede. */
async function sinAcceso(admin: SupabaseClient, me: string, serviceId: string) {
  const acceso = await accesoAServicio(admin, me, serviceId)
  return acceso === 'si' ? null : portalJson({ error: acceso === 'cerrado' ? TEXTOS_CHAT.cerrado : TEXTOS_CHAT.sinAcceso, motivo: acceso === 'cerrado' ? 'cerrado' : 'sin-acceso' }, 403)
}

export async function GET(req: NextRequest) {
  try { return await leer(req) } catch (e) { return noDisponible(e) }
}

async function leer(req: NextRequest) {
  const auth = await requirePortalIdentity(req, { invitation: true })
  if (!auth.ok) return auth.response
  const me = auth.identity.memberId
  const admin = createAdminSupabase()
  const chat = req.nextUrl.searchParams.get('chat')

  if (chat) {
    if (chat !== 'team' && !chat.startsWith('dm_') && !CHAT_ID_RE.test(chat)) return portalJson({ error: MSG.chatNoValido }, 400)
    if (chat.startsWith('dm_')) {
      const partner = dmPartnerOf(chat, me)      // tiene que ser un hilo suyo, con alguien de su organización
      if (!partner || !(await mismaOrganizacion(admin, me, partner))) return portalJson({ error: MSG.noAutorizado }, 403)
    } else if (chat !== 'team') {
      const no = await sinAcceso(admin, me, chat)
      if (no) return no
    }
    const orgId = await orgOf(admin, me)
    const [mensajes, apodos] = await Promise.all([thread(admin, me, chat, THREAD_LIMIT, chat === 'team' ? orgId : null), apodosDe(admin, orgId)])
    return portalJson({ messages: mensajes.map(m => (m.member && apodos.has(m.member_id) ? { ...m, member: { ...m.member, nombre: apodos.get(m.member_id) } } : m)) })
  }

  const scope = await loadChatScope(admin, me)
  const ids = ['team', ...scope.serviceIds, ...scope.dmPartnerIds.map(p => dmChatId(me, p))]
  const lasts = await Promise.all(ids.map(id => thread(admin, me, id, 1, scope.orgId)))
  const apodos = await apodosDe(admin, scope.orgId)      // en el chat, el apodo
  const servicioDe = new Map(scope.servicios.map(s => [s.id, s]))
  const chats = ids.map((id, i) => {
    const m = lasts[i][0]
    return {
      id,
      kind: id === 'team' ? 'team' : id.startsWith('dm_') ? 'dm' : 'service',
      ...(servicioDe.has(id) ? { servicio: servicioDe.get(id) } : {}),      // un servicio que cruza la medianoche ya no está en la agenda, pero su chat sigue abierto: la lista lo dibuja con esto
      partnerId: id.startsWith('dm_') ? dmPartnerOf(id, me) : null,
      last: m ? { content: m.content, created_at: m.created_at, memberId: m.member_id, memberName: apodos.get(m.member_id) || m.member?.nombre || '' } : null,
    }
  })

  // Solo lo necesario para mostrar nombres y elegir con quién escribir: sus interlocutores
  // directos, quienes comparten un servicio con ella y quienes comparten un equipo con ella.
  // Solo id, nombre, apellido y foto: sin correo, teléfono ni nada más.
  // Incluye a quienes comparten un equipo con ella, pero SOLO de su organización.
  const peopleIds = Array.from(new Set([...scope.dmPartnerIds, ...scope.coMemberIds, ...scope.teamMateIds])).filter(id => id !== me)
  let people: { id: string; nombre: string; apellido: string | null; avatar_url: string | null }[] = []
  if (peopleIds.length && scope.orgId) {
    const { data } = await admin.from('members').select('id, nombre, apellido, avatar_url').in('id', peopleIds).eq('organization_id', scope.orgId).order('nombre')
    people = (data || []).map((m: { id: string; nombre: string; apellido: string | null; avatar_url: string | null }) =>
      ({ id: m.id, nombre: apodos.get(m.id) || m.nombre, apellido: apodos.has(m.id) ? null : m.apellido, avatar_url: m.avatar_url }))
  }
  // El nombre del chat general = el de la organización (punto 54, commit 6); sin él, la pantalla dice «General».
  let orgNombre: string | null = null
  if (scope.orgId) orgNombre = (await admin.from('organizations').select('nombre').eq('id', scope.orgId).maybeSingle()).data?.nombre ?? null
  return portalJson({ chats, people, orgNombre })
}

const MAX_CONTENT = 2000

export async function POST(req: NextRequest) {
  try { return await escribir(req) } catch (e) { return noDisponible(e) }
}

async function escribir(req: NextRequest) {
  const auth = await requirePortalIdentity(req, { invitation: true })
  if (!auth.ok) return auth.response
  const me = auth.identity.memberId // el remitente: SOLO de la identidad
  const b = await req.json().catch(() => null)
  const chat = b?.chat
  const content = typeof b?.content === 'string' ? b.content.trim() : ''
  if (typeof chat !== 'string' || !chat || chat.length > 140) return portalJson({ error: MSG.chatNoValido }, 400)
  if (!content) return portalJson({ error: 'El mensaje está vacío' }, 400)
  if (content.length > MAX_CONTENT) return portalJson({ error: `El mensaje es demasiado largo (máximo ${MAX_CONTENT} caracteres)` }, 400)

  const admin = createAdminSupabase()
  let row: { service_id: string | null; recipient_member_id: string | null }
  if (chat === 'team') {
    // El general solo lo ven quienes comparten organización con el remitente: sin la suya, no se escribe.
    if (!(await orgOf(admin, me))) return portalJson({ error: MSG.noAutorizado }, 403)
    row = { service_id: null, recipient_member_id: null }
  } else if (chat.startsWith('dm_')) {
    const partner = dmPartnerOf(chat, me)
    if (!partner) return portalJson({ error: MSG.noAutorizado }, 403)
    // La otra persona debe existir y ser de la MISMA organización.
    if (!(await mismaOrganizacion(admin, me, partner))) return portalJson({ error: MSG.noAutorizado }, 403)
    row = { service_id: null, recipient_member_id: partner }
  } else {
    if (!CHAT_ID_RE.test(chat)) return portalJson({ error: MSG.chatNoValido }, 400)
    const no = await sinAcceso(admin, me, chat)
    if (no) return no
    row = { service_id: chat, recipient_member_id: null }
  }

  // El insert lo hace el servidor con la llave de servicio: el trigger de la base que avisa por push
  // (AFTER INSERT en messages) se dispara igual, porque no depende de quién inserta.
  const { data, error } = await admin.from('messages')
    .insert({ member_id: me, content, ...row }).select().single()
  if (error || !data) return portalJson({ error: 'No se pudo enviar el mensaje' }, 500)
  return portalJson({ message: data })
}
