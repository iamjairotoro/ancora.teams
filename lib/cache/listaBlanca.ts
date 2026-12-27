// LA LISTA BLANCA de lo que puede quedar guardado en el teléfono (lib/cache/guardado.ts). Un campo que no esté aquí NO se guarda: una columna nueva en la base o en una ruta no se cuela.
// Nunca van: correos, teléfonos, direcciones, chats, tokens, letras, acordes, motivos (bloqueo de fecha, declinación), comentarios ni notas.
// Forma: `true` = el valor tal cual (solo si no es un objeto); { … } = objeto (o lista de objetos) con esos campos; LISTA = lista de textos o números.
export const LISTA = 'lista' as const
/** Cumpleaños: se guarda solo día y mes, con el año en 0000 (las pantallas usan únicamente día y mes). El año nunca llega al teléfono. */
export const DIA_MES = 'dia-mes' as const
export type Forma = true | typeof LISTA | typeof DIA_MES | { [campo: string]: Forma }

const simple = (v: unknown) => v === null || ['string', 'number', 'boolean'].includes(typeof v)

export function recortar(valor: unknown, forma: Forma): any {
  if (forma === true) return simple(valor) ? valor : undefined
  if (forma === DIA_MES) { const m = typeof valor === 'string' ? /^\d{4}-(\d{2})-(\d{2})/.exec(valor) : null; return m ? `0000-${m[1]}-${m[2]}` : valor === null ? null : undefined }
  if (forma === LISTA) return Array.isArray(valor) ? valor.filter(simple) : simple(valor) ? valor : undefined
  if (valor === null) return null
  if (Array.isArray(valor)) return valor.map(v => typeof v === 'string' ? ('_texto' in forma ? v : undefined) : recortar(v, forma)).filter(v => v !== undefined)
  if (typeof valor !== 'object') return undefined
  const out: Record<string, unknown> = {}
  for (const [k, f] of Object.entries(forma)) {
    if (!(k in (valor as object))) continue
    const r = recortar((valor as Record<string, unknown>)[k], f)
    if (r !== undefined) out[k] = r
  }
  return out
}

const campos = (s: string): { [c: string]: Forma } => Object.fromEntries(s.split(' ').map(c => [c, true as const]))

const PERSONA = campos('id nombre apellido apodo avatar_url')
// Para las listas de personas: además, cumpleaños y desde cuándo tiene la app instalada (la pantalla cuenta «con la app»).
const PERSONA_DE_LISTA: Record<string, Forma> = { ...PERSONA, fecha_nacimiento: DIA_MES, instalado_pwa_at: true }
const EQUIPO = campos('id organization_id name sort_order archived_at color created_at')
const POSICION = campos('id organization_id team_id section_id name code default_slots sort_order archived_at created_at')
const SERVICIO = campos('id fecha titulo hora_inicio hora_fin tipo kind lugar organization_id parent_service_id')
const INVITACION = campos('id service_id member_id team_id status sent_at superseded_by needs_reassignment_confirm')
const BANDA = { ...campos('id service_id team_position_id slot_index member_id'), member: PERSONA, team_position: campos('name team_id') }
const CUPO = campos('id service_id team_position_id slots_needed')
const PROXIMO: Forma = {
  servicioId: true, banda: BANDA, slots: CUPO, invitaciones: INVITACION,
  bloques: { ...campos('id service_id orden tipo song_id'), song: campos('id nombre') },
  personas: { convocadas: true, confirmadas: true, pendientes: true, pendientesIds: LISTA },
}
const GRUPOS = campos('confirmados porResponder sinNotificar noVienen sinConfirmar')
const CANCION = campos('id nombre artista tono_original bpm compas duracion_min')
const EQUIPO_CORTO = campos('id name color')
const BANDA_PORTAL = { ...campos('member_id posicion teamId teamName teamColor seccion seccionOrden posOrden estado'), member: campos('nombre apellido avatar_url') }

const COMUNIDAD: Forma = { dia: true, hoy: campos('id nombre iniciales equipo color foto soyYo cuantos'), proximos: campos('id nombre dia mes enDias') }

export const FORMAS = {
  /** Quién es y qué roles tiene (sin correo). */
  sesion: campos('memberId isOrgAdmin isOrgOwner isAnyTeamLeader') as Forma,
  /** Inicio del administrador y del líder (/api/lider/inicio). */
  inicio: {
    members: PERSONA_DE_LISTA, teams: EQUIPO, teamPositions: POSICION, teamMembers: campos('id member_id team_id is_leader'),
    teamMemberPositions: campos('team_member_id team_position_id'), services: SERVICIO, bloqueos: campos('member_id team_id blocked_date'), roles: campos('person_id role'),
    proximo: PROXIMO, segundo: PROXIMO, conAcordes: LISTA, editaCanciones: true,
    ventana: { banda: campos('service_id team_position_id member_id'), invitaciones: campos('service_id member_id team_id status sent_at'), convocados: LISTA },
  } as Forma,
  /** Resumen de servicios (solo conteos y estados). */
  resumen: {
    id: true, fecha: true, titulo: true, horaInicio: true, horaFin: true, tipo: true, terminado: true,
    equipos: { ...campos('teamId nombre color asignados convocados confirmados rechazos sinResponder vacantes estado'), grupos: GRUPOS },
  } as Forma,
  /** Pantalla Servicios del líder. */
  liderServicios: { servicios: campos('id fecha titulo kind horas'), colorEquipo: true } as Forma,
  /** Pantalla Personas del líder: sin teléfono ni correo. */
  liderPersonas: {
    equipos: { ...campos('id nombre color tuEquipo'), catalogo: campos('id nombre'), personas: { ...campos('integrante nombre apellido esLider esYo'), posiciones: { ...campos('id nombre'), _texto: true } } },
  } as Forma,
  /** Administración: listas de Servicios, Personas y Canciones. */
  admin: {
    services: SERVICIO, members: PERSONA_DE_LISTA, songs: { ...CANCION, publicada: true, archived_at: true },
    teams: EQUIPO, sections: campos('id organization_id team_id name sort_order archived_at created_at'), positions: POSICION,
    teamMembers: campos('id member_id team_id is_leader'), teamMemberPositions: campos('team_member_id team_position_id'), tools: campos('id team_id tool_type label sort_order hidden_at'),
    roles: campos('person_id role'),
  } as Forma,
  /** «Comunidad» del Inicio, para que salga junto con lo demás. Sin los saludos: solo cuántos son. `dia`: solo sirve ese día. */
  comunidadInicio: COMUNIDAD,
  comunidadPortal: COMUNIDAD,
  /** Portal del músico. */
  portal: {
    member: { ...PERSONA, organization_id: true, instalado_pwa_at: true },
    services: {
      service: SERVICIO, team: EQUIPO_CORTO, reemplazadaPor: campos('id name'), cerrada: true, posiciones: LISTA, nominaSent: true,
      invitation: campos('id service_id team_id status sent_at needs_reassignment_confirm superseded_by'),
      banda: BANDA_PORTAL, vacantes: campos('teamId teamName teamColor posicion seccion seccionOrden posOrden'), herramientas: campos('id tipo nombre'),
      setlist: { ...campos('id service_id orden tipo titulo duracion_min tono song_id lead_es_yo'), lead: campos('nombre'), song: CANCION },
    },
    equipos: { ...campos('id nombre name color esLider lider'), posiciones: LISTA },
    administracion: campos('destino rol'),
    cumpleanos: campos('id nombre apellido avatar_url dia mes enDias'),
    libraryAccess: true, allServices: SERVICIO, songs: CANCION, favoritos: LISTA,
  } as Forma,
}
export type Recurso = keyof typeof FORMAS
