// /api/portal/comunidad — cumpleaños de la iglesia y sus saludos. Sesión de Google o enlace de acceso; NUNCA el enlace de una invitación (se puede reenviar).
//   GET               → { disponible: false } sin el SQL 072; si no, hoy y los próximos 6 días.
//   POST {para,texto} → mi saludo a quien cumple HOY (uno por año: se reemplaza). Para mí mismo es el «gracias».
//   DELETE {id}       → borra mi saludo; un administrador con sesión de Google, cualquiera de su iglesia.
import { NextRequest } from 'next/server'
import { portalJson, requirePortalIdentity } from '@/lib/auth/requirePortalIdentity'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { ES_UUID } from '@/lib/auth/pertenencia'
import { haySaludos } from '@/lib/comunidad/disponible'
import { comunidadDe, cumplenHoy, personasDe } from '@/lib/comunidad/cumples'
import { MAX_SALUDO } from '@/lib/comunidad/tipos'
import { hoyEnSantiago } from '@/lib/portal/fechas'
import { MSG } from '@/lib/textos/mensajes'

export const dynamic = 'force-dynamic'
const noDisponible = (e: unknown) => { console.error('[comunidad]', (e as Error)?.message || e); return portalJson({ error: MSG.servicioNoDisponible }, 503) }

/** Quién pregunta, su iglesia y si puede borrar saludos ajenos. */
async function contexto(req: NextRequest) {
  const auth = await requirePortalIdentity(req)
  if (!auth.ok) return { no: auth.response }
  const me = auth.identity.memberId, admin = createAdminSupabase()
  const { data } = await admin.from('members').select('organization_id').eq('id', me).maybeSingle()
  const orgId = (data?.organization_id as string | undefined) || null
  if (!orgId) return { no: portalJson({ error: MSG.noAutorizado }, 403) }
  let moderaTodo = false
  if (auth.identity.via === 'google') {
    const rol = await admin.from('organization_members').select('role').eq('person_id', me).eq('organization_id', orgId).maybeSingle()
    moderaTodo = ['owner', 'admin'].includes((rol.data?.role as string) || '')
  }
  return { me, orgId, admin, moderaTodo }
}

export async function GET(req: NextRequest) {
  try {
    const c = await contexto(req); if ('no' in c) return c.no
    if (!(await haySaludos(c.admin))) return portalJson({ disponible: false })
    return portalJson(await comunidadDe(c.admin, c.me, c.orgId, c.moderaTodo))
  } catch (e) { return noDisponible(e) }
}

export async function POST(req: NextRequest) {
  try {
    const c = await contexto(req); if ('no' in c) return c.no
    const b = await req.json().catch(() => null)
    const para = b?.para, texto = typeof b?.texto === 'string' ? b.texto.trim() : ''
    if (typeof para !== 'string' || !ES_UUID.test(para)) return portalJson({ error: MSG.datosNoValidos }, 400)
    if (!texto) return portalJson({ error: 'Escribe tu saludo.' }, 400)
    if (texto.length > MAX_SALUDO) return portalJson({ error: `El saludo es demasiado largo (máximo ${MAX_SALUDO} caracteres).` }, 400)
    if (!(await haySaludos(c.admin))) return portalJson({ error: MSG.servicioNoDisponible }, 503)
    const ahora = new Date()
    if (!cumplenHoy(await personasDe(c.admin, c.orgId), ahora).has(para)) return portalJson({ error: 'Hoy no es su cumpleaños.' }, 409)
    const { error } = await c.admin.from('cumple_saludos').upsert({ organization_id: c.orgId, cumpleanero_id: para, autor_id: c.me, anio: +hoyEnSantiago(ahora).slice(0, 4), texto }, { onConflict: 'cumpleanero_id,anio,autor_id' })
    if (error) { console.error('[comunidad] no se guardó:', error.message); return portalJson({ error: MSG.noSePudoGuardar }, 500) }
    return portalJson({ ok: true })
  } catch (e) { return noDisponible(e) }
}

export async function DELETE(req: NextRequest) {
  try {
    const c = await contexto(req); if ('no' in c) return c.no
    const id = (await req.json().catch(() => null))?.id
    if (typeof id !== 'string' || !ES_UUID.test(id)) return portalJson({ error: MSG.datosNoValidos }, 400)
    let q = c.admin.from('cumple_saludos').delete().eq('id', id).eq('organization_id', c.orgId)
    if (!c.moderaTodo) q = q.eq('autor_id', c.me)
    const { data, error } = await q.select('id')
    if (error) return noDisponible(error)
    return data?.length ? portalJson({ ok: true }) : portalJson({ error: MSG.noAutorizado }, 404)
  } catch (e) { return noDisponible(e) }
}
