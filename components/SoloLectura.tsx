'use client'
// Mientras `activo` (en pantalla solo hay datos GUARDADOS en el teléfono), lo de adentro se puede mirar y desplazar, pero no tocar: nada se abre, confirma, guarda ni borra hasta que llega lo nuevo del servidor.
// El envoltorio está siempre (display: contents, no cambia la disposición), así al llegar los datos no se vuelve a montar nada ni se pierde la posición.
import type { SyntheticEvent } from 'react'

const frenar = (e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation() }

export default function SoloLectura({ activo, children }: { activo: boolean; children: React.ReactNode }) {
  const f = activo ? frenar : undefined
  return (
    <div style={{ display: 'contents' }} aria-busy={activo || undefined} data-solo-lectura={activo || undefined}
      onClickCapture={f} onPointerDownCapture={activo ? e => e.stopPropagation() : undefined} onKeyDownCapture={f} onChangeCapture={f} onSubmitCapture={f} onContextMenuCapture={f}>
      {children}
    </div>
  )
}
