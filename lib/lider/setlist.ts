// El setlist de un servicio para el LÍDER de Alabanza en teléfono (/api/lider/setlist): ver el orden, y agregar, quitar, cambiar y ordenar las CANCIONES. Los demás bloques se ven y no se tocan.
// Dos personas a la vez: cada cambio dice lo que la persona estaba viendo («antes» o «base») y la escritura lleva esa condición, así que si otra persona cambió lo mismo no se guarda nada (409) y nadie pisa a nadie.
// No avisa a nadie. Escribe SOLO service_blocks, y solo las columnas orden, titulo, song_id, tono, lead_id y notas. La autorización la hace la ruta.
import type { SupabaseClient } from '@supabase/supabase-js'
import { esTonoValido } from '@/lib/tonos'
import { convocatoriaCerrada } from '@/lib/convocatoriaCerrada'
import { ERRORES_SETLIST as E } from '@/lib/textos/setlistLider'

export interface CtxSetlist { admin: SupabaseClient; servicio: { id: string; fecha: string }; organizationId: string; esAdmin: boolean }
export type RespuestaSetlist = { status: number; body: Record<string, unknown> }
interface Fila { id: string; orden: number; tipo: string; titulo: string | null; song_id: string | null; tono: string | null; lead_id: string | null; notas: string | null; duracion_min: number | null }
export interface CancionDelSetlist { id: string; nombre: string; artista: string | null; tono_original: string | null; duracion_min: number | null }
export interface BloqueDelSetlist extends Omit<Fila, 'orden'> { orden: number; song: CancionDelSetlist | null }
export interface VistaSetlist { cerrado: boolean; bloques: BloqueDelSetlist[]; canciones: CancionDelSetlist[]; personas: { id: string; nombre: string }[]; dirigen: { id: string; nombre: string }[] }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const esId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const COLUMNAS = 'id, orden, tipo, titulo, song_id, tono, lead_id, notas, duracion_min', COLUMNAS_CANCION = 'id, nombre, artista, tono_original, duracion_min'
export const MAX_NOTA = 2000, DURACION_NUEVA = 300      // la misma duración con que nace un elemento en la pantalla del administrador
const no = (status: number, error: string): RespuestaSetlist => ({ status, body: { error } })
const malo = () => no(400, E.pedido), falla = () => no(500, E.noSePudoGuardar), conflicto = (): RespuestaSetlist => ({ status: 409, body: { error: E.cambioMientras, conflicto: true } })
const bien = (extra: Record<string, unknown> = {}): RespuestaSetlist => ({ status: 200, body: { ok: true, ...extra } })
const ordenar = (f: Fila[]) => [...f].sort((a, b) => a.orden - b.orden || (a.id < b.id ? -1 : 1))
const nombreDe = (m: { nombre: string; apellido?: string | null }) => [m.nombre, m.apellido].filter(Boolean).join(' ')

/** Los cerrados son los servicios pasados; el administrador sigue pudiendo cambiarlos, como hoy. */
export const estaCerrado = (c: CtxSetlist) => !c.esAdmin && convocatoriaCerrada(c.servicio.fecha)

async function filasDe(c: CtxSetlist): Promise<Fila[] | null> {
  const r = await c.admin.from('service_blocks').select(COLUMNAS).eq('service_id', c.servicio.id).order('orden')
  return r.error ? null : ordenar((r.data || []) as unknown as Fila[])
}

/** Las personas asignadas en ESTE servicio en posiciones de los equipos activos con biblioteca (Alabanza), sin quienes declinaron esa convocatoria. null si no se pudo leer. */
export async function personasDeAlabanza(c: CtxSetlist): Promise<string[] | null> {
  const t = await c.admin.from('teams').select('id').eq('organization_id', c.organizationId).eq('library_access', true).is('archived_at', null)
  if (t.error) return null
  const equipos = (t.data || []).map((x: { id: string }) => x.id); if (!equipos.length) return []
  const [p, a, i] = await Promise.all([c.admin.from('team_positions').select('id').in('team_id', equipos), c.admin.from('banda_assignments').select('member_id, team_position_id').eq('service_id', c.servicio.id), c.admin.from('invitations').select('member_id').eq('service_id', c.servicio.id).eq('status', 'declinado').in('team_id', equipos)])
  if (p.error || a.error || i.error) return null
  const declinaron = new Set((i.data || []).map((x: { member_id: string }) => x.member_id))
  const suyas = new Set((p.data || []).map((x: { id: string }) => x.id))
  return Array.from(new Set((a.data || []).filter((x: { member_id: string | null; team_position_id: string | null }) => x.member_id && x.team_position_id && suyas.has(x.team_position_id) && !declinaron.has(x.member_id)).map((x: { member_id: string | null }) => x.member_id as string)))
}

export async function verSetlist(c: CtxSetlist): Promise<RespuestaSetlist> {
  const [filas, ids, s] = await Promise.all([filasDe(c), personasDeAlabanza(c), c.admin.from('songs').select(`${COLUMNAS_CANCION}, publicada, archived_at`).eq('organization_id', c.organizationId).order('nombre')])
  if (!filas || !ids || s.error) return falla()
  const lideres = Array.from(new Set(filas.map(f => f.lead_id).filter((x): x is string => !!x))), todos = Array.from(new Set([...ids, ...lideres]))
  const m = todos.length ? await c.admin.from('members').select('id, nombre, apellido').in('id', todos).eq('organization_id', c.organizationId) : { data: [], error: null }
  if (m.error) return falla()
  const gente = ((m.data || []) as { id: string; nombre: string; apellido: string | null }[]).map(x => ({ id: x.id, nombre: nombreDe(x) })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const todas = (s.data || []) as unknown as (CancionDelSetlist & { publicada?: boolean | null; archived_at?: string | null })[], limpia = (x: CancionDelSetlist): CancionDelSetlist => ({ id: x.id, nombre: x.nombre, artista: x.artista ?? null, tono_original: x.tono_original ?? null, duracion_min: x.duracion_min ?? null })
  const cancion = (id: string | null) => { const x = id ? todas.find(y => y.id === id) : null; return x ? limpia(x) : null }
  const vista: VistaSetlist = {
    cerrado: estaCerrado(c),
    bloques: filas.map(f => ({ id: f.id, orden: f.orden, tipo: f.tipo, titulo: f.titulo, song_id: f.song_id, tono: f.tono, lead_id: f.lead_id, notas: f.notas, duracion_min: f.duracion_min, song: cancion(f.song_id) })),
    canciones: todas.filter(x => !x.archived_at && x.publicada !== false).map(limpia),
    personas: gente.filter(x => ids.includes(x.id)), dirigen: gente.filter(x => lideres.includes(x.id)),
  }
  return { status: 200, body: vista as unknown as Record<string, unknown> }
}

interface Datos { cancion: string | null; tono: string | null; lidera: string | null; nota: string | null }
const LLAVES = ['cancion', 'tono', 'lidera', 'nota'] as const
const COLUMNA = { cancion: 'song_id', tono: 'tono', lidera: 'lead_id', nota: 'notas' } as const
function leerDatos(v: unknown, estricto: boolean): Datos | null {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !(LLAVES as readonly string[]).includes(k))) return null
  const d = v as Record<string, unknown>, o = (x: unknown) => (x === undefined ? null : x)
  const cancion = o(d.cancion), tono = o(d.tono), lidera = o(d.lidera), nota = o(d.nota)
  if ((cancion !== null && !esId(cancion)) || (lidera !== null && !esId(lidera)) || (tono !== null && typeof tono !== 'string') || (nota !== null && typeof nota !== 'string')) return null
  if (!estricto) return { cancion, tono, lidera, nota } as Datos
  if ((tono && !esTonoValido(tono)) || (typeof nota === 'string' && nota.length > MAX_NOTA)) return null
  return { cancion, tono: tono || null, lidera, nota: typeof nota === 'string' && nota.trim() ? nota : null } as Datos
}

/** La canción se puede poner (de la organización, publicada y sin archivar) y quien dirige es de Alabanza en este servicio. Lo que ya estaba y no se cambia no se vuelve a exigir: así no se borra a quien puso el administrador. */
async function comprobar(c: CtxSetlist, d: Datos, antes: Datos | null): Promise<{ titulo: string | null } | RespuestaSetlist> {
  let titulo: string | null = null
  if (d.cancion && d.cancion !== antes?.cancion) {
    const s = await c.admin.from('songs').select('id, nombre, publicada, archived_at').eq('id', d.cancion).eq('organization_id', c.organizationId).maybeSingle()
    if (s.error) return falla()
    const x = s.data as { nombre: string; publicada?: boolean | null; archived_at?: string | null } | null
    if (!x || x.archived_at || x.publicada === false) return no(409, E.cancionNoSirve)
    titulo = x.nombre
  }
  if (d.lidera && d.lidera !== antes?.lidera) {
    const ids = await personasDeAlabanza(c); if (!ids) return falla()
    if (!ids.includes(d.lidera)) return no(409, E.personaNoSirve)
  }
  return { titulo }
}

/** El bloque «Canciones» que dejan las plantillas (el primero): la primera canción lo reemplaza y ocupa su lugar, igual que en la pantalla del administrador. Es el único bloque que el líder puede reemplazar. */
export const bloqueCanciones = <T extends { tipo: string; titulo: string | null }>(filas: T[]): T | undefined => filas.find(f => f.tipo === 'bloque' && f.titulo === 'Canciones')

/** El mismo pedido otra vez (un reintento o dos toques). La nota solo cuenta si se escribió una: sin nota, el bloque reemplazado conserva la suya. */
const yaGuardada = (f: Fila, d: Datos) => LLAVES.every(k => (k === 'nota' && !d.nota) || (f[COLUMNA[k]] ?? null) === d[k])

/** `bloque` es el id de la canción nueva; si el orden tiene el bloque «Canciones», es el id de ese bloque (la fila se convierte, como hace el administrador: conserva su lugar y su duración). */
async function agregar(c: CtxSetlist, b: Record<string, unknown>): Promise<RespuestaSetlist> {
  const d = leerDatos(b.datos, true); if (!d || !d.cancion || !esId(b.bloque)) return malo()
  const v = await comprobar(c, d, null); if ('status' in v) return v
  const filas = await filasDe(c); if (!filas) return falla()
  const marca = bloqueCanciones(filas)
  if (marca) {
    if (marca.id !== b.bloque) return filas.some(f => f.id === b.bloque && yaGuardada(f, d)) ? bien({ id: b.bloque }) : conflicto()      // un reintento de algo ya guardado, o un orden que ya no es el que se veía
    const w = await c.admin.from('service_blocks').update({ tipo: 'cancion', titulo: v.titulo, song_id: d.cancion, tono: d.tono, lead_id: d.lidera, ...(d.nota ? { notas: d.nota } : {}) }).eq('id', marca.id).eq('service_id', c.servicio.id).eq('tipo', 'bloque').eq('titulo', 'Canciones').select('id')
    return w.error ? falla() : (w.data || []).length ? bien({ id: b.bloque }) : conflicto()
  }
  const orden = filas.reduce((n, f) => Math.max(n, f.orden), 0) + 1
  const w = await c.admin.from('service_blocks').insert({ id: b.bloque, service_id: c.servicio.id, orden, tipo: 'cancion', titulo: v.titulo, duracion_min: DURACION_NUEVA, song_id: d.cancion, tono: d.tono, lead_id: d.lidera, notas: d.nota })
  if (w.error) {      // un reintento: vale si el que quedó es de este servicio
    const ya = (w.error as { code?: string }).code === '23505' ? (await filasDe(c))?.find(f => f.id === b.bloque) : undefined
    if (!ya) return falla()
    return yaGuardada(ya, d) ? bien({ id: b.bloque }) : conflicto()      // quedó guardada con otros datos: que se vea lo que hay
  }
  return bien({ id: b.bloque })
}

/** Aplica «la fila sigue como la persona la veía» a una escritura: columna por columna, con nulos. */
function comoEstaba<Q extends { eq: (c: string, v: string) => Q; is: (c: string, v: null) => Q }>(q: Q, antes: Datos): Q {
  return LLAVES.reduce((x, k) => { const v = antes[k]; return v === null ? x.is(COLUMNA[k], null) : x.eq(COLUMNA[k], v) }, q)
}
async function cancionDe(c: CtxSetlist, id: unknown): Promise<Fila | null | RespuestaSetlist> {
  if (!esId(id)) return malo()
  const r = await c.admin.from('service_blocks').select(COLUMNAS).eq('id', id).eq('service_id', c.servicio.id).maybeSingle()
  if (r.error) return falla()
  const f = r.data as unknown as Fila | null
  return f && f.tipo !== 'cancion' ? no(403, E.soloCanciones) : f
}

async function editar(c: CtxSetlist, b: Record<string, unknown>): Promise<RespuestaSetlist> {
  const d = leerDatos(b.datos, true), antes = leerDatos(b.antes, false); if (!d || !antes) return malo()
  const f = await cancionDe(c, b.bloque); if (f && 'status' in f) return f
  if (!f) return conflicto()
  if (antes.cancion && !d.cancion) return malo()      // una canción se quita del orden, no se deja vacía
  const v = await comprobar(c, d, antes); if ('status' in v) return v
  const cambios: Record<string, unknown> = { ...(d.cancion !== antes.cancion ? { song_id: d.cancion, titulo: v.titulo } : {}), ...(d.tono !== antes.tono ? { tono: d.tono } : {}), ...(d.lidera !== antes.lidera ? { lead_id: d.lidera } : {}), ...(d.nota !== antes.nota ? { notas: d.nota } : {}) }
  if (!Object.keys(cambios).length) return bien()
  const w = await comoEstaba(c.admin.from('service_blocks').update(cambios).eq('id', f.id).eq('service_id', c.servicio.id).eq('tipo', 'cancion') as any, antes).select('id')
  return w.error ? falla() : (w.data || []).length ? bien() : conflicto()
}

async function quitar(c: CtxSetlist, b: Record<string, unknown>): Promise<RespuestaSetlist> {
  const antes = leerDatos(b.antes, false); if (!antes) return malo()
  const f = await cancionDe(c, b.bloque); if (f && 'status' in f) return f
  if (!f) return bien()      // ya no está: es lo que se pedía
  const w = await comoEstaba(c.admin.from('service_blocks').delete().eq('id', f.id).eq('service_id', c.servicio.id).eq('tipo', 'cancion') as any, antes).select('id')
  return w.error ? falla() : (w.data || []).length ? bien() : conflicto()
}

const mismos = (a: string[], b: string[]) => a.length === b.length && new Set(a).size === a.length && a.every(x => b.includes(x))
/** `base` = el orden que la persona veía; `ids` = el que quiere. Cada fila se mueve solo si sigue donde estaba; si una ya no, se deshacen las que se movieron. */
async function reordenar(c: CtxSetlist, b: Record<string, unknown>): Promise<RespuestaSetlist> {
  const ids = b.ids, base = b.base
  if (!Array.isArray(ids) || !Array.isArray(base) || !ids.length || ids.length > 200 || !ids.every(esId) || !base.every(esId) || !mismos(ids, base)) return malo()
  const filas = await filasDe(c); if (!filas) return falla()
  const de = new Map(filas.map(f => [f.id, f] as [string, Fila]))
  if (!mismos(base, filas.map(f => f.id)) || base.some((x, i) => i > 0 && de.get(base[i - 1])!.orden > de.get(x)!.orden)) return conflicto()
  if (!c.esAdmin) { const fijos = (l: string[]) => l.filter(x => de.get(x)!.tipo !== 'cancion').join(); if (fijos(ids) !== fijos(base)) return no(403, E.soloCanciones) }
  const mover = ids.map((id, i) => ({ id, de: de.get(id)!.orden, a: i + 1 })).filter(x => x.de !== x.a)
  if (ids.join() === base.join() || !mover.length) return bien()
  const escribir = (x: { id: string }, desde: number, hasta: number) => c.admin.from('service_blocks').update({ orden: hasta }).eq('id', x.id).eq('service_id', c.servicio.id).eq('orden', desde).select('id')
  const r = await Promise.all(mover.map(async x => { try { const w = await escribir(x, x.de, x.a); return w.error ? 'error' : (w.data || []).length ? 'ok' : 'cambio' } catch { return 'error' } }))
  if (r.every(x => x === 'ok')) return bien()
  // Los «error» también se intentan devolver: puede que la base sí los haya movido y se perdiera la respuesta. La condición (sigue donde la dejé) impide pisar a otra persona.
  await Promise.all(mover.map(async (x, i) => { if (r[i] !== 'cambio') try { await escribir(x, x.a, x.de) } catch { /* la próxima lectura muestra lo que quedó */ } }))
  return r.includes('cambio') ? conflicto() : falla()
}

export const ACCIONES_SETLIST = { agregar: { campos: ['bloque', 'datos'], hacer: agregar }, editar: { campos: ['bloque', 'datos', 'antes'], hacer: editar }, quitar: { campos: ['bloque', 'antes'], hacer: quitar }, ordenar: { campos: ['ids', 'base'], hacer: reordenar } } as const
export type AccionSetlist = keyof typeof ACCIONES_SETLIST

export async function cambiarSetlist(c: CtxSetlist, accion: AccionSetlist, b: Record<string, unknown>): Promise<RespuestaSetlist> {
  const x = ACCIONES_SETLIST[accion]
  if (Object.keys(b).some(k => !(x.campos as readonly string[]).includes(k))) return malo()
  if (estaCerrado(c)) return { status: 409, body: { error: E.servicioPasado, cerrado: true } }
  return x.hacer(c, b)
}
