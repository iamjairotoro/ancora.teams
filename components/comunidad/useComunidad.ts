'use client'
// Lo de «Comunidad» para un Inicio de teléfono. Sale JUNTO con el resto del Inicio: se pide a la vez que los demás datos (llamar a este gancho donde empiezan a cargarse) y la pantalla espera a `listo`.
//   · La espera tiene tope: MARGEN_MS desde que lo demás ya está (`restoListo`). Si no llegó, el Inicio se dibuja sin ella y NO se le inserta después (saltaría): aparece la próxima vez que se entra a Inicio.
//   · Lo último visto se guarda en el teléfono (lib/cache/guardado.ts: por cuenta, se borra al cerrar sesión) y solo sirve el MISMO día: nunca se ve un cumpleaños de ayer. No guarda los saludos, solo cuántos son.
// Devuelve el `estado`: 'cargando' (aún no se sabe: no se dibuja ni la fila vieja), 'no' (sin SQL, sin permiso, falló o llegó tarde: queda la fila de siempre) o 'si'.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRefreshOnVisible } from '@/lib/useRefreshOnVisible'
import { guardar, leer } from '@/lib/cache/guardado'
import type { Recurso } from '@/lib/cache/listaBlanca'
import { hoyEnSantiago } from '@/lib/portal/fechas'
import { EVENTO_PERFIL } from '@/components/comunidad/Bienvenida'
import type { Comunidad } from '@/lib/comunidad/tipos'

/** Lo más que el Inicio espera a «Comunidad» cuando todo lo demás ya llegó. */
export const MARGEN_MS = 400
export type EstadoComunidad = { estado: 'cargando' | 'no'; datos: null } | { estado: 'si'; datos: Comunidad }
/** De qué pantalla es lo guardado, y de quién (`quien` sin dar: la persona de la puerta de sesión, como el resto de lo guardado de esa pantalla). */
export interface Recuerdo { recurso: Extract<Recurso, 'comunidadInicio' | 'comunidadPortal'>; quien?: string }

const CARGANDO: EstadoComunidad = { estado: 'cargando', datos: null }, NO: EstadoComunidad = { estado: 'no', datos: null }
// En memoria, para volver a Inicio sin parpadeo: solo vale para la misma persona y el mismo día.
let ultimo: { de: string; v: EstadoComunidad } | null = null

const pedir = () => fetch('/api/portal/comunidad', { cache: 'no-store' })
// /home pide sus datos antes de saber quién es (adelantarHome): «Comunidad» sale en ese mismo momento, o llegaría una vuelta de red después.
let adelantada: Promise<Response | null> | null = null
export function adelantarComunidad(): void { adelantada ??= pedir().catch(() => null) }
export function descartarComunidad(): void { adelantada = null }

export function useComunidad(activo: boolean, recuerdo: Recuerdo, restoListo: boolean): EstadoComunidad & { listo: boolean; recargar: () => Promise<void> } {
  const { recurso, quien } = recuerdo
  const de = () => `${recurso}|${quien ?? ''}|${hoyEnSantiago()}`
  /** Lo que ya se sabe sin pedir nada: lo de memoria o lo guardado hoy en el teléfono. */
  const sabido = (): EstadoComunidad => {
    if (ultimo?.de === de()) return ultimo.v
    const g = leer<Comunidad & { dia: string }>(recurso, quien)
    return g && g.dia === hoyEnSantiago() ? { estado: 'si', datos: { disponible: true, guardado: true, proximos: g.proximos ?? [], hoy: (g.hoy ?? []).map(c => ({ ...c, saludos: [], gracias: null })) } } : CARGANDO
  }
  const [, setVuelta] = useState(0)
  const [tarde, setTarde] = useState(false)      // venció la espera sin respuesta: esta visita a Inicio se queda sin el bloque

  const recargar = useCallback(async () => {
    const clave = de()
    try {
      const previa = adelantada; adelantada = null
      const r = (previa && await previa) || await pedir(), d = r.ok ? await r.json() : null
      ultimo = { de: clave, v: d?.disponible ? { estado: 'si', datos: d } : NO }
      if (d?.disponible) guardar(recurso, quien, { ...d, dia: hoyEnSantiago(), hoy: (d.hoy as Comunidad['hoy']).map(c => ({ ...c, cuantos: c.saludos.length })) })
    } catch { if (sabido().estado === 'cargando') ultimo = { de: clave, v: NO } }      // sin conexión se conserva lo último
    setVuelta(n => n + 1)
  }, [recurso, quien])      // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (activo) void recargar() }, [activo, recargar])
  useEffect(() => { const f = () => { if (activo) void recargar() }; window.addEventListener(EVENTO_PERFIL, f); return () => window.removeEventListener(EVENTO_PERFIL, f) }, [activo, recargar])
  useRefreshOnVisible(() => { if (activo) void recargar() })

  const v = activo ? sabido() : NO
  const falta = activo && v.estado === 'cargando'
  useEffect(() => {
    if (!activo) { setTarde(false); return }      // al salir de Inicio se olvida: la próxima entrada ya puede mostrarlo
    if (!falta || !restoListo) return
    const t = setTimeout(() => setTarde(true), MARGEN_MS)
    return () => clearTimeout(t)
  }, [activo, falta, restoListo])
  return { ...(tarde ? NO : v), listo: !falta || tarde, recargar }
}
