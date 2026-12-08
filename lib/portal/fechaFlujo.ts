// Lógica pura del flujo de fecha «Seleccionar equipo» / «Bloquear fecha» (teléfono, Home). Sin React ni red: la hoja la usa y los tests la ejercen.
// Sin React ni red: lo comparten la hoja del teléfono y la ruta del servidor (las reglas del motivo viven solo aquí).

export interface EquipoFecha { id: string; name: string; color: string | null }

/** Cómo está una fecha para la persona: libre, «sirve en» esos equipos, o bloqueada con motivo (`equipoIds` null = todos sus equipos). */
export type EstadoFecha = { tipo: 'libre' } | { tipo: 'sirve'; equipoIds: string[] } | { tipo: 'bloqueada'; motivo: string; equipoIds?: string[] | null }
export interface FilaFecha { blocked_date?: string | null; team_id?: string | null; reason?: string | null; serving_team_ids?: string[] | null; service?: { fecha?: string | null } | null }

/** El estado de UNA fecha a partir de las filas de /api/portal/bloqueos (las propias). Una fila con serving_team_ids es «sirve en»; si no, es un bloqueo (una fila sin equipo = todos). */
export function estadoDeFecha(filas: readonly FilaFecha[], fecha: string): EstadoFecha {
  const rows = filas.filter(f => (f.blocked_date || f.service?.fecha) === fecha)
  if (!rows.length) return { tipo: 'libre' }
  const sirve = rows.find(r => r.serving_team_ids)
  if (sirve) return { tipo: 'sirve', equipoIds: [...(sirve.serving_team_ids as string[])] }
  const todos = rows.some(r => r.team_id == null)
  return { tipo: 'bloqueada', motivo: rows.map(r => r.reason).find(Boolean) || '', equipoIds: todos ? null : Array.from(new Set(rows.map(r => r.team_id as string))) }
}

/** El enlace ?flujoFecha=1 enciende el flujo (guarda la marca en localStorage); ?flujoFecha=0 lo apaga. Otro valor o ausente: no toca nada. */
export const marcaPorEnlace = (busqueda: string): '1' | '0' | null => { const v = new URLSearchParams(busqueda).get('flujoFecha'); return v === '1' || v === '0' ? v : null }

/** Interruptor del flujo nuevo: apagado por defecto, para que una futura unión de dev a main no entregue un flujo a medias. */
export const CLAVE_FLUJO_FECHA = 'ancora.flujoFecha'
export const flujoFechaActivo = (leer: (k: string) => string | null): boolean => leer(CLAVE_FLUJO_FECHA) === '1'

/** ¿Se ofrece «Seleccionar equipo»? Solo con dos o más equipos activos; con uno o ninguno queda solo «Bloquear fecha». */
export const ofreceSeleccionar = (equipos: readonly EquipoFecha[]): boolean => equipos.length >= 2

/** ¿Se puede confirmar? Al menos un equipo y no todos (servir en todos es no bloquear nada: para eso se quita el bloqueo). */
export const puedeConfirmar = (total: number, marcados: number): boolean => marcados >= 1 && marcados < total

/** UNA sola fuente de las reglas del motivo: la ventana (teléfono), la ruta /api/portal/bloqueos y las pruebas usan estas funciones. Vale si, sin espacios ni caracteres de ancho cero, queda algo; y recortado no pasa de 500. */
const INVISIBLES = /[\s\u200b-\u200d\u2060\ufeff]/g
export const MOTIVO_MAX = 500
/** Desde cuántos caracteres se muestra el contador «n/500» (se acerca al máximo). */
export const MOTIVO_AVISO = 450
export const normalizarMotivo = (m: string): string => m.trim()
export const motivoValido = (m: string): boolean => m.replace(INVISIBLES, '').length > 0 && normalizarMotivo(m).length <= MOTIVO_MAX
/** El contador «n/500»: vacío mientras haya margen. */
export const contadorMotivo = (m: string): string => m.length >= MOTIVO_AVISO ? `${m.length}/${MOTIVO_MAX}` : ''
/** «Editar motivo»: ¿el texto cambió respecto del guardado? (comparados recortados). */
export const motivoCambio = (guardado: string, nuevo: string): boolean => normalizarMotivo(guardado) !== normalizarMotivo(nuevo)
/** ¿Se puede guardar? Motivo válido y, si se edita uno existente, distinto del guardado. */
export const puedeGuardarMotivo = (nuevo: string, guardado: string | null): boolean => motivoValido(nuevo) && (guardado === null || motivoCambio(guardado, nuevo))

/** «A», «A y B», «A, B y C». */
export const unirNombres = (n: readonly string[]): string => n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`

/** Los equipos elegidos, en el orden en que la persona los tiene. */
export const equiposElegidos = (equipos: readonly EquipoFecha[], ids: readonly string[]): EquipoFecha[] => equipos.filter(e => ids.includes(e.id))

/** «Ya estás en Alabanza ese día» (sin repetir, en orden); vacío si no hay conflicto. El aviso no impide guardar ni quita nada. */
export const avisoConflicto = (nombresAsignados: readonly string[]): string => {
  const u = Array.from(new Set(nombresAsignados.filter(Boolean)))
  return u.length ? `Ya estás en ${unirNombres(u)} ese día.` : ''
}

/** Lo que ve la persona cuando sirve en otros equipos. Si algún equipo en que sirve ya no está activo (archivado), texto neutro. */
export const textoSirves = (nombres: readonly string[]): string => nombres.length ? `Sirves en ${unirNombres(nombres)}` : 'Sirves en otro equipo'
/** Lo que ven los líderes de los demás equipos. */
export const textoSirveTercera = (nombres: readonly string[]): string => nombres.length ? `Sirve en ${unirNombres(nombres)}` : 'Sirve en otro equipo'
