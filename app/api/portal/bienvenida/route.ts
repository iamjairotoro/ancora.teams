// «Queremos conocerte», una sola vez por persona (members.bienvenida_at, SQL 071). La persona sale de la sesión de Google o del enlace de acceso, NUNCA del enlace de una invitación (se puede reenviar)
// ni de un parámetro. Sin el SQL, o ante cualquier fallo al preguntar, responde «no está pendiente»: la app nunca queda bloqueada por esto.
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { portalJson, requirePortalIdentity } from '@/lib/auth/requirePortalIdentity'
import { hayPerfilDeComunidad } from '@/lib/comunidad/disponible'
import { validarBienvenida } from '@/lib/comunidad/bienvenida'
import { hoyEnSantiago } from '@/lib/portal/fechas'
import { DEFAULT_ORGANIZATION_ID } from '@/lib/constants'
import { MSG } from '@/lib/textos/mensajes'

export const dynamic = 'force-dynamic'
const NADA = { pendiente: false }

export async function GET(req: NextRequest) {
  const auth = await requirePortalIdentity(req)
  if (!auth.ok) return auth.response
  const admin = createAdminSupabase()
  if (!(await hayPerfilDeComunidad(admin, DEFAULT_ORGANIZATION_ID))) return portalJson(NADA)
  const { data, error } = await admin.from('members').select('nombre, apellido, apodo, telefono, fecha_nacimiento, avatar_url, bienvenida_at').eq('id', auth.identity.memberId).maybeSingle()
  if (error || !data || (data as any).bienvenida_at) return portalJson(NADA)
  const m = data as any
  return portalJson({ pendiente: true, datos: { nombre: m.nombre || '', apellido: m.apellido || '', apodo: m.apodo || '', telefono: m.telefono || '', fecha_nacimiento: m.fecha_nacimiento || '', avatar_url: m.avatar_url || null } })
}

export async function POST(req: NextRequest) {
  const auth = await requirePortalIdentity(req)
  if (!auth.ok) return auth.response
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return portalJson({ error: MSG.datosNoValidos }, 400)
  const v = validarBienvenida(b as Record<string, unknown>, hoyEnSantiago(new Date()))
  if (!v.ok) return portalJson({ error: v.error, campo: v.campo }, 400)
  const admin = createAdminSupabase()
  if (!(await hayPerfilDeComunidad(admin, DEFAULT_ORGANIZATION_ID))) return portalJson({ error: MSG.servicioNoDisponible }, 503)
  const { error } = await admin.from('members').update({ ...v.datos, bienvenida_at: new Date().toISOString() }).eq('id', auth.identity.memberId)
  if (error) return portalJson({ error: MSG.noSePudoGuardar }, 500)
  return portalJson({ ok: true })
}
