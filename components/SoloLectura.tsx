'use client'
// Mientras `activo` (en pantalla solo hay datos GUARDADOS en el teléfono), lo de adentro se puede mirar y desplazar, pero no tocar: nada se abre, confirma, guarda ni borra hasta que llega lo nuevo del servidor.
// El envoltorio está siempre (display: contents, no cambia la disposición), así al llegar los datos no se vuelve a montar nada ni se pierde la posición.
// Lo que guarda o borra lleva `data-guarda` y se ve atenuado (app/globals.css); «Confirmo» y «No puedo» además se desactivan y dicen «Actualizando…» (useEsperaDeGuardado). `fallo`: lo nuevo no llegó, ya no se dice que se está actualizando.
import { createContext, useContext, type SyntheticEvent } from 'react'

export const ACTUALIZANDO = 'Actualizando…'
const Espera = createContext<null | 'actualizando' | 'fallo'>(null)
export const useEsperaDeGuardado = () => useContext(Espera)

const frenar = (e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation() }

// `atenuar`: la pantalla entera se ve atenuada mientras dura (Canciones y setlist del admin y del líder). Solo cambia el estilo del envoltorio: nada se vuelve a montar.
export default function SoloLectura({ activo, fallo = false, atenuar = false, children }: { activo: boolean; fallo?: boolean; atenuar?: boolean; children: React.ReactNode }) {
  const f = activo ? frenar : undefined
  return (
    <div style={activo && atenuar ? { opacity: .55 } : { display: 'contents' }} aria-busy={(activo && !fallo) || undefined} data-solo-lectura={activo || undefined}
      onClickCapture={f} onPointerDownCapture={activo ? e => e.stopPropagation() : undefined} onKeyDownCapture={f} onChangeCapture={f} onSubmitCapture={f} onContextMenuCapture={f}>
      <Espera.Provider value={activo ? (fallo ? 'fallo' : 'actualizando') : null}>{children}</Espera.Provider>
    </div>
  )
}
