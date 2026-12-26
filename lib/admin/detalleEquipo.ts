// Detalle de un equipo en teléfono (Personas › Equipos › un equipo): lo que se puede probar sin pantalla. Arma las filas de integrantes a partir de las listas que ya carga el panel
// (team_members, members, team_member_positions, team_positions), filtra por ficha («Todos», «Líderes» o una posición) y calcula qué posiciones agregar o quitar al «Cambiar posiciones».
import { nombreConApodo } from '@/lib/comunidad/apodo'
import { enOrden } from './ordenEquipos'

export interface PosicionBase { id: string; name: string; sort_order: number; team_id?: string }
export interface FilaIntegrante { id: string; memberId: string; nombre: string; email: string; esLider: boolean; posiciones: { id: string; name: string }[] }

interface TM { id: string; member_id: string; team_id: string; is_leader: boolean }
interface Persona { id: string; nombre: string; apellido?: string | null; apodo?: string | null; email?: string | null }
interface Vinculo { team_member_id: string; team_position_id: string }

/** Las filas del equipo, en orden alfabético; las posiciones de cada una, en el orden real de las posiciones del equipo. */
export function armarFilas(a: { equipoId: string; teamMembers: readonly TM[]; personas: readonly Persona[]; vinculos: readonly Vinculo[]; posiciones: readonly PosicionBase[] }): FilaIntegrante[] {
  const ordenadas = enOrden(a.posiciones), porId = new Map(ordenadas.map((p, i) => [p.id, { p, i }] as const)), personaDe = new Map(a.personas.map(p => [p.id, p] as const))
  return a.teamMembers.filter(t => t.team_id === a.equipoId).map(t => {
    const m = personaDe.get(t.member_id)
    const pos = a.vinculos.filter(v => v.team_member_id === t.id && porId.has(v.team_position_id)).map(v => porId.get(v.team_position_id)!).sort((x, y) => x.i - y.i).map(x => ({ id: x.p.id, name: x.p.name }))
    return { id: t.id, memberId: t.member_id, nombre: m ? nombreConApodo(`${m.nombre} ${m.apellido || ''}`.trim(), m.apodo) : '(sin nombre)', email: m?.email || '', esLider: !!t.is_leader, posiciones: pos }
  }).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'))
}

/** 'all' (todos), 'leaders' o el id de una posición. Un filtro que ya no existe (posición archivada, enlace viejo) vuelve a 'all'. */
export function filtroValido(filtro: string, posiciones: readonly { id: string }[]): string {
  return filtro === 'all' || filtro === 'leaders' || posiciones.some(p => p.id === filtro) ? filtro : 'all'
}

export function filtrarFilas(filas: readonly FilaIntegrante[], filtro: string): FilaIntegrante[] {
  if (filtro === 'all') return [...filas]
  if (filtro === 'leaders') return filas.filter(f => f.esLider)
  return filas.filter(f => f.posiciones.some(p => p.id === filtro))
}

/** Qué hay que escribir para pasar de las posiciones actuales a las elegidas. */
export function diffPosiciones(actuales: readonly string[], elegidas: readonly string[]): { agregar: string[]; quitar: string[] } {
  const a = new Set(actuales), e = new Set(elegidas)
  return { agregar: elegidas.filter(id => !a.has(id)).filter((id, i, l) => l.indexOf(id) === i), quitar: actuales.filter(id => !e.has(id)) }
}

/** ¿Cambió algo? (mismo conjunto, sin importar el orden) */
export const mismoConjunto = (x: readonly string[], y: readonly string[]): boolean => x.length === y.length && x.every(v => y.includes(v))
