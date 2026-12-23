'use client'
// Una hoja que sube desde abajo, para teclado y lector de pantalla: el foco entra, Tab no se sale, Escape la cierra y al cerrarla el foco vuelve a donde estaba.
import { useEffect, useRef, type KeyboardEvent } from 'react'

export function useHoja(onCerrar: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    return () => { if (previo?.isConnected) previo.focus({ preventScroll: true }) }
  }, [])
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCerrar(); return }
    if (e.key !== 'Tab') return
    const f = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []), a = document.activeElement
    if (f.length && e.shiftKey && (a === f[0] || a === ref.current)) { e.preventDefault(); f[f.length - 1].focus() } else if (f.length && !e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
  }
  return { ref, tabIndex: -1, onKeyDown }
}
