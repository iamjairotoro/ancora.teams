// Autorización de las rutas que editan UNA canción (acordes y datos): la organización sale de la CANCIÓN, nunca de un parámetro. Sin sesión 401; sin rol, otra organización o canción que no existe, el MISMO 403 genérico.
import { NextResponse } from 'next/server'
import { MSG } from '@/lib/textos/mensajes'
import type { createAdminSupabase } from '@/lib/supabase/admin'
import { requireOrgAdmin, requireOrgAdminDeLaSesion } from '@/lib/auth/authorize'
import { leerEstado } from './guardarAcordes'

const NO_STORE = { 'Cache-Control': 'no-store' }
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: NO_STORE })
const prohibido = () => respuesta({ error: MSG.noAutorizado }, 403)

/** Autoriza sobre la canción: lee la canción con la llave de servicio, saca SU organización y exige administrador de ella. Devuelve el estado leído o la respuesta de error. */
export async function autorizarCancion(admin: ReturnType<typeof createAdminSupabase>, songId: string) {
  let estado
  try { estado = await leerEstado(admin, songId) } catch { return { ok: false as const, response: respuesta({ error: MSG.noSePudoLeer }, 500) } }
  if (!estado || !estado.song.organization_id) {
    const s = await requireOrgAdminDeLaSesion()          // sin sesión → 401; con sesión, la misma respuesta que «otra organización»
    return { ok: false as const, response: s.ok ? prohibido() : s.response }
  }
  const a = await requireOrgAdmin(estado.song.organization_id)
  return a.ok ? { ok: true as const, estado } : { ok: false as const, response: a.response }
}
