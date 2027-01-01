// Cambio de posición DENTRO del mismo equipo de alguien que ya confirmó: sigue confirmado y solo se le cuenta (etiqueta, punto en «Servicios» y una notificación).
export const POSICION_ACTUALIZADA = 'Posición actualizada'
export const POSICION_ACTUALIZADA_MENU = 'hay una posición actualizada'
export const TITULO_CAMBIO_POSICION = 'Cambió tu posición'

/** «Ahora sirves en Sonido y Luces el domingo 3 de enero.» */
export function textoCambioPosicion(posiciones: readonly string[], fechaLarga: string): string {
  const u = Array.from(new Set(posiciones)), lista = u.length < 2 ? (u[0] ?? '') : `${u.slice(0, -1).join(', ')} y ${u[u.length - 1]}`
  return `Ahora sirves en ${lista} el ${fechaLarga}.`
}
