// Las cifras del Home del admin en teléfono (mockup Home-Admin-A), armadas del resumen de servicios por equipo (lib/admin/resumenServicios.ts). PURAS. Solo conteos: nunca un porcentaje de una persona.
// Un líder ve todo recortado a sus equipos (citados, cobertura, tarjetas).
import type { EquipoDeServicio, ServicioResumen } from '@/lib/admin/resumenServicios'
import type { GruposDeEquipo } from '@/lib/admin/estadoEquipoServicio'
import { equiposVisiblesDelResumen } from '@/lib/admin/equiposDelResumen'
import { filasProximas, type FilaServicio } from '@/lib/admin/listaServicios'
import type { Viewer } from '@/lib/teamBlocks'

/** El próximo SERVICIO (no ensayo) que no terminó y que el visitante puede ver (uno sin equipos todavía también se ve). */
export function proximoServicio(servicios: ServicioResumen[], v: Viewer): ServicioResumen | null {
  return servicios.find(s => !s.terminado && s.tipo === 'servicio' && (s.equipos.length === 0 || equiposVisiblesDelResumen(s.equipos, v).length > 0)) ?? null
}

export interface Cobertura { teamId: string; nombre: string; color: string | null; inicial: string; cubiertos: number; cupos: number; grupos: GruposDeEquipo; vacantes: number }
const inicial = (n: string) => (n.trim()[0] || '?').toLocaleUpperCase('es')
/** Una barra por equipo: puestos cubiertos de los que necesita (asignados de asignados + vacantes), ej. 2/5. */
export function coberturaDe(s: ServicioResumen, v: Viewer): Cobertura[] {
  return equiposVisiblesDelResumen(s.equipos, v).map(e => ({ teamId: e.teamId, nombre: e.nombre, color: e.color, inicial: inicial(e.nombre), cubiertos: e.asignados, cupos: e.asignados + e.vacantes, grupos: e.grupos, vacantes: e.vacantes }))
}

export type ClaveSegmento = keyof GruposDeEquipo | 'vacios'
/** Los segmentos de la barra de un equipo, siempre en el mismo orden y solo los que existen: cuatro grupos de personas y, al final, los cupos sin nadie. El ancho de cada uno es su cantidad. */
export function segmentosDe(c: Pick<Cobertura, 'grupos' | 'vacantes'>): { clave: ClaveSegmento; n: number }[] {
  const g = c.grupos, todos: { clave: ClaveSegmento; n: number }[] = [
    { clave: 'confirmados', n: g.confirmados }, { clave: 'sinConfirmar', n: g.sinConfirmar ?? 0 }, { clave: 'porResponder', n: g.porResponder }, { clave: 'sinNotificar', n: g.sinNotificar }, { clave: 'noVienen', n: g.noVienen }, { clave: 'vacios', n: c.vacantes }]
  return todos.filter(s => s.n > 0)
}

/** «Voluntarios citados»: la suma de las personas convocadas (invitación enviada) por cada equipo para ese servicio. Quien está en dos equipos cuenta dos veces. */
export const voluntariosCitados = (s: ServicioResumen, v: Viewer): number => equiposVisiblesDelResumen(s.equipos, v).reduce((n, e) => n + e.convocados, 0)

export interface CifrasAdmin { equipos: number; citados: number; conApp: number; deTotal: number }
/** Las tres cifras: equipos (los que ve), voluntarios citados del próximo servicio y «con la app» = personas con la app instalada (instalado_pwa_at) sobre todas las personas que ve. */
export function cifrasAdmin(a: { proximo: ServicioResumen | null; v: Viewer; equipos: number; personas: { instaladaApp: boolean }[] }): CifrasAdmin {
  return { equipos: a.equipos, citados: a.proximo ? voluntariosCitados(a.proximo, a.v) : 0, conApp: a.personas.filter(p => p.instaladaApp).length, deTotal: a.personas.length }
}

export interface TarjetaEquipo { teamId: string; nombre: string; color: string | null; inicial: string; personas: number; /** del próximo servicio; null si el equipo no participa */ cubiertos: number | null; cupos: number | null; confirmados: number | null }
/** Una tarjeta por equipo visible, en el orden dado, con su gente y su estado en el próximo servicio. */
export function tarjetasDeEquipo(a: { equipos: { id: string; name: string; color: string | null }[]; personasPorEquipo: Record<string, number>; proximo: ServicioResumen | null; v: Viewer }): TarjetaEquipo[] {
  const del = new Map<string, EquipoDeServicio>((a.proximo ? equiposVisiblesDelResumen(a.proximo.equipos, a.v) : []).map(e => [e.teamId, e]))
  return a.equipos.filter(t => a.v.kind === 'admin' || a.v.teamIds.has(t.id)).map(t => { const e = del.get(t.id)
    return { teamId: t.id, nombre: t.name, color: t.color, inicial: inicial(t.name), personas: a.personasPorEquipo[t.id] ?? 0, cubiertos: e ? e.asignados : null, cupos: e ? e.asignados + e.vacantes : null, confirmados: e ? e.grupos.confirmados : null } })
}

/** «Después»: lo que viene DESPUÉS de la ficha grande (en el orden del resumen: fecha y hora), como filas de la lista de Servicios. Un ensayo anterior al próximo servicio no es «después»: se ve en el calendario y en Servicios. */
export function despues(servicios: ServicioResumen[], v: Viewer, proximo: ServicioResumen | null, maximo = 3): FilaServicio[] {
  const filas = filasProximas(servicios, v), i = proximo ? filas.findIndex(f => f.servicioId === proximo.id) : -1
  return (i >= 0 ? filas.slice(i + 1) : filas).slice(0, maximo)
}

/** ¿Este visitante tiene a dónde ir desde el Home? /admin (servicios, personas, equipos) solo lo abre un administrador; un líder solo tiene el Home: no tiene destino y por eso no se le dibujan botones ni tarjetas que lleven a /admin. */
export const puedeAbrirAdministracion = (v: Viewer): boolean => v.kind === 'admin'
