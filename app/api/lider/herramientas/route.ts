// POST /api/lider/herramientas — el líder AGREGA o QUITA una herramienta (checklist, horario o notas) de SU equipo. «Quitar» la OCULTA (team_tools.hidden_at, migración 060): no borra nada y «agregar» reactiva la más antigua oculta.
// En el alta, el recurso es el propio equipo: viene en el pedido y se valida contra los equipos que lidera. Escribe SOLO team_tools (team_id, tool_type de la lista cerrada, sort_order). Las herramientas «setlist» (Orden, del servicio entero)
// y «file_upload» no se ofrecen al líder.
import { elegirOculta, estaOculta, herramientaActiva, respuestaApagada } from '@/lib/portal/herramientas'
import { NextRequest } from 'next/server'
import { entrar, equipoDeLaPersona, falloDeBase, listo, prohibido, rechazo, registrar } from '@/lib/lider/escritura'
import { TIPOS_HERRAMIENTA } from '@/lib/lider/servicioLider'
import { ERRORES_LIDER as E } from '@/lib/textos/servicioLider'

export const dynamic = 'force-dynamic'
const CAMPOS = ['accion', 'equipo', 'tipo'] as const

export async function POST(req: NextRequest) {
  const e = await entrar(req, CAMPOS); if ('fallo' in e) return e.fallo
  const { a, b } = e; const { admin } = a
  if ((b.accion !== 'agregar' && b.accion !== 'quitar') || !(TIPOS_HERRAMIENTA as readonly string[]).includes(b.tipo)) return rechazo(400, E.pedido)
  if (!herramientaActiva(b.tipo)) return respuestaApagada()      // un tipo apagado en este entorno no se agrega ni se quita (404; lib/portal/herramientas.ts)
  const ok = await equipoDeLaPersona(a, b.equipo)
  if (ok === 'error') return falloDeBase()
  if (!ok) return prohibido()
  const ya = await admin.from('team_tools').select('*').eq('team_id', b.equipo)
  if (ya.error) return falloDeBase()
  const filas = (ya.data || []) as any[]
  const delTipo = filas.filter(f => f.tool_type === b.tipo)
  if (b.accion === 'quitar') {
    // OCULTAR, nunca borrar: los datos (checklists, horarios, notas) se quedan y reaparecen al volver a añadirla. Sin la columna (060 sin ejecutar) responde un error claro y no toca nada.
    const visibles = delTipo.filter(f => !estaOculta(f))
    if (!visibles.length) return rechazo(409, E.herramientaNoExiste)
    const o = await admin.from('team_tools').update({ hidden_at: new Date().toISOString() }).in('id', visibles.map(f => f.id)).select('id')
    if (o.error) return rechazo(503, E.noSePuedeOcultar)
    registrar(a, 'herramienta-ocultar', { equipo: b.equipo, tipo: b.tipo })
    return listo()
  }
  if (delTipo.some(f => !estaOculta(f))) return rechazo(409, E.herramientaYaExiste)          // las ocultas no cuentan
  const oculta = elegirOculta(delTipo)
  if (oculta) {                                                                                // reactiva la más antigua oculta antes de insertar
    const r = await admin.from('team_tools').update({ hidden_at: null }).eq('id', oculta.id)
    if (r.error) return falloDeBase()
    registrar(a, 'herramienta-reactivar', { equipo: b.equipo, tipo: b.tipo })
    return listo()
  }
  const orden = filas.length ? Math.max(...filas.map(f => f.sort_order ?? 0)) + 1 : 0
  const w = await admin.from('team_tools').insert({ team_id: b.equipo, tool_type: b.tipo, sort_order: orden })
  if (w.error) return falloDeBase()
  registrar(a, 'herramienta-agregar', { equipo: b.equipo, tipo: b.tipo })
  return listo()
}
