'use client'
// Editor de canciones de ESCRITORIO (opción B de docs/mockups/editor-canciones-b.html), paso 2: poner los acordes. Cada línea de letra lleva encima una franja; al pasar el ratón aparece un «+» y se resalta la palabra; el clic abre una caja con el acorde (se escribe o se toca uno de los del tono).
// No guarda nada ni habla con el servidor: solo cambia el documento en memoria (lib/editorAcordes.ts → ponerAcorde) y se lo devuelve a EditorCancionEscritorio, que lo guarda con el resto al pulsar Guardar. Un texto que no se lee como acorde se marca con «?» y no se pone.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { iniciosDePalabra, ponerAcorde, siguientePalabra, type Documento } from '@/lib/editorAcordes'
import { normalizarTono, type Acorde } from '@/lib/acordes'
import type { FilaSeccion } from '@/lib/editorEscritorio'
import { acordesDelTono, etiquetaAcorde, leerAcordeEscrito, tramoDe, vistaDeAcordes, type Celda, type LineaVista } from '@/lib/editorAcordesEscritorio'
import { TEXTOS_EDITOR_ESCRITORIO as T } from '@/lib/textos/editorEscritorio'
import ui from './paso-acordes.module.css'

type Props = { doc: Documento; tono: string; filas: FilaSeccion[]; onCambiar: (d: Documento) => void; onVolverALetra: () => void; onElegirTono: () => void }

export default function PasoAcordes({ doc, tono, filas, onCambiar, onVolverALetra, onElegirTono }: Props) {
  const tonoN = normalizarTono(tono) ?? ''
  const vista = useMemo(() => vistaDeAcordes(doc), [doc])
  const lista = useMemo(() => acordesDelTono(tono), [tono])
  const [caja, setCaja] = useState<number | null>(null)          // el lugar (carácter) donde está abierta la caja
  const [texto, setTexto] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const [aviso, setAviso] = useState('')
  const [lugar, setLugar] = useState<{ izq: number; abajo: number } | null>(null)
  const raiz = useRef<HTMLDivElement>(null), entrada = useRef<HTMLInputElement>(null)

  const lectura = leerAcordeEscrito(texto, tono)
  const ilegible = texto.trim() !== '' && !lectura.ok && lectura.motivo === 'ilegible'
  const foco = caja ?? hover
  const tramo = foco !== null ? tramoDe(doc, foco) : null
  const palabraDe = (at: number) => tramoDe(doc, at)?.palabra ?? ''
  const celda = (at: number) => raiz.current?.querySelector<HTMLElement>(`[data-at="${at}"]`) ?? null

  // dónde dibujar la caja: debajo de la letra elegida, dentro de su línea (se mide después de dibujar, porque un acorde ancho corre las letras)
  useEffect(() => {
    if (caja === null) { setLugar(null); return }
    const el = celda(caja)
    if (el) setLugar({ izq: el.offsetLeft, abajo: el.offsetTop + el.offsetHeight })
  }, [caja, doc])    // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (caja !== null && lugar) entrada.current?.focus() }, [caja, lugar !== null])    // eslint-disable-line react-hooks/exhaustive-deps  (la caja nace oculta hasta medirla: solo entonces puede recibir el foco)

  const abrir = (c: Celda) => {
    if (!tonoN) { onElegirTono(); return }
    setCaja(c.at); setTexto(c.acorde ? etiquetaAcorde(c.acorde, tono) : ''); setAviso('')
  }
  const cerrar = (volverALaCelda = true) => {
    const at = caja
    setCaja(null); setTexto('')
    if (volverALaCelda && at !== null) setTimeout(() => celda(at)?.focus(), 0)
  }
  /** Pone el acorde en el lugar de la caja. Devuelve el documento nuevo (o null si ahí no se puede). */
  const colocar = (a: Acorde): Documento | null => {
    if (caja === null) return null
    const nuevo = ponerAcorde(doc, caja, a)
    if (!nuevo) return null
    onCambiar(nuevo); setAviso(T.acordePuesto(etiquetaAcorde(a, tono), palabraDe(caja)))
    return nuevo
  }
  const ponerEscrito = () => { if (lectura.ok && colocar(lectura.acorde)) cerrar() }
  const alTeclear = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar() }
    else if (e.key === 'Enter') { e.preventDefault(); ponerEscrito() }
    else if (e.key === 'Tab' && !e.shiftKey && caja !== null) {
      if (ilegible) { e.preventDefault(); return }                                   // un texto raro no se suelta: primero se corrige
      e.preventDefault()
      const nuevo = lectura.ok ? colocar(lectura.acorde) : doc
      if (!nuevo) return
      const sig = siguientePalabra(nuevo, caja)
      if (sig === null) { cerrar(); return }
      const existente = nuevo.anclas.find(a => a.at === sig)?.acorde
      setCaja(sig); setTexto(existente ? etiquetaAcorde(existente, tono) : '')
    }
  }
  const elegir = (a: Acorde) => { if (colocar(a)) cerrar() }

  if (!vista.conLetra) {
    return (
      <div className={ui.cuerpo} role="region" aria-label={T.acordesRegion}>
        <div className={ui.vacioCaja}>
          <p className={ui.vacio}>{T.acordesSinLetra}</p>
          <button type="button" className="anc-btn anc-btn--accent" onClick={onVolverALetra}>{T.acordesIrALetra}</button>
        </div>
      </div>
    )
  }

  const listaAcordes = (habilitada: boolean) => (
    <div className={ui.lista} role="group" aria-label={T.cajaTonoLista(tonoN)}>
      {lista.map(x => (
        <button key={x.letra} type="button" className={ui.ficha} data-principal={x.principal ? '' : undefined} disabled={!habilitada} onClick={() => elegir(x.acorde)}>{x.letra}</button>
      ))}
    </div>
  )

  const dibujaLinea = (l: LineaVista) => {
    const inicios = new Set(iniciosDePalabra({ ini: l.ini, txt: l.texto }))
    const grupos: Celda[][] = []
    for (const c of l.celdas) {
      const espacio = c.ch === ' '
      const ultimo = grupos[grupos.length - 1]
      if (!ultimo || espacio || ultimo[0].ch === ' ') grupos.push([c]); else ultimo.push(c)
    }
    const abierta = caja !== null && l.ini <= caja && caja <= l.fin
    return (
      <div key={l.ini} className={ui.linea} role="group" aria-label={l.texto}>
        {grupos.map(g => (
          <span key={g[0].at} className={ui.palabra}>
            {g.map(c => {
              const dentro = tramo !== null && c.at >= tramo.desde && c.at < tramo.hasta
              const contenido = (
                <>
                  <span className={ui.franja}>{c.acorde ? <b className={ui.acorde}>{etiquetaAcorde(c.acorde, tono)}</b> : <Plus size={12} className={ui.mas} aria-hidden="true" />}</span>
                  <span className={ui.letra}>{c.ch === '' || c.ch === ' ' ? ' ' : c.ch}</span>
                </>
              )
              if (!c.clicable) return <span key={c.at} className={ui.hueco} aria-hidden="true">{contenido}</span>
              const p = palabraDe(c.at)
              return (
                <button key={c.at} type="button" data-at={c.at} className={`${ui.celda}${dentro ? ` ${ui.resalta}` : ''}${caja === c.at ? ` ${ui.elegida}` : ''}`}
                  tabIndex={inicios.has(c.at) ? 0 : -1} aria-label={c.acorde ? T.celdaCambiar(etiquetaAcorde(c.acorde, tono), p) : T.celdaPoner(p)}
                  onClick={() => abrir(c)} onPointerEnter={() => setHover(c.at)} onPointerLeave={() => setHover(h => (h === c.at ? null : h))}>
                  {contenido}
                </button>
              )
            })}
          </span>
        ))}
        {abierta && caja !== null && (
          <div className={ui.caja} role="dialog" aria-label={T.cajaTitulo(palabraDe(caja))} style={lugar ? ({ '--izq': `${lugar.izq}px`, '--abajo': `${lugar.abajo}px` } as React.CSSProperties) : undefined} data-listo={lugar ? '' : undefined}>
            <div className={ui.cajaCab}><b>{T.cajaTitulo(palabraDe(caja))}</b><button type="button" className={ui.cerrar} onClick={() => cerrar()} aria-label={T.cajaCerrar}><X size={14} aria-hidden="true" /></button></div>
            <div className={ui.campo}>
              <input ref={entrada} className={`anc-input ${ui.entrada}`} aria-label={T.cajaEtiqueta} aria-invalid={ilegible} aria-describedby={ilegible ? 'pa-error' : undefined}
                value={texto} onChange={e => setTexto(e.target.value)} onKeyDown={alTeclear} placeholder={T.cajaPlaceholder} autoComplete="off" autoCapitalize="off" spellCheck={false} />
              {ilegible && <span className={ui.interrogante} aria-hidden="true">?</span>}
              <button type="button" className={`anc-btn anc-btn--accent ${ui.poner}`} disabled={!lectura.ok} onClick={ponerEscrito}>{T.cajaPoner}</button>
            </div>
            {ilegible && <p id="pa-error" className={ui.error} role="alert">{T.cajaIlegible}</p>}
            {listaAcordes(true)}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={ui.cuerpo} role="region" aria-label={T.acordesRegion} ref={raiz}>
      <div className={ui.tarjetas}>
        {!tonoN && (
          <p className={ui.aviso} role="status">{T.acordesSinTono} <button type="button" className={ui.enlace} onClick={onElegirTono}>{T.acordesElegirTono}</button></p>
        )}
        <p className={ui.ayuda}>{T.franjaAyuda}</p>
        {vista.secciones.map(s => (
          <section key={s.indice} className={ui.tarjeta} aria-label={s.nombre || T.seccionSinNombre}>
            <h3 className={ui.tarjetaCab}><span className={ui.codigo}>{filas[s.indice]?.codigo ?? ''}</span>{s.nombre || T.seccionSinNombre}</h3>
            {s.lineas.map(dibujaLinea)}
            {s.instrumentales.length > 0 && <p className={ui.nota}>{T.instrumentalLinea}</p>}
          </section>
        ))}
        {vista.interludios > 0 && <p className={ui.nota}>{T.interludios(vista.interludios)}</p>}
      </div>
      <aside className={ui.panel} aria-label={T.cajaTonoLista(tonoN)}>
        <h3 className={ui.panelTitulo}>{tonoN ? T.cajaTonoLista(tonoN) : T.acordesSinTono}</h3>
        {tonoN && listaAcordes(caja !== null)}
        {tonoN && caja === null && <p className={ui.ayuda}>{T.panelAyudaCerrado}</p>}
        <div className={ui.guia}>
          <b>{T.guiaTitulo}</b>
          <ol><li>{T.guiaPaso1}</li><li>{T.guiaPaso2}</li><li>{T.guiaPaso3}</li></ol>
        </div>
        <p className={ui.ayuda}>{T.acordesPuestos(doc.anclas.length)}</p>
      </aside>
      <p className={ui.soloLector} role="status" aria-live="polite">{aviso}</p>
    </div>
  )
}
