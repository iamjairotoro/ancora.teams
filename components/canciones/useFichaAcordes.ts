'use client'
// Lo que la ficha de administradora necesita para dibujar la hoja con acordes: UNA lectura de GET /api/admin/canciones/acordes (la misma ruta del editor, solo owner y admin). Devuelve `cancion` (para el aviso del arreglo) y `hojaFicha`
// (la hoja, que ve el músico, y sus avisos). Si no está activa, falla o la canción no tiene hoja, `hojaFicha` queda en null y la ficha muestra la letra de siempre. Solo lee.
import { useEffect, useState } from 'react'
import { leerCache } from '@/lib/cache/datosMovil'
import { pedirCancion, recursoCancion } from '@/lib/cache/cancionMovil'
import { useClaveDeMemoria } from '@/lib/cache/memoriaMovil'
import { useTelefonoYa } from '@/lib/useTelefonoYa'
import type { HojaFicha } from '@/lib/admin/hojaFicha'

// `listo`: ya hay respuesta (con hoja, sin hoja o fallida) o la lectura no está activa. Mientras es false, la ficha del teléfono dibuja un esqueleto en lugar de la hoja de letra (que enseguida se cambiaría por la de acordes).
// Teléfono: las canciones ya abiertas en esta sesión se recuerdan en memoria (lib/cache/cancionMovil.ts): se ven al instante y se actualizan por detrás (`actualizando`). El escritorio pide siempre, como antes.
export interface DatosFicha { cancion: unknown | null; hojaFicha: HojaFicha | null; listo: boolean; actualizando?: boolean; /** Hay una versión anterior a la que volver. */ hayVersiones?: boolean }
const VACIO: DatosFicha = { cancion: null, hojaFicha: null, listo: true }
const ESPERANDO: DatosFicha = { cancion: null, hojaFicha: null, listo: false }
type Respuesta = { cancion?: unknown; hojaFicha?: HojaFicha | null; hayVersiones?: boolean }
const deRespuesta = (j: Respuesta, actualizando = false): DatosFicha => ({ cancion: j.cancion ?? null, hojaFicha: j.hojaFicha ?? null, listo: true, actualizando, hayVersiones: j.hayVersiones === true })

export function useFichaAcordes(songId: string | null, activa: boolean, version = 0): DatosFicha {
  const [datos, setDatos] = useState<{ id: string; d: DatosFicha } | null>(null)
  const telefono = useTelefonoYa(), claveDe = useClaveDeMemoria(), clave = telefono && songId ? claveDe(`ficha-${recursoCancion(songId)}`) : null
  useEffect(() => {
    if (!activa || !songId) return
    let vivo = true
    const recordada = leerCache<Respuesta>(clave)
    if (recordada) setDatos({ id: songId, d: deRespuesta(recordada, true) })
    void pedirCancion<Respuesta>(clave, () => fetch(`/api/admin/canciones/acordes?id=${encodeURIComponent(songId)}`, { cache: 'no-store' })).then(r => {
      if (vivo) setDatos({ id: songId, d: r.tipo === 'ok' ? deRespuesta(r.datos) : r.tipo === 'fallo' && recordada ? deRespuesta(recordada) : VACIO })
    })
    return () => { vivo = false }
  }, [songId, activa, clave, version])      // `version` sube al guardar: la ficha abierta se vuelve a leer
  if (!activa || !songId) return VACIO
  if (datos?.id === songId) return datos.d         // una respuesta de otra canción nunca se pinta en esta
  const recordada = leerCache<Respuesta>(clave)
  return recordada ? deRespuesta(recordada, true) : ESPERANDO
}
