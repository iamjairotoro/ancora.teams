// A quién se puede convocar a un ensayo y quién viene marcado al abrirlo. PURO: sin datos ni servidor.
//   · Se puede convocar a cualquier persona de la organización (no depende del campo antiguo `members.instrumentos`).
//   · Vienen marcadas SOLO las personas asignadas, en el servicio del que depende el ensayo, a una posición de un equipo con acceso a la biblioteca de canciones (`teams.library_access`: así reconoce la app
//     a Alabanza en lib/auth/libraryAccess.ts; nunca por el nombre). No viene marcado quien declinó ahí, quien ya está convocado al ensayo ni quien no tiene correo.
//   · «Ya convocado» = su convocatoria al ensayo se envió (`sent_at`). Marcarlo a mano es pedir que se le envíe de nuevo.

export interface EquipoEnsayo { id: string; name: string; sort_order?: number | null; library_access?: boolean | null }
export interface IntegranteEnsayo { member_id: string; team_id: string }
export interface InvitacionEnsayo { member_id: string; team_id?: string | null; status: string; sent_at?: string | null }
export interface AsignacionEnsayo { member_id?: string | null; team_position?: { team_id?: string | null } | { team_id?: string | null }[] | null }
export interface GrupoEnsayo<M> { id: string | null; nombre: string | null; personas: M[] }

export const tieneCorreo = (m: { email?: string | null }): boolean => !!m.email && !!m.email.trim()

/** Por equipo, los de la biblioteca (Alabanza) primero y después en su orden; «sin equipo» (id null) al final. Cada persona, una sola vez: en el primero de sus equipos. Un equipo sin nadie no sale. */
export function gruposParaConvocar<M extends { id: string }>(members: M[], equipos: EquipoEnsayo[], integrantes: IntegranteEnsayo[]): GrupoEnsayo<M>[] {
  const orden = [...equipos].sort((a, b) => Number(b.library_access === true) - Number(a.library_access === true) || (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
  const de = new Map<string, Set<string>>()
  for (const t of integrantes) { const s = de.get(t.team_id); if (s) s.add(t.member_id); else de.set(t.team_id, new Set([t.member_id])) }
  const vistos = new Set<string>(), grupos: GrupoEnsayo<M>[] = []
  for (const e of orden) {
    const personas = members.filter(m => !vistos.has(m.id) && de.get(e.id)?.has(m.id))
    for (const m of personas) vistos.add(m.id)
    if (personas.length) grupos.push({ id: e.id, nombre: e.name, personas })
  }
  const resto = members.filter(m => !vistos.has(m.id))
  if (resto.length) grupos.push({ id: null, nombre: null, personas: resto })
  return grupos
}

/** Los ids de quienes ya recibieron la convocatoria a este ensayo. */
export const yaConvocados = (invitaciones: InvitacionEnsayo[]): Set<string> => new Set(invitaciones.filter(i => i.sent_at).map(i => i.member_id))

export function marcadosAlAbrir(a: { members: { id: string; email?: string | null }[]; equipos: EquipoEnsayo[]; bandaDelServicio: AsignacionEnsayo[]; invitacionesDelServicio: InvitacionEnsayo[]; invitacionesDelEnsayo: InvitacionEnsayo[] }): Set<string> {
  const biblioteca = new Set(a.equipos.filter(e => e.library_access === true).map(e => e.id))
  const equipoDe = (b: AsignacionEnsayo) => (Array.isArray(b.team_position) ? b.team_position[0] : b.team_position)?.team_id
  const asignados = new Set(a.bandaDelServicio.filter(b => b.member_id && biblioteca.has(equipoDe(b) as string)).map(b => b.member_id as string))
  // Cuenta la respuesta en Alabanza (o la de una convocatoria antigua, sin equipo): haber dicho que no en otro equipo no quita la marca.
  const suyas = (id: string) => a.invitacionesDelServicio.filter(i => i.member_id === id && (!i.team_id || biblioteca.has(i.team_id)))
  const declino = (id: string) => { const l = suyas(id); return l.length > 0 && l.every(i => i.status === 'declinado') }
  const convocados = yaConvocados(a.invitacionesDelEnsayo)
  return new Set(a.members.filter(m => asignados.has(m.id) && tieneCorreo(m) && !convocados.has(m.id) && !declino(m.id)).map(m => m.id))
}
