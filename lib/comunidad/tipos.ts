// Lo que viaja a «Comunidad». Los cumpleaños: solo día y mes (nunca el año ni la edad).
export const MAX_SALUDO = 280
export const SALUDOS_RAPIDOS = ['¡Feliz cumpleaños!', 'Bendiciones']
export interface Saludo { id: string; autor: string; foto: string | null; texto: string; mio: boolean; puedeBorrar: boolean }
export interface CumpleHoy { id: string; nombre: string; foto: string | null; soyYo: boolean; saludos: Saludo[]; gracias: Saludo | null }
export interface CumpleProximo { id: string; nombre: string; dia: number; mes: number; enDias: number }
export interface Comunidad { disponible: true; hoy: CumpleHoy[]; proximos: CumpleProximo[] }
