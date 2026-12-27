// Lo que viaja a «Comunidad». Los cumpleaños: solo día y mes (nunca el año ni la edad).
export const MAX_SALUDO = 280
export const SALUDOS_RAPIDOS = ['¡Feliz cumpleaños!', 'Bendiciones']
export interface Saludo { id: string; autor: string; texto: string; mio: boolean; puedeBorrar: boolean }
/** `nombre`: el apodo o el primer nombre. `equipo` y `color`: el primer equipo (en el orden de la iglesia) de quien cumple. */
export interface CumpleHoy { id: string; nombre: string; iniciales: string; equipo: string | null; color: string | null; foto: string | null; soyYo: boolean; saludos: Saludo[]; gracias: Saludo | null; cuantos?: number }
export interface CumpleProximo { id: string; nombre: string; dia: number; mes: number; enDias: number }
/** `guardado`: viene del teléfono (sin los saludos, solo `cuantos`) y todavía no llegó lo del servidor. */
export interface Comunidad { disponible: true; guardado?: boolean; hoy: CumpleHoy[]; proximos: CumpleProximo[] }
