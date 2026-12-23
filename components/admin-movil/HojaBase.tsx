'use client'
// La hoja desde abajo de la administración (la misma del portal: velo 30 / hoja 31; sube en el teléfono y respeta la zona segura del iPhone con --safe-bottom; ventana centrada desde 640 px).
// Comportamiento común: role="dialog", el foco entra, Tab no sale, y se cierra con Escape, tocando el fondo, la ✕ o el gesto «atrás» (agrega una entrada al historial al abrirse y la quita al cerrarse).
// Una acción que navega primero cierra la hoja y recién entonces actúa (así no queda una entrada de historial colgada): `cerrar(despues)`. `onCerrar` lo llama la hoja cuando ya cerró (el padre la desmonta
// y devuelve el foco). Usan esta base «Más» y el «+» de Personas.
// Va dentro de <Presente> (components/Presente.tsx): sube y baja animada en teléfono y se desmonta al terminar la salida. Mientras sale ya no escucha el gesto «atrás» ni bloquea el desplazamiento, y si se reabre a mitad
// de la salida vuelve a hacerlo (por eso el efecto depende de `abierta`).
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { atributosHoja } from '@/lib/usePresencia'
import { usePresenciaActual } from '../Presente'
import col from './hoja-columna.module.css'
import { useTecladoHoja } from '../useTecladoHoja'

const MARCA = 'ancHoja'

export default function HojaBase({ idTitulo, cabeza, onCerrar, columna = false, puedeCerrar, children }: {
  idTitulo: string
  /** El contenido de la cabecera (junto a la ✕). Debe llevar el elemento con id `idTitulo`. */
  cabeza: ReactNode
  onCerrar: () => void
  /** Teléfono: la hoja pasa a columna (cabecera fija, cuerpo que se desplaza, pie fijo). Quien la pide dibuja el cuerpo y el pie. Sin esto la hoja es la de siempre. */
  columna?: boolean
  /** Opcional: si devuelve false, la hoja NO se cierra (✕, fondo, Escape o «atrás»); quien la usa muestra por qué (p. ej. cambios sin guardar). */
  puedeCerrar?: () => boolean
  children: (cerrar: (despues?: () => void) => void) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const pendiente = useRef<(() => void) | null>(null)
  const guardia = useRef(puedeCerrar); guardia.current = puedeCerrar
  const p = usePresenciaActual(), abierta = p ? !p.saliendo : true
  useTecladoHoja(ref)      // con el teclado abierto, la hoja queda encima del teclado y con scroll interno (la hoja ya tiene overflow-y:auto)

  useEffect(() => {
    if (!abierta) return
    const previo = document.body.style.overflow; document.body.style.overflow = 'hidden'
    ref.current?.focus({ preventScroll: true })
    history.pushState({ [MARCA]: true }, '')
    const alAtras = () => { if (guardia.current && !guardia.current()) { history.pushState({ [MARCA]: true }, ''); return } onCerrar(); const a = pendiente.current; pendiente.current = null; if (a) a() }
    window.addEventListener('popstate', alAtras)
    return () => { window.removeEventListener('popstate', alAtras); document.body.style.overflow = previo }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta])

  function cerrar(despues?: () => void) {
    if (guardia.current && !guardia.current()) return
    pendiente.current = despues ?? null
    if ((history.state as Record<string, unknown> | null)?.[MARCA]) history.back()      // dispara popstate → onCerrar + la acción pendiente
    else { onCerrar(); pendiente.current = null; despues?.() }
  }
  function tecla(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); return }
    if (e.key !== 'Tab') return
    const f = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [role="radio"]') || [])
    if (!f.length) return
    const act = document.activeElement
    if (e.shiftKey && (act === f[0] || act === ref.current)) { e.preventDefault(); f[f.length - 1].focus() }
    else if (!e.shiftKey && act === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
  }

  return (
    <>
      <div className={hoja.velo} {...(p ? atributosHoja(p, true) : {})} onClick={() => cerrar()} aria-hidden="true" />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={idTitulo} tabIndex={-1} className={`${hoja.hoja} admin-movil${columna ? ` ${col.columna}` : ''}`} {...(p ? atributosHoja(p) : {})} style={{ background: 'var(--anc-panel-solid)' }} onKeyDown={tecla}>
        <div className={hoja.asa} aria-hidden="true" />
        <div className={hoja.cabeza}>
          {cabeza}
          <button type="button" className={hoja.cerrar} onClick={() => cerrar()} aria-label="Cerrar"><X size={20} aria-hidden="true" /></button>
        </div>
        {children(cerrar)}
      </div>
    </>
  )
}
