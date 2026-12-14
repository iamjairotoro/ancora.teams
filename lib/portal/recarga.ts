// Qué pestaña queda tras cargar los datos del portal. La CARGA INICIAL puede mover la pestaña (si la agenda no cargó se cae a Inicio, salvo en Servicios; sin acceso a la biblioteca una pestaña «Canciones» restaurada de la sesión cae a Inicio).
// La RECARGA al volver a la app (visibilitychange / focus) no saca a la persona de su pantalla cuando FALLA o tarda: con mala señal es lo normal, y una respuesta tardía o caída no debe cambiarle la pestaña.
// Excepción a propósito: si la recarga RESPONDE bien y dice que ya no hay acceso a la biblioteca, la pestaña «Canciones» deja de existir (el menú pierde ese ítem), así que se va a Inicio igual que en la carga inicial. Función pura (con prueba).
export type MotivoCarga = 'agenda' | 'sin-biblioteca'

export function pestanaTrasCarga(actual: string, motivo: MotivoCarga, esRecarga: boolean): string {
  if (motivo === 'sin-biblioteca') return actual === 'canciones' ? 'home' : actual      // respuesta válida: la pestaña ya no existe, también en la recarga
  if (esRecarga) return actual                                                           // la agenda no cargó al volver: se queda donde está
  return actual === 'servicios' ? actual : 'home'
}

/** Ventana en la que un segundo aviso de «volví a la app» (el `focus` que llega pegado al `visibilitychange`) NO lanza otra recarga completa. */
export const VENTANA_VOLVER_MS = 5000

/** ¿Hay que recargar al volver a la app? No si ya hay una recarga en curso ni si la última arrancó hace menos de la ventana: al volver, el navegador dispara `visibilitychange` Y `focus`
 *  casi a la vez, y cada uno lanzaba una recarga completa (6-7 peticiones). Pasada la ventana, volver otra vez recarga como siempre. Función pura (con prueba). */
export function debeRecargarAlVolver(ahora: number, ultimoInicio: number | null, enCurso: boolean, ventanaMs: number = VENTANA_VOLVER_MS): boolean {
  if (enCurso) return false
  return ultimoInicio === null || ahora - ultimoInicio >= ventanaMs
}
