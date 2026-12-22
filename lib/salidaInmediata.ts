// Teléfono: tocar un ítem del menú que lleva a OTRA ruta (de /home a /admin, o a las pantallas del líder) responde al instante. Dos piezas:
//   · `usePrecarga`: con la pantalla ya cargada y el teléfono libre, baja por adelantado el código de los destinos (router.prefetch). La dirección tiene que ser EXACTAMENTE la que se abrirá: Next guarda lo
//     precargado por ruta y consulta, así que «/admin» no sirve para «/admin?tab=setlist». Se repite al volver a la app, porque lo precargado caduca a los pocos minutos.
//   · `useSalidaInmediata`: recuerda qué ítem se tocó para que la pantalla dibuje de inmediato el título del destino y su esqueleto, sin esperar a que la ruta termine de llegar. Si la ruta nunca llega
//     (sin señal), vuelve sola a la pantalla de antes, con el mismo tope que la lente del menú.
// Solo código de pantallas: aquí no se pide ningún dato ni se decide ningún permiso (eso sigue siendo de cada página y del servidor).
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { esperaOciosa } from './esperaOciosa'
import { PENDIENTE_RUTA_MS } from './portal/menuOptimista'

/** `rutas` vacío = no precarga nada (escritorio, o la pantalla todavía está cargando lo suyo). */
export function usePrecarga(rutas: readonly string[]): void {
  const router = useRouter(), lista = rutas.join('\n')
  useEffect(() => {
    if (!lista) return
    const bajar = () => { for (const r of lista.split('\n')) { try { router.prefetch(r) } catch { /* sin precarga el menú funciona igual */ } } }
    let cancelar = esperaOciosa(bajar)
    const alVolver = () => { if (document.visibilityState !== 'visible') return; cancelar(); cancelar = esperaOciosa(bajar) }
    document.addEventListener('visibilitychange', alVolver)
    return () => { cancelar(); document.removeEventListener('visibilitychange', alVolver) }
  }, [lista, router])
}

export function useSalidaInmediata(): { saliendo: string | null; salir: (titulo: string, href: string) => void; quedarse: () => void } {
  const router = useRouter()
  const [saliendo, setSaliendo] = useState<string | null>(null)
  useEffect(() => {
    if (!saliendo) return
    const t = setTimeout(() => setSaliendo(null), PENDIENTE_RUTA_MS)
    return () => clearTimeout(t)
  }, [saliendo])
  const salir = useCallback((titulo: string, href: string) => { setSaliendo(titulo); router.push(href) }, [router])
  const quedarse = useCallback(() => setSaliendo(null), [])      // tocar de nuevo el ítem de esta pantalla: se muestra otra vez
  return { saliendo, salir, quedarse }
}
