'use client'
// La hoja «Editar ítem» del checklist del líder (teléfono): el texto del ítem (también si ya está marcado: editar NO desmarca ni borra quién y cuándo lo marcó; el servidor solo cambia `texto`) y, si está marcado,
// «Marcado por X · hora» con «Desmarcar». Solo presenta y avisa: lo guarda ChecklistLider por /api/admin/checklist (nada directo en la base). Usa la hoja de siempre (HojaBase).
import { useId, useState } from 'react'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import HojaBase from '../admin-movil/HojaBase'
import { TEXTOS_CHECKLIST as T, loMarcasteTu, marcadoPorBanner } from '@/lib/textos/checklist'
import ui from './hoja-item-checklist.module.css'

export default function HojaItemChecklist({ texto, marca, onGuardar, onDesmarcar, onCerrar }: {
  texto: string
  /** Quién y a qué hora (ya formateada) si está marcado; null si no. */
  marca: { quien: string | null; yo: boolean; hora: string } | null
  onGuardar: (texto: string) => Promise<boolean>
  /** Quita la marca (el ítem vuelve a estar pendiente; se borra quién y cuándo). */
  onDesmarcar: () => Promise<boolean>
  onCerrar: () => void
}) {
  const id = useId()
  const [valor, setValor] = useState(texto)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(false)
  const [quitando, setQuitando] = useState(false)

  async function guardar(cerrar: (d?: () => void) => void) {
    if (!valor.trim() || guardando) return
    setGuardando(true); setError(false)
    const ok = await onGuardar(valor)
    setGuardando(false)
    if (ok) cerrar(); else setError(true)
  }

  async function desmarcar() {
    if (quitando || guardando) return
    setQuitando(true); setError(false)
    const ok = await onDesmarcar()
    setQuitando(false)
    if (!ok) setError(true)
  }

  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} cabeza={<h2 id={id} className={hoja.titulo}>{T.editarItem}</h2>}>
      {cerrar => (
        <form className={ui.form} onSubmit={e => { e.preventDefault(); void guardar(cerrar) }}>
          {marca && <div className={ui.marca}><span>{marca.yo ? loMarcasteTu(marca.hora) : marcadoPorBanner(marca.quien || '—', marca.hora)}</span><button type="button" className={ui.desmarcar} disabled={quitando || guardando} onClick={() => void desmarcar()}>{T.desmarcar}</button></div>}
          <label className={ui.campo}><span className={ui.etiqueta}>{T.queHayQueHacer}</span>
            <input className={ui.entrada} value={valor} onChange={e => setValor(e.target.value)} placeholder={T.escribeItem} maxLength={200} autoFocus />
          </label>
          {error && <p role="alert" className={ui.error}>{T.noSePudoGuardar}</p>}
          <div className={ui.pie}><button type="submit" className={ui.guardar} disabled={guardando || !valor.trim()}>{T.guardar}</button></div>
        </form>
      )}
    </HojaBase>
  )
}
