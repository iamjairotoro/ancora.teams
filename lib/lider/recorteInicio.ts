// Qué recibe un LÍDER (que no es administrador) de /api/lider/inicio sobre los equipos que NO lidera: de cada persona asignada, solo «confirmó» o «sin confirmar» (la misma regla de los compañeros en el portal).
// No sale el motivo, ni si declinó, ni si falta notificarle, ni que cambió de posición: el cálculo se hace aquí, en el servidor, y viaja el resultado. Cada fila se arma CAMPO POR CAMPO. PURO, sin acceso a datos.
// Las filas de los equipos que lidera quedan como estaban. «3 de 5 confirmados» y la carga cuentan personas de TODOS los equipos: esos números salen ya sumados. Los PENDIENTES (el total y el aviso «sin confirmar a menos de
// 24 horas») son solo de los equipos que lidera.
// PERSONAS: correo, teléfono, cumpleaños (día y mes, sin año), última conexión e instalación, solo de la gente de los equipos que lidera (y de sí mismo). De alguien que ocupa un lugar en su equipo sin ser integrante, id, nombre y apellido. De los demás, nada:
// ninguna pantalla de Inicio los nombra. Igual dentro de cada asignación (`banda[].member`).
import { resultadoAjeno } from '../convocatoriaEstado'
import { resumenPorPersona } from '../resumenConvocatorias'
import type { DatosInicio } from './inicio'

type Fila = Record<string, any>
/** «Sin confirmar a menos de 24 horas» (escritorio) nombra a quienes faltan: los ids solo viajan cuando ese aviso puede salir (una hora de margen por la carga). */
const HORAS_AVISO = 25
const instante = (pared: string) => Date.parse(pared + 'Z')

export function recortarInicio(d: DatosInicio, memberId: string | null, ahora: string): DatosInicio {
  const activos = new Set(d.teams.map(t => t.id as string))      // `teams` trae solo los que no están archivados: un equipo archivado no cuenta como propio
  const mios = new Set(d.teamMembers.filter(t => memberId && t.member_id === memberId && t.is_leader === true && activos.has(t.team_id)).map(t => t.team_id as string))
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
    return [...propias, ...out]
  }
  const personas = (servicioId: string, invs: Fila[]) => {
    const r = resumenPorPersona(invs as any[]), mias = resumenPorPersona(invs.filter(propia) as any[]), s = d.services.find(x => x.id === servicioId)
    const horas = s ? (instante(`${s.fecha}T${(s.hora_inicio || '10:00').slice(0, 5)}:00`) - instante(ahora)) / 3600000 : NaN
    return { convocadas: r.convocadas, confirmadas: r.confirmadas, pendientes: mias.pendientes, pendientesIds: horas >= 0 && horas <= HORAS_AVISO ? mias.pendientesIds : [] }
  }
  const deMisEquipos = new Set(d.teamMembers.filter(t => mios.has(t.team_id)).map(t => t.member_id as string))
  const v = d.ventana.invitaciones
  const enMiEquipo = (b: Fila) => mios.has(equipoDe.get(b.team_position_id) as string)
  const conContacto = new Set(deMisEquipos); if (memberId) conContacto.add(memberId)
  const conNombre = new Set([...(d.proximo?.banda ?? []).filter(enMiEquipo), ...(d.proximo?.invitaciones ?? []).filter(propia), ...d.bloqueos.filter(b => mios.has(b.team_id))].map(x => x.member_id as string).filter(Boolean))
  const soloNombre = (m: Fila) => ({ id: m.id, nombre: m.nombre, apellido: m.apellido })
  // Cumpleaños: la fecha completa solo para el administrador y la propia persona. A un líder, de su gente le llega día y mes con el año en «0000» (el mismo formato que ya guarda el teléfono, lib/cache/listaBlanca.ts).
  const sinAno = (m: Fila): Fila => (m.id === memberId || !m.fecha_nacimiento ? m : { ...m, fecha_nacimiento: `0000-${String(m.fecha_nacimiento).slice(5, 10)}` })
  const members = d.members.flatMap(m => (conContacto.has(m.id) ? [sinAno(m)] : conNombre.has(m.id) ? [soloNombre(m)] : []))
  const personaDe = new Map(d.members.map(m => [m.id as string, m] as const))
  const banda = (filasBanda: Fila[]) => filasBanda.map(({ member: _m, ...b }) => { const m = enMiEquipo(b) ? personaDe.get(b.member_id) : undefined; return m ? { ...b, member: soloNombre(m) } : b })
  return {
    ...d, members,
    proximo: d.proximo && { ...d.proximo, banda: banda(d.proximo.banda), invitaciones: filas(d.proximo.servicioId, d.proximo.banda, d.proximo.invitaciones), personas: personas(d.proximo.servicioId, d.proximo.invitaciones) },
    segundo: d.segundo && { ...d.segundo, banda: banda(d.segundo.banda), invitaciones: filas(d.segundo.servicioId, d.segundo.banda, d.segundo.invitaciones), personas: { ...personas(d.segundo.servicioId, d.segundo.invitaciones), pendientesIds: [] } },
    ventana: {
      banda: d.ventana.banda,
      // De otros equipos, para la carga de las personas de los suyos: solo en qué servicios confirmaron.
      invitaciones: v.flatMap(i => (propia(i) ? [i] : i.status === 'confirmado' && deMisEquipos.has(i.member_id) ? [{ service_id: i.service_id, member_id: i.member_id, team_id: i.team_id, status: 'confirmado' }] : [])),
      convocados: Array.from(new Set(v.filter(i => i.sent_at && deMisEquipos.has(i.member_id)).map(i => i.member_id as string))),
    },
  }
}
