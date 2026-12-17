// Quitar la suscripción de avisos de ESTE dispositivo (al cerrar sesión o al detectar que el permiso se revocó): se borra en el servidor (solo la fila de este dispositivo de la persona con sesión) y se desuscribe
// el navegador. Aunque el servidor no responda (sin conexión al cerrar sesión), el navegador igual se desuscribe: el próximo aviso a ese endpoint recibe 404/410 y el servidor lo limpia solo. Sin pantalla.
import { portalFetch } from '@/lib/portal/portalFetch'

export interface SuscripcionLocal { endpoint: string; unsubscribe(): Promise<boolean> }
export interface DependenciasLimpieza {
  suscripcion(): Promise<SuscripcionLocal | null>
  /** Borra en el servidor la suscripción con ese endpoint; true si quedó borrada. */
  quitarEnServidor(endpoint: string): Promise<boolean>
}
export type ResultadoLimpieza = 'quitada' | 'sin-suscripcion' | 'solo-en-este-dispositivo'

export async function quitarDeEsteDispositivo(d: DependenciasLimpieza): Promise<ResultadoLimpieza> {
  let sub: SuscripcionLocal | null = null
  try { sub = await d.suscripcion() } catch { return 'sin-suscripcion' }
  if (!sub) return 'sin-suscripcion'
  let enServidor = false
  try { enServidor = await d.quitarEnServidor(sub.endpoint) } catch { enServidor = false }
  await sub.unsubscribe().catch(() => {})
  return enServidor ? 'quitada' : 'solo-en-este-dispositivo'
}

/** Con el navegador y el servidor reales. Nunca lanza. */
export function quitarSuscripcionDeEsteDispositivo(token: string | null): Promise<ResultadoLimpieza> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return Promise.resolve('sin-suscripcion')
  return quitarDeEsteDispositivo({
    // getRegistration (no `ready`): si este dispositivo nunca registró el service worker (escritorio, por ejemplo) responde al instante en vez de esperar para siempre.
    suscripcion: async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null,
    quitarEnServidor: async endpoint => (await portalFetch(token, '/api/portal/push', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint }) })).ok,
  }).catch(() => 'sin-suscripcion' as const)
}

/** Espera como máximo `ms`: cerrar sesión no se queda esperando si el servidor no responde. */
export const conLimite = <T,>(p: Promise<T>, ms: number): Promise<T | 'tiempo'> => Promise.race([p, new Promise<'tiempo'>(r => setTimeout(() => r('tiempo'), ms))])

/** Para los «Cerrar sesión» de /home y /admin (sesión de Google): quita la suscripción de este dispositivo ANTES de cerrar la sesión, con tope de 4 s; nunca lanza ni frena el cierre. */
export const limpiarAvisosAntesDeSalir = (): Promise<unknown> => conLimite(quitarSuscripcionDeEsteDispositivo(null), 4000)
