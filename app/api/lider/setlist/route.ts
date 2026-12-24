// /api/lider/setlist — el orden del servicio para el LÍDER de Alabanza en teléfono (lib/lider/setlist.ts). GET ?servicio=… lee; POST { servicio, accion, … } agrega, edita, quita u ordena canciones.
// Puede: administrador/owner, o líder de un equipo ACTIVO con biblioteca de la organización DEL SERVICIO (requireLibraryEditor; nunca por el nombre del equipo). El administrador la usa solo para ordenar en teléfono.
// Un servicio que no existe o de otra organización responde lo mismo que quien no tiene permiso (403 genérico). No avisa a nadie. no-store siempre.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { requireLibraryEditor, requireLibraryEditorDeLaSesion } from '@/lib/auth/authorize'
import { ACCIONES_SETLIST, cambiarSetlist, esId, verSetlist, type AccionSetlist, type CtxSetlist, type RespuestaSetlist } from '@/lib/lider/setlist'
import { ERRORES_SETLIST as E } from '@/lib/textos/setlistLider'
import { MSG } from '@/lib/textos/mensajes'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }
const dar = (r: RespuestaSetlist) => NextResponse.json(r.body, { status: r.status, headers: NO_STORE })
const prohibido = (status = 403) => dar({ status, body: { error: status === 503 ? MSG.servicioNoDisponible : MSG.noAutorizado } })

async function entrar(servicio: unknown): Promise<CtxSetlist | NextResponse> {
  const s = await requireLibraryEditorDeLaSesion()      // primero la persona: nadie averigua qué servicios existen
  if (!s.ok) return prohibido(s.response.status)
  if (!esId(servicio)) return prohibido()
  const admin = createAdminSupabase(), r = await admin.from('services').select('id, fecha, organization_id').eq('id', servicio).maybeSingle()
  if (r.error) return prohibido(503)
  const sv = r.data as { id: string; fecha: string; organization_id: string } | null
  if (!sv) return prohibido()
  const a = sv.organization_id === s.organizationId ? s : await requireLibraryEditor(sv.organization_id)
  if (!a.ok) return prohibido(a.response.status)
  return { admin, servicio: { id: sv.id, fecha: sv.fecha }, organizationId: sv.organization_id, esAdmin: a.esAdmin }
}

export async function GET(req: NextRequest) {
  const c = await entrar(req.nextUrl.searchParams.get('servicio'))
  return 'servicio' in c ? dar(await verSetlist(c)) : c
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null), objeto = !!b && typeof b === 'object' && !Array.isArray(b)
  const c = await entrar(objeto ? b.servicio : null)
  if (!('servicio' in c)) return c
  const { servicio: _s, accion, ...resto } = b as Record<string, unknown>
  if (typeof accion !== 'string' || !Object.prototype.hasOwnProperty.call(ACCIONES_SETLIST, accion)) return dar({ status: 400, body: { error: E.pedido } })
  const r = await cambiarSetlist(c, accion as AccionSetlist, resto)
  if (r.status === 200) console.info('[lider-cambio]', JSON.stringify({ administrador: c.esAdmin, accion: `setlist-${accion}`, servicio: c.servicio.id }))
  return dar(r)
}
