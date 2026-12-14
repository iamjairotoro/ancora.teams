'use client'
// La hoja «Mover a…» del checklist del líder (teléfono): una fila de 64 px por bloque de destino (con la posición debajo y una flecha) y «Cancelar». Sirve para un ítem y para los elegidos en «Seleccionar varios». Solo presenta:
// elegir un destino llama a `onElegir` y ChecklistLider manda la acción de siempre (mover-item o mover-items). Usa la hoja de siempre (HojaBase).
import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import HojaBase from '../admin-movil/HojaBase'
import { TEXTOS_CHECKLIST as T } from '@/lib/textos/checklist'
import ui from './hoja-item-checklist.module.css'

export default function HojaMoverChecklist({ titulo, aviso, destinos, onElegir, onCerrar }: {
  titulo: string
  /** Una nota breve sobre la lista (por ejemplo, por qué hay pocas opciones). */
  aviso?: string | null
  destinos: { clave: string; nombre: string; sub: string }[]
  /** Devuelve true si se movió (la hoja se cierra). */
  onElegir: (clave: string) => Promise<boolean>
  onCerrar: () => void
}) {
  const id = useId()
  const [ocupado, setOcupado] = useState(false)
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} cabeza={<h2 id={id} className={hoja.titulo}>{titulo}</h2>}>
      {cerrar => (
        <div className={ui.form}>
          {aviso && <p className={ui.ayuda}>{aviso}</p>}
          <div className={ui.destinos}>
            {destinos.map(d => (
              <button key={d.clave} type="button" className={ui.destino} disabled={ocupado} onClick={async () => { if (ocupado) return; setOcupado(true); const ok = await onElegir(d.clave); setOcupado(false); if (ok) cerrar() }}>
                <span className={ui.destinoTextos}><span className={ui.destinoNombre}>{d.nombre}</span>{d.sub && <span className={ui.destinoSub}>{d.sub}</span>}</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            ))}
          </div>
          <button type="button" className={ui.secundario} onClick={() => cerrar()}>{T.cancelar}</button>
        </div>
      )}
    </HojaBase>
  )
}
