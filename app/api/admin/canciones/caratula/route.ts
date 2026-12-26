// La carátula de una canción, desde el teléfono. POST con `file` (JPG, PNG o WebP, hasta 3 MB; el tipo se mira en los primeros bytes, no en lo que diga el navegador). Devuelve { url }; la canción la guarda después la ruta de datos o de crear.
// Nombre siempre nuevo: nunca se pisa una carátula que ya está en uso. Administrador, o líder de un equipo activo con biblioteca.
import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { MSG } from '@/lib/textos/mensajes'
import { TEXTOS_NUEVA as T } from '@/lib/nuevaCancion'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { requireLibraryEditorDeLaSesion } from '@/lib/auth/authorize'
import { tipoDeImagen } from '@/lib/tipoDeImagen'

export const dynamic = 'force-dynamic'
const MAX = 3 * 1024 * 1024
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: NextRequest) {
  const a = await requireLibraryEditorDeLaSesion()
  if (!a.ok) return a.response
  if (Number(req.headers.get('content-length') || 0) > MAX + 64 * 1024) return respuesta({ error: T.caratulaPesada }, 413)
  let f: FormDataEntryValue | null = null
  try { f = (await req.formData()).get('file') } catch { return respuesta({ error: MSG.datosNoValidos }, 400) }
  if (!f || typeof f === 'string') return respuesta({ error: MSG.datosNoValidos }, 400)
  if (f.size > MAX) return respuesta({ error: T.caratulaPesada }, 413)
  const bytes = Buffer.from(await f.arrayBuffer()), tipo = tipoDeImagen(bytes)
  if (!tipo) return respuesta({ error: T.caratulaTipo }, 400)
  const almacen = createAdminSupabase().storage.from('song-covers'), ruta = `${a.organizationId}/${randomUUID()}.${tipo.ext}`
  const up = await almacen.upload(ruta, bytes, { contentType: tipo.type, upsert: false })
  return up.error ? respuesta({ error: T.errorCaratula }, 500) : respuesta({ url: almacen.getPublicUrl(ruta).data.publicUrl }, 200)
}
