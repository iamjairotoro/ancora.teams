'use client'
// Movimiento M8 (solo teléfono): al llegar los datos, el esqueleto se desvanece sobre el contenido en --anc-dur-fast, en vez de cambiarse de golpe. El contenido ya está en su sitio debajo desde el primer instante: no se mueve nada,
// no se espera nada y los toques le llegan a él (lo que se desvanece es una copia quieta, sin lectores de pantalla ni toques). Solo opacidad; al terminar no queda nada en la página. Estilos: app/ancora-movimiento.css.
//   · <Fundido> envuelve la zona donde un esqueleto se cambia por su contenido. No agrega ningún elemento: solo dibuja la copia mientras se va. Si la zona entera se cierra (se tocó «volver»), no hay fundido.
//   · useSeFunde() va en cada esqueleto: al desmontarse le entrega su copia al <Fundido> que lo envuelve. Si nunca llegó a verse (aparecen con 150 ms de retraso), no hay copia. Lo recordado en memoria no pasa por esqueleto: sale al instante.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

interface Copia { n: number; nodo: HTMLElement; arriba: number; izquierda: number; ancho: number; opacidad: number }
const Contexto = createContext<((el: HTMLElement) => void) | null>(null)
const RESPALDO_MS = 600      // si el navegador no avisa el fin de la animación (pestaña oculta), la copia se quita igual
let numero = 0
const useAntesDePintar = typeof window === 'undefined' ? useEffect : useLayoutEffect

function Saliente({ c, alTerminar }: { c: Copia; alTerminar: () => void }) {
  const caja = useRef<HTMLDivElement>(null)
  useAntesDePintar(() => {
    const el = caja.current
    if (!el) return
    el.appendChild(c.nodo)
    const r = el.getBoundingClientRect()      // está en 0,0 de su contenedor: la diferencia la deja justo encima de donde estaba el esqueleto
    el.style.top = `${c.arriba - r.top}px`; el.style.left = `${c.izquierda - r.left}px`
    const t = setTimeout(alTerminar, RESPALDO_MS)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <div ref={caja} data-funde="" aria-hidden="true" style={{ width: c.ancho, '--desde': c.opacidad } as React.CSSProperties} onAnimationEnd={e => { if (e.target === e.currentTarget) alTerminar() }} />
}

export default function Fundido({ children }: { children: ReactNode }) {
  const [copia, setCopia] = useState<Copia | null>(null)
  const entregar = useCallback((el: HTMLElement) => {
    if (!window.matchMedia('(max-width: 768px)').matches) return
    const opacidad = Number(getComputedStyle(el).opacity), r = el.getBoundingClientRect()
    if (!(opacidad > 0.05) || r.width === 0) return
    const nodo = el.cloneNode(true) as HTMLElement
    for (const n of [nodo, ...Array.from(nodo.querySelectorAll<HTMLElement>('*'))]) for (const a of ['role', 'aria-busy', 'aria-label', 'id', 'data-esqueleto']) n.removeAttribute(a)
    for (const b of Array.from(nodo.querySelectorAll('button'))) b.tabIndex = -1
    nodo.style.margin = '0'      // la copia ya va en su lugar exacto
    setCopia({ n: ++numero, nodo, arriba: r.top, izquierda: r.left, ancho: r.width, opacidad })
  }, [])
  return <Contexto.Provider value={entregar}>{children}{copia && <Saliente key={copia.n} c={copia} alTerminar={() => setCopia(a => (a?.n === copia.n ? null : a))} />}</Contexto.Provider>
}

/** Va en la raíz de un esqueleto. Fuera de un <Fundido> no hace nada. */
export function useSeFunde<E extends HTMLElement>(): RefObject<E> {
  const ref = useRef<E>(null), entregar = useContext(Contexto)
  useAntesDePintar(() => { const el = ref.current; return () => { if (el && el.isConnected) entregar?.(el) } }, [entregar])
  return ref
}
