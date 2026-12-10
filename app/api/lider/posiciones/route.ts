// POST /api/lider/posiciones — el líder CREA, RENOMBRA, ORDENA y ARCHIVA las posiciones de SU equipo (no archivadas). Archivar se rechaza (409 con el detalle) si la posición tiene asignaciones o convocatorias en servicios abiertos (lib/lider/proximos.ts). Autoriza con requireLiderDeLaSesion y puedeEnEquipo:
// el equipo sale del pedido en «crear» y de la POSICIÓN en «renombrar» y «ordenar» (nunca se confía en un equipo del pedido para tocar una posición ajena). Escribe SOLO team_positions (name, code, default_slots, sort_order, team_id, organization_id).
// Nombre de 1 a 60 caracteres, sin repetir el de otra posición ACTIVA del mismo equipo (sin distinguir mayúsculas; el índice único de la base es la última barrera y su 23505 se traduce a «ya hay una posición con ese nombre»).
import { NextRequest } from 'next/server'
import { planOrden, siguienteOrden } from '@/lib/admin/ordenEquipos'
import { MAX_POSICIONES, codigoDePosicion, mismoNombre } from '@/lib/lider/posiciones'
import { entrar, equipoDeLaPersona, esId, falloDeBase, limpio, listo, prohibido, puedeEnEquipo, rechazo, registrar } from '@/lib/lider/escritura'
import { mensajeProximosPosicion, proximosDePosicion } from '@/lib/lider/proximos'
import { ERRORES_LIDER as E } from '@/lib/textos/servicioLider'

export const dynamic = 'force-dynamic'
const CAMPOS = ['accion', 'equipo', 'nombre', 'posicion', 'direccion'] as const
export async function POST(req: NextRequest) {
  const e = await entrar(req, CAMPOS); if ('fallo' in e) return e.fallo
  const { a, b } = e; const { admin } = a
  if (!['crear', 'renombrar', 'ordenar', 'archivar'].includes(b.accion)) return rechazo(400, E.pedido)
  if (b.accion !== 'crear' && b.equipo !== undefined) return rechazo(400, E.pedido)      // «renombrar» y «ordenar» no aceptan equipo: sale de la posición

  // El equipo: del pedido en «crear»; de la posición en las demás.
  let equipo: string | null = null
  let pos: any = null
  if (b.accion === 'crear') {
    const ok = await equipoDeLaPersona(a, b.equipo)
    if (ok === 'error') return falloDeBase()
    if (!ok) return prohibido()
    equipo = b.equipo
  } else {
    if (!esId(b.posicion)) return rechazo(400, E.pedido)
    const p = await admin.from('team_positions').select('id, team_id, name, archived_at').eq('id', b.posicion).eq('organization_id', a.organizationId).maybeSingle()
    if (p.error) return falloDeBase()
    pos = p.data
    if (!pos || !puedeEnEquipo(a, pos.team_id)) return prohibido()
    const ok = await equipoDeLaPersona(a, pos.team_id)
    if (ok === 'error') return falloDeBase()
    if (!ok) return prohibido()
    if (pos.archived_at) return rechazo(409, E.posicionArchivada)
    equipo = pos.team_id
  }

  if (b.accion === 'archivar') {
    if (b.nombre !== undefined || b.direccion !== undefined) return rechazo(400, E.pedido)
    const prox = await proximosDePosicion(admin, a.organizationId, pos.id, equipo as string)
    if (prox === 'error') return falloDeBase()
    if (prox.servicios.length > 0) return rechazo(409, mensajeProximosPosicion(prox))
    const w = await admin.from('team_positions').update({ archived_at: new Date().toISOString() }).eq('id', pos.id).eq('team_id', equipo)
    if (w.error) return falloDeBase()
    registrar(a, 'posicion-archivar', { equipo, posicion: pos.id })
    return listo()
  }

  const activas = await admin.from('team_positions').select('id, name, code, sort_order').eq('team_id', equipo).eq('organization_id', a.organizationId).is('archived_at', null)
  if (activas.error) return falloDeBase()
  const lista = (activas.data || []) as any[]

  if (b.accion === 'ordenar') {
    if (b.direccion !== 'up' && b.direccion !== 'down') return rechazo(400, E.pedido)
    const cambios = planOrden(lista.map(x => ({ id: x.id as string, sort_order: Number(x.sort_order ?? 0) })), pos.id, b.direccion)
    for (const c of cambios) { const w = await admin.from('team_positions').update({ sort_order: c.sort_order }).eq('id', c.id).eq('team_id', equipo); if (w.error) return falloDeBase() }
    registrar(a, 'posicion-ordenar', { equipo, posicion: pos.id, direccion: b.direccion })
    return listo()
  }

  const nombre = limpio(b.nombre, 60)
  if (!nombre) return rechazo(400, E.nombrePosicionInvalido)
  if (lista.some(x => x.id !== (pos && pos.id) && mismoNombre(String(x.name), nombre))) return rechazo(409, E.posicionDuplicada)

  if (b.accion === 'renombrar') {
    const w = await admin.from('team_positions').update({ name: nombre }).eq('id', pos.id).eq('team_id', equipo)
    if (w.error) return w.error.code === '23505' ? rechazo(409, E.posicionDuplicada) : falloDeBase()
    registrar(a, 'posicion-renombrar', { equipo, posicion: pos.id })
    return listo()
  }

  if (lista.length >= MAX_POSICIONES) return rechazo(409, E.demasiadasPosiciones)
  const w = await admin.from('team_positions').insert({ team_id: equipo, organization_id: a.organizationId, name: nombre, code: codigoDePosicion(nombre, lista.map(x => String(x.code || ''))), default_slots: 1, sort_order: siguienteOrden(lista.map(x => ({ id: x.id, sort_order: Number(x.sort_order ?? 0) }))) })
  if (w.error) return w.error.code === '23505' ? rechazo(409, E.posicionDuplicada) : falloDeBase()
  registrar(a, 'posicion-crear', { equipo })
  return listo()
}
