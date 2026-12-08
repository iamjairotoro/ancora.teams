'use client'
// Editor de canciones de ESCRITORIO (opción B de docs/mockups/editor-canciones-b.html), paso 2: poner los acordes. Cada línea de letra lleva encima una franja; al pasar el ratón aparece un «+» y se resalta la palabra; el clic abre una caja con el campo y los acordes del tono. Un clic sobre un acorde ya puesto lo elige (cambiar, mover una letra, quitar); el teclado hace lo mismo (ver alTeclearCelda).
// Los acordes FLOTAN en la franja: se dibujan con la misma estructura que la hoja del músico (lib/palabrasConAcordes.ts: el acorde va sobre su trozo de letra y solo ensancha la pieza lo que le falta; vecinos, 0,3em de separación), así el texto no se abre al poner un acorde.
// No guarda nada ni habla con el servidor: solo cambia el documento en memoria (lib/editorAcordes.ts → ponerAcorde, quitarAcorde, moverAcorde) y se lo devuelve a EditorCancionEscritorio, que lo guarda con el resto al pulsar Guardar. Lo ÚNICO que recuerda el navegador es que la guía de primera vez ya se vio (una marca, sin datos de la canción). Un texto que no se lee como acorde se marca con «?» y no se puede poner.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { iniciosDePalabra, moverAcorde, ponerAcorde, quitarAcorde, siguientePalabra, type Documento } from '@/lib/editorAcordes'
import { normalizarTono, type Acorde } from '@/lib/acordes'
import { agruparPalabras } from '@/lib/palabrasConAcordes'
import type { FilaSeccion } from '@/lib/editorEscritorio'
import { acordesDelTono, etiquetaAcorde, leerAcordeEscrito, tramoDe, trozosDeLinea, vistaDeAcordes, type Celda, type LineaVista } from '@/lib/editorAcordesEscritorio'
import { TEXTOS_EDITOR_ESCRITORIO as T } from '@/lib/textos/editorEscritorio'
import ui from './paso-acordes.module.css'

type Props = { doc: Documento; tono: string; filas: FilaSeccion[]; onCambiar: (d: Documento) => void; onVolverALetra: () => void; onElegirTono: () => void }

const CLAVE_GUIA = 'ancora.editorAcordes.guiaVista'

export default function PasoAcordes({ doc, tono, filas, onCambiar, onVolverALetra, onElegirTono }: Props) {
  const tonoN = normalizarTono(tono) ?? ''
  const vista = useMemo(() => vistaDeAcordes(doc), [doc])
  const lista = useMemo(() => acordesDelTono(tono), [tono])
  const [caja, setCaja] = useState<number | null>(null)          // el lugar (carácter) donde está abierta la caja
  const [texto, setTexto] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const [activo, setActivo] = useState<number | null>(null)      // la letra con el foco del teclado (y, si tiene acorde, el acorde elegido)
  const [aviso, setAviso] = useState('')
  const [lugar, setLugar] = useState<{ izq: number; abajo: number } | null>(null)
  const [guia, setGuia] = useState<'abierta' | 'cerrada'>('cerrada')
  const raiz = useRef<HTMLDivElement>(null), entrada = useRef<HTMLInputElement>(null), volverA = useRef<number | null>(null)

  // la guía se muestra abierta SOLO la primera vez (el navegador recuerda que ya se vio)
  useEffect(() => { try { if (!window.localStorage.getItem(CLAVE_GUIA)) setGuia('abierta') } catch { setGuia('abierta') } }, [])
  const cerrarGuia = () => { setGuia('cerrada'); try { window.localStorage.setItem(CLAVE_GUIA, '1') } catch { /* sin almacenamiento: se vuelve a mostrar la próxima vez */ } }

  const lectura = leerAcordeEscrito(texto, tono)
  const ilegible = texto.trim() !== '' && !lectura.ok && lectura.motivo === 'ilegible'
  const foco = caja ?? hover
  const tramo = foco !== null ? tramoDe(doc, foco) : null
  const palabraDe = (at: number) => tramoDe(doc, at)?.palabra ?? ''
  const celda = (at: number) => raiz.current?.querySelector<HTMLElement>(`[data-at="${at}"]`) ?? null
  const acordeEn = (at: number | null) => (at === null ? null : doc.anclas.find(a => a.at === at)?.acorde ?? null)

  // los lugares a los que llega el teclado, por línea: el inicio de cada palabra y cada acorde ya puesto (un solo orden de arriba abajo)
  const puntosPorLinea = useMemo(() => vista.secciones.flatMap(s => s.lineas).map(l => {
    const inicios = new Set(iniciosDePalabra({ ini: l.ini, txt: l.texto }))
    return l.celdas.filter(c => c.clicable && (inicios.has(c.at) || c.acorde !== null)).map(c => c.at)
  }), [vista])
  const puntos = useMemo(() => puntosPorLinea.flat(), [puntosPorLinea])
  const puntoActivo = activo !== null && puntos.includes(activo) ? activo : (puntos[0] ?? null)

  // tras poner, quitar o mover, el foco vuelve a la letra (se vuelve a dibujar con el documento nuevo)
  useEffect(() => { if (volverA.current !== null) { celda(volverA.current)?.focus(); volverA.current = null } }, [doc])    // eslint-disable-line react-hooks/exhaustive-deps

  // dónde dibujar la caja: debajo de la letra elegida, dentro de su línea (se mide después de dibujar)
  useEffect(() => {
    if (caja === null) { setLugar(null); return }
    const el = celda(caja), linea = el?.closest<HTMLElement>('[data-linea]')
    if (el && linea) { const r = el.getBoundingClientRect(), lr = linea.getBoundingClientRect(); setLugar({ izq: r.left - lr.left, abajo: r.bottom - lr.top }) }
  }, [caja, doc])    // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (caja !== null && lugar) entrada.current?.focus() }, [caja, lugar !== null])    // eslint-disable-line react-hooks/exhaustive-deps  (la caja nace oculta hasta medirla: solo entonces puede recibir el foco)

  const abrir = (at: number) => {
    if (!tonoN) { onElegirTono(); return }
    const a = acordeEn(at)
    setActivo(at); setCaja(at); setTexto(a ? etiquetaAcorde(a, tono) : ''); setAviso('')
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
      setActivo(sig); setCaja(sig); setTexto(existente ? etiquetaAcorde(existente, tono) : '')
    }
  }
  const elegir = (a: Acorde) => { if (colocar(a)) cerrar() }

  /* ───────── elegir, mover y quitar un acorde ───────── */
  const quitar = (at: number) => {
    const a = acordeEn(at); if (!a) return
    volverA.current = at; setAviso(T.acordeQuitado(etiquetaAcorde(a, tono), palabraDe(at))); onCambiar(quitarAcorde(doc, at))
  }
  const mover = (at: number, delta: -1 | 1) => {
    const a = acordeEn(at); if (!a) return
    const nuevo = moverAcorde(doc, at, delta)
    if (!nuevo) { setAviso(T.noSePuedeMover); return }
    volverA.current = at + delta; setActivo(at + delta); setAviso(T.acordeMovido(etiquetaAcorde(a, tono), palabraDe(at + delta))); onCambiar(nuevo)
  }
  const irA = (at: number | undefined) => { if (at === undefined) return; setActivo(at); celda(at)?.focus() }
  /** Teclado sobre las letras: flechas = moverse; Mayús+izquierda/derecha = mover el acorde una letra; Supr o Retroceso = quitarlo; Enter o espacio = abrir la caja (es un botón). */
  const alTeclearCelda = (e: React.KeyboardEvent<HTMLElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-at]')
    if (!el || (e.target as HTMLElement).tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return
    const at = Number(el.dataset.at), i = puntos.indexOf(at)
    const linea = puntosPorLinea.findIndex(l => l.includes(at)), pos = linea >= 0 ? puntosPorLinea[linea].indexOf(at) : -1
    switch (e.key) {
      case 'ArrowRight': e.preventDefault(); if (e.shiftKey) mover(at, 1); else irA(puntos[i + 1]); break
      case 'ArrowLeft': e.preventDefault(); if (e.shiftKey) mover(at, -1); else irA(puntos[i - 1]); break
      case 'ArrowDown': { e.preventDefault(); const l = puntosPorLinea[linea + 1]; if (l) irA(l[Math.min(pos, l.length - 1)]); break }
      case 'ArrowUp': { e.preventDefault(); const l = puntosPorLinea[linea - 1]; if (l) irA(l[Math.min(pos, l.length - 1)]); break }
      case 'Delete': case 'Backspace': if (acordeEn(at)) { e.preventDefault(); quitar(at) } break
      default: break
    }
  }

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
    const porAt = new Map<number, Celda>(l.celdas.map(c => [c.at, c]))
    const abierta = caja !== null && l.ini <= caja && caja <= l.fin
    return (
      <div key={l.ini} className={ui.linea} role="group" aria-label={l.texto} data-linea="">
        {agruparPalabras(trozosDeLinea(l)).map((palabra, i) => (
          <span key={i} className={ui.pal}>
            {palabra.map((p, k) => {
              const at0 = l.ini + p.ini
              const chars = p.texto === '' ? [''] : Array.from(p.texto)
              const elegido = p.acorde !== undefined && activo === at0
              return (
                <span key={`${p.ini}-${k}`} className={ui.pieza}>
                  <span className={ui.ac} aria-hidden="true">
                    {p.acorde !== undefined && (
                      <span className={ui.acordeTxt} data-elegido={elegido ? '' : undefined} onClick={() => irA(at0)}>{etiquetaAcorde(p.acorde, tono)}</span>
                    )}
                  </span>
                  <span className={ui.tx}>
                    {chars.map((ch, j) => {
                      const at = at0 + j, c = porAt.get(at)
                      const dentro = tramo !== null && at >= tramo.desde && at < tramo.hasta
                      if (!c || !c.clicable) return <span key={at} className={ui.hueco} aria-hidden="true">{ch === '' ? '​' : ch}</span>
                      const pal = palabraDe(at)
                      return (
                        <button key={at} type="button" data-at={at} className={`${ui.celda}${dentro ? ` ${ui.resalta}` : ''}${caja === at ? ` ${ui.elegida}` : ''}`}
                          tabIndex={at === puntoActivo ? 0 : -1} aria-label={c.acorde ? T.celdaCambiar(etiquetaAcorde(c.acorde, tono), pal) : T.celdaPoner(pal)}
                          onClick={() => abrir(at)} onFocus={() => setActivo(at)} onPointerEnter={() => setHover(at)} onPointerLeave={() => setHover(h => (h === at ? null : h))}>
                          {ch === '' ? '​' : ch}
                          {!c.acorde && <Plus size={12} className={ui.mas} aria-hidden="true" />}
                        </button>
                      )
                    })}
                  </span>
                </span>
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

  const elegidoAcorde = acordeEn(activo)
  return (
    <div className={ui.cuerpo} role="region" aria-label={T.acordesRegion} ref={raiz}>
      <div className={ui.tarjetas} onKeyDown={alTeclearCelda}>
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
        <div className={ui.elegidoCaja} role="group" aria-label={T.seleccionTitulo}>
          <b>{T.seleccionTitulo}</b>
          {elegidoAcorde && activo !== null ? (
            <>
              <p className={ui.ayuda}>{T.seleccionDe(etiquetaAcorde(elegidoAcorde, tono), palabraDe(activo))}</p>
              <div className={ui.acciones}>
                <button type="button" className="anc-btn anc-btn--quiet" onClick={() => abrir(activo)}>{T.accionCambiar}</button>
                <button type="button" className={ui.icono} onClick={() => mover(activo, -1)} aria-label={T.accionIzquierda} title={T.accionIzquierda}><ChevronLeft size={16} aria-hidden="true" /></button>
                <button type="button" className={ui.icono} onClick={() => mover(activo, 1)} aria-label={T.accionDerecha} title={T.accionDerecha}><ChevronRight size={16} aria-hidden="true" /></button>
                <button type="button" className="anc-btn anc-btn--quiet" onClick={() => quitar(activo)}>{T.accionQuitar}</button>
              </div>
            </>
          ) : <p className={ui.ayuda}>{T.seleccionNada}</p>}
        </div>
        {guia === 'abierta' ? (
          <div className={ui.guia}>
            <b>{T.guiaTitulo}</b>
            <ol><li>{T.guiaPaso1}</li><li>{T.guiaPaso2}</li><li>{T.guiaPaso3}</li><li>{T.guiaPaso4}</li></ol>
            <button type="button" className="anc-btn anc-btn--quiet" onClick={cerrarGuia}>{T.guiaEntendido}</button>
          </div>
        ) : <button type="button" className={ui.enlace} onClick={() => setGuia('abierta')}>{T.guiaVer}</button>}
        <p className={ui.ayuda}>{T.acordesPuestos(doc.anclas.length)}</p>
      </aside>
      <p className={ui.soloLector} role="status" aria-live="polite">{aviso}</p>
    </div>
  )
}
