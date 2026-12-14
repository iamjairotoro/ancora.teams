'use client'
// La hoja «Opciones del bloque» del checklist del líder (teléfono): el nombre, Subir / Bajar / Marcar todo y «Eliminar bloque» (con el aviso de cuántos ítems se van con él). Solo presenta y avisa: cada acción
// la hace ChecklistLider con las mismas acciones de siempre por /api/admin/checklist (renombrar-grupo, ordenar-grupos, marcar-grupo, eliminar-grupo). «Listo» guarda el nombre y cierra. Usa la hoja de siempre (HojaBase).
import { useId, useState } from 'react'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import HojaBase from '../admin-movil/HojaBase'
import { TEXTOS_CHECKLIST as T, avisoEliminarBloque } from '@/lib/textos/checklist'
import ui from './hoja-item-checklist.module.css'

export default function HojaBloqueChecklist({ titulo, nItems, todoMarcado, puedeSubir, puedeBajar, onSubir, onBajar, onMarcarTodo, onEliminar, onGuardar, onCerrar }: {
  titulo: string
  nItems: number
  todoMarcado: boolean
  puedeSubir: boolean
  puedeBajar: boolean
  onSubir: () => Promise<unknown>
  onBajar: () => Promise<unknown>
  onMarcarTodo: () => Promise<unknown>
  /** Elimina el bloque (con su aviso y su «Deshacer») y devuelve true si se hizo (la hoja se cierra). */
  onEliminar: () => Promise<boolean>
  /** Guarda el nombre nuevo; si no cambió, no se llama. */
  onGuardar: (titulo: string) => Promise<boolean>
  onCerrar: () => void
}) {
  const id = useId()
  const [valor, setValor] = useState(titulo)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState(false)
  const hacer = async <R,>(f: () => Promise<R>): Promise<R | false> => { if (ocupado) return false; setOcupado(true); setError(false); try { return await f() } finally { setOcupado(false) } }

  async function listo(cerrar: (d?: () => void) => void) {
    if (!valor.trim() || ocupado) return
    if (valor.trim() === titulo.trim()) { cerrar(); return }
    const ok = await hacer(() => onGuardar(valor))
    if (ok) cerrar(); else setError(true)
  }

  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} cabeza={<h2 id={id} className={hoja.titulo}>{T.opcionesDelBloque}</h2>}>
      {cerrar => (
        <form className={ui.form} onSubmit={e => { e.preventDefault(); void listo(cerrar) }}>
          <label className={ui.campo}><span className={ui.etiqueta}>{T.nombreDelBloque}</span>
            <input className={ui.entrada} value={valor} onChange={e => setValor(e.target.value)} placeholder={T.tituloSeccion} maxLength={200} />
          </label>
          <div className={ui.acciones3}>
            <button type="button" className={ui.accion} disabled={ocupado || !puedeSubir} onClick={() => void hacer(onSubir)}>{T.subir}</button>
            <button type="button" className={ui.accion} disabled={ocupado || !puedeBajar} onClick={() => void hacer(onBajar)}>{T.bajar}</button>
            <button type="button" className={ui.accion} disabled={ocupado || nItems === 0} onClick={() => void hacer(onMarcarTodo)}>{todoMarcado ? T.desmarcarTodo : T.marcarTodo}</button>
          </div>
          <div className={ui.avisoFila}><span>{avisoEliminarBloque(nItems)}</span><button type="button" className={ui.eliminarBloque} disabled={ocupado} onClick={() => void hacer(onEliminar).then(ok => { if (ok) cerrar() })}>{T.eliminarSeccion}</button></div>
          {error && <p role="alert" className={ui.error}>{T.noSePudoGuardar}</p>}
          <div className={ui.pie}><button type="submit" className={ui.guardar} disabled={ocupado || !valor.trim()}>{T.listo}</button></div>
        </form>
      )}
    </HojaBase>
  )
}
