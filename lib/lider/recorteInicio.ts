// Qué recibe un LÍDER (que no es administrador) de /api/lider/inicio sobre los equipos que NO lidera: de cada persona asignada, solo «confirmó» o «sin confirmar» (la misma regla de los compañeros en el portal).
// No sale el motivo, ni si declinó, ni si falta notificarle, ni que cambió de posición: el cálculo se hace aquí, en el servidor, y viaja el resultado. Cada fila se arma CAMPO POR CAMPO. PURO, sin acceso a datos.
// Las filas de los equipos que lidera quedan como estaban. El escritorio del líder cuenta personas de TODOS los equipos (totales y carga): esos números también salen ya sumados, para que siga mostrando lo mismo.
import { resultadoAjeno } from '../convocatoriaEstado'
import { resumenPorPersona } from '../resumenConvocatorias'
import type { DatosInicio } from './inicio'

type Fila = Record<string, any>
/** «Sin confirmar a menos de 24 horas» (escritorio) nombra a quienes faltan: los ids solo viajan cuando ese aviso puede salir (una hora de margen por la carga). */
const HORAS_AVISO = 25
const instante = (pared: string) => Date.parse(pared + 'Z')

export function recortarInicio(d: DatosInicio, memberId: string | null, ahora: string): DatosInicio {
  const mios = new Set(d.teamMembers.filter(t => memberId && t.member_id === memberId && t.is_leader === true).map(t => t.team_id as string))
  const equipoDe = new Map(d.teamPositions.map(p => [p.id as string, p.team_id as string] as const))
  const propia = (i: Fila) => mios.has(i.team_id)

  const filas = (servicioId: string, banda: Fila[], invs: Fila[]): Fila[] => {
    const propias = invs.filter(propia), out: Fila[] = [], vistas = new Set<string>()
    // «Aceptó en {equipo}»: la fila propia apunta a la convocatoria del otro equipo; solo esa conserva su id, para poder nombrar el equipo.
    const apuntadas = new Set(propias.map(i => i.superseded_by).filter(Boolean))
    const poner = (memberId: string, teamId: string) => {
      const k = `${memberId}|${teamId}`; if (vistas.has(k)) return
      vistas.add(k)
      const i = invs.find(x => x.member_id === memberId && x.team_id === teamId)
      out.push({ ...(i && apuntadas.has(i.id) ? { id: i.id } : {}), service_id: servicioId, member_id: memberId, team_id: teamId, resultado: resultadoAjeno(i) })
    }
    for (const b of banda) { const t = equipoDe.get(b.team_position_id); if (b.member_id && t && !mios.has(t)) poner(b.member_id, t) }
    for (const i of invs) if (!propia(i) && apuntadas.has(i.id)) poner(i.member_id, i.team_id)
    return [...propias.map(({ needs_reassignment_confirm: _, ...i }) => i), ...out]
  }
  const personas = (servicioId: string, invs: Fila[]) => {
    const r = resumenPorPersona(invs as any[]), s = d.services.find(x => x.id === servicioId)
    const horas = s ? (instante(`${s.fecha}T${(s.hora_inicio || '10:00').slice(0, 5)}:00`) - instante(ahora)) / 3600000 : NaN
    return { ...r, pendientesIds: horas >= 0 && horas <= HORAS_AVISO ? r.pendientesIds : [] }
  }
  const deMisEquipos = new Set(d.teamMembers.filter(t => mios.has(t.team_id)).map(t => t.member_id as string))
  const v = d.ventana.invitaciones
  return {
    ...d,
    proximo: d.proximo && { ...d.proximo, invitaciones: filas(d.proximo.servicioId, d.proximo.banda, d.proximo.invitaciones), personas: personas(d.proximo.servicioId, d.proximo.invitaciones) },
    segundo: d.segundo && { ...d.segundo, invitaciones: filas(d.segundo.servicioId, d.segundo.banda, d.segundo.invitaciones), personas: { ...personas(d.segundo.servicioId, d.segundo.invitaciones), pendientesIds: [] } },
    ventana: {
      banda: d.ventana.banda,
      // De otros equipos, para la carga de las personas de los suyos: solo en qué servicios confirmaron.
      invitaciones: v.flatMap(i => (propia(i) ? [i] : i.status === 'confirmado' && deMisEquipos.has(i.member_id) ? [{ service_id: i.service_id, member_id: i.member_id, team_id: i.team_id, status: 'confirmado' }] : [])),
      convocados: Array.from(new Set(v.filter(i => i.sent_at && deMisEquipos.has(i.member_id)).map(i => i.member_id as string))),
    },
  }
}
