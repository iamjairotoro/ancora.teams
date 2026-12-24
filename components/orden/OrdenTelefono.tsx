'use client'
// La herramienta «Orden del servicio» en TELÉFONO (tableros Orden-Herramienta-A y B): cabecera con «Añadir» y «⋯», una fila igual para canciones y bloques, y el pie con la duración total. Solo presenta:
// Mantener apretada una fila la levanta para moverla (el mismo arrastre del checklist, con flechas en el teclado); lo que se guarda lo decide quien usa esta lista (`onMover`).
// La usan el administrador (OrdenDelServicio) y el líder de Alabanza (lider-movil/SetlistLider), que solo abre y mueve canciones. Cada toque llama a lo que ya hacía (abrir la hoja del bloque, el menú «⋯», «Añadir»). Escritorio sigue con su panel de siempre (components/OrdenDelServicio.tsx), que usa esto solo con useTelefonoYa().
import { useRef, useState, type ReactNode } from 'react'
import { BookOpen, ChevronRight, Gift, Mic, MoreHorizontal, Pencil, Plus, Shapes, Timer } from 'lucide-react'
import type { Member, ServiceBlock } from '@/lib/types'
import { toMMSS } from '@/lib/orden/duracion'
import { TEXTOS_ORDEN_HERRAMIENTA as T, resumenOrden } from '@/lib/textos/ordenHerramienta'
import { TEXTOS_SETLIST_LIDER as TS } from '@/lib/textos/setlistLider'
import { TEXTOS_CHECKLIST as TA, movidoALaPosicion } from '@/lib/textos/checklist'
import { filasDeGrupo } from '@/lib/checklist/filas'
import { colocar } from '@/lib/checklist/arrastre'
import { useArrastreChecklist } from '../servicio-movil/useArrastreChecklist'
import arrastreUi from '../servicio-movil/checklist-lider.module.css'
import ui from './orden-telefono.module.css'

/** El ícono de un bloque según su título (MC, Prédica, Ofrenda…); cualquier otro lleva uno neutro. */
function iconoDeBloque(titulo: string | null | undefined) {
  const t = (titulo || '').toLowerCase()
  if (/mc|bienvenida|anuncio|cierre|closing/.test(t)) return Mic
  if (/pr[eé]dica|salvaci[oó]n/.test(t)) return BookOpen
  if (/ofrenda/.test(t)) return Gift
  if (/preroll/.test(t)) return Timer
  return Shapes
}

/** m:ss siempre (45:00, 59:18); el total puede pasar de 60 minutos. */
export const duracionTotalMovil = (secs: number): string => {
  const m = Math.floor(secs / 60), s = Math.round(secs % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function OrdenTelefono({ blocks, members, totalSecs, paneles, textoAnadir, ayuda, soloCanciones = false, ocupado = false, onAnadir, onMenu, onEditar, onMover }: {
  blocks: ServiceBlock[]
  members: Pick<Member, 'id' | 'nombre'>[]
  totalSecs: number
  /** Los paneles de plantillas de siempre (elegir / guardar) y su mensaje: se muestran arriba de las filas, dentro de la tarjeta. */
  paneles: ReactNode
  textoAnadir?: string
  /** Una línea bajo el resumen: cómo mover, o por qué no se puede. */
  ayuda?: string
  /** El líder: los demás bloques se ven, pero no se abren ni se mueven. */
  soloCanciones?: boolean
  /** Hay un cambio de orden guardándose. */
  ocupado?: boolean
  onAnadir?: () => void
  onMenu?: () => void
  onEditar?: (block: ServiceBlock, numeroCancion: number) => void
  /** Los ids en el orden nuevo. Sin esto, no se puede mover. */
  onMover?: (ids: string[]) => void
}) {
  const raiz = useRef<HTMLDivElement>(null), [anuncio, setAnuncio] = useState('')
  const grupos = () => [{ grupoId: null, ids: blocks.map(b => b.id) }]
  const arrastre = useArrastreChecklist({
    raiz, habilitado: !!onMover && !ocupado && blocks.length > 1, grupos, nombrados: () => [],
    alSoltarItem: (_c, id, d) => { const ids = colocar(grupos(), id, d)[0].ids; if (ids.join() !== blocks.map(b => b.id).join()) onMover?.(ids) }, alSoltarBloque: () => {},
    decir: t => setAnuncio(a => (a === t ? `${t} ` : t)), textos: { elegido: TA.arrastreElegido, cancelado: TA.arrastreCancelado, posicion: movidoALaPosicion },
  })
  const arr = arrastre.arr?.tipo === 'item' ? arrastre.arr : null, enElAire = arr ? blocks.find(b => b.id === arr.id) ?? null : null
  const numeros = new Map<string, number>(); blocks.forEach(b => { if (b.tipo === 'cancion') numeros.set(b.id, numeros.size + 1) })
  const total = duracionTotalMovil(totalSecs)
  return (
    <div className={ui.raiz} ref={raiz}>
      <p className={arrastreUi.sr} role="status" aria-live="polite">{anuncio}</p>
      <p id="ayuda-orden" className={arrastreUi.sr}>{TA.arrastreAyuda}</p>
      <div>
        <h2 className={ui.titulo}>{T.titulo}</h2>
        <p className={ui.resumen}>{resumenOrden(blocks.length, total)}</p>
        {ayuda && <p className={ui.ayuda}>{ayuda}</p>}
      </div>
      {(onAnadir || onMenu) && <div className={ui.acciones}>
        {onAnadir && <button type="button" className={`${ui.anadir} anc-bt anc-bt--p`} onClick={onAnadir}><Plus className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">{textoAnadir ?? T.anadir}</span></button>}
        {onMenu && <button type="button" className={ui.mas} onClick={onMenu} aria-label={T.accionesAria}><MoreHorizontal size={20} aria-hidden="true" /></button>}
      </div>}
      <div className={ui.tarjeta}>
        {paneles}
        {blocks.length === 0 ? <p className={ui.vacio}>{T.sinItems}</p> : (
          <section data-pos="orden" className={onMover ? ui.movible : undefined}>
          <ul className={ui.lista} data-bloque="_">
            {filasDeGrupo(blocks, null, arr && enElAire ? { id: arr.id, origen: arr.origen, dest: arr.dest, modo: arr.modo } : null, enElAire).map(f => {
              if ('hueco' in f) return <li key="hueco" data-hueco aria-hidden="true" className={arrastreUi.hueco} style={{ height: arr?.alto }} />
              const block = f.item, esCancion = block.tipo === 'cancion', numero = numeros.get(block.id) ?? numeros.size
              const song = block.song as any
              const titulo = esCancion ? (song?.nombre || block.titulo || '— canción —') : (block.titulo || 'Sin título')
              const dur = esCancion ? song?.duracion_min : block.duracion_min
              const responsable = esCancion && block.lead_id ? members.find(m => m.id === block.lead_id)?.nombre || '' : ''
              const nota = (block as any).notas || ''
              const Icono = iconoDeBloque(block.titulo)
              const suyo = esCancion || !soloCanciones, abre = suyo && !!onEditar, mueve = suyo && !!onMover
              const cuerpo = (
                <>
                  {esCancion
                    ? <span className={`${ui.marca} ${ui.numero}`} aria-hidden="true">{numero}</span>
                    : <span className={`${ui.marca} ${ui.icono}`} aria-hidden="true"><Icono size={18} /></span>}
                  <span className={ui.txt}>
                    <span className={ui.nm}>{titulo}</span>
                    {!esCancion ? <span className={ui.sub}>{T.bloque}</span> : responsable ? <span className={ui.sub}>{responsable}</span> : null}
                    {nota && <span className={ui.nota}><Pencil size={13} aria-label={T.nota} role="img" /><span>{nota}</span></span>}
                  </span>
                  <span className={ui.dur}>{dur ? toMMSS(dur) : '—'}</span>
                  {abre && <ChevronRight className={ui.flecha} size={18} aria-hidden="true" />}
                </>
              )
              return (
                <li key={block.id} data-item={block.id} className={f.levantado ? arrastreUi.levantado : undefined} {...(mueve ? arrastre.propsItem('orden', block.id, titulo, false) : {})}>
                  {abre
                    ? <button type="button" className={ui.fila} data-foco aria-describedby={mueve ? 'ayuda-orden' : undefined} onKeyDown={mueve ? arrastre.tecladoItem('orden', block.id, titulo, false) : undefined} onClick={() => onEditar!(block, numero)}>{cuerpo}</button>
                    : <div className={`${ui.fila} ${ui.fija}`}>{cuerpo}</div>}
                </li>
              )
            })}
          </ul>
          </section>
        )}
        {blocks.length > 0 && (
          <div className={ui.pie}>
            <span className={ui.pieK}>{T.duracionTotal}</span>
            <span className={ui.pieV}>{total}</span>
          </div>
        )}
      </div>
    </div>
  )
}
