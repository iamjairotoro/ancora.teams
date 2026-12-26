export type Instrument =
  | 'Guitarra Acustica' | 'Guitarra Electrica' | 'Piano'
  | 'MD (Direccion Musical en vivo)' | 'Bajo' | 'Bateria'
  | 'Voz' | 'Sonido' | 'Montaje' | 'Perc menores'

export type Genero = 'femenino' | 'masculino' | 'otro'
export type EstadoCivil = 'soltero' | 'casado' | 'otro'

export interface Member {
  /** «¿Cómo te dicen?» (SQL 071). */
  apodo?: string | null
  id: string
  nombre: string
  apellido: string
  email: string
  telefono?: string
  instrumentos: Instrument[]
  avatar_url?: string
  fecha_nacimiento?: string
  direccion?: string
  genero?: Genero
  estado_civil?: EstadoCivil
  fecha_aniversario?: string
  last_seen?: string
  instalado_pwa_at?: string
  created_at: string
  chart_prefs?: ChartPrefs | null
}

// preferencia de lectura de la canción, por persona — se aplica a todas
// (docs/PENDIENTES-code.md, punto 8). `view`/`notation`/`twoColumns` son
// del modo acordes, abandonado — quedan sin usar, no se borran por si
// se retoma. `textScale`/`stageMode` se reusan para la hoja de solo letra.
export type ChartPrefs = {
  view?: 'both' | 'chords' | 'lyrics'
  textScale?: number
  notation?: 'american' | 'latin' | 'number' | 'roman'
  twoColumns?: boolean
  stageMode?: boolean
  fontFamily?: string
  lineHeightWide?: boolean
}

export type ToolType = 'setlist' | 'checklist' | 'schedule' | 'notes' | 'file_upload'

export interface TeamTool {
  id: string
  team_id: string
  tool_type: ToolType
  label?: string
  sort_order: number
  created_at: string
  /** Migración 060: la herramienta quitada se OCULTA (no se borra): sus datos siguen y reaparecen al volver a añadirla. null o ausente = visible. */
  hidden_at?: string | null
}

export interface ServiceScheduleItem {
  id: string
  service_id: string
  team_id: string
  team_tool_id: string
  hora?: string
  texto: string
  sort_order: number
}

export interface ServiceNote {
  id: string
  service_id: string
  team_id: string
  team_tool_id: string
  texto: string
  updated_at: string
}

export interface Team {
  id: string
  organization_id: string
  name: string
  description?: string
  sort_order: number
  archived_at?: string
  tool_type?: ToolType
  // punto 43: clave de la paleta (TeamColorKey de lib/teamColors.ts), nunca el hex
  color?: string | null
  // punto 59: el equipo accede a la biblioteca de canciones y a sus recursos (solo owner/admin lo cambian, por servidor)
  library_access?: boolean
  created_at: string
}

// punto 25 — plantillas por herramienta (Cronograma/Checklist/Orden).
// Reemplaza a ChecklistTemplate/ChecklistTemplateItem de abajo (que
// quedan sin uso, ver migrations/026-checklist-templates-backfill.sql) —
// no se borran los tipos viejos para no romper nada que aún los importe.
export type ToolTemplateTool = 'schedule'|'checklist'|'order'
export type ToolTemplateScheduleItem = { texto: string; offset_min?: number; hora_literal?: string }
export type ToolTemplateChecklistItem = { texto: string }
export type ToolTemplateOrderItem =
  | { tipo: 'bloque'; titulo: string; duracion_min?: number }
  | { tipo: 'cancion_marker' }

export interface ToolTemplate {
  id: string
  organization_id: string
  team_id?: string | null
  tool: ToolTemplateTool
  name: string
  content: ToolTemplateScheduleItem[] | ToolTemplateChecklistItem[] | ToolTemplateOrderItem[]
  default_for_kind?: 'service'|'rehearsal'|'other'
  archived_at?: string
  created_by?: string
  created_at: string
}

export interface ServiceAppliedTemplate {
  id: string
  service_id: string
  tool: ToolTemplateTool
  team_tool_id?: string | null
  template_id?: string | null
  applied_at: string
}

export interface ChecklistTemplate {
  id: string
  organization_id: string
  team_id: string
  name: string
  sort_order: number
  archived_at?: string
  created_at: string
}

export interface ChecklistTemplateItem {
  id: string
  template_id: string
  texto: string
  sort_order: number
}

export interface ServiceChecklist {
  id: string
  service_id: string
  team_id: string
  team_tool_id: string
  template_id?: string
  created_at: string
}

export interface ServiceChecklistItem {
  id: string
  service_checklist_id: string
  texto: string
  checked: boolean
  sort_order: number
  assigned_member_id?: string
}

export interface TeamSection {
  id: string
  organization_id: string
  team_id: string
  name: string
  sort_order: number
  archived_at?: string
  created_at: string
}

export interface TeamPosition {
  id: string
  organization_id: string
  team_id: string
  section_id?: string
  name: string
  code: string
  default_slots: number
  sort_order: number
  archived_at?: string
  created_at: string
}

export type Availability = 'unrestricted' | 'monthly_max_1' | 'monthly_max_2' | 'on_request'

export interface TeamMember {
  id: string
  member_id: string
  team_id: string
  organization_id: string
  is_leader: boolean
  availability: Availability
  created_at: string
  member?: Member
}

export interface Song {
  id: string
  nombre: string
  artista: string
  tono_original?: string
  bpm?: number
  compas?: string
  link_spotify?: string
  link_letras?: string
  link_recursos?: string
  // spotify_url y apple_music_url: columnas heredadas. Ya no se editan ni se muestran (punto 55, paso 6); los valores guardados se conservan.
  spotify_url?: string
  apple_music_url?: string
  caratula_url?: string
  tags?: string[]
  notas?: string
  duracion_min?: number
  created_at: string
  // Fase 17 — chart de Canciones (migrations/017-canciones.sql). Nombres en
  // español de arriba se mapean a las props en inglés de SongList/SongChart
  // dentro de components/canciones/CancionesPanel.tsx, no acá.
  original_title?: string
  ccli?: string
  copyright?: string
  default_arrangement?: { sectionId: string; label: string; repeat: number }[]
  // Migración 056: false = borrador (lo crea «Nueva canción» en el teléfono); no se ve a los músicos ni en los setlists hasta publicarse. Ausente o true = publicada.
  publicada?: boolean
  archived_at?: string
  // Fase 20 — cambio a "solo letra" (migrations/020-canciones-solo-letra.sql).
  // `artista` sigue siendo quién la toca/publica; `autor` es quién la
  // escribió — el PDF de Hillsong los separa (Joel Houston escribió,
  // Hillsong publica).
  autor?: string
  traductor?: string
  letra?: string
}

export interface Service {
  id: string
  fecha: string
  titulo: string
  hora_inicio?: string
  hora_fin?: string
  tipo?: 'servicio'|'ensayo'
  // punto 16 — kind reemplaza a tipo hacia adelante (un trigger de
  // migrations/024-service-kind.sql mantiene tipo sincronizado para el
  // portal del músico, que sigue leyendo tipo sin cambios). parent_service_id
  // solo tiene sentido cuando kind='rehearsal': el ensayo hereda canciones
  // y nómina de ese servicio.
  kind?: 'service'|'rehearsal'|'other'
  parent_service_id?: string|null
  lugar?: string
  direccion?: string
  maps_link?: string
  created_at: string
}

export interface SetlistItem {
  id: string
  service_id: string
  orden: number
  song_id?: string
  song?: Song
  tono?: string
  lead_id?: string
  lead?: Member
  link?: string
}

export interface BandaAssignment {
  id: string
  service_id: string
  // La posición va por id (migración 037a, punto 52). `posicion` (texto) solo existe en las filas heredadas, sin id.
  team_position_id?: string | null
  posicion?: string | null
  team_position?: { name: string; team_id: string } | null   // el join, si la consulta lo pidió
  slot_index: number
  member_id?: string
  member?: Member
}

export interface ServicePositionSlots {
  id: string
  service_id: string
  team_position_id: string
  slots_needed: number
}

export interface Invitation {
  id: string
  service_id: string
  member_id: string
  team_id?: string | null        // el equipo que convoca (punto 52); null en los ensayos
  member?: Member
  service?: Service
  status: 'pendiente'|'confirmado'|'declinado'
  comentario?: string
  sent_at?: string
  responded_at?: string
  confirmed_posiciones?: string[]        // heredado (texto): ya no se usa
  confirmed_position_ids?: string[]       // la foto de lo confirmado, por id (037a)
  needs_reassignment_confirm?: boolean
  // Punto 52 (037c): declinada porque la persona aceptó en OTRO equipo que se cruza (no cuenta como «No pudo»), y la convocatoria que la desplazó.
  declined_reason?: 'conflict' | null
  superseded_by?: string | null
  last_reminder_at?: string
  // Punto 61 (migración 035): resultado del último correo de convocatoria. NULL = nunca se intentó (o es anterior).
  email_status?: 'enviado'|'falló'|null
  email_error?: string|null
  email_attempted_at?: string|null
}

export interface ServiceBlock {
  id: string
  service_id: string
  orden: number
  tipo: 'cancion' | 'bloque'
  titulo?: string
  duracion_min?: number
  notas?: string
  song_id?: string
  song?: Song
  tono?: string
  lead_id?: string
  lead?: Member
}
