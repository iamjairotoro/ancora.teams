'use client'
// Lo de «Comunidad» para un Inicio de teléfono. Devuelve el `estado`: 'cargando' (aún no se sabe: no se dibuja ni la fila vieja), 'no' (sin SQL, sin permiso o falló: queda la fila de siempre) o 'si'.
import { useCallback, useEffect, useState } from 'react'
import { useRefreshOnVisible } from '@/lib/useRefreshOnVisible'
import { EVENTO_PERFIL } from '@/components/comunidad/Bienvenida'
import type { Comunidad } from '@/lib/comunidad/tipos'

export type EstadoComunidad = { estado: 'cargando' | 'no'; datos: null } | { estado: 'si'; datos: Comunidad }
let ultimo: EstadoComunidad = { estado: 'cargando', datos: null }      // al volver a Inicio no parpadea

export function useComunidad(activo: boolean): EstadoComunidad & { recargar: () => Promise<void> } {
  const [v, setV] = useState<EstadoComunidad>(ultimo)
  const recargar = useCallback(async () => {
    try {
      const r = await fetch('/api/portal/comunidad', { cache: 'no-store' }), d = r.ok ? await r.json() : null
      ultimo = d?.disponible ? { estado: 'si', datos: d } : { estado: 'no', datos: null }
    } catch { if (ultimo.estado === 'cargando') ultimo = { estado: 'no', datos: null } }      // sin conexión se conserva lo último
    setV(ultimo)
  }, [])
  useEffect(() => { if (activo) void recargar() }, [activo, recargar])
  useEffect(() => { const f = () => { if (activo) void recargar() }; window.addEventListener(EVENTO_PERFIL, f); return () => window.removeEventListener(EVENTO_PERFIL, f) }, [activo, recargar])
  useRefreshOnVisible(() => { if (activo) void recargar() })
  return { ...(activo ? v : { estado: 'no' as const, datos: null }), recargar }
}
