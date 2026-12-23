// El estado de UN equipo en UN servicio, calculado en un solo lugar (fase 3 · B0). PURA, sin acceso a datos: recibe las filas ya recortadas a ese servicio y a ese equipo.
// La usan `resumenServicios` (lista de Servicios, Home móvil) y la pantalla del servicio en teléfono. Ninguna comparación propia de estados: las reglas son las de lib/convocatoriaEstado
// («aceptó en otro equipo» no es respuesta de este equipo y no es un rechazo).
//
// DOS formas de contar «confirmados», a propósito y las dos con el mismo texto «N de M confirmados» en pantalla:
//   · porConvocado — confirmados sobre CONVOCADOS (invitación enviada). Es lo que leen la lista de Servicios y el Home móvil (resumenServicios).
//   · porAsignado  — confirmados sobre ASIGNADOS (personas con una posición). Es lo que cuenta el panel de escritorio (computeTeamStats) y lo que leerá la pantalla del servicio.
// Con las mismas filas, `convocados ≤ asignados` salvo que se convoque a alguien que ya no está asignado. tests/portal/estado-equipo-servicio.test.js documenta y fija la diferencia
// y comprueba que `porAsignado` coincide con computeTeamStats de AdminServiceView.
import { esDeOtroEquipo, estadoConvocatoria, type ResultadoAjeno } from '@/lib/convocatoriaEstado'

export interface InvitacionDeEquipo { member_id: string; status?: string | null; declined_reason?: string | null; sent_at?: string | null; needs_reassignment_confirm?: boolean | null
  /** Un equipo que quien mira NO lidera: el servidor solo manda el resultado, sin estado ni fecha (lib/lider/recorteInicio.ts). */
  resultado?: ResultadoAjeno }
export interface BandaDeEquipo { team_position_id: string | null; member_id: string | null; slot_index?: number | null }
export interface CupoDePosicion { team_position_id: string; slots_needed: number }

export interface EntradaEstadoEquipo {
  /** Ids de las posiciones del equipo. */
  posiciones: string[]
  /** Cupos de ESTE servicio (`service_position_slots`); una posición sin fila vale 1. */
  cupos: CupoDePosicion[]
  /** La banda de ESTE servicio en posiciones de ESTE equipo. */
  banda: BandaDeEquipo[]
  /** Las invitaciones de ESTE servicio hechas por ESTE equipo. */
  invitaciones: InvitacionDeEquipo[]
  /** La convocatoria sigue abierta (el servicio no terminó ni cerró): solo entonces hay «sin responder». */
  abierta: boolean
}

/** Los cuatro grupos en que cae CADA persona asignada (exactamente uno). Los cupos vacíos van aparte (`vacantes`). */
export interface GruposDeEquipo { confirmados: number; porResponder: number; sinNotificar: number; noVienen: number
  /** Solo en un equipo que quien mira no lidera: todo lo que no es «confirmado», sin decir por qué. */
  sinConfirmar?: number }
/** En qué grupo cae una persona asignada, según su convocatoria de este equipo: la misma lectura que el estado de la pantalla del equipo (lib/admin/servicioMovil.ts → estadoDePersona).
 *  Quien confirmó y luego cambió de posición (`needs_reassignment_confirm`) tiene que volver a responder; quien aceptó en otro equipo que se cruza no viene con ESTE. */
export function grupoDePersona(i: InvitacionDeEquipo | undefined): keyof GruposDeEquipo {
  if (i?.resultado) return i.resultado === 'confirmo' ? 'confirmados' : 'sinConfirmar'
  if (!i || !i.sent_at) return 'sinNotificar'
  const est = estadoConvocatoria(i)
  if (esDeOtroEquipo(i) || est === 'rechazo') return 'noVienen'
  return est === 'confirmado' && !i.needs_reassignment_confirm ? 'confirmados' : 'porResponder'
}

export interface EstadoEquipoServicio {
  /** Personas distintas con una posición del equipo. */
  asignados: number
  /** Cupos sin persona, con `slots_needed || 1` como el panel. */
  vacantes: number
  /** Asignados sin convocatoria enviada (`sent_at` vacío): lo que cuenta «Notificar a N nuevos». */
  nuevos: number
  porAsignado: { confirmados: number; rechazos: number; pendientes: number }
  porConvocado: { convocados: number; confirmados: number; rechazos: number; pendientes: number }
  /** Las personas asignadas repartidas en cuatro grupos que suman `asignados`. */
  grupos: GruposDeEquipo
  /** Convocadas que no respondieron; 0 si ya no hay convocatoria abierta. */
  sinResponder: number
  estado: 'sin-convocar' | 'convocado'
}

export function estadoEquipoServicio(e: EntradaEstadoEquipo): EstadoEquipoServicio {
  const asignadosIds = new Set(e.banda.filter(b => b.member_id).map(b => b.member_id as string))

  let vacantes = 0
  for (const pid of e.posiciones) {
    const necesarios = e.cupos.find(c => c.team_position_id === pid)?.slots_needed || 1
    const llenos = new Set(e.banda.filter(b => b.team_position_id === pid && b.member_id).map(b => b.slot_index ?? 1)).size
    vacantes += Math.max(0, necesarios - llenos)
  }

  // por convocado: invitación enviada y que sea respuesta de ESTE equipo
  const convocados = new Set<string>(), confC = new Set<string>(), rechC = new Set<string>(), pendC = new Set<string>()
  for (const i of e.invitaciones) {
    if (!i.sent_at) continue
    const est = estadoConvocatoria(i)
    if (est === 'otro-equipo' || est === null) continue
    convocados.add(i.member_id)
    if (est === 'confirmado') confC.add(i.member_id); else if (est === 'rechazo') rechC.add(i.member_id); else pendC.add(i.member_id)
  }

  // por asignado: las invitaciones de este equipo a quienes tienen una posición (como computeTeamStats)
  const deAsignados = e.invitaciones.filter(i => asignadosIds.has(i.member_id))
  const distintos = (f: (i: InvitacionDeEquipo) => boolean) => new Set(deAsignados.filter(f).map(i => i.member_id)).size
  const invitados = new Set(deAsignados.filter(i => i.sent_at).map(i => i.member_id))

  const grupos: GruposDeEquipo = { confirmados: 0, porResponder: 0, sinNotificar: 0, noVienen: 0 }
  asignadosIds.forEach(id => { const g = grupoDePersona(e.invitaciones.find(i => i.member_id === id)); grupos[g] = (grupos[g] ?? 0) + 1 })

  return {
    asignados: asignadosIds.size,
    vacantes,
    nuevos: Array.from(asignadosIds).filter(id => !invitados.has(id)).length,
    porAsignado: {
      confirmados: distintos(i => i.status === 'confirmado'),
      rechazos: distintos(i => i.status === 'declinado' && i.declined_reason !== 'conflict'),
      pendientes: distintos(i => i.status === 'pendiente'),
    },
    porConvocado: { convocados: convocados.size, confirmados: confC.size, rechazos: rechC.size, pendientes: pendC.size },
    grupos,
    sinResponder: e.abierta ? pendC.size : 0,
    estado: convocados.size > 0 ? 'convocado' : 'sin-convocar',
  }
}
