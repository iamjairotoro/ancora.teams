'use client'
// La cabecera de la ficha de la canción del ADMINISTRADOR en teléfono: «‹ Canciones» y la cápsula (Adjuntos, Lectura, Más) arriba; debajo, el título y UNA línea con artista, tono, bpm y compás que al tocarla abre la hoja «Datos».
// Solo dibuja y reenvía. Lo que la canción no tiene no se muestra. Sin `onDatos` u `onMas` (quien no administra) la línea es texto y la cápsula no trae «Más». El escritorio no la usa.
import { ChevronLeft, ChevronRight, MoreHorizontal, Paperclip } from 'lucide-react'
import PuntoActualizando from '@/components/servicio-movil/PuntoActualizando'
import type { Song } from '@/lib/types'
import { TEXTOS_CANCIONES_ADMIN as T } from '@/lib/textos/cancionesAdmin'
import { lineaDeDatos, TEXTOS_DATOS as D } from '@/lib/textos/datosCancion'

export default function FichaCabeceraMovil({ cancion, onVolver, onDatos, onAdjuntos, onLectura, onMas, adjuntos = 0, menuAbierto = false, actualizando = false }: {
  cancion: Song; onVolver: () => void; onDatos?: () => void; onAdjuntos: () => void; onLectura: () => void; onMas?: () => void; adjuntos?: number; menuAbierto?: boolean; actualizando?: boolean
}) {
  const linea = lineaDeDatos(cancion)
  return (
    <>
      <div className="anc-fichaCab" data-ficha="cabecera">
        <button type="button" className="anc-fichaCab__volver" onClick={onVolver}><ChevronLeft size={18} aria-hidden="true" />{T.fichaVolver}</button>
        <div className="anc-fichaCaps" role="group" aria-label={D.capsula}>
          <button type="button" onClick={onAdjuntos} aria-label={D.adjuntos(adjuntos)} aria-haspopup="dialog"><Paperclip size={20} aria-hidden="true" />{adjuntos > 0 && <span className="anc-fichaCaps__n" aria-hidden="true">{adjuntos > 99 ? '99+' : adjuntos}</span>}</button>
          <button type="button" onClick={onLectura} aria-label={D.lectura} aria-haspopup="dialog"><span aria-hidden="true">Aa</span></button>
          {onMas && <button type="button" onClick={onMas} aria-label={D.mas} aria-haspopup="dialog" aria-expanded={menuAbierto}><MoreHorizontal size={20} aria-hidden="true" /></button>}
        </div>
      </div>
      <div className="anc-fichaTit" data-ficha="titulo">
        <h1 className="anc-fichaTit__titulo">{cancion.nombre}{actualizando && <PuntoActualizando />}</h1>
        {onDatos
          ? <button type="button" className="anc-fichaTit__datos" onClick={onDatos} aria-haspopup="dialog" aria-label={linea ? `${D.editarDatos}: ${linea}` : D.agregarDatos}><span>{linea || D.agregarDatos}</span><ChevronRight size={16} aria-hidden="true" /></button>
          : linea && <p className="anc-fichaTit__datos"><span>{linea}</span></p>}
      </div>
    </>
  )
}
