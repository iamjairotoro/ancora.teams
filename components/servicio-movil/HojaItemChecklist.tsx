'use client'
// La hoja «Editar ítem» del checklist del líder (teléfono): el texto del ítem (también si ya está marcado: editar NO desmarca ni borra quién y cuándo lo marcó; el servidor solo cambia `texto`) y, si está marcado,
// «Marcado por X · hora» con «Desmarcar». Solo presenta y avisa: lo guarda ChecklistLider por /api/admin/checklist (nada directo en la base). Usa la hoja de siempre (HojaBase).
import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import HojaBase from '../admin-movil/HojaBase'
import { TEXTOS_CHECKLIST as T, loMarcasteTu, marcadoPorBanner } from '@/lib/textos/checklist'
import ui from './hoja-item-checklist.module.css'

export default function HojaItemChecklist({ texto, marca, bloques, onMoverA, encargado, onAsignar, onDuplicar, onEliminar, onGuardar, onDesmarcar, onCerrar }: {
  texto: string
  /** Quién y a qué hora (ya formateada) si está marcado; null si no. */
  marca: { quien: string | null; yo: boolean; hora: string } | null
  /** Los bloques a los que se puede mandar el ítem (con el actual marcado). */
  bloques: { clave: string; etiqueta: string; activo: boolean }[]
  onMoverA: (clave: string) => Promise<boolean>
  /** Las personas que se pueden poner de encargado (las de ESA posición ese día) y quién lo es hoy; null = el ítem no tiene posición («General»): no hay encargado. */
  encargado: { actual: string | null; opciones: { id: string; nombre: string; pendiente: boolean }[] } | null
  /** Pone (o quita, con null) al encargado; true si se guardó. */
  onAsignar: (id: string | null) => Promise<boolean>
  /** Duplica y devuelve true si se hizo (la hoja se cierra). */
  onDuplicar: () => Promise<boolean>
  /** Elimina (con su aviso y su «Deshacer») y devuelve true si se hizo (la hoja se cierra). */
  onEliminar: () => Promise<boolean>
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
  const [ocupado, setOcupado] = useState(false)      // una acción de la hoja en curso (mover, duplicar, eliminar)
  // «Bloque» es una fila con el valor de hoy; al tocarla se despliegan las opciones ahí mismo. Al elegir se pliega (si no se guardó, sigue abierta) y el foco vuelve a la fila cuando deja de estar deshabilitada.
  const [abierto, setAbierto] = useState(false), filaBloque = useRef<HTMLButtonElement>(null), volverALaFila = useRef(false)
  useEffect(() => { if (!ocupado && volverALaFila.current) { volverALaFila.current = false; filaBloque.current?.focus({ preventScroll: true }) } }, [ocupado])
  const mover = (clave: string) => void hacer(async () => { const ok = await onMoverA(clave); if (ok) { volverALaFila.current = true; setAbierto(false) } })
  const hacer = async (f: () => Promise<unknown>) => { if (ocupado || guardando) return false; setOcupado(true); setError(false); try { return await f() } finally { setOcupado(false) } }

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
          <div className={ui.desplegable}>
            <button ref={filaBloque} type="button" className={ui.filaValor} aria-expanded={abierto} aria-controls={`${id}-bloques`} disabled={ocupado || guardando} onClick={() => setAbierto(a => !a)}>
              <span className={ui.etiqueta}>{T.bloque}</span> <span className={ui.valor}>{bloques.find(b => b.activo)?.etiqueta}</span><ChevronDown size={18} className={ui.flecha} aria-hidden="true" />
            </button>
            <div id={`${id}-bloques`} className={ui.opciones} role="group" aria-label={T.bloque} hidden={!abierto}>
              {bloques.map(b => <button key={b.clave} type="button" className={ui.opcion} aria-pressed={b.activo} disabled={ocupado || guardando} onClick={() => { if (b.activo) setAbierto(false); else mover(b.clave) }}><span>{b.etiqueta}</span>{b.activo && <Check size={18} aria-hidden="true" />}</button>)}
            </div>
          </div>
          {encargado && (
            <div className={ui.campo}><span className={ui.etiqueta}>{T.encargado}</span>
              <div className={ui.chips} role="group" aria-label={T.encargado}>
                <button type="button" className={`${ui.chip}${encargado.actual === null ? ` ${ui.chipOn}` : ''}`} aria-pressed={encargado.actual === null} disabled={ocupado || guardando} onClick={() => { if (encargado.actual !== null) void hacer(() => onAsignar(null)) }}>{T.sinAsignar}</button>
                {encargado.opciones.map(o => { const on = encargado.actual === o.id; return <button key={o.id} type="button" className={`${ui.chip}${on ? ` ${ui.chipOn}` : ''}`} aria-pressed={on} disabled={ocupado || guardando} onClick={() => { if (!on) void hacer(() => onAsignar(o.id)) }}>{o.pendiente ? `${o.nombre} · ${T.pendienteCorto}` : o.nombre}</button> })}
              </div>
              {encargado.opciones.length === 0 && <p className={ui.ayuda}>{T.nadieEnLaPosicion}</p>}
            </div>
          )}
          <div className={ui.acciones}>
            <button type="button" className={ui.accion} disabled={ocupado || guardando} onClick={() => void hacer(onDuplicar).then(ok => { if (ok) cerrar() })}>{T.duplicar}</button>
            <button type="button" className={ui.accion} disabled={ocupado || guardando} onClick={() => void hacer(onEliminar).then(ok => { if (ok) cerrar() })}>{T.eliminar}</button>
          </div>
          {error && <p role="alert" className={ui.error}>{T.noSePudoGuardar}</p>}
          <div className={ui.pie}><button type="submit" className={ui.guardar} disabled={guardando || ocupado || !valor.trim()}>{T.listo}</button></div>
        </form>
      )}
    </HojaBase>
  )
}
