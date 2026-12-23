// Los servicios del LÍDER (Home → Servicios, teléfono): lo que el servidor le devuelve a quien lidera un equipo y no es administrador. PURAS, sobre filas ya leídas con la llave de servicio.
// Cada objeto se arma CAMPO POR CAMPO, nunca copiando una fila: lo que no se nombra aquí no sale (la prueba tests/auth/lider-servicios.test.js tiene su propia lista y falla si aparece un campo nuevo).
// De los equipos AJENOS: nombre del equipo, nombre de la posición, nombre de la persona y «Confirmó» / «Sin confirmar». Nunca teléfono, correo, nacimiento, motivos, bloqueos ni ids de personas, posiciones o herramientas:
// sin esos ids, un error de la pantalla no puede armar una escritura contra otro equipo. De SU equipo salen además los ids que hacen falta para escribir (etapa 2) y «Declinó»; los motivos no salen en ningún caso.
import { resultadoAjeno, type ResultadoAjeno } from '@/lib/convocatoriaEstado'
import { rangoDeHoras } from '@/lib/admin/servicioMovil'
import { TEXTOS_SERVICIO } from '@/lib/textos/servicio'

/** De un equipo que no lidera: confirmó o «sin confirmar», sin decir por qué (declinó, falta notificarle, cambió de posición…). */
export type EstadoAjeno = ResultadoAjeno
export type EstadoPropio = 'confirmo' | 'sin-responder' | 'declino'
export type TipoHerramienta = 'checklist' | 'schedule' | 'notes'
export const TIPOS_HERRAMIENTA: readonly TipoHerramienta[] = ['checklist', 'schedule', 'notes']
export interface PersonaAjena { nombre: string; apellido: string; posicion: string; estado: EstadoAjeno }
/** `notificada`: ya tiene publicada la convocatoria de este equipo en este servicio (invitations.sent_at). Quien no la tiene es «nueva» y entra en «Notificar a N nuevos». */
export interface SlotPropio { slot: number; persona: { id: string; nombre: string; apellido: string; estado: EstadoPropio; notificada: boolean } | null }
export interface PosicionPropia { id: string; nombre: string; cupos: number; slots: SlotPropio[] }
/** Dónde está asignada esta persona en ESTE servicio: una posición de SU equipo (con su id, para distinguir «la misma posición») o, de otro equipo, solo el nombre del equipo (sin id ni posición). */
export interface AsignacionDeIntegrante { posicion: string | null; nombre: string }
/** `bloqueo`: bloqueó este día para SU equipo (o para todos). Un bloqueo solo de otro equipo no cuenta ni se deduce; el motivo nunca sale. */
export interface IntegrantePropio { id: string; nombre: string; apellido: string; posiciones: string[]; asignadaEn: AsignacionDeIntegrante[]; bloqueo: boolean }
export interface HerramientaPropia { id: string; tipo: TipoHerramienta; nombre: string }
/** De un equipo ajeno, para dibujarlo igual que el del administrador: sus posiciones con SOLO el nombre y cuántas personas piden (sin ids), y los TIPOS de sus herramientas (sin ids, sin nombre, sin contenido). */
export interface PosicionAjena { nombre: string; cupos: number }
export interface EquipoAjeno { id: string; nombre: string; color: string | null; tuEquipo: false; personas: PersonaAjena[]; posiciones: PosicionAjena[]; herramientas: TipoHerramienta[] }
/** `nuevos`: personas distintas asignadas en este equipo que todavía no tienen la convocatoria publicada (las que recibiría «Notificar a N nuevos»). */
export interface EquipoPropio { id: string; nombre: string; color: string | null; tuEquipo: true; nuevos: number; posiciones: PosicionPropia[]; integrantes: IntegrantePropio[]; herramientas: HerramientaPropia[] }
export type EquipoLider = EquipoPropio | EquipoAjeno
export interface ServicioDeLista { id: string; fecha: string; titulo: string; kind: string | null; horas: string }
export interface ServicioLider { servicio: ServicioDeLista; cerrado: boolean; equipos: EquipoLider[] }

export interface FilasServicio {
  teams: { id: string; name: string; color: string | null; sort_order: number | null }[]
  positions: { id: string; name: string; team_id: string; sort_order: number | null; archived_at?: string | null }[]
  asignaciones: { member_id: string | null; team_position_id: string | null; slot_index?: number | null }[]
  invitaciones: { member_id: string | null; team_id: string | null; status: string | null; sent_at?: string | null; needs_reassignment_confirm?: boolean | null }[]
  miembros: { id: string; nombre: string | null; apellido: string | null }[]
  herramientas: { id: string; team_id: string; tool_type: string | null; label?: string | null }[]
  cupos: { team_position_id: string; slots_needed: number | null }[]
  membresias: { id: string; member_id: string; team_id: string }[]
  posicionesDeMembresia: { team_member_id: string; team_position_id: string }[]
  bloqueos?: { member_id: string; team_id: string | null }[]
  /** Para los equipos ajenos: todas las posiciones vigentes de la organización y los tipos de herramienta de todos los equipos (el recorte lo hace armarEquipos). */
  posicionesDeTodos?: { id: string; name: string; team_id: string; sort_order: number | null; archived_at?: string | null }[]
  herramientasDeTodos?: { team_id: string; tool_type: string | null }[]
}

export const tituloSinFecha = (titulo?: string | null): string => (titulo || 'Servicio').split(' — ')[0].trim() || 'Servicio'

export function servicioDeLista(s: { id: string; fecha: string; titulo?: string | null; kind?: string | null; hora_inicio?: string | null; hora_fin?: string | null }): ServicioDeLista {
  return { id: s.id, fecha: s.fecha, titulo: tituloSinFecha(s.titulo), kind: s.kind ?? null, horas: rangoDeHoras(s.hora_inicio, s.hora_fin) }
}

const porOrden = (a: { sort_order: number | null; name: string }, b: { sort_order: number | null; name: string }) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name, 'es')
const NOMBRE_HERRAMIENTA: Record<TipoHerramienta, string> = { checklist: 'Checklist', schedule: TEXTOS_SERVICIO.herramientaCronograma, notes: 'Notas' }

/** Los equipos del servicio: primero los que lidera (con todo lo que ve y puede cambiar el líder de su equipo), después los demás con lo mínimo. */
export function armarEquipos(f: FilasServicio, lideradosIds: ReadonlySet<string>): EquipoLider[] {
  const nombreDe = new Map(f.miembros.map(m => [m.id, m] as const))
  const posicion = new Map(f.positions.map(p => [p.id, p] as const))
  const inv = (memberId: string, teamId: string) => f.invitaciones.find(i => i.member_id === memberId && i.team_id === teamId)
  const equipos = f.teams.slice().sort((a, b) => porOrden({ sort_order: a.sort_order, name: a.name }, { sort_order: b.sort_order, name: b.name }))
  // Quien confirmó y luego cambió de posición tiene que volver a responder: «Por responder», igual que para el administrador (grupoDePersona).
  const estadoPropio = (memberId: string, teamId: string): EstadoPropio => { const i = inv(memberId, teamId), st = i?.status; return st === 'confirmado' ? (i!.needs_reassignment_confirm ? 'sin-responder' : 'confirmo') : st === 'declinado' ? 'declino' : 'sin-responder' }
  const equipoDe = new Map(f.teams.map(t => [t.id, t.name] as const))
  const asignadaEn = (memberId: string, t: FilasServicio['teams'][number]): AsignacionDeIntegrante[] => {
    const out: AsignacionDeIntegrante[] = []
    for (const a of f.asignaciones) {
      if (a.member_id !== memberId || !a.team_position_id) continue
      const p = posicion.get(a.team_position_id); if (!p) continue
      const x: AsignacionDeIntegrante = p.team_id === t.id ? { posicion: p.id, nombre: p.name } : { posicion: null, nombre: equipoDe.get(p.team_id) || '' }
      if (x.nombre && !out.some(o => o.posicion === x.posicion && o.nombre === x.nombre)) out.push(x)
    }
    return out
  }
  const armar = (t: FilasServicio['teams'][number]): EquipoLider => {
    if (lideradosIds.has(t.id)) {
      // una posición archivada se sigue viendo mientras alguien siga asignado en ella (si no, esa persona desaparecería de la vista aunque siga convocada)
      const posiciones: PosicionPropia[] = f.positions.filter(p => p.team_id === t.id && (!p.archived_at || f.asignaciones.some(a => a.team_position_id === p.id && a.member_id))).sort(porOrden).map(p => {
        const asignadas = f.asignaciones.filter(a => a.team_position_id === p.id && a.member_id)
        const cupos = Math.max(1, f.cupos.find(c => c.team_position_id === p.id)?.slots_needed ?? 1)
        const ultimo = Math.max(0, ...asignadas.map(a => a.slot_index ?? 1))
        const slots: SlotPropio[] = []
        for (let n = 1; n <= Math.max(cupos, ultimo); n++) {
          const a = asignadas.find(x => (x.slot_index ?? 1) === n); const m = a?.member_id ? nombreDe.get(a.member_id) : undefined
          slots.push({ slot: n, persona: a && m ? { id: m.id, nombre: m.nombre || '', apellido: m.apellido || '', estado: estadoPropio(m.id, t.id), notificada: !!inv(m.id, t.id)?.sent_at } : null })
        }
        return { id: p.id, nombre: p.name, cupos, slots }
      })
      const integrantes: IntegrantePropio[] = f.membresias.filter(x => x.team_id === t.id).map(x => ({ x, m: nombreDe.get(x.member_id) })).filter(y => y.m)
        .sort((a, b) => (a.m!.nombre || '').localeCompare(b.m!.nombre || '', 'es'))
        .map(({ x, m }) => ({ id: m!.id, nombre: m!.nombre || '', apellido: m!.apellido || '', posiciones: f.posicionesDeMembresia.filter(l => l.team_member_id === x.id).map(l => l.team_position_id), asignadaEn: asignadaEn(m!.id, t), bloqueo: (f.bloqueos || []).some(b => b.member_id === m!.id && (!b.team_id || b.team_id === t.id)) }))
      const herramientas: HerramientaPropia[] = f.herramientas.filter(h => h.team_id === t.id && (TIPOS_HERRAMIENTA as readonly string[]).includes(h.tool_type || ''))
        .map(h => ({ id: h.id, tipo: h.tool_type as TipoHerramienta, nombre: (h.label || '').trim() || NOMBRE_HERRAMIENTA[h.tool_type as TipoHerramienta] }))
      const nuevos = new Set(posiciones.flatMap(p => p.slots.flatMap(s => s.persona && !s.persona.notificada ? [s.persona.id] : []))).size
      return { id: t.id, nombre: t.name, color: t.color ?? null, tuEquipo: true, nuevos, posiciones, integrantes, herramientas }
    }
    const personas: PersonaAjena[] = f.asignaciones
      .filter(a => a.member_id && a.team_position_id && posicion.get(a.team_position_id)?.team_id === t.id)
      .map(a => ({ pos: posicion.get(a.team_position_id as string)!, persona: nombreDe.get(a.member_id as string), memberId: a.member_id as string }))
      .filter(x => x.persona)
      .sort((a, b) => porOrden(a.pos, b.pos) || (a.persona!.nombre || '').localeCompare(b.persona!.nombre || '', 'es'))
      .map(x => ({ nombre: x.persona!.nombre || '', apellido: x.persona!.apellido || '', posicion: x.pos.name, estado: resultadoAjeno(inv(x.memberId, t.id)) }))
    const posiciones: PosicionAjena[] = (f.posicionesDeTodos || []).filter(p => p.team_id === t.id && !p.archived_at).sort(porOrden)
      .map(p => ({ nombre: p.name, cupos: Math.max(1, f.cupos.find(c => c.team_position_id === p.id)?.slots_needed ?? 1) }))
    const herramientas = TIPOS_HERRAMIENTA.filter(tipo => (f.herramientasDeTodos || []).some(h => h.team_id === t.id && h.tool_type === tipo))
    return { id: t.id, nombre: t.name, color: t.color ?? null, tuEquipo: false, personas, posiciones, herramientas }
  }
  const todos = equipos.map(armar)
  return [...todos.filter(e => e.tuEquipo), ...todos.filter(e => !e.tuEquipo)]
}
