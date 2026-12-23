'use client'
// El menú de una parte en el editor del teléfono (tocar su nombre): cambiar el tipo, renumerar los versos o borrarla. Lo usan los modos Letra y Acordes.
import { borrarSeccion, cambiarTipoSeccion, estructura, renumerarVersos, tipoDeNombre, TIPOS_SECCION, type Documento } from '@/lib/editorAcordes'
import { TEXTOS_EDITOR as T } from '@/lib/textos/editorAcordes'
import ui from './editor-cancion-movil.module.css'

export default function MenuSeccion({ doc, seccion, onCambio, onCerrar }: { doc: Documento; seccion: number; onCambio: (d: Documento, aviso?: string) => void; onCerrar: () => void }) {
  const sec = estructura(doc.texto).secciones[seccion], esVerso = tipoDeNombre(sec.nombre) === 'verso'
  return (
    <div className={ui.velo} role="presentation" onClick={onCerrar}>
      <div className={ui.hojaSec} role="dialog" aria-modal="true" aria-label={T.seccionDe(sec.nombre)} onClick={e => e.stopPropagation()}>
        <h3>{sec.nombre}</h3>
        <p className={ui.secEt}>{T.cambiarTipo}</p>
        <div className={ui.tipos}>
          {TIPOS_SECCION.map(tp => <button key={tp} type="button" aria-pressed={tipoDeNombre(sec.nombre) === tp} onClick={() => { const d = cambiarTipoSeccion(doc, seccion, tp); if (d && d !== doc) onCambio(d); onCerrar() }}>{T.tiposSeccion[tp]}</button>)}
        </div>
        {esVerso && <button type="button" className={ui.fila2} onClick={() => { const d = renumerarVersos(doc); if (d !== doc) onCambio(d); onCerrar() }}>{T.renumerarVersos}</button>}
        <button type="button" className={`${ui.fila2} ${ui.peligro}`} onClick={() => { const r = borrarSeccion(doc, seccion); if (r) onCambio(r.doc, T.seccionBorrada(r.nombre, r.quitados.acordes, r.quitados.interludios)); onCerrar() }}>{T.borrarSeccion}</button>
        <button type="button" className={ui.fila2} onClick={onCerrar}>{T.cerrar}</button>
      </div>
    </div>
  )
}
