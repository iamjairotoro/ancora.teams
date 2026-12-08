// Lógica pura del flujo de fecha «Seleccionar equipo» / «Bloquear fecha» (teléfono, Home). Sin React ni red: la hoja la usa y los tests la ejercen.
// Paso 1: la hoja trabaja con datos simulados; nada de aquí escribe en la base.

export interface EquipoFecha { id: string; name: string; color: string | null }

/** Interruptor del flujo nuevo: apagado por defecto, para que una futura unión de dev a main no entregue un flujo a medias. */
export const CLAVE_FLUJO_FECHA = 'ancora.flujoFecha'
export const flujoFechaActivo = (leer: (k: string) => string | null): boolean => leer(CLAVE_FLUJO_FECHA) === '1'

/** ¿Se ofrece «Seleccionar equipo»? Solo con dos o más equipos activos; con uno o ninguno queda solo «Bloquear fecha». */
export const ofreceSeleccionar = (equipos: readonly EquipoFecha[]): boolean => equipos.length >= 2

/** ¿Se puede confirmar? Al menos un equipo y no todos (servir en todos es no bloquear nada: para eso se quita el bloqueo). */
export const puedeConfirmar = (total: number, marcados: number): boolean => marcados >= 1 && marcados < total

/** Un motivo vale si, sin espacios ni caracteres de ancho cero, queda algo; y no pasa de 500. */
const INVISIBLES = /[\s​-‍⁠﻿]/g
export const MOTIVO_MAX = 500
export const motivoValido = (m: string): boolean => { const n = m.replace(INVISIBLES, '').length; return n > 0 && m.trim().length <= MOTIVO_MAX }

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
