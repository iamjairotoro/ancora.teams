// Los ADJUNTOS de una canción en teléfono. GET ?id=<canción> → la lista. POST { songId, accion, … }: firmar { nombre, tamano } · confirmar { ruta, nombre } · descartar { ruta } · enlace { url, nombre } · abrir { id } · quitar { id }.
// Llave de servicio; la seguridad la da `autorizarCancion` (la organización sale de la canción; administrador o líder de un equipo activo con biblioteca). El archivo NO pasa por aquí: va directo al almacenamiento con una URL firmada. Qué hace cada acción y cómo quedan juntos la fila y el archivo: lib/admin/adjuntosCancion.ts.
import { NextRequest, NextResponse } from 'next/server'
import { MSG } from '@/lib/textos/mensajes'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { autorizarCancion, quienGuarda } from '@/lib/admin/autorizarCancion'
import { abrirAdjunto, agregarEnlace, confirmarSubida, descartarSubida, firmarSubida, listarAdjuntos, quitarAdjunto, type Salida } from '@/lib/admin/adjuntosCancion'

export const dynamic = 'force-dynamic'
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const texto = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const CAMPOS: Record<string, (b: any) => boolean> = {
  firmar: b => texto(b.nombre, 200) && Number.isInteger(b.tamano) && b.tamano > 0,
  confirmar: b => texto(b.ruta, 300) && texto(b.nombre, 200),
  descartar: b => texto(b.ruta, 300),
  enlace: b => texto(b.url, 2000) && texto(b.nombre, 200),
  abrir: b => UUID.test(b.id), quitar: b => UUID.test(b.id),
}

async function con(songId: string, hacer: (admin: ReturnType<typeof createAdminSupabase>, l: { songId: string; orgId: string }, email: string) => Promise<Salida>) {
  let admin; try { admin = createAdminSupabase() } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
  const a = await autorizarCancion(admin, songId)
  if (!a.ok) return a.response
  try { const r = await hacer(admin, { songId, orgId: a.estado.song.organization_id as string }, a.email); return respuesta(r.cuerpo, r.estado) } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? ''
  return UUID.test(id) ? con(id, (admin, l) => listarAdjuntos(admin, l)) : respuesta({ error: MSG.datosNoValidos }, 400)
}
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null), accion = typeof b?.accion === 'string' ? b.accion : ''
  if (!b || !UUID.test(b.songId) || !Object.prototype.hasOwnProperty.call(CAMPOS, accion) || !CAMPOS[accion](b)) return respuesta({ error: MSG.datosNoValidos }, 400)
  return con(b.songId, async (admin, l, email) => {
    switch (accion) {
      case 'firmar': return firmarSubida(admin, l, b.nombre, b.tamano)
      case 'confirmar': return confirmarSubida(admin, l, b.ruta, b.nombre, await quienGuarda(admin, email))
      case 'descartar': return descartarSubida(admin, l, b.ruta)
      case 'enlace': return agregarEnlace(admin, l, b.url.trim(), b.nombre.trim(), await quienGuarda(admin, email))
      case 'abrir': return abrirAdjunto(admin, l, b.id)
      default: return quitarAdjunto(admin, l, b.id)
    }
  })
}
