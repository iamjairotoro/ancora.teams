'use client'
// Las notificaciones push del músico (punto 54, commit 1: salen de PortalApp). Vive en la envoltura (se llama desde PortalApp) porque el service worker se registra al abrir el
// portal, no solo al entrar al Perfil, y `instalada` también la usa el aviso de «app instalada». Los errores ya no son un alert(): van a `error`, que el Perfil dibuja.
import { useCallback, useEffect, useState } from 'react'
import { portalFetch } from '@/lib/portal/portalFetch'
import { activarEnEsteDispositivo } from '@/lib/push/activar'
import { quitarSuscripcionDeEsteDispositivo } from '@/lib/push/dispositivo'
import type { Permiso } from '@/lib/push/invitacion'
import type { ControlPush } from './tipos'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from(Array.from(raw).map(c => c.charCodeAt(0)))
}

export function usePush(token: string | null, memberId: string | undefined): ControlPush {
  const [activadas, setActivadas] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [soportado, setSoportado] = useState(true)
  const [esIOS, setEsIOS] = useState(false)
  const [instalada, setInstalada] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [permiso, setPermiso] = useState<'default' | 'granted' | 'denied' | null>(null)
  // Esta variable se «hornea» en el bundle del cliente al construir. Si quedó vacía, faltaba configurar VAPID o no se ha vuelto a desplegar: sin ella no hay push posible.
  const sinClave = !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

  useEffect(() => {
    setEsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent))
    setPermiso('Notification' in window ? Notification.permission : null)
    setInstalada(window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true)
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { setSoportado(false); return }
    navigator.serviceWorker.register('/sw.js').then(async reg => {
      const sub = await reg.pushManager.getSubscription()
      setActivadas(!!sub)
    }).catch(() => setSoportado(false))
  }, [])

  // Si el permiso se revocó desde Ajustes (o el navegador lo quitó) y este dispositivo seguía suscrito, se limpia la suscripción (servidor y navegador) para que no quede una fila huérfana. Se revisa al abrir y al volver a la app.
  useEffect(() => {
    if (!memberId || !('Notification' in window)) return
    const revisar = () => {
      setPermiso(Notification.permission)
      if (Notification.permission === 'granted') return
      void quitarSuscripcionDeEsteDispositivo(token).then(r => { if (r !== 'sin-suscripcion') setActivadas(false) })
    }
    revisar()
    const alVolver = () => { if (document.visibilityState === 'visible') revisar() }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [memberId, token])

  // Activa los avisos en ESTE dispositivo. Debe llamarse desde un toque de la persona (iOS no deja pedir el permiso de otra forma): por eso lo primero es pedir el permiso, antes de cualquier espera.
  // Solo devuelve 'ok' si la suscripción quedó GUARDADA en el servidor; si algo falla, se deshace la suscripción del navegador y no se deja a la persona creyendo que quedó activo.
  const activar = useCallback(async (): Promise<'ok' | 'sin-permiso' | 'fallo'> => {
    if (!memberId || sinClave) return 'fallo'
    setError(null); setCargando(true)
    const r = await activarEnEsteDispositivo({
      pedirPermiso: () => Notification.requestPermission() as Promise<Permiso>,
      suscribir: async () => (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '') }),
      guardar: async sub => (await portalFetch(token, '/api/portal/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub }) })).ok,
    })
    if (r.permiso) setPermiso(r.permiso)
    if (r.resultado === 'ok') setActivadas(true)
    setCargando(false)
    return r.resultado
  }, [memberId, sinClave, token])

  const alternar = useCallback(async () => {
    if (!memberId) return
    setError(null)
    if (sinClave) { setError('Las notificaciones todavía no están configuradas en el servidor. Avísale al administrador.'); return }
    if (!activadas) {
      const r = await activar()
      if (r === 'sin-permiso') setError('No diste permiso para las notificaciones. Puedes cambiarlo en los ajustes de tu navegador o de tu teléfono.')
      else if (r === 'fallo') setError('No se pudieron cambiar las notificaciones. Intenta de nuevo.')
      return
    }
    setCargando(true)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await portalFetch(token, '/api/portal/push', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })
        await sub.unsubscribe()
      }
      setActivadas(false)
    } catch {
      setError('No se pudieron cambiar las notificaciones. Intenta de nuevo.')
    }
    setCargando(false)
  }, [memberId, sinClave, activadas, token, activar])

  return { soportado, esIOS, instalada, sinClave, permiso, activadas, cargando, error, alternar, activar }
}
