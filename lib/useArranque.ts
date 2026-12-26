'use client'
// El ciclo de vida de la pantalla de carga del teléfono: visible mientras `activa`; al terminar, fundido de salida y fuera. Lo usa components/arranque/PantallaArranque.tsx. Los tiempos están en lib/arranque.ts.
import { useEffect, useState } from 'react'
import { ARRANQUE_SALIDA_MS, type FaseArranque } from '@/lib/arranque'

export function useArranque(activa: boolean): FaseArranque {
  const [fase, setFase] = useState<FaseArranque>(activa ? 'visible' : 'fuera')
  useEffect(() => {
    if (activa) { setFase('visible'); return }
    setFase(f => f === 'fuera' ? f : 'saliendo')
    const t = setTimeout(() => setFase('fuera'), ARRANQUE_SALIDA_MS)
    return () => clearTimeout(t)
  }, [activa])
  return fase
}
