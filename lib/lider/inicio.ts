// Los datos de /home (Inicio del líder y del administrador) en UNA llamada al servidor: lo que antes pedía el navegador con ~20 consultas a Supabase en cuatro oleadas seguidas.
// Casi todo se lee con la sesión de la persona (`db`): la base aplica sus políticas (el líder, p. ej., recibe vacío en service_position_slots y organization_members, y solo su equipo en team_members).
// Las PERSONAS y las CONVOCATORIAS se leen con la llave de servicio (`servicio`), limitadas a la organización: un líder ya no las puede leer enteras con su sesión (migraciones 065 y 066). Por eso la ruta comprueba
// el rol ANTES de llamar aquí y recorta lo que recibe un líder (lib/lider/recorteInicio.ts): lo que devuelve esta función NO puede salir tal cual hacia quien no es administrador.
// Solo se piden las columnas que la pantalla usa: ya no viajan `token` de invitations ni los datos de personas que /home no muestra (dirección, género, estado civil, instrumentos, preferencias), ni la letra de las canciones.
// `team_tools` ya no se lee: el Home la guardaba en un estado que nunca leía.
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_ORGANIZATION_ID } from '../constants'

export const COLUMNAS_INICIO = {
  members: 'id,nombre,apellido,email,telefono,avatar_url,fecha_nacimiento,last_seen,instalado_pwa_at',
  teams: 'id,organization_id,name,sort_order,archived_at,color,created_at',
  teamPositions: 'id,organization_id,team_id,name,code,default_slots,sort_order,archived_at,created_at',
  teamMembers: 'id,member_id,team_id,is_leader',
  teamMemberPositions: 'team_member_id,team_position_id',
  services: 'id,fecha,titulo,hora_inicio,hora_fin,tipo,kind',
  roles: 'person_id,role',
  banda: 'id,service_id,team_position_id,slot_index,member_id,member:members(id,nombre,apellido,email,telefono,avatar_url,fecha_nacimiento,last_seen,instalado_pwa_at),team_position:team_positions(name,team_id)',
  bandaResumen: 'id,service_id,team_position_id,member_id,slot_index',
  slots: 'id,service_id,team_position_id,slots_needed',
  invitaciones: 'id,service_id,member_id,team_id,status,sent_at,declined_reason,superseded_by,needs_reassignment_confirm',
  bloques: 'id,service_id,orden,tipo,song_id,song:songs(id,nombre)',
  ventanaBanda: 'service_id,team_position_id,member_id',
  ventanaInvitaciones: 'service_id,member_id,team_id,status,declined_reason,sent_at',
} as const

export type ParamsInicio = {
  /** La hora de pared del navegador, «AAAA-MM-DDTHH:MM:SS» (como la que usa Home para decidir cuál es el próximo servicio). */
  ahora: string
  /** Ventana de «respuesta por equipo» y carga de voluntarios (últimos 3 meses): fechas «AAAA-MM-DD», las mismas que calcula el Home. */
  desde: string; hasta: string
  /** Ventana de bloqueos (blocksWindow del Home). */
  bloqueosDesde: string; bloqueosHasta: string
  /** Si el navegador no coincide con el servidor sobre cuál es el próximo servicio, pide ese. */
  servicio?: string | null
}

type Fila = Record<string, any>
/** Los totales por persona del servicio (lib/resumenConvocatorias.ts). Para un líder, `pendientes` y `pendientesIds` cuentan solo los equipos que lidera. Solo viajan para un líder, que no recibe las filas de los demás equipos (lib/lider/recorteInicio.ts); el administrador los calcula en pantalla. */
export type PersonasDelServicio = { convocadas: number; confirmadas: number; pendientes: number; pendientesIds: string[] }
export type DatosInicio = {
  members: Fila[]; teams: Fila[]; teamPositions: Fila[]; teamMembers: Fila[]; teamMemberPositions: Fila[]; services: Fila[]
  bloqueos: Fila[]
  /** null si la lectura falló (la ficha no muestra la etiqueta), como antes. Un líder recibe [] (no puede leerla). */
  roles: Fila[] | null
  proximo: { servicioId: string; banda: Fila[]; slots: Fila[]; invitaciones: Fila[]; bloques: Fila[]; personas?: PersonasDelServicio } | null
  segundo: { servicioId: string; invitaciones: Fila[]; slots: Fila[]; banda: Fila[]; personas?: PersonasDelServicio } | null
  /** ids de las canciones del próximo servicio que tienen letra/acordes cargados. */
  conAcordes: string[]
  /** Solo para un líder: ¿lidera un equipo activo con biblioteca y puede editar las canciones? (La ruta lo calcula; quien decide de verdad es cada ruta de canciones.) */
  editaCanciones?: boolean
  ventana: { banda: Fila[]; invitaciones: Fila[]; /** Solo para un líder: quiénes de sus equipos fueron convocados en la ventana (por cualquier equipo). */ convocados?: string[] }
}

const aSegundos = (h: string) => (/^\d{2}:\d{2}$/.test(h) ? h + ':00' : h.slice(0, 8))

/** El próximo servicio: el primero (en el orden dado) que no es ensayo y cuyo fin es posterior a `ahora`; si todos ya pasaron, el último. El mismo criterio que usaba el Home en el navegador, comparado en hora de pared. */
export function proximoServicio<T extends { fecha: string; hora_fin?: string | null; tipo?: string | null }>(servicios: T[], ahora: string): T | null {
  const solo = servicios.filter(s => s.tipo !== 'ensayo')
  if (!solo.length) return null
  const fin = (s: T) => `${s.fecha}T${s.hora_fin ? aSegundos(s.hora_fin) : '14:00:00'}`
  return solo.find(s => fin(s) > ahora) || solo[solo.length - 1]
}

const vacio = Promise.resolve({ data: [] as Fila[], error: null })

/** Devuelve null si falla alguna consulta ESENCIAL (personas, equipos, posiciones, integrantes, servicios): la pantalla muestra «Reintentar», como antes. Las demás siguen tolerantes (vacías si fallan), como antes. */
export async function leerInicio(db: SupabaseClient, servicio: SupabaseClient, p: ParamsInicio): Promise<DatosInicio | null> {
  const [mRes, tRes, tpRes, tmRes, tmpRes, sRes, dbRes, rolesRes] = await Promise.all([
    servicio.from('members').select(COLUMNAS_INICIO.members).eq('organization_id', DEFAULT_ORGANIZATION_ID).order('nombre'),
    db.from('teams').select(COLUMNAS_INICIO.teams).eq('organization_id', DEFAULT_ORGANIZATION_ID).is('archived_at', null).order('sort_order'),
    db.from('team_positions').select(COLUMNAS_INICIO.teamPositions).eq('organization_id', DEFAULT_ORGANIZATION_ID).is('archived_at', null).order('sort_order'),
    db.from('team_members').select(COLUMNAS_INICIO.teamMembers).eq('organization_id', DEFAULT_ORGANIZATION_ID),
    db.from('team_member_positions').select(COLUMNAS_INICIO.teamMemberPositions),
    db.from('services').select(COLUMNAS_INICIO.services).eq('organization_id', DEFAULT_ORGANIZATION_ID).order('fecha', { ascending: true }),
    // Los bloqueos salen de la función de la base (migración 031): entrega SOLO lo que la persona puede ver (el administrador, todos los equipos; un líder, los de su equipo).
    db.rpc('team_blocks_in_range_v2', { p_from: p.bloqueosDesde, p_to: p.bloqueosHasta }),
    db.from('organization_members').select(COLUMNAS_INICIO.roles).eq('organization_id', DEFAULT_ORGANIZATION_ID).in('role', ['owner', 'admin']),
  ])
  if (mRes.error || tRes.error || tpRes.error || tmRes.error || sRes.error) return null
  const services = (sRes.data || []) as Fila[]
  const solo = services.filter(s => s.tipo !== 'ensayo')
  const calculado = proximoServicio(services as any[], p.ahora) as Fila | null
  const pedido = p.servicio ? solo.find(s => s.id === p.servicio) : null
  const proximo = pedido || calculado
  const idx = proximo ? solo.findIndex(s => s.id === proximo.id) : -1
  const segundo = idx >= 0 ? solo[idx + 1] : undefined
  const idsVentana = services.filter(s => s.tipo !== 'ensayo' && s.fecha >= p.desde && s.fecha <= p.hasta).map(s => s.id as string)

  const [bP, slP, iP, blP, iS, slS, bS, bV, iV] = await Promise.all([
    proximo ? db.from('banda_assignments').select(COLUMNAS_INICIO.banda).eq('service_id', proximo.id) : vacio,
    proximo ? db.from('service_position_slots').select(COLUMNAS_INICIO.slots).eq('service_id', proximo.id) : vacio,
    proximo ? servicio.from('invitations').select(COLUMNAS_INICIO.invitaciones).eq('service_id', proximo.id) : vacio,
    proximo ? db.from('service_blocks').select(COLUMNAS_INICIO.bloques).eq('service_id', proximo.id).order('orden') : vacio,
    segundo ? servicio.from('invitations').select(COLUMNAS_INICIO.invitaciones).eq('service_id', segundo.id) : vacio,
    segundo ? db.from('service_position_slots').select(COLUMNAS_INICIO.slots).eq('service_id', segundo.id) : vacio,
    segundo ? db.from('banda_assignments').select(COLUMNAS_INICIO.bandaResumen).eq('service_id', segundo.id) : vacio,
    idsVentana.length ? db.from('banda_assignments').select(COLUMNAS_INICIO.ventanaBanda).in('service_id', idsVentana) : vacio,
    idsVentana.length ? servicio.from('invitations').select(COLUMNAS_INICIO.ventanaInvitaciones).in('service_id', idsVentana) : vacio,
  ])
  const bloques = (blP.data || []) as Fila[]
  const idsCanciones = Array.from(new Set(bloques.filter(b => b.tipo === 'cancion' && b.song_id).map(b => b.song_id as string)))
  const secRes = idsCanciones.length ? await db.from('song_sections').select('song_id').in('song_id', idsCanciones) : await vacio
  return {
    members: mRes.data || [], teams: tRes.data || [], teamPositions: tpRes.data || [], teamMembers: tmRes.data || [], teamMemberPositions: tmpRes.data || [], services,
    bloqueos: (dbRes.data || []) as Fila[],
    roles: rolesRes.error ? null : ((rolesRes.data || []) as Fila[]),
    proximo: proximo ? { servicioId: proximo.id, banda: (bP.data || []) as Fila[], slots: (slP.data || []) as Fila[], invitaciones: (iP.data || []) as Fila[], bloques } : null,
    segundo: segundo ? { servicioId: segundo.id, invitaciones: (iS.data || []) as Fila[], slots: (slS.data || []) as Fila[], banda: (bS.data || []) as Fila[] } : null,
    conAcordes: Array.from(new Set(((secRes.data || []) as Fila[]).map(r => r.song_id as string))),
    ventana: { banda: (bV.data || []) as Fila[], invitaciones: (iV.data || []) as Fila[] },
  }
}
