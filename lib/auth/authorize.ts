import { MSG } from '@/lib/textos/mensajes'
import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase-server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { findMemberByEmail } from '@/lib/findMemberByEmail'

type AuthResult =
  | { ok: true; email: string }
  | { ok: false; response: NextResponse }

async function getVerifiedEmail(): Promise<string | null> {
  const supabase = createServerSupabase()
  // getUser(), no getSession() — getUser() revalida contra Supabase Auth en
  // vez de solo leer el JWT local, que es lo que hace confiable este check
  // del lado del servidor (una sesión falsificada en el cliente no pasa).
  const { data: { user } } = await supabase.auth.getUser()
  return user?.email ?? null
}

export async function requireOrgAdmin(organizationId: string): Promise<AuthResult> {
  const email = await getVerifiedEmail()
  if (!email) {
    return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 401 }) }
  }
  const supabase = createServerSupabase()
  const { data: isAdmin } = await supabase.rpc('is_org_admin', {
    p_email: email,
    p_organization_id: organizationId,
  })
  if (!isAdmin) {
    return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 403 }) }
  }
  return { ok: true, email }
}

export async function requireTeamAccess(teamId: string, organizationId: string): Promise<AuthResult> {
  const email = await getVerifiedEmail()
  if (!email) {
    return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 401 }) }
  }
  const supabase = createServerSupabase()
  const { data: hasAccess } = await supabase.rpc('is_team_admin', {
    p_email: email,
    p_team_id: teamId,
    p_organization_id: organizationId,
  })
  if (hasAccess) return { ok: true, email }
  // El líder de ESTE equipo (is_team_leader: team_members.is_leader del equipo exacto, sin herencia a los equipos hijos).
  // Un líder de otro equipo, o una persona sin rol, recibe el mismo 403 de siempre.
  const { data: esLider } = await supabase.rpc('is_team_leader', {
    p_email: email,
    p_team_id: teamId,
    p_organization_id: organizationId,
  })
  if (esLider !== true) {
    return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 403 }) }
  }
  // El líder de un equipo ARCHIVADO no pasa (el administrador sí: va por is_team_admin, arriba). Lo exige el servidor por su cuenta, igual antes y después de la migración 059 (que lo exige también en la base).
  // Si no se puede comprobar, se cierra: nunca se deja pasar «por si acaso».
  let admin
  try { admin = createAdminSupabase() } catch { return { ok: false, response: NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503 }) } }
  const activo = await admin.from('teams').select('id').eq('id', teamId).eq('organization_id', organizationId).is('archived_at', null).maybeSingle()
  if (activo.error) return { ok: false, response: NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503 }) }
  if (!activo.data) return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 403 }) }
  return { ok: true, email }
}

type AuthOrgResult =
  | { ok: true; email: string; organizationId: string }
  | { ok: false; response: NextResponse }

/** Para las rutas SIN un recurso del que sacar la organización (listas de la administración): la organización sale de la SESIÓN — la persona del correo verificado de Google, y su `organization_id` —
 *  y NUNCA de un parámetro de la petición. Después exige administrador/owner de ESA organización. Sin sesión 401; persona no encontrada o ambigua, o sin permiso, 403. */
export async function requireOrgAdminDeLaSesion(): Promise<AuthOrgResult> {
  const email = await getVerifiedEmail()
  if (!email) return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 401 }) }
  const no = () => ({ ok: false as const, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 403 }) })
  let admin
  try { admin = createAdminSupabase() } catch { return { ok: false, response: NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503 }) } }
  const found = await findMemberByEmail(email, admin)
  if (found.status !== 'found') return no()
  const { data: m } = await admin.from('members').select('organization_id').eq('id', found.id).maybeSingle()
  const organizationId = m?.organization_id as string | undefined
  if (!organizationId) return no()
  const r = await requireOrgAdmin(organizationId)
  return r.ok ? { ok: true, email, organizationId } : r
}

type AuthLiderResult =
  | { ok: true; email: string; memberId: string; organizationId: string; esAdmin: boolean; equiposLiderados: Set<string>; admin: ReturnType<typeof createAdminSupabase> }
  | { ok: false; response: NextResponse }

/** Para las rutas de /api/lider/*: la persona y la organización salen de la SESIÓN de Google (nunca de un parámetro). Exige ser administrador/owner o líder de algún equipo de ESA organización;
 *  `equiposLiderados` son los equipos que lidera (team_members.is_leader). Sin sesión 401; sin rol, persona no encontrada o ambigua, 403 genérico. */
export async function requireLiderDeLaSesion(): Promise<AuthLiderResult> {
  const email = await getVerifiedEmail()
  if (!email) return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 401 }) }
  const no = () => ({ ok: false as const, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 403 }) })
  let admin
  try { admin = createAdminSupabase() } catch { return { ok: false, response: NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503 }) } }
  const found = await findMemberByEmail(email, admin)
  if (found.status !== 'found') return no()
  const { data: m } = await admin.from('members').select('organization_id').eq('id', found.id).maybeSingle()
  const organizationId = m?.organization_id as string | undefined
  if (!organizationId) return no()
  const supabase = createServerSupabase()
  const [{ data: esAdmin }, { data: esLider }] = await Promise.all([
    supabase.rpc('is_org_admin', { p_email: email, p_organization_id: organizationId }),
    supabase.rpc('is_any_team_leader', { p_email: email, p_organization_id: organizationId }),
  ])
  if (esAdmin !== true && esLider !== true) return no()
  const { data: filas, error: errFilas } = await admin.from('team_members').select('team_id').eq('member_id', found.id).eq('organization_id', organizationId).eq('is_leader', true)
  // Solo cuentan los equipos NO archivados (igual antes y después de la migración 059): quien lidera únicamente equipos archivados y no es administrador queda fuera, con el mismo 403 genérico.
  // Si una de estas lecturas falla, todo sigue como antes de este cambio (la ruta vuelve a leer la misma tabla y responde su propio error), y las ESCRITURAS siguen cerradas para equipos archivados
  // porque equipoDeLaPersona (lib/lider/escritura.ts) lo comprueba de nuevo contra la base y, si falla, no escribe.
  const idsLiderados = (filas || []).map((f: any) => f.team_id as string)
  let equiposLiderados = new Set<string>(idsLiderados)
  let comprobado = !errFilas
  if (idsLiderados.length > 0) {
    const activos = await admin.from('teams').select('id').in('id', idsLiderados).eq('organization_id', organizationId).is('archived_at', null)
    if (activos.error) comprobado = false; else equiposLiderados = new Set<string>((activos.data || []).map((t: any) => t.id as string))
  }
  if (comprobado && esAdmin !== true && equiposLiderados.size === 0) return no()
  return { ok: true, email, memberId: found.id, organizationId, esAdmin: esAdmin === true, equiposLiderados, admin }
}

type AuthEditorResult =
  | { ok: true; email: string; organizationId: string; esAdmin: boolean }
  | { ok: false; response: NextResponse }

/** ¿Lidera algún equipo ACTIVO de esa organización que tenga acceso a la biblioteca? La misma regla que `can_manage_library_files` (migración 036), leída con la llave de servicio: por la marca del equipo (`teams.library_access`), nunca por su nombre.
 *  Lanza si no se pudo leer: quien la llama cierra. */
export async function lideraConBiblioteca(admin: ReturnType<typeof createAdminSupabase>, memberId: string, organizationId: string): Promise<boolean> {
  const tm = await admin.from('team_members').select('team_id').eq('member_id', memberId).eq('organization_id', organizationId).eq('is_leader', true)
  if (tm.error) throw new Error('no se pudo leer team_members')
  const ids = (tm.data || []).map((x: { team_id: string }) => x.team_id)
  if (!ids.length) return false
  const t = await admin.from('teams').select('id').in('id', ids).eq('organization_id', organizationId).eq('library_access', true).is('archived_at', null)
  if (t.error) throw new Error('no se pudo leer teams')
  return (t.data || []).length > 0
}

/** Quién EDITA las canciones de una organización (crear, editar, importar, reemplazar, volver a una versión y publicar): administrador/owner, o líder de un equipo activo con biblioteca (`lideraConBiblioteca`).
 *  Archivar y eliminar NO pasan por aquí: siguen siendo solo del administrador. Sin sesión 401; sin rol u otra organización, el 403 genérico; si no se puede comprobar, 503. */
export async function requireLibraryEditor(organizationId: string): Promise<AuthEditorResult> {
  const a = await requireOrgAdmin(organizationId)
  if (a.ok) return { ok: true, email: a.email, organizationId, esAdmin: true }
  if (a.response.status !== 403) return a
  const cerrado = () => ({ ok: false as const, response: NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503 }) })
  try {
    const email = await getVerifiedEmail(); if (!email) return a
    const admin = createAdminSupabase(), found = await findMemberByEmail(email, admin)
    if (found.status === 'error') return cerrado()
    if (found.status !== 'found' || !(await lideraConBiblioteca(admin, found.id, organizationId))) return a
    return { ok: true, email, organizationId, esAdmin: false }
  } catch { return cerrado() }
}

/** Lo mismo, cuando no hay una canción de la que sacar la organización (la lista, crear una): sale de la SESIÓN, nunca de un parámetro. */
export async function requireLibraryEditorDeLaSesion(): Promise<AuthEditorResult> {
  const email = await getVerifiedEmail()
  if (!email) return { ok: false, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 401 }) }
  const no = () => ({ ok: false as const, response: NextResponse.json({ error: MSG.noAutorizado }, { status: 403 }) })
  try {
    const admin = createAdminSupabase(), found = await findMemberByEmail(email, admin)
    if (found.status !== 'found') return no()
    const { data: m } = await admin.from('members').select('organization_id').eq('id', found.id).maybeSingle()
    return m?.organization_id ? await requireLibraryEditor(m.organization_id as string) : no()
  } catch { return { ok: false, response: NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503 }) } }
}
