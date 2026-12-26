// Los DATOS de una canción (hoja «Datos» del teléfono). POST { songId, antes, cambios, acordes? }. Llave de servicio; la seguridad la da `autorizarCancion` (la organización sale de la canción; administrador o líder de un equipo activo con biblioteca).
// 409 con `campo`: 'datos' = otra persona guardó antes (trae lo guardado ahora); 'acordes' = el tono cambia y hay que decir si se transportan los acordes o solo se corrige el tono. En ningún 4xx se escribe nada.
import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { MSG } from '@/lib/textos/mensajes'
import { TEXTOS_DATOS as T } from '@/lib/textos/datosCancion'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { autorizarCancion, quienGuarda } from '@/lib/admin/autorizarCancion'
import { elegirVariante } from '@/lib/variantesAcordes'
import { activas, escribir } from '@/lib/admin/guardarAcordes'
import { CAMPOS_DATOS, planificarDatos, revertir, siguenIguales, validarDatos, yaGuardado, type FilaDatos } from '@/lib/admin/datosCancion'

export const dynamic = 'force-dynamic'
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: NextRequest) {
  const v = validarDatos(await req.json().catch(() => null))
  if (!v.ok) return respuesta({ error: `${MSG.valorNoValido} en ${v.campo}` }, 400)
  const d = v.datos
  let admin; try { admin = createAdminSupabase() } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
  const a = await autorizarCancion(admin, d.songId)
  if (!a.ok) return a.response
  const { data, error } = await admin.from('songs').select(CAMPOS_DATOS.join(',')).eq('id', d.songId).maybeSingle()
  if (error || !data) return respuesta({ error: MSG.noSePudoLeer }, 500)
  const fila = data as unknown as FilaDatos
  if (Object.keys(d.cambios).length && yaGuardado(fila, d)) return activas(a.estado).every(s => !s.variantes.length || elegirVariante(s.variantes)) ? respuesta({ ok: true }, 200) : respuesta({ error: T.errorAMedias, parcial: true }, 500)
  if (!siguenIguales(fila, d.antes)) return respuesta({ error: T.conflicto, campo: 'datos', actual: fila }, 409)
  const plan = planificarDatos(a.estado, d, new Date(), randomUUID, 'tono_original' in d.cambios ? await quienGuarda(admin, a.email) : null)
  if (!plan.ok) return plan.motivo === 'elegir' ? respuesta({ error: T.elegirAcordes, campo: 'acordes' }, 409) : respuesta({ error: plan.motivo === 'faltaTono' ? T.faltaTono : plan.motivo === 'modo' ? T.noTransporta : T.noLegibles, campo: 'tono_original' }, 400)
  const r = await escribir(admin, a.estado, plan.ops, fila)
  if (r.ok) return respuesta({ ok: true }, 200)
  if (r.motivo === 'cambio') {      // alguien guardó entre la lectura y este momento: se muestra lo que hay AHORA
    const hoy = await admin.from('songs').select(CAMPOS_DATOS.join(',')).eq('id', d.songId).maybeSingle()
    return respuesta({ error: T.conflicto, campo: 'datos', actual: hoy.data ?? fila }, 409)
  }
  const limpio = r.motivo !== 'aMedias' || r.paso === 0 || await revertir(admin, a.estado, fila, plan.ops, r.fallo)
  return respuesta({ error: limpio ? T.errorNadaCambio : T.errorAMedias, parcial: !limpio }, 500)
}
