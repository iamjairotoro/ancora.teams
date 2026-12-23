// Responder una convocatoria desde el portal: { invitacion, respuesta }. Quién responde sale de requirePortalIdentity (sesión de Google, enlace de acceso, o la cabecera x-portal-token del portal
// por enlace del correo), y el servidor comprueba que la convocatoria sea de ESA persona antes de escribir (lib/portal/rsvp.ts).
// { token, respuesta } sigue sirviendo SOLO para pestañas abiertas antes de este cambio (lib/portal/versionPortal.ts). Los correos usan /confirm/<token> → /api/confirm/[token].
import { MSG } from '@/lib/textos/mensajes'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { requirePortalIdentity } from '@/lib/auth/requirePortalIdentity'
import { applyRsvp, applyRsvpPorId, rsvpFailure } from '@/lib/portal/rsvp'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return json({ error: MSG.datosNoValidos }, 400)
  let result
  if ('invitacion' in b) {
    const auth = await requirePortalIdentity(req, { invitation: true })
    if (!auth.ok) return auth.response
    try { result = await applyRsvpPorId(createAdminSupabase(), auth.identity.memberId, b.invitacion, b.respuesta, b.comentario) }
    catch { return json({ error: MSG.servicioNoDisponible }, 503) }
  } else {
    try { result = await applyRsvp(createAdminSupabase(), b.token, b.respuesta, b.comentario) }
    catch { return json({ error: MSG.servicioNoDisponible }, 503) }
  }
  if (result.status !== 'ok') { const f = rsvpFailure(result); return json({ error: f.error, ...(f.codigo ? { codigo: f.codigo } : {}), ...(f.conflicto ? { conflicto: f.conflicto } : {}) }, f.status) }
  return json({ ok: true })
}
