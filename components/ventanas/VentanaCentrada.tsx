'use client'
// La ventana centrada de teléfono (mockup Ventanas-A, 2 y 3): una pregunta corta (dos botones: secundario gris y primario claro) o un mensaje de resultado (un solo botón). Lo corto va al centro; lo largo sigue siendo
// hoja o pantalla. Comportamiento común con HojaBase: role="alertdialog", el foco entra y no sale con Tab, se cierra con Escape, tocando el fondo o con el gesto «atrás» (agrega una entrada al historial y la quita al cerrar).
// Cerrar sin elegir cuenta como cancelar (`onCerrar`). Va por portal a <body>.
// Va dentro de <Presente> (components/Presente.tsx): entra con un fundido y una escala de .96 a 1 y sale con una salida más corta (app/ancora-movimiento.css). Mientras sale no recibe toques; el historial, el foco y el bloqueo del desplazamiento
// se sueltan en cuanto empieza a salir (el efecto depende de `abierta`) y se vuelven a tomar si se reabre a mitad de la salida.
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Bell, Check, CheckCircle2, Info, Trash2, X } from 'lucide-react'
import { atributosHoja } from '@/lib/usePresencia'
import { usePresenciaActual } from '../Presente'
import ui from './ventanas.module.css'

const MARCA = 'ancVentana'
/** Ícono del botón según SU TEXTO (solo si el texto lo admite): confirmar/guardar/aceptar → Check; cancelar/cerrar → X. El resto («Eliminar», «Quitar», «Vaciar», «Archivar», «Notificar», «Continuar»…) va sin ícono y con el texto centrado:
 *  una marca de visto sobre «Eliminar» diría lo contrario de lo que hace. No se inventan íconos: solo los dos que ya usan las hojas. */
export function iconoDeBoton(texto: string): 'check' | 'x' | null {
  const t = texto.trim().toLocaleLowerCase('es')
  return /^(confirmar|confirmo|guardar|aceptar|listo)$/.test(t) ? 'check' : /^(cancelar|cerrar)$/.test(t) ? 'x' : null
}
export type TonoVentana = 'info' | 'ok' | 'error' | 'aviso' | 'peligro'
export interface BotonVentana { texto: string; primario?: boolean; peligro?: boolean; /** Se llama DESPUÉS de cerrar la ventana (ya sin su entrada del historial). */ onClick: () => void; /** Se llama al tocar, ANTES de cerrar (para anotar la decisión). */ antes?: () => void; /** Botón apagado (p. ej. «Bloquear fecha» sin motivo). Opcional: sin él nada cambia. */ desactivado?: boolean }

const ICONOS: Record<TonoVentana, ReactNode> = { info: <Bell size="1.25rem" aria-hidden="true" />, ok: <CheckCircle2 size="1.25rem" aria-hidden="true" />, error: <AlertTriangle size="1.25rem" aria-hidden="true" />, aviso: <Info size="1.25rem" aria-hidden="true" />, peligro: <Trash2 size="1.25rem" aria-hidden="true" /> }

export default function VentanaCentrada({ titulo, texto, tono = 'info', botones, onCerrar, children, controlada = false, ocupado = false, error, sinIcono = false, compacta = false }: {
  titulo: string; texto?: string; tono?: TonoVentana; botones: BotonVentana[]; onCerrar: () => void; children?: ReactNode
  /** Modo CONTROLADA (confirmaciones que guardan, como las del portal): sin historial, los botones no cierran solos —quien la usa la cierra cuando termina—, mientras está `ocupado` nada cancela ni se pulsa dos veces, y `error` se dice dentro. El foco entra en el primer botón (la acción segura). */
  controlada?: boolean; ocupado?: boolean; error?: string | null
  /** Sin el círculo del ícono arriba (la ventana de Plantillas, Checklist-Plantillas-A). */
  sinIcono?: boolean
  /** Versión baja para formularios cortos (la ventana del motivo de «Bloquear fecha»): título y apoyo más chicos y los dos botones en una fila, con el secundario más liviano. Sin ella, la ventana es la de siempre. */
  compacta?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const idT = useId()
  const pendiente = useRef<(() => void) | null>(null)
  const p = usePresenciaActual(), abierta = p ? !p.saliendo : true

  useEffect(() => {
    if (!abierta) return
    const previo = document.body.style.overflow; document.body.style.overflow = 'hidden'
    if (controlada) {
      const antes = document.activeElement as HTMLElement | null
      ref.current?.querySelector<HTMLElement>('button')?.focus()
      return () => { document.body.style.overflow = previo; antes?.focus?.() }
    }
    ref.current?.focus({ preventScroll: true })
    history.pushState({ [MARCA]: true }, '')
    const alAtras = () => { onCerrar(); const a = pendiente.current; pendiente.current = null; if (a) a() }
    window.addEventListener('popstate', alAtras)
    return () => { window.removeEventListener('popstate', alAtras); document.body.style.overflow = previo }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta])

  /** Cierra (quitando la entrada del historial) y luego actúa. */
  function cerrar(despues?: () => void) {
    if (controlada) { if (!ocupado) onCerrar(); return }
    pendiente.current = despues ?? null
    if ((history.state as Record<string, unknown> | null)?.[MARCA]) history.back()
    else { onCerrar(); pendiente.current = null; despues?.() }
  }
  function tecla(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); return }
    if (e.key !== 'Tab') return
    const f = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled])') || [])
    if (!f.length) return
    const act = document.activeElement
    if (e.shiftKey && (act === f[0] || act === ref.current)) { e.preventDefault(); f[f.length - 1].focus() }
    else if (!e.shiftKey && act === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
  }
  if (typeof document === 'undefined') return null
  return createPortal(
    <div className={ui.velo} {...(p ? atributosHoja(p, true, 'ventana') : {})} onClick={e => { if (e.target === e.currentTarget) cerrar() }}>
      <div ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={idT} tabIndex={-1} className={`${ui.ventana} ${compacta ? ui.compacta : ''} admin-movil`} {...(p ? atributosHoja(p, false, 'ventana') : {})} onKeyDown={tecla}>
        {!sinIcono && <span className={`${ui.icono} ${ui[tono] ?? ''}`}>{ICONOS[tono]}</span>}
        <h2 id={idT} className={ui.titulo}>{titulo}</h2>
        {texto && <p className={ui.texto}>{texto}</p>}
        {children && <div className={ui.cuerpo}>{children}</div>}
        {error && <p role="alert" className={ui.error}>{error}</p>}
        <div className={ui.botones}>
          {botones.map(b => { const ic = iconoDeBoton(b.texto); return <button key={b.texto} type="button" disabled={(controlada && ocupado) || !!b.desactivado} aria-busy={controlada && ocupado && b.primario ? true : undefined} className={`anc-bt ${b.primario ? 'anc-bt--p' : 'anc-bt--s'}${b.primario && b.peligro ? ` ${ui.peligroBtn}` : ''}${ic ? '' : ' anc-bt--c'}`} onClick={() => { if (controlada) { b.onClick(); return } b.antes?.(); cerrar(b.onClick) }}>{ic === 'check' ? <Check className="anc-bt__ico" aria-hidden="true" /> : ic === 'x' ? <X className="anc-bt__ico" aria-hidden="true" /> : null}<span className="anc-bt__txt">{b.texto}</span></button> })}
        </div>
      </div>
    </div>, document.body)
}
