// Admin › Chats (moderación). SOLO chats grupales: el general, los de servicio y los de ensayo. Los mensajes DIRECTOS no salen nunca de aquí ni se pueden borrar desde aquí, aunque se mande su id.
//   GET               → los últimos 200 mensajes grupales de la organización, del más nuevo al más viejo.
//   DELETE {id}       → borra UN mensaje grupal de la organización. Uno directo, de otra organización o que no existe responde lo mismo: 404.
// La organización sale de la SESIÓN del administrador (requireOrgAdminDeLaSesion), nunca de un parámetro. Un mensaje es de la organización de su servicio; el del chat general, de la de quien lo escribió.
import { apodosDe } from '@/lib/comunidad/disponible'
import { conApodoAlLado } from '@/lib/comunidad/apodo'
import { NextRequest, NextResponse } from 'next/server'
import { requireOrgAdminDeLaSesion } from '@/lib/auth/authorize'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { ES_UUID } from '@/lib/auth/pertenencia'
import { MSG } from '@/lib/textos/mensajes'
import { TEXTOS_CHAT } from '@/lib/textos/chat'

export const dynamic = 'force-dynamic'
const LIMITE = 200
const responder = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const COLS = 'id, content, created_at, member_id, service_id'
const uno = (x: any) => (Array.isArray(x) ? x[0] : x) ?? null

export async function GET() {
  const auth = await requireOrgAdminDeLaSesion()
  if (!auth.ok) return auth.response
  const db = createAdminSupabase(), org = auth.organizationId
  const [general, servicios] = await Promise.all([
    db.from('messages').select(`${COLS}, member:members!member_id!inner(nombre, apellido, organization_id)`)
      .is('recipient_member_id', null).is('service_id', null).eq('member.organization_id', org).order('created_at', { ascending: false }).limit(LIMITE),
    db.from('messages').select(`${COLS}, member:members!member_id(nombre, apellido), service:services!inner(fecha, titulo, tipo, organization_id)`)
      .is('recipient_member_id', null).eq('service.organization_id', org).order('created_at', { ascending: false }).limit(LIMITE),
  ])
  if (general.error || servicios.error) {
    console.error('[admin/chats] no se pudo leer:', (general.error || servicios.error)?.message)
    return responder({ error: MSG.servicioNoDisponible }, 503)
  }
  const apodos = await apodosDe(db, org)
  const messages = [...(general.data || []), ...(servicios.data || [])].map((m: any) => {
    const persona = uno(m.member), s = uno(m.service)
    return { id: m.id, content: m.content, created_at: m.created_at, member_id: m.member_id, service_id: m.service_id,
      member: persona && conApodoAlLado({ nombre: persona.nombre, apellido: persona.apellido }, apodos.get(m.member_id)), service: s && { fecha: s.fecha, titulo: s.titulo, tipo: s.tipo } }
  }).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, LIMITE)
  return responder({ messages })
}

export async function DELETE(req: NextRequest) {
  const auth = await requireOrgAdminDeLaSesion()
  if (!auth.ok) return auth.response
  const id = (await req.json().catch(() => null))?.id
  if (typeof id !== 'string' || !ES_UUID.test(id)) return responder({ error: MSG.datosNoValidos }, 400)
  const db = createAdminSupabase()
  const noEsta = () => responder({ error: TEXTOS_CHAT.mensajeNoEsta }, 404)
  const falla = () => responder({ error: TEXTOS_CHAT.noSeElimino }, 503)

  const m = await db.from('messages').select('id, member_id, service_id, recipient_member_id').eq('id', id).maybeSingle()
  if (m.error) return falla()
  if (!m.data || m.data.recipient_member_id) return noEsta()
  const duena = m.data.service_id
    ? await db.from('services').select('organization_id').eq('id', m.data.service_id).maybeSingle()
    : await db.from('members').select('organization_id').eq('id', m.data.member_id).maybeSingle()
  if (duena.error) return falla()
  if (duena.data?.organization_id !== auth.organizationId) return noEsta()

  const borrado = await db.from('messages').delete().eq('id', id).is('recipient_member_id', null).select('id')
  if (borrado.error) return falla()
  return borrado.data?.length ? responder({ ok: true }) : noEsta()
}
