// Activar los avisos en ESTE dispositivo, en el orden que exige iOS: lo primero es pedir el permiso (solo vale dentro del toque de la persona, así que no puede haber esperas antes), después suscribir al push
// y guardar la suscripción en el servidor. Solo devuelve 'ok' cuando quedó GUARDADA; si algo falla, se deshace la suscripción del navegador para no dejar a la persona creyendo que quedó activo. Sin pantalla.
import type { Permiso } from './invitacion'

export interface Suscripcion { toJSON(): unknown; unsubscribe(): Promise<boolean> }
export interface Dependencias {
  pedirPermiso(): Promise<Permiso>
  /** Suscribe el navegador (espera al service worker). */
  suscribir(): Promise<Suscripcion>
  /** Guarda la suscripción en el servidor; true si quedó guardada. */
  guardar(sub: unknown): Promise<boolean>
}
export type Resultado = { resultado: 'ok' | 'sin-permiso' | 'fallo'; permiso: Permiso | null }

export async function activarEnEsteDispositivo(d: Dependencias): Promise<Resultado> {
  let permiso: Permiso | null = null
  let sub: Suscripcion | null = null
  try {
    permiso = await d.pedirPermiso()
    if (permiso !== 'granted') return { resultado: 'sin-permiso', permiso }
    sub = await d.suscribir()
    if (!(await d.guardar(sub.toJSON()))) throw new Error('push-save')
    return { resultado: 'ok', permiso }
  } catch {
    await sub?.unsubscribe().catch(() => {})
    return { resultado: 'fallo', permiso }
  }
}
