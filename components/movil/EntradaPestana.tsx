'use client'
// Teléfono: al cambiar de pestaña en /admin, /home y las pantallas del líder, lo nuevo entra con el MISMO fundido corto del portal (M6: la misma regla de app/ancora-movimiento.css, los mismos tokens). Lo anterior se desmonta al instante:
// no hay salida que esperar ni nada que bloquee un toque; si se toca otra pestaña a mitad de camino, gana la última.
//   · Corre solo al CAMBIAR de pestaña (`clave`): ni al abrir la app, ni cuando los datos se actualizan por detrás, ni con el «atrás» del sistema (lib/movil/origenNavegacion.ts).
//   · Una pestaña que está en otra ruta se ve en dos partes: al tocarla, su título (PantallaDeSalida), y al llegar la ruta, la pantalla. La segunda parte SIGUE el fundido donde iba (`--anc-avance`), no lo empieza de nuevo.
//   · En escritorio la envoltura no existe para el diseño (display:contents) y no se anima.
import { useEffect, useLayoutEffect, useRef, useState, type AnimationEvent, type ReactNode } from 'react'
import { fueGestoDelSistema } from '@/lib/movil/origenNavegacion'

const useAntesDePintar = typeof window === 'undefined' ? useEffect : useLayoutEffect
const SIGUE_MS = 300      // pasado este tiempo el fundido ya terminó de sobra: no hay nada que seguir
let ultima: { clave: string; t: number } | null = null      // la última pestaña mostrada en esta sesión de la página (sobrevive al cambio de ruta)

/** ¿Entra con fundido? Al cambiar de pestaña, sí; y también si es la misma que acaba de empezar en la ruta anterior. */
function entraConFundido(clave: string): boolean {
  if (typeof window === 'undefined' || !ultima) return false
  return ultima.clave === clave ? performance.now() - ultima.t < SIGUE_MS : !fueGestoDelSistema()
}

function Capa({ clave, children }: { clave: string; children: ReactNode }) {
  const [entra, setEntra] = useState(() => entraConFundido(clave)), caja = useRef<HTMLDivElement>(null)
  useAntesDePintar(() => {
    const ahora = performance.now()
    if (ultima?.clave !== clave) { ultima = { clave, t: entra ? ahora : -Infinity }; return }
    // La misma pestaña, que llega desde otra ruta: cuánto lleva andado el fundido se mide AQUÍ, con la pantalla ya armada (armarla tarda, y medido antes el fundido volvería atrás).
    const ms = Math.round(ahora - ultima.t)
    if (entra && ms > 0) caja.current?.style.setProperty('--anc-avance', `-${ms}ms`)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const alTerminar = (e: AnimationEvent) => { if (e.target === e.currentTarget) setEntra(false) }
  return <div ref={caja} data-pestana="" data-entra={entra ? '' : undefined} onAnimationEnd={alTerminar}>{children}</div>
}

export default function EntradaPestana({ clave, children }: { clave: string; children: ReactNode }) {
  return <Capa key={clave} clave={clave}>{children}</Capa>
}
