'use client'
// Trae el resumen de servicios por equipo (GET /api/admin/servicios-resumen: solo conteos y estados; la organización sale de la sesión del administrador). Solo si `activo` (los dos llamadores lo
// activan únicamente en teléfono). Con `persona` (correo de la sesión) usa la caché en memoria de lib/cache/datosMovil.ts: si hay un resumen de ESA persona y rol lo muestra de inmediato con
// `actualizando` en true y lo vuelve a pedir por detrás; la caché se descarta sola al guardar o borrar algo y al cerrar sesión. Sin `persona`, el comportamiento de siempre.
import { useEffect, useRef, useState } from 'react'
import type { ServicioResumen } from '@/lib/admin/resumenServicios'
import { DEFAULT_ORGANIZATION_ID } from '@/lib/constants'
import { alCambiarCache, claveDeCache, generacionActual, guardarCache, leerCache, olvidarTodo, usarInvalidacion } from '@/lib/cache/datosMovil'
import { supabase } from '@/lib/supabase'
import { guardar, leer } from '@/lib/cache/guardado'

export type EstadoResumen = { servicios: ServicioResumen[] | null; cargando: boolean; error: string | null; actualizando: boolean }

/** `adelantado`: lo que /home ya pidió mientras se confirmaba la sesión (lib/home/adelanto.ts); null = no hay, se pide como siempre. */
export function useResumenServicios(activo: boolean, persona?: string | null, adelantado?: () => Promise<ServicioResumen[] | null>): EstadoResumen & { recargar: () => void; deGuardado: boolean } {
  const [deGuardado, setDeGuardado] = useState(false)
  const clave = activo ? claveDeCache(persona, DEFAULT_ORGANIZATION_ID, 'admin', 'servicios-resumen') : null
  const [estado, setEstado] = useState<EstadoResumen>(() => {
    const previo = leerCache<ServicioResumen[]>(clave)
    return { servicios: previo, cargando: false, error: null, actualizando: false }
  })
  const [n, setN] = useState(0)
  const viejoRef = useRef(false); viejoRef.current = deGuardado
  const adelantadoRef = useRef(adelantado); adelantadoRef.current = adelantado
  useEffect(() => {
    if (!clave) return
    const soltar = usarInvalidacion(f => { const { data } = supabase.auth.onAuthStateChange((ev, s) => f(ev, s?.user?.id ?? null)); return () => data.subscription.unsubscribe() })
    // Si una escritura descartó la caché mientras esta pantalla estaba abierta, no se deja lo viejo a la vista: se vuelve a pedir.
    const baja = alCambiarCache(() => setN(x => x + 1))
    return () => { baja(); soltar() }
  }, [clave])
  useEffect(() => {
    if (!activo || persona === null) return   // sin sesión resuelta todavía: no se pide aún (así no se pide dos veces)
    let cancelado = false
    let previo = leerCache<ServicioResumen[]>(clave)
    if (!previo) { previo = leer<ServicioResumen[]>('resumen'); if (previo) setDeGuardado(true) }
    const desde = generacionActual()
    // Con algo que mostrar (de la caché o lo que ya estaba en pantalla) se deja a la vista mientras llega lo nuevo.
    setEstado(e => previo ?? e.servicios ? { servicios: previo ?? e.servicios, cargando: false, error: null, actualizando: true } : { ...e, cargando: true, error: null, actualizando: false })
    let sinPermiso = false      // 401 o 403: tampoco queda a la vista lo que se recordaba
    const pedir = () => fetch('/api/admin/servicios-resumen', { cache: 'no-store' })
      .then(async r => { if (r.status === 401 || r.status === 403) { olvidarTodo(); sinPermiso = true; throw new Error('Tu sesión no tiene permiso para ver esto.') } if (!r.ok) throw new Error('No se pudo leer el resumen.'); return r.json() })
      .then(d => (d.servicios ?? []) as ServicioResumen[])
    const antes = adelantadoRef.current
    ;(antes ? antes().then(s => s ?? pedir()) : pedir())
      .then(servicios => {
        guardarCache(clave, servicios, desde)
        guardar('resumen', null, servicios)
        if (!cancelado) setDeGuardado(false)
        if (!cancelado) setEstado({ servicios, cargando: false, error: null, actualizando: false })
      })
      .catch(e => {
        if (cancelado) return
        const guardadoALaVista = viejoRef.current      // si lo único a la vista era lo del teléfono, no se deja: se muestra el error con «Reintentar»
        setDeGuardado(false)
        const msg = e instanceof Error ? e.message : 'No se pudo leer el resumen.'
        // Con datos a la vista, una falla de la actualización no los borra: se avisa con el error de siempre solo si no había nada.
        setEstado(s => s.servicios && !sinPermiso && !guardadoALaVista ? { ...s, actualizando: false } : { servicios: null, cargando: false, error: msg, actualizando: false })
      })
    return () => { cancelado = true }
  }, [activo, clave, persona, n])
  return { ...estado, deGuardado, recargar: () => setN(x => x + 1) }
}
