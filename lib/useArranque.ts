'use client'
// El ciclo de vida compartido de la pantalla de arranque: «mostrar tras 300 ms y mantener hasta fin de trazado». Lo usa components/arranque/PantallaArranque.tsx, que a su vez usan las cuatro pantallas de carga (/, /home, /admin y el portal),
// en lugar de repetir la lógica en cada una. `activa` = «la carga sigue en curso». Los tiempos y su regla están en lib/arranque.ts.
import { useEffect, useRef, useState } from 'react'
import { ARRANQUE_ESPERA_MS, ARRANQUE_SALIDA_MS, esperaAntesDeSalir, type FaseArranque } from '@/lib/arranque'

export function useArranque(activa: boolean): FaseArranque {
  const [fase, setFase] = useState<FaseArranque>(activa ? 'espera' : 'fuera')
  const ref = useRef<{ fase: FaseArranque; desde: number; t: ReturnType<typeof setTimeout> | null }>({ fase, desde: 0, t: null })
  useEffect(() => {
    const r = ref.current
    const poner = (f: FaseArranque) => { r.fase = f; setFase(f) }
    const limpiar = () => { if (r.t) { clearTimeout(r.t); r.t = null } }
    const reducido = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    limpiar()
    if (activa) {
      if (r.fase === 'visible') return limpiar
      if (r.fase !== 'espera') poner('espera')
      r.t = setTimeout(() => { r.desde = performance.now(); poner('visible') }, ARRANQUE_ESPERA_MS)
    } else if (r.fase === 'espera' || r.fase === 'visible') {
      const salir = () => { poner('saliendo'); r.t = setTimeout(() => poner('fuera'), ARRANQUE_SALIDA_MS) }
      r.t = setTimeout(salir, esperaAntesDeSalir({ fase: r.fase, ahora: performance.now(), desde: r.desde, reducido }))
    }
    return limpiar
  }, [activa])
  return fase
}
