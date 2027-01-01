// POST /api/portal/posicion-vista { servicio } — la persona abrió el servicio en que le cambiaron la posición: se apagan la etiqueta «Posición actualizada» y el punto de «Servicios». La persona sale de requirePortalIdentity;
// no toca su respuesta ni la de nadie más.
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { ES_UUID } from '@/lib/auth/pertenencia'
import { portalJson, requirePortalIdentity } from '@/lib/auth/requirePortalIdentity'
import { marcarPosicionVista } from '@/lib/posicion/servidor'
import { MSG } from '@/lib/textos/mensajes'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const auth = await requirePortalIdentity(req, { invitation: true })
  if (!auth.ok) return auth.response
  const b = await req.json().catch(() => null)
  if (typeof b?.servicio !== 'string' || !ES_UUID.test(b.servicio)) return portalJson({ error: MSG.datosNoValidos }, 400)
  return (await marcarPosicionVista(createAdminSupabase(), auth.identity.memberId, b.servicio)) ? portalJson({ ok: true }, 200) : portalJson({ error: MSG.servicioNoDisponible }, 503)
}
