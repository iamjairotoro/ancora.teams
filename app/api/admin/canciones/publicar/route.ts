// Publicar un borrador. POST { songId }. Solo cambia `publicada` a true: despublicar, archivar y eliminar no existen aquí. La seguridad la da `autorizarCancion` (administrador, o líder de un equipo activo con biblioteca).
import { NextRequest, NextResponse } from 'next/server'
import { MSG } from '@/lib/textos/mensajes'
import { TEXTOS_NUEVA as T } from '@/lib/nuevaCancion'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { autorizarCancion } from '@/lib/admin/autorizarCancion'

export const dynamic = 'force-dynamic'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null)
  if (typeof b?.songId !== 'string' || !UUID.test(b.songId)) return respuesta({ error: `${MSG.valorNoValido} en songId` }, 400)
  let admin; try { admin = createAdminSupabase() } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
  const a = await autorizarCancion(admin, b.songId)
  if (!a.ok) return a.response
  const r = await admin.from('songs').update({ publicada: true }).eq('id', b.songId).select('id')
  return r.error || r.data?.length !== 1 ? respuesta({ error: T.errorPublicar }, 500) : respuesta({ ok: true }, 200)
}
