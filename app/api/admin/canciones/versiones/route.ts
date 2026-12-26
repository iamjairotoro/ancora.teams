// «Volver a la versión anterior» (menú ⋯ de la ficha en teléfono). GET ?id= da las versiones guardadas de la canción; POST { songId, version, base, baseOrden } vuelve a una. Llave de servicio; la seguridad la da `autorizarCancion` (la organización sale de la canción).
// `base` y `baseOrden` = lo que la persona vio: si otra guardó después, 409 y no se escribe nada. Nada se borra (ver lib/admin/versiones.ts).
import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { MSG } from '@/lib/textos/mensajes'
import { TEXTOS_VERSION as T } from '@/lib/textos/importarCancion'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { autorizarCancion, quienGuarda } from '@/lib/admin/autorizarCancion'
import { construirCarga, escribir, huellaDelOrden, leerEstado } from '@/lib/admin/guardarAcordes'
import { autoresDe, deshacer, leerRespaldos, planVolver, versionesDe, VERSIONES_VISIBLES } from '@/lib/admin/versiones'
import type { Versiones } from '@/lib/versionCancion'

export const dynamic = 'force-dynamic'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET(req: NextRequest) {
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID.test(id)) return respuesta({ error: `${MSG.valorNoValido} en id` }, 400)
  let admin; try { admin = createAdminSupabase() } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
  const a = await autorizarCancion(admin, id)
  if (!a.ok) return a.response
  let filas; try { filas = await leerRespaldos(admin, id) } catch { return respuesta({ error: MSG.noSePudoLeer }, 500) }
  // El nombre de quien hizo cada cambio: solo personas de la MISMA organización. Si no se puede leer, sale «no sabemos».
  const ids = autoresDe(filas), nombres = new Map<string, string>()
  if (ids.length) { const m = await admin.from('members').select('id, nombre').in('id', ids).eq('organization_id', a.estado.song.organization_id); (m.data || []).forEach((x: { id: string; nombre: string | null }) => { if (x.nombre) nombres.set(x.id, x.nombre) }) }
  const versiones = versionesDe(a.estado, filas, nombres)
  const cuerpo: Versiones = { versiones: versiones.slice(0, VERSIONES_VISIBLES), guardadas: versiones.length, huella: construirCarga(a.estado).huella, orden: huellaDelOrden(a.estado) }
  return respuesta(cuerpo, 200)
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null) as Record<string, unknown> | null
  for (const k of ['songId', 'version'] as const) if (typeof b?.[k] !== 'string' || !UUID.test(b[k] as string)) return respuesta({ error: `${MSG.valorNoValido} en ${k}` }, 400)
  for (const k of ['base', 'baseOrden'] as const) if (typeof b?.[k] !== 'string' || !b[k] || (b[k] as string).length > 200) return respuesta({ error: `${MSG.valorNoValido} en ${k}` }, 400)
  const songId = b!.songId as string
  let admin; try { admin = createAdminSupabase() } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
  const a = await autorizarCancion(admin, songId)
  if (!a.ok) return a.response
  let fila; try { fila = (await leerRespaldos(admin, songId)).find(x => x.id === b!.version) } catch { return respuesta({ error: MSG.noSePudoLeer }, 500) }      // solo respaldos de ESTA canción
  const ops = fila ? planVolver(a.estado, fila, new Date(), randomUUID, await quienGuarda(admin, a.email)) : null
  if (!fila || !ops) return respuesta({ error: T.noCompleta, campo: 'version' }, 409)
  const listo = (e: typeof a.estado) => respuesta({ ok: true, huella: construirCarga(e).huella }, 200)
  if (!ops.length) return listo(a.estado)      // ya está así (un intento anterior sí llegó)
  if (construirCarga(a.estado).huella !== b!.base || huellaDelOrden(a.estado) !== b!.baseOrden) return respuesta({ error: T.huboCambios, campo: 'base' }, 409)
  const r = await escribir(admin, a.estado, ops), despues = await leerEstado(admin, songId).catch(() => null)
  if (r.ok) return despues ? listo(despues) : respuesta({ ok: true, huella: null }, 200)
  if (despues && planVolver(despues, fila, new Date(), randomUUID)?.length === 0) return listo(despues)      // se cortó la respuesta, pero sí quedó
  if (r.motivo === 'cambio') return respuesta({ error: T.huboCambios, campo: 'base' }, 409)
  const limpio = r.motivo !== 'aMedias' || await deshacer(admin, a.estado, ops, r.fallo)
  return respuesta({ error: limpio ? T.errorNadaCambio : T.errorAMedias, parcial: !limpio }, 500)
}
