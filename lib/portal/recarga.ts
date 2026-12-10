// Qué pestaña queda tras cargar los datos del portal. La CARGA INICIAL puede mover la pestaña (si la agenda no cargó se cae a Inicio, salvo en Servicios; sin acceso a la biblioteca una pestaña «Canciones» restaurada de la sesión cae a Inicio).
// La RECARGA al volver a la app (visibilitychange / focus) no saca a la persona de su pantalla cuando FALLA o tarda: con mala señal es lo normal, y una respuesta tardía o caída no debe cambiarle la pestaña.
// Excepción a propósito: si la recarga RESPONDE bien y dice que ya no hay acceso a la biblioteca, la pestaña «Canciones» deja de existir (el menú pierde ese ítem), así que se va a Inicio igual que en la carga inicial. Función pura (con prueba).
export type MotivoCarga = 'agenda' | 'sin-biblioteca'

export function pestanaTrasCarga(actual: string, motivo: MotivoCarga, esRecarga: boolean): string {
  if (motivo === 'sin-biblioteca') return actual === 'canciones' ? 'home' : actual      // respuesta válida: la pestaña ya no existe, también en la recarga
  if (esRecarga) return actual                                                           // la agenda no cargó al volver: se queda donde está
  return actual === 'servicios' ? actual : 'home'
}
