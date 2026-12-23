'use client'
// El modo Acordes del editor móvil: la letra en solo lectura con los acordes encima. Se toca una palabra y luego un acorde de la barra de abajo: se pone y pasa solo a la palabra siguiente. Tocar otra vez la palabra elegida abre sus letras grandes.
// Un interludio es una línea de solo acordes que va al final de una sección (se agrega con «+ Línea de acordes»). Todo cambio sale por `onCambio` con un documento nuevo; aquí no se guarda nada. Las reglas (dónde va, a dónde avanza, qué se mueve) están en lib/editorAcordesMovil.ts.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { mostrarAcorde, type Acorde } from '@/lib/acordes'
import { acordeEn, anchoDeEspacio, conAnchoDeEspacio, ESPACIO_MAXIMO, ESPACIOS_EN_COMPAS, esEspacio, lineasDeCompas, nuevoEspacio, esNota, quitarLineaCompas, estructura, finDeSeccion, partesDeDocumento, INSTRUMENTAL, type Documento } from '@/lib/editorAcordes'
import { acordeEnCompas, agregarPieza, cambiarObjetivo, cambiarPieza, dondeEsta, elegirAntes, elegirDespues, letrasDe, limpia, llevarA, llevarAntes, moverObjetivo, moverPiezaObjetivo, nombreHablado, orillas, palabraDe, palabrasDe, piezasDe, ponerYAvanzar, quitarObjetivo, quitarPieza, saltar, selTrasCambio, selValida, tocarPalabra, type Paso, type Rastro, type Sel } from '@/lib/editorAcordesMovil'
import { confirmarAcorde } from '@/lib/editorLetraMovil'
import { TEXTOS_EDITOR as T } from '@/lib/textos/editorAcordes'
import LineaConAcordes from './LineaConAcordes'
import BarraAcordes from './BarraAcordes'
import LetrasGrandes from './LetrasGrandes'
import RepeticionParte from './RepeticionParte'
import { copiarAcordes, fuenteDeAcordes, fueraDelOrden, lugaresDe } from '@/lib/ordenPartes'
import { etiquetaDeParte } from './nueva/SelectorParte'
import { TEXTOS_PARTES } from '@/lib/textos/partesCancion'
import pt from './partes-editor.module.css'
import LineaPdf from './importar/LineaPdf'
import type { Original } from '@/lib/importar/cancionPdf'
import im from './importar/importar-cancion.module.css'
import ui from './editor-cancion-movil.module.css'

type Props = { doc: Documento; tono: string; notacion?: 'american' | 'number'; onCambio: (d: Documento, aviso?: string) => void; onParte: (lugar: number) => void; onIr: (lugar: number) => void; onMostrar: (parte: number) => void; pedido?: { sel: Sel; n: number } | null; onSel?: (s: Sel) => void; rastro?: MutableRefObject<Rastro>; pdf?: { linea: (Original[] | null)[]; aprobadas: boolean[]; onAprobar: (seccion: number) => void } }      // `pedido`: el lugar que se pide elegir (al volver del modo Letra o al ir a un acorde por revisar); `onSel` y `rastro` lo recuerdan mientras se está en Letra. Las partes salen en el orden que ve el músico (`doc.orden`): el primer lugar de cada una se edita y los demás la repiten. `onParte`: la hoja de ese lugar; `onIr`: ir a un lugar; `onMostrar`: agregar al orden una parte que el músico no ve

/** El trozo de palabra que se quiso tocar cuando el dedo cayó entre dos o en el margen: el más cercano, primero por fila. null = a la derecha del final de la línea. */
function trozoCercano(linea: HTMLElement, x: number, y: number): number | null {
  const cajas = Array.from(linea.querySelectorAll<HTMLElement>('[data-pz]')).map(e => ({ at: Number(e.dataset.pz), r: e.getBoundingClientRect() })), ult = cajas[cajas.length - 1]
  if (!ult || (x > ult.r.right + 12 && y >= ult.r.top)) return null
  const lejos = (r: DOMRect) => Math.max(r.top - y, 0, y - r.bottom) * 1000 + Math.max(r.left - x, 0, x - r.right)
  return cajas.reduce((a, b) => (lejos(b.r) < lejos(a.r) ? b : a)).at
}

// `pdf`: solo al revisar una importación. Por cada línea del documento, cómo estaba en el PDF; y por cada parte, si ya se aprobó.
export default function ModoAcordes({ doc, tono, notacion = 'american', onCambio, onParte, onIr, onMostrar, pedido, onSel, rastro: rastroDeFuera, pdf }: Props) {
  const [sel, setSel] = useState<Sel>(() => selValida(doc, pedido?.sel ?? null))
  const [letras, setLetras] = useState(false)                    // las letras grandes de la palabra elegida, en el sitio de la barra
  const raiz = useRef<HTMLDivElement>(null)
  const est = useMemo(() => estructura(doc.texto), [doc.texto])
  const lugares = lugaresDe(doc), nombres = useMemo(() => partesDeDocumento(doc.texto).map(p => p.nombre), [doc.texto])
  const letra = (a: Acorde) => mostrarAcorde(a, tono, notacion)
  const hayLetra = est.secciones.some(s => s.lineas.length)

  // Un paso de la barra cambia el documento Y el lugar elegido. El documento viaja por el historial del editor; el lugar se anota junto a él, y así Deshacer y Rehacer (que solo cambian el documento) devuelven los dos.
  const rastroPropio = useRef<Rastro>(new WeakMap()), rastro = rastroDeFuera ?? rastroPropio, previo = useRef(doc), pedidoN = useRef(pedido?.n)
  useEffect(() => { onSel?.(sel) }, [sel, onSel])
  useEffect(() => { if (pedido && pedidoN.current !== pedido.n) { pedidoN.current = pedido.n; setLetras(false); setSel(selValida(doc, pedido.sel)) } }, [pedido, doc])
  const dar = (p: Paso | null) => {
    if (!p) return
    if (p.doc === doc) { setSel(p.sel); return }
    rastro.current.set(p.doc, { antes: doc, selAntes: sel, selDespues: p.sel }); onCambio(p.doc)
  }
  useLayoutEffect(() => {
    const antes = previo.current; previo.current = doc
    if (antes !== doc) setSel(s => selTrasCambio(rastro.current, antes, doc, s))
  }, [doc])

  // El lugar elegido queda siempre a la vista ENTRE la cabecera y la barra. Solo se desplaza si no se ve, y entonces deja sitio debajo para las líneas que siguen.
  useEffect(() => {
    const aLaVista = (suave: boolean) => {
      const marca = raiz.current?.querySelector<HTMLElement>('[data-sel="1"]'), cont = raiz.current?.closest<HTMLElement>('[data-cuerpo]')
      if (!marca || !cont) return
      const r = marca.getBoundingClientRect(), tope = cont.getBoundingClientRect().top + 8, limite = (raiz.current!.querySelector('[data-barra]')?.getBoundingClientRect().top ?? window.innerHeight) - 12
      if (r.top >= tope && r.bottom <= limite) return
      const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      cont.scrollTo({ top: cont.scrollTop + r.top - (tope + (limite - tope) * 0.4 - r.height / 2), behavior: suave && !reducido ? 'smooth' : 'auto' })
    }
    aLaVista(true)
    const alGirar = () => aLaVista(false)
    window.addEventListener('resize', alGirar); return () => window.removeEventListener('resize', alGirar)
  }, [sel, letras])

  const elegir = (s: Sel) => { setLetras(false); setSel(s) }
  const alTocar = (linea: HTMLElement, objetivo: Element, x: number, y: number) => {
    const fin = Number(linea.dataset.fin), chip = objetivo.closest<HTMLElement>('[data-ac]'), pz = objetivo.closest<HTMLElement>('[data-pz]')
    const trozo = chip ? Number(chip.dataset.ac) : pz ? Number(pz.dataset.pz) : trozoCercano(linea, x, y)
    if (trozo === null) { elegir(elegirDespues(doc, fin)); return }
    const r = tocarPalabra(doc, sel, trozo)
    if (r) { setSel(r.sel); setLetras(r.otraVez && !letras) }
  }

  // ── la barra, según lo elegido ──
  const lineas = (fin: number) => lineasDeCompas(doc, fin)
  const donde = (at: number) => { const x = dondeEsta(doc, at); return x.en === 'palabra' ? T.enPalabra(x.palabra) : x.en === 'antesDe' ? T.antesDePalabra(x.palabra) : x.en === 'antes' ? T.antesDeLinea : T.despuesDeLinea }
  const barra = (() => {
    const base = { tono, notacion, activa: !!sel }
    if (!sel) return <BarraAcordes {...base} rotulo={T.tocaPalabra} puesto={null} objetivo={null} onElegir={() => {}} onVariante={() => {}} />
    if (sel.tipo === 'letra') {
      const p = sel.antes ? null : palabraDe(doc, sel.at), objetivo = sel.obj === null ? null : acordeEn(doc, sel.obj), antes = moverObjetivo(doc, sel, -1), despues = moverObjetivo(doc, sel, 1), siguiente = saltar(doc, sel)
      if (letras && p) {
        const o = orillas(doc, p), mio = sel.obj !== null && sel.obj >= p.desde && sel.obj < p.hasta, hecho = (x: Paso | null) => { setLetras(false); dar(x) }
        return (
          <LetrasGrandes key={p.desde} palabra={limpia(p.texto)} letras={letrasDe(doc, p)} elegida={sel.at} objetivo={mio ? objetivo : null} ver={letra} onCerrar={() => setLetras(false)}
            onLlevar={at => hecho(llevarA(doc, sel, at))} onElegir={at => { setSel({ tipo: 'letra', at, obj: acordeEn(doc, at) ? at : null }); if (!acordeEn(doc, at)) setLetras(false) }}
            antes={o.antes ? { ocupado: !llevarAntes(doc, sel), onLlevar: () => hecho(llevarAntes(doc, sel)), onElegir: () => elegir(elegirAntes(doc, p.desde)) } : undefined}
            despues={o.despues ? { ocupado: !llevarA(doc, sel, o.fin), onLlevar: () => hecho(llevarA(doc, sel, o.fin)), onElegir: () => elegir(elegirDespues(doc, p.desde)) } : undefined} />
        )
      }
      const aqui = sel.antes ? { en: 'antes' as const } : dondeEsta(doc, sel.at), lugar = aqui.en === 'palabra' ? T.acordePara(aqui.palabra) : aqui.en === 'antesDe' ? T.acordeAntesDe(aqui.palabra) : aqui.en === 'antes' ? T.acordeAntes : T.acordeDespues
      const dudoso = !!objetivo && doc.anclas.some(a => a.at === sel.obj && a.rev), rotulo = objetivo && dudoso ? T.revisaLugar(letra(objetivo), donde(sel.obj!)) : objetivo ? [T.cambias(letra(objetivo), donde(sel.obj!)), sel.at !== sel.obj && p ? T.sigue(limpia(p.texto)) : ''].filter(Boolean).join(' · ') : lugar
      return <BarraAcordes {...base} rotulo={rotulo} puesto={sel.antes ? null : acordeEn(doc, sel.at)} objetivo={objetivo} onElegir={a => dar(ponerYAvanzar(doc, sel, a))} onVariante={a => dar(cambiarObjetivo(doc, sel, a))}
        onMover={d => dar(d < 0 ? antes : despues)} puedeMover={{ antes: !!antes, despues: !!despues }} onQuitar={objetivo ? () => dar(quitarObjetivo(doc, sel)) : undefined} nombreQuitar={objetivo ? T.quitarNombre(nombreHablado(letra(objetivo))) : undefined} onSaltar={siguiente ? () => elegir(siguiente) : undefined}
        confirmar={dudoso ? { nombre: T.estaBienNombre(nombreHablado(letra(objetivo!))), onClick: () => dar({ doc: confirmarAcorde(doc, sel.obj!), sel }) } : undefined} />
    }
    // ── una línea de acordes (interludio): acordes, barras «|» y espacios como piezas propias ──
    const lista = piezasDe(doc, sel), it = sel.obj === null ? undefined : lista[sel.obj], ancho = anchoDeEspacio(it), objetivo = it && 'acorde' in it ? it.acorde : null
    const nombre = (x: typeof it, falta: string) => (!x ? falta : 'acorde' in x ? letra(x.acorde) : esEspacio(x) ? '·' : x.texto)
    const ensanchar = (d: number) => { const c = sel.obj === null ? null : conAnchoDeEspacio(lista, sel.obj, d); if (c) dar(cambiarPieza(doc, sel, c)) }
    const rotulo = !it ? (lista.length ? T.agregarAlFinal : T.lineaDeAcordes) : ancho !== null ? `${T.espacio} ${T.espacioEntre(nombre(lista[sel.obj! - 1], T.inicio), nombre(lista[sel.obj! + 1], T.final), ancho)}` : T.cambias(nombre(it, ''), T.enLineaDeAcordes)
    return <BarraAcordes {...base} rotulo={rotulo} puesto={sel.idx === null ? null : objetivo} objetivo={objetivo} onElegir={a => dar(acordeEnCompas(doc, sel, a))} onVariante={a => sel.obj !== null && dar(cambiarPieza(doc, sel, lista.map((x, i) => (i === sel.obj ? { acorde: a } : x))))}
      onMover={d => dar(moverPiezaObjetivo(doc, sel, d))} puedeMover={{ antes: ancho === null && !!moverPiezaObjetivo(doc, sel, -1), despues: ancho === null && !!moverPiezaObjetivo(doc, sel, 1) }} nombresMover={{ antes: T.moverPiezaAntes, despues: T.moverPiezaDespues }}
      onQuitar={it ? () => dar(quitarPieza(doc, sel)) : undefined} sinSaltar
      piezas={<>
        {ancho !== null && <><button type="button" aria-label={T.masEstrecho} disabled={ancho <= 1} onClick={() => ensanchar(-1)}>−</button><button type="button" aria-label={T.masAncho} disabled={ancho >= ESPACIO_MAXIMO} onClick={() => ensanchar(1)}>+</button></>}
        {ESPACIOS_EN_COMPAS && <button type="button" onClick={() => dar(agregarPieza(doc, sel, nuevoEspacio(2)))}>{T.espacioMas}</button>}
        <button type="button" aria-label={T.separadorNombre} onClick={() => dar(agregarPieza(doc, sel, { texto: '|' }))}>{T.separador}</button>
      </>} />
  })()

  const fila = (fin: number) => {
    const todas = lineas(fin); if (!todas.length) return null
    return todas.map((lista, n) => {
      const activa = sel?.tipo === 'compas' && sel.fin === fin && sel.linea === n, esta = (i: number) => activa && sel.obj === i
      return (
        <div className={ui.compas} key={`int-${fin}-${n}`}>
          {lista.map((x, i) => (
            <button key={i} type="button" className={esEspacio(x) ? ui.espacio : undefined} style={esEspacio(x) ? ({ '--n': anchoDeEspacio(x) } as React.CSSProperties) : undefined} data-sel={esta(i) ? '1' : undefined} aria-pressed={esta(i)} aria-label={esEspacio(x) ? T.espacioDeAncho(anchoDeEspacio(x) ?? 0) : undefined} onClick={() => elegir({ tipo: 'compas', fin, linea: n, idx: esNota(x) ? null : i, obj: i })}>
              {'acorde' in x ? letra(x.acorde) : esEspacio(x) ? '' : x.texto}
            </button>
          ))}
          <button type="button" data-sel={activa && sel.obj === null ? '1' : undefined} aria-label={T.agregarAlFinal} onClick={() => elegir({ tipo: 'compas', fin, linea: n, idx: null, obj: null })}>+</button>
          <button type="button" onClick={() => { const d = quitarLineaCompas(doc, fin, n); elegir(null); if (d) onCambio(d) }}>{T.quitarLineaAcordes}</button>
        </div>
      )
    })
  }

  if (!hayLetra) return <p className={ui.ayuda} role="status">{T.sinLetraAcordes}</p>
  return (
    <div ref={raiz}>
      <div className={ui.hoja}>
        {lugares.concat(fueraDelOrden(doc)).map((k, i) => {
          const sec = est.secciones[k], lugar = i < lugares.length ? i : null, nombre = nombres[k] || TEXTOS_PARTES.sinNombre, veces = lugares.filter(x => x === k).length
          if (!sec) return null
          if (lugar !== null && lugares.indexOf(k) < lugar) return <RepeticionParte key={`r${i}`} doc={doc} parte={k} lugar={lugar} nombre={nombre} tono={tono} notacion={notacion} conAcordes onParte={() => { elegir(null); onParte(lugar) }} onIr={() => onIr(lugares.indexOf(k))} />
          const fin = finDeSeccion(doc, k), fuente = fuenteDeAcordes(doc, k)
          return (
            <section key={k} className={ui.sec} data-lugar={lugar ?? undefined}>
              {lugar !== null ? <button type="button" className={ui.secNombre} aria-haspopup="dialog" onClick={() => { elegir(null); onParte(lugar) }}>{nombre} <span aria-hidden="true">▾</span></button>
                : <div className={pt.fuera} role="note"><b>{nombre}</b><span>{TEXTOS_PARTES.fuera}</span><button type="button" onClick={() => onMostrar(k)}>{TEXTOS_PARTES.mostrar}</button></div>}
              {veces > 1 && <p className={ui.usos} role="note">{T.parteRepetida(veces)}</p>}
              {fuente !== null && <button type="button" className={ui.agregar} data-copiar="" onClick={() => { const r = copiarAcordes(doc, fuente, k); if (r) { elegir(null); onCambio(r.doc, TEXTOS_PARTES.copiados(r.puestos, r.dudosos, r.sobran)) } }}>{TEXTOS_PARTES.copiarAcordes(etiquetaDeParte(nombres[fuente]))}</button>}
              {sec.lineas.map(i => {
                const l = est.lineas[i]
                if (l.txt.trim() === INSTRUMENTAL) return <div key={i} data-linea={i}>{pdf?.linea[i] && <LineaPdf originales={pdf.linea[i]!} />}<p className={ui.fijo}>{T.letraInstrumental}</p>{fila(l.fin)}</div>
                const anclas = doc.anclas.filter(a => a.at >= l.ini && a.at <= l.fin), palabras = palabrasDe(l), aqui = sel?.tipo === 'letra' && sel.at >= l.ini && sel.at <= l.fin ? sel : null
                const lugar = aqui ? aqui.at : null, elegida = aqui && !aqui.antes ? palabras.find(p => p.desde <= aqui.at && aqui.at < p.hasta) ?? null : null
                const cortes = Array.from(new Set([l.ini, ...anclas.map(a => a.at), ...(lugar !== null ? [lugar] : [])])).sort((a, b) => a - b)
                const deAcorde = (at: number) => anclas.find(x => x.at === at)?.acorde, dudoso = (at: number) => anclas.some(x => x.at === at && x.rev)
                const trozos = cortes.map((desde, n) => ({ texto: l.txt.slice(desde - l.ini, (n + 1 < cortes.length ? cortes[n + 1] : l.fin) - l.ini), acorde: deAcorde(desde), marca: lugar === desde && !aqui?.antes }))
                return (
                  <div key={i} data-linea={i}>
                    {pdf?.linea[i] && <LineaPdf originales={pdf.linea[i]!} />}
                    <LineaConAcordes
                      className={ui.linea} linea={{ 'data-fin': l.fin, role: 'group', onClick: (e: React.MouseEvent) => alTocar(e.currentTarget as HTMLElement, e.target as Element, e.clientX, e.clientY), onKeyDown: (e: React.KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).getAttribute('role') === 'button') { e.preventDefault(); alTocar(e.currentTarget as HTMLElement, e.target as Element, 0, 0) } } }}
                      trozos={aqui?.antes ? [{ texto: '', marca: true }, ...trozos] : trozos}
                      acorde={p => <button type="button" className={`${ui.ac} ${sel?.tipo === 'letra' && sel.obj === l.ini + p.ini ? ui.acSel : ''} ${dudoso(l.ini + p.ini) ? ui.acRev : ''}`} data-ac={l.ini + p.ini} aria-label={`${nombreHablado(letra(p.acorde))} ${donde(l.ini + p.ini)}${dudoso(l.ini + p.ini) ? `, ${T.acordeDudoso}` : ''}`}>{letra(p.acorde)}</button>}
                      pieza={p => {
                        const at = l.ini + p.ini, enElegida = !!elegida && p.texto !== '' && at >= elegida.desde && at < elegida.hasta
                        return { className: enElegida ? ui.palSel : p.marca && !elegida ? ui.caret : undefined, datos: { 'data-pz': at, ...(p.marca ? { 'data-sel': '1' } : {}) } }
                      }}
                      texto={p => {
                        const at = l.ini + p.ini, w = p.texto ? palabras.find(x => x.desde <= at && at < x.hasta) : undefined
                        return { 'data-ini': at, 'data-len': p.texto.length, ...(!w ? {} : w.desde !== at ? { 'aria-hidden': 'true' } : { role: 'button', tabIndex: 0, 'aria-pressed': w.desde === elegida?.desde ? 'true' : 'false', 'aria-label': T.palabra(w.texto, anclas.filter(x => x.at >= w.desde && x.at < w.hasta).map(x => nombreHablado(letra(x.acorde)))) }) }
                      }}
                    />
                    {fila(l.fin)}
                  </div>
                )
              })}
              {pdf && (() => {
                const ls = sec.lineas.map(i => est.lineas[i]), n = ls.length ? doc.anclas.filter(a => a.rev && a.at >= ls[0].ini && a.at <= ls[ls.length - 1].fin).length : 0
                return pdf.aprobadas[k] && !n ? <p className={`${im.aprobar} ${im.aprobada}`} role="status">{T.parteAprobada}</p> : <button type="button" className={im.aprobar} data-aprobar="" aria-label={T.aprobarParteNombre(sec.nombre, n)} onClick={() => pdf.onAprobar(k)}>{T.aprobarParte}</button>
              })()}
              {fin !== null && <button type="button" className={ui.agregar} onClick={() => elegir({ tipo: 'compas', fin, linea: lineas(fin).length, idx: null, obj: null })}>{T.agregarLineaAcordes}</button>}
            </section>
          )
        })}
      </div>
      <p className={ui.ayuda}>{T.ayudaAcordes}</p>
      <div aria-hidden="true" className={letras ? ui.huecoLetras : ui.huecoBarra} />
      {barra}
    </div>
  )
}
