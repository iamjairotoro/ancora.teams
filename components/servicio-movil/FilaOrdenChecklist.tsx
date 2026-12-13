'use client'
// Una fila del checklist del líder en MODO EDITAR (teléfono): asa para arrastrar (también con ↑ ↓ del teclado), el texto (abre «Editar ítem») y los botones Subir y Bajar, de 44 px. Arrastrar solo mueve la fila dentro de su bloque; al
// soltar avisa el lugar nuevo (`onSoltar`) y la pantalla manda el orden completo al servidor. Subir/Bajar son la alternativa accesible al arrastre. Nada de esto escribe en la base.
import { useRef, useState } from 'react'
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { indiceDestino } from '@/lib/checklist/orden'
import { TEXTOS_CHECKLIST as T } from '@/lib/textos/checklist'
import ui from './checklist-lider.module.css'

export default function FilaOrdenChecklist({ texto, indice, total, onAbrir, onMover, onSoltar }: {
  texto: string
  indice: number
  total: number
  onAbrir: () => void
  onMover: (delta: -1 | 1) => void
  /** Se soltó la fila en este lugar (0 = primero). */
  onSoltar: (destino: number) => void
}) {
  const fila = useRef<HTMLLIElement>(null)
  const inicio = useRef<{ y0: number; centros: number[] } | null>(null)
  const [dy, setDy] = useState<number | null>(null)

  function abajo(e: React.PointerEvent<HTMLButtonElement>) {
    const hermanas = fila.current?.parentElement ? Array.from(fila.current.parentElement.children) as HTMLElement[] : null; if (!hermanas) return
    e.currentTarget.setPointerCapture(e.pointerId)
    inicio.current = { y0: e.clientY, centros: hermanas.map(h => { const r = h.getBoundingClientRect(); return r.top + r.height / 2 }) }
    setDy(0)
  }
  const mueve = (e: React.PointerEvent<HTMLButtonElement>) => { if (inicio.current) setDy(e.clientY - inicio.current.y0) }
  function suelta(e: React.PointerEvent<HTMLButtonElement>) {
    const i = inicio.current; inicio.current = null; setDy(null); if (!i) return
    const destino = indiceDestino(i.centros, indice, e.clientY - i.y0)
    if (destino !== indice) onSoltar(destino)
  }
  const tecla = (e: React.KeyboardEvent) => { if (e.key === 'ArrowUp') { e.preventDefault(); onMover(-1) } else if (e.key === 'ArrowDown') { e.preventDefault(); onMover(1) } }

  return (
    <li ref={fila} className={`${ui.item} ${ui.filaOrden}${dy !== null ? ` ${ui.arrastrando}` : ''}`} style={dy !== null ? { transform: `translateY(${dy}px)` } : undefined}>
      <button type="button" className={ui.asa} aria-label={`${T.arrastrar}: ${texto}`} onPointerDown={abajo} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={() => { inicio.current = null; setDy(null) }} onKeyDown={tecla}><GripVertical size={20} aria-hidden="true" /></button>
      <button type="button" className={`${ui.itemTexto} ${ui.itemTextoBtn}`} onClick={onAbrir} aria-label={`${T.editarItem}: ${texto}`}><span>{texto}</span></button>
      <button type="button" className={ui.btnOrden} disabled={indice === 0} aria-label={`${T.subir}: ${texto}`} onClick={() => onMover(-1)}><ChevronUp size={20} aria-hidden="true" /></button>
      <button type="button" className={ui.btnOrden} disabled={indice === total - 1} aria-label={`${T.bajar}: ${texto}`} onClick={() => onMover(1)}><ChevronDown size={20} aria-hidden="true" /></button>
    </li>
  )
}
