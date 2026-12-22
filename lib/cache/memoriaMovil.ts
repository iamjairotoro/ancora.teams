'use client'
// Quién es el dueño de lo recordado en memoria (persona, organización y rol) y el vigilante que lo vacía. Solo teléfono. Lo usan /home, las pantallas del líder y /admin.
import { useEffect } from 'react'
import { DEFAULT_ORGANIZATION_ID } from '@/lib/constants'
import { useSesionLista } from '@/lib/AuthGateContext'
import { cargarSupabase } from '@/lib/supabaseBajoDemanda'
import { esperaOciosa } from '@/lib/esperaOciosa'
import { claveDeCache, leerCache, usarInvalidacion } from './datosMovil'
import { pedirChecklist, recursoChecklist } from './checklistMovil'

type Escuchar = NonNullable<Parameters<typeof usarInvalidacion>[0]>
/** La sesión de Google: al cerrarse o cambiar de cuenta, lo recordado se vacía. El cliente se pide bajo demanda (el portal no lo carga al arrancar). */
export const escucharSesion: Escuchar = f => {
  let fuera = false, baja: (() => void) | null = null
  cargarSupabase().then(supabase => {
    if (fuera) return
    const { data } = supabase.auth.onAuthStateChange((ev, s) => f(ev, s?.user?.id ?? null)); baja = () => data.subscription.unsubscribe()
  }).catch(() => {})
  return () => { fuera = true; baja?.() }
}

/** Mientras la pantalla está abierta en teléfono: toda escritura, el cierre de sesión, el cambio de cuenta y un 401/403 vacían lo recordado. */
export function useMemoriaMovil(activo: boolean): void {
  useEffect(() => (activo ? usarInvalidacion(escucharSesion) : undefined), [activo])
}

/** Arma la clave de un recurso para la persona con sesión lista; sin sesión lista, null (no se lee ni se guarda nada). La organización es la que comprueba la puerta. */
export function useClaveDeMemoria(): (recurso: string) => string | null {
  const s = useSesionLista(), persona = s?.userId ?? null, rol = s?.isOrgAdmin ? 'admin' : 'lider'
  return recurso => claveDeCache(persona, DEFAULT_ORGANIZATION_ID, rol, recurso)
}

/** Al abrir un equipo: con el teléfono libre, trae por adelantado sus checklists (solo lectura), si no están ya en memoria. */
export function usePrecargaChecklist(servicioId: string, herramientaIds: string[]): void {
  const clave = useClaveDeMemoria(), lista = herramientaIds.join(' '), dueno = clave('')
  useEffect(() => {
    if (!dueno || !lista) return
    return esperaOciosa(() => { for (const id of lista.split(' ')) { const k = clave(recursoChecklist(servicioId, id)); if (!leerCache(k)) void pedirChecklist(k, servicioId, id) } }, 300)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueno, servicioId, lista])
}
