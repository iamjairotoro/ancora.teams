// Canciones favoritas de LA PERSONA identificada (song_favorites). El cliente nunca manda el
// member_id: sale de requirePortalIdentity. GET lista los ids; PUT {songId} agrega (idempotente);
// DELETE {songId} quita. Las tres exigen acceso a la biblioteca (punto 59): sin él, 403.
import { MSG } from '@/lib/textos/mensajes'
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { portalJson, requirePortalIdentity } from '@/lib/auth/requirePortalIdentity'
import { libraryDenied } from '@/lib/auth/libraryAccess'
import { conTiempos, crearTiempos, medir } from '@/lib/lider/timing'

export const dynamic = 'force-dynamic'

const songIdOf = async (req: NextRequest): Promise<string | null> => {
  const b = await req.json().catch(() => null)
  const id = b?.songId
  return typeof id === 'string' && id.length > 0 && id.length <= 64 ? id : null
}

export async function GET(req: NextRequest) {
  const t = crearTiempos()
  const auth = await medir(t, 'auth', requirePortalIdentity(req, { invitation: true }))
  if (!auth.ok) return auth.response
  const denied = await medir(t, 'biblioteca', libraryDenied(createAdminSupabase(), auth.identity.memberId))
  if (denied) return denied
  const { data, error } = await medir(t, 'favoritos', createAdminSupabase().from('song_favorites').select('song_id').eq('member_id', auth.identity.memberId))
  if (error) return portalJson({ error: MSG.noSePudoLeer }, 500)
  return conTiempos(portalJson({ songIds: (data || []).map((r: { song_id: string }) => r.song_id) }), t)
}

export async function PUT(req: NextRequest) {
  const auth = await requirePortalIdentity(req, { invitation: true })
  if (!auth.ok) return auth.response
  const denied = await libraryDenied(createAdminSupabase(), auth.identity.memberId)
  if (denied) return denied
  const songId = await songIdOf(req)
  if (!songId) return portalJson({ error: MSG.cancionNoValida }, 400)
  const { error } = await createAdminSupabase().from('song_favorites')
    .upsert({ member_id: auth.identity.memberId, song_id: songId }, { onConflict: 'member_id,song_id' })
  if (error) return portalJson({ error: MSG.noSePudoGuardar }, error.code === '23503' ? 404 : 500) // 23503: la canción no existe
  return portalJson({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePortalIdentity(req, { invitation: true })
  if (!auth.ok) return auth.response
  const denied = await libraryDenied(createAdminSupabase(), auth.identity.memberId)
  if (denied) return denied
  const songId = await songIdOf(req)
  if (!songId) return portalJson({ error: MSG.cancionNoValida }, 400)
  const { error } = await createAdminSupabase().from('song_favorites').delete()
    .eq('member_id', auth.identity.memberId).eq('song_id', songId)
  if (error) return portalJson({ error: MSG.noSePudoGuardar }, 500)
  return portalJson({ ok: true })
}
