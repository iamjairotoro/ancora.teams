'use client'
// «Aa» de la ficha en teléfono: las mismas preferencias de lectura de siempre (fuente, tamaño, interlineado, modo escenario; por persona) en la hoja de abajo de la app. El contenido lo pasa el panel, que es el mismo de la ventana de escritorio.
import type { ReactNode } from 'react'
import HojaBase from '@/components/admin-movil/HojaBase'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { TEXTOS_DATOS as T } from '@/lib/textos/datosCancion'
import ui from './ficha-hojas.module.css'

export default function FichaLecturaHoja({ onCerrar, children }: { onCerrar: () => void; children: ReactNode }) {
  return (
    <HojaBase idTitulo="ficha-lectura" onCerrar={onCerrar} cabeza={<div><h2 id="ficha-lectura" className={hoja.titulo}>{T.lectura}</h2><p className={ui.ayuda}>{T.lecturaAyuda}</p></div>}>
      {() => <div className={`anc ${ui.lectura}`}>{children}</div>}
    </HojaBase>
  )
}
