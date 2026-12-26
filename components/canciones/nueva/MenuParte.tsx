'use client'
// La hoja de una parte (tocar su nombre, o su círculo cuando ya está activo): nombre o número, subir, bajar, repetir aquí, duplicar y quitar. Habla de UN lugar: subir, bajar y repetir tocan solo esa aparición.
// Solo presentación: quien la usa hace el cambio (lib/ordenPartes.ts).
import { ArrowDown, ArrowUp, CircleMinus, CopyPlus, Pencil, Repeat, X } from 'lucide-react'
import { TEXTOS_PARTES as T } from '@/lib/textos/partesCancion'
import type { ParteTira } from '../lectura/TiraPartes'
import coloresUi from '../lectura/partes.module.css'
import { useHoja } from './useHoja'
import ui from './menu-parte.module.css'

type Props = {
  parte: ParteTira; lugar: number; total: number; veces: number; puedeAgregar: boolean; puedeSubir: boolean; puedeBajar: boolean
  onNombre: () => void; onMover: (delta: -1 | 1) => void; onRepetir: () => void; onDuplicar: () => void; onQuitar: () => void; onCerrar: () => void
}

export default function MenuParte({ parte, lugar, total, veces, puedeAgregar, puedeSubir, puedeBajar, onNombre, onMover, onRepetir, onDuplicar, onQuitar, onCerrar }: Props) {
  const hoja = useHoja(onCerrar), fila = (Icono: typeof X, titulo: string, ayuda: string, hacer: () => void, o: { apagada?: boolean; peligro?: boolean } = {}) => (
    <button type="button" className={`${ui.fila} ${o.peligro ? ui.peligro : ''}`} onClick={hacer} disabled={o.apagada}>
      <span className={ui.icono} aria-hidden="true"><Icono size={20} /></span>
      <span className={ui.texto}><span className={ui.titulo}>{titulo}</span><span className={ui.ayuda}>{ayuda}</span></span>
    </button>
  )
  return (
    <div className={ui.velo} onClick={onCerrar}>
      <div {...hoja} className={`${coloresUi.colores} ${ui.hoja}`} role="dialog" aria-modal="true" aria-label={T.hoja(parte.nombre)} data-hoja-parte="parte" onClick={e => e.stopPropagation()}>
        <div className={ui.cab}>
          <span className={ui.circ} data-parte={parte.clave} aria-hidden="true">{parte.abrev}</span>
          <div className={ui.quien}><span className={ui.nombre}>{parte.nombre}</span><span className={ui.pos} role="status">{T.lugar(lugar, total, veces)}</span></div>
          <button type="button" className={ui.cerrar} onClick={onCerrar} aria-label={T.cerrar}><X size={18} aria-hidden="true" /></button>
        </div>
        {fila(Pencil, T.cambiarNombre, veces > 1 ? T.enSusLugares(veces) : T.cambiarNombreAyuda, onNombre)}
        <div className={ui.par} role="group" aria-label={T.mover}>
          <button type="button" className={ui.fila} onClick={() => onMover(-1)} disabled={!puedeSubir}><span className={ui.icono} aria-hidden="true"><ArrowUp size={20} /></span><span className={ui.titulo}>{T.subir}</span></button>
          <button type="button" className={ui.fila} onClick={() => onMover(1)} disabled={!puedeBajar}><span className={ui.icono} aria-hidden="true"><ArrowDown size={20} /></span><span className={ui.titulo}>{T.bajar}</span></button>
        </div>
        {fila(Repeat, T.repetir, puedeAgregar ? T.repetirAyuda : T.limite, onRepetir, { apagada: !puedeAgregar })}
        {fila(CopyPlus, T.duplicar, puedeAgregar ? T.duplicarAyuda : T.limite, onDuplicar, { apagada: !puedeAgregar })}
        {fila(CircleMinus, T.quitar, parte.repetida ? T.quitarRepeticion : veces > 1 ? T.quitarPregunta : T.quitarUnica, onQuitar, { peligro: true })}
      </div>
    </div>
  )
}
