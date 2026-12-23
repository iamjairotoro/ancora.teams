'use client'
// El modo Letra del teléfono (canciones, etapa 4): cada línea es su propio campo y se corrige una a la vez. Intro divide, Borrar al principio junta, pegar varias líneas las separa. Los acordes no se ven aquí, pero cada uno se queda con su palabra
// (lib/editorLetraMovil.ts); si alguno queda dudoso, su línea lo dice.
import { useEffect, useMemo, useRef } from 'react'
import { mostrarAcorde } from '@/lib/acordes'
import { estructura, lineasDeCompas, type Documento } from '@/lib/editorAcordes'
import { encabezadoSolo, esInstrumental, porRevisar, visible } from '@/lib/editorLetraMovil'
import { TEXTOS_EDITOR as T } from '@/lib/textos/editorAcordes'
import type { EdicionLetra } from './useEdicionLetra'
import RepeticionParte from './RepeticionParte'
import { fueraDelOrden, lugaresDe } from '@/lib/ordenPartes'
import { TEXTOS_PARTES } from '@/lib/textos/partesCancion'
import pt from './partes-editor.module.css'
import ui from './editor-cancion-movil.module.css'
import le from './modo-letra.module.css'

type Props = {
  doc: Documento
  letra: EdicionLetra
  tono: string
  notacion: 'american' | 'number'
  onParte: (lugar: number) => void             // la hoja de ese lugar
  onIr: (lugar: number) => void
  onMostrar: (parte: number) => void           // agregar al orden una parte que el músico no ve
  resaltada: number | null                     // la línea donde se estaba en el modo Acordes
  onDeshacer: () => void
  onRehacer: () => void
}

export default function ModoLetra({ doc, letra, tono, notacion, onParte, onIr, onMostrar, resaltada, onDeshacer, onRehacer }: Props) {
  const raiz = useRef<HTMLDivElement>(null)
  const est = useMemo(() => estructura(doc.texto), [doc.texto]), lugares = lugaresDe(doc), { abierta, conFoco } = letra

  // La línea activa siempre a la vista entre la cabecera y la barra de abajo: al tocarla, al crecer y al abrirse el teclado (el cuerpo cambia de alto).
  const aLaVista = useRef(() => {}); aLaVista.current = () => {
    const a = document.activeElement, cont = raiz.current?.closest<HTMLElement>('[data-cuerpo]')
    if (!cont || !(a instanceof HTMLTextAreaElement) || !raiz.current!.contains(a)) return
    const r = a.getBoundingClientRect(), c = cont.getBoundingClientRect()
    if (r.bottom > c.bottom - 12) cont.scrollTop += Math.min(r.bottom - c.bottom + 12, r.top - c.top - 8); else if (r.top < c.top + 8) cont.scrollTop -= c.top + 8 - r.top
  }
  useEffect(() => { aLaVista.current() }, [abierta, conFoco])
  useEffect(() => {
    const cont = raiz.current?.closest<HTMLElement>('[data-cuerpo]'); if (!cont || typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(() => aLaVista.current()); o.observe(cont); return () => o.disconnect()
  }, [])
  // Lo que React no avisa: el Deshacer del teclado (agitar el iPhone, tres dedos) usa el mismo historial que el botón, y Borrar al principio también llega así en Android.
  const alAntes = useRef((_e: InputEvent) => {}); alAntes.current = e => {
    const a = e.target
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); (e.inputType === 'historyUndo' ? onDeshacer : onRehacer)(); return }
    if (a instanceof HTMLTextAreaElement && e.inputType === 'deleteContentBackward' && a.selectionStart === 0 && a.selectionEnd === 0 && letra.unir(Number(a.dataset.campo))) e.preventDefault()
  }
  useEffect(() => { const c = raiz.current, f = (e: Event) => alAntes.current(e as InputEvent); c?.addEventListener('beforeinput', f); return () => c?.removeEventListener('beforeinput', f) }, [])

  const campo = (linea: number, id: string, valor: string, nombre: string) => {
    const marcar = (a: HTMLTextAreaElement) => { letra.sel.current = { s: a.selectionStart, e: a.selectionEnd } }
    return (
      <span className={le.campo} data-texto={valor}>
        <textarea rows={1} data-campo={linea} data-id={id} value={valor} aria-label={T.lineaDe(nombre)} placeholder={T.escribeLinea} spellCheck={false} autoCapitalize="sentences"
          onFocus={e => { marcar(e.currentTarget); if (!(abierta?.virtual && abierta.linea === linea && abierta.id === id)) letra.abrir(linea); else letra.enfocar() }} onBlur={letra.alSalir}
          onSelect={e => marcar(e.currentTarget)} onPaste={e => marcar(e.currentTarget)} onChange={e => letra.alEscribir(linea, e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onKeyDown={e => {
            const a = e.currentTarget, solo = a.selectionStart === a.selectionEnd; marcar(a)
            if (e.nativeEvent.isComposing) return
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? onRehacer : onDeshacer)() }
            else if (e.key === 'Backspace' && solo && a.selectionStart === 0) { if (letra.unir(linea)) e.preventDefault() }
            else if (e.key === 'Delete' && solo && a.selectionStart === a.value.length) { if (letra.unir(linea + 1)) e.preventDefault() }
          }} />
      </span>
    )
  }
  const renglon = (i: number, nombre: string) => {
    const l = est.lineas[i], v = visible(doc, l), mia = abierta && !abierta.virtual && abierta.linea === i, dudosos = mia && conFoco ? 0 : porRevisar(doc, l)
    const compases = lineasDeCompas(doc, l.fin).map((c, n) => <p key={`c${n}`} className={ui.fijo} aria-label={T.lineaDeAcordesNombre}>♪ {c.map(x => ('acorde' in x ? mostrarAcorde(x.acorde, tono || 'C', tono ? notacion : 'number') : x.texto)).join(' ')}</p>)
    return (
      <div key={letra.ids[i] ?? i} className={le.renglon} data-linea={i} data-aqui={resaltada === i && !conFoco ? '' : undefined}>
        {esInstrumental(l) ? <p className={ui.fijo}>{T.letraInstrumental}</p> : campo(i, letra.ids[i] ?? String(i), mia ? abierta.valor : v.texto, nombre)}
        {dudosos > 0 && <p className={le.dudosos}>{T.porRevisar(dudosos)}</p>}
        {compases}
      </div>
    )
  }
  const virtual = abierta?.virtual ? abierta : null
  const porEscribir = (nombre: string) => <div key={virtual!.id} className={le.renglon} data-linea-nueva="">{campo(virtual!.linea, virtual!.id, virtual!.valor, nombre)}</div>
  // En qué parte se dibuja la línea por escribir: en la de la línea de arriba (o su nombre); si arriba no hay nada, en la de abajo.
  const duena = !virtual ? -1 : (() => { const a = est.lineas[virtual.linea - 1]?.seccion ?? -1; return a >= 0 ? a : est.lineas[virtual.linea]?.seccion ?? -1 })()

  return (
    <div ref={raiz}>
      {lugares.concat(fueraDelOrden(doc)).map((k, n) => {
        const sec = est.secciones[k], lugar = n < lugares.length ? n : null, veces = lugares.filter(x => x === k).length
        if (!sec) return null
        const solo = encabezadoSolo(est, k), nombre = solo ? est.lineas[sec.lineas[0]].txt.trim().replace(/:\s*$/, '') : sec.nombre, lineas = solo ? [] : sec.lineas, fin = sec.lineas[sec.lineas.length - 1] + 1
        if (lugar !== null && lugares.indexOf(k) < lugar) return <RepeticionParte key={`r${n}`} doc={doc} parte={k} lugar={lugar} nombre={nombre || TEXTOS_PARTES.sinNombre} tono={tono} notacion={notacion} conAcordes={false} onParte={() => onParte(lugar)} onIr={() => onIr(lugares.indexOf(k))} />
        const filas = lineas.map(i => renglon(i, nombre)), en = duena === k ? lineas.filter(i => i < virtual!.linea).length : -1
        if (en >= 0) filas.splice(en, 0, porEscribir(nombre))
        return (
          <section key={k} className={ui.sec} data-lugar={lugar ?? undefined}>
            {lugar !== null ? <button type="button" className={ui.secNombre} aria-haspopup="dialog" onClick={() => onParte(lugar)}>{nombre || TEXTOS_PARTES.sinNombre} <span aria-hidden="true">▾</span></button>
              : <div className={pt.fuera} role="note"><b>{nombre || TEXTOS_PARTES.sinNombre}</b><span>{TEXTOS_PARTES.fuera}</span><button type="button" onClick={() => onMostrar(k)}>{TEXTOS_PARTES.mostrar}</button></div>}
            {veces > 1 && <p className={ui.usos} role="note">{T.parteRepetida(veces)}</p>}
            {filas}
            <button type="button" className={ui.agregar} onClick={() => letra.nueva(fin)}>{T.agregarLinea}</button>
          </section>
        )
      })}
      {virtual && duena < 0 && porEscribir('')}
      {!est.secciones.length && !virtual && <button type="button" className={ui.agregar} onClick={() => letra.nueva(0)}>{T.agregarLinea}</button>}
    </div>
  )
}
