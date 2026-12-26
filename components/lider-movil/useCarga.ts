'use client'
// Lectura GET de las pantallas del líder: «cargando», «ok», «error» o «prohibido» (401/403), con recarga. Sin caché del navegador.
import { useCallback, useEffect, useState } from 'react'
import { guardar, leer } from '@/lib/cache/guardado'

export type Carga<D> = { estado: 'cargando' } | { estado: 'ok'; datos: D } | { estado: 'error' } | { estado: 'prohibido' }

/** `recurso` (solo las listas): pinta al instante lo último visto en el teléfono; mientras sea eso, `deGuardado` es verdadero y la pantalla queda en solo lectura. */
export function useCarga<D>(url: string, recurso?: 'liderServicios' | 'liderPersonas'): [Carga<D>, () => void, boolean] {
  const [deGuardado, setDeGuardado] = useState(false)
  const [c, setC] = useState<Carga<D>>(() => { const previo = recurso ? leer<D>(recurso) : null; return previo ? { estado: 'ok', datos: previo } : { estado: 'cargando' } })
  useEffect(() => { if (recurso && leer(recurso)) setDeGuardado(true) // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [n, setN] = useState(0)
  useEffect(() => {
    let vigente = true
    fetch(url, { cache: 'no-store' }).then(async r => {
      if (!vigente) return
      setDeGuardado(false)
      if (r.status === 401 || r.status === 403) return setC({ estado: 'prohibido' })
      if (!r.ok) return setC({ estado: 'error' })
      const datos = await r.json() as D
      if (recurso) guardar(recurso, null, datos)
      setC({ estado: 'ok', datos })
    }).catch(() => { if (vigente) { setDeGuardado(false); setC({ estado: 'error' }) } })
    return () => { vigente = false }
  }, [url, n])      // eslint-disable-line react-hooks/exhaustive-deps
  return [c, useCallback(() => setN(x => x + 1), []), deGuardado]
}
