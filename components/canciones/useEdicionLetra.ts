'use client'
// La línea que se está escribiendo en el modo Letra del teléfono (canciones, etapa 4): qué línea es, qué dice y a dónde va el cursor después de Intro, Borrar, pegar o Deshacer. Las reglas (dónde queda cada acorde) están en lib/editorLetraMovil.ts.
// El documento siempre está al día: mientras se escribe ya tiene los acordes en su sitio, así que Guardar, el borrador y Deshacer no dependen de «terminar» la línea.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { agregarParte, aplicarEdicion, estructura, insertarEncabezado, type Documento, type Quitados, type TipoSeccion } from '@/lib/editorAcordes'
import { abrirLinea, abrirNueva, encabezadoSolo, escribir, esInstrumental, identidades, juntar, puedeJuntar, quitarLinea, trasSalto, type Edicion, type Seleccion } from '@/lib/editorLetraMovil'

export type Abierta = Edicion & { id: string; clave: string }
/** Un cambio de la letra. `paso`: la línea que se escribe es UN paso de Deshacer (con su clave y el documento de partida); null = un paso aparte. */
export type CambioLetra = (doc: Documento, paso: { clave: string; base: Documento } | null, quitados?: { q: Quitados; linea?: true }) => void
type Destino = { id: string | null; linea: number; caret: number }

export function useEdicionLetra(doc: Documento, raiz: RefObject<HTMLElement>, dar: CambioLetra) {
  const [ed, setEd] = useState<Abierta | null>(null)
  const [conFoco, setConFoco] = useState(false)
  const n = useRef(0), sel = useRef<Seleccion>({ s: 0, e: 0 }), destino = useRef<Destino | null>(null)
  const abierta = ed && ed.doc === doc ? ed : null
  const crear = () => `r${++n.current}`

  // La identidad de cada línea: el campo donde se escribe no se vuelve a crear aunque arriba entren o salgan líneas (en el iPhone se cerraría el teclado).
  const ids = useRef<{ ls: string[]; ids: string[] }>({ ls: [], ids: [] }), ls = doc.texto.split('\n')
  if (ids.current.ls.length !== ls.length || ids.current.ls.some((x, i) => x !== ls[i])) ids.current = { ls, ids: identidades(ids.current.ls, ids.current.ids, ls, crear, abierta && !abierta.virtual ? { linea: abierta.linea, id: abierta.id } : null) }

  const conId = (e: Edicion | null, id?: string): Abierta | null => (e ? { ...e, id: id ?? ids.current.ids[e.linea] ?? crear(), clave: crear() } : null)
  const campo = (d: Destino) => raiz.current?.querySelector<HTMLTextAreaElement>(d.id ? `textarea[data-id="${d.id}"]` : `textarea[data-campo="${d.linea}"]`) ?? null
  useLayoutEffect(() => {
    const d = destino.current
    if (d) { const a = campo(d); if (a) { destino.current = null; a.focus({ preventScroll: true }); a.setSelectionRange(d.caret, d.caret); sel.current = { s: d.caret, e: d.caret } } }
    if (ed && ed.doc !== doc) {      // el documento cambió por otro lado (Deshacer, una parte, un acorde): la línea donde sigue el cursor se vuelve a abrir como está ahora
      const a = document.activeElement instanceof HTMLTextAreaElement && raiz.current?.contains(document.activeElement) ? document.activeElement.dataset.campo : undefined
      setEd(a === undefined ? null : conId(abrirLinea(doc, Number(a))))
    }
  })

  const abrir = (linea: number) => { setConFoco(true); if (!abierta || abierta.virtual || abierta.linea !== linea) setEd(conId(abrirLinea(doc, linea))) }
  /** Una línea por escribir en `linea` del documento `d` (el que quedará puesto en este mismo cambio). */
  const nueva = (linea: number, d: Documento = doc) => { const e = conId(abrirNueva(d, linea), crear())!; destino.current = { id: e.id, linea: e.linea, caret: 0 }; setEd(e) }
  const irA = (linea: number, caret: number) => { destino.current = { id: null, linea, caret }; setEd(null) }

  const alEscribir = (linea: number, valor: string, caret: number) => {
    const e = abierta && abierta.linea === linea ? abierta : conId(abrirLinea(doc, linea)); if (!e) return
    const r: Abierta = { ...e, ...escribir(e, valor, caret, sel.current) }
    sel.current = { s: caret, e: caret }
    if (/[\n\r\u2028\u2029]/.test(valor)) {
      if (r.virtual) return      // un salto en una línea sin letra no hace nada
      const t = trasSalto(r, caret)
      if (t.nueva) nueva(t.linea, r.doc); else irA(t.linea, t.caret)
    } else setEd(r)
    if (r.doc !== doc) dar(r.doc, { clave: r.clave, base: r.base }, { q: r.virtual ? { acordes: 0, interludios: 0 } : r.quitados })      // si la línea quedó vacía, se avisa al salir de ella
  }
  const alSalir = () => {
    setConFoco(false)
    if (abierta?.virtual && !abierta.nueva) { setEd(null); dar(doc, null, { q: abierta.quitados, linea: true }) }
  }
  const quitar = (linea: number) => {
    if (abierta?.virtual && abierta.linea === linea) { setEd(null); return }
    const r = quitarLinea(doc, linea); if (!r) return
    setEd(null); dar(r.doc, null, { q: r.quitados, linea: true })
  }
  const unir = (linea: number): boolean => {
    if (abierta?.virtual && abierta.linea === linea) {                    // Borrar en una línea sin letra: se va y el cursor vuelve al final de la de arriba
      const l = estructura(doc.texto).lineas[linea - 1]
      if (l?.rol !== 'letra' || esInstrumental(l)) return false
      irA(linea - 1, Number.MAX_SAFE_INTEGER); return true
    }
    const r = juntar(doc, linea); if (!r) return false
    irA(r.linea, r.caret); dar(r.doc, null); return true
  }
  /** Pone el nombre de una parte en la línea abierta (que pasa a ser su primera línea) o, sin línea abierta, una parte nueva al final. Devuelve dónde quedó en el texto nuevo; null si no se pudo. */
  const parte = (tipo: TipoSeccion): number | null => {
    const est = estructura(doc.texto), T = doc.texto, ultima = est.secciones.length - 1
    if (!abierta || (abierta.virtual && encabezadoSolo(est, ultima) && abierta.linea >= est.secciones[ultima].lineas[0])) { const r = agregarParte(doc, tipo); if (!r) return null; empezar(r.doc, r.caret, tipo); dar(r.doc, null); return r.caret }
    const l = est.lineas[abierta.linea], d = l ? doc : aplicarEdicion(doc, { s: T.length, e: T.length, t: '\n' }).doc, r = insertarEncabezado(d, l ? l.ini : d.texto.length, tipo)
    empezar(r.doc, r.caret, tipo, abierta.virtual ? 0 : sel.current.s); dar(r.doc, null, { q: r.quitados }); return r.caret
  }
  /** Tras agregar una parte: a su primera línea, o a una por escribir si todavía no tiene. */
  const empezar = (d: Documento, caret: number, tipo: TipoSeccion, columna = 0) => {
    if (tipo === 'interludio' || tipo === 'instrumental') { setEd(null); (document.activeElement as HTMLElement | null)?.blur?.(); return }
    const linea = d.texto.slice(0, caret).split('\n').length - 1, l = estructura(d.texto).lineas[linea]
    if (l?.rol === 'letra' && !esInstrumental(l)) irA(linea, columna); else nueva(linea, d)
  }
  /** El lugar del cursor en el documento, para seguir ahí en el modo Acordes. null si no hay línea abierta. */
  const lugar = (): number | null => {
    if (!abierta || abierta.virtual) return null
    const l = estructura(doc.texto).lineas[abierta.linea]
    return l ? Math.min(l.fin, l.ini + /^\s*/.exec(l.txt)![0].length + sel.current.s) : null
  }
  return { abierta, conFoco, ids: ids.current.ids, sel, abrir, nueva, alEscribir, alSalir, quitar, unir, puedeUnir: (linea: number) => !(abierta?.virtual) && puedeJuntar(doc, linea), parte, empezar, lugar, enfocar: () => setConFoco(true), cerrar: () => { setEd(null); setConFoco(false) } }
}
export type EdicionLetra = ReturnType<typeof useEdicionLetra>
