// Barra de acordes del teléfono (canciones, etapa 3): qué pasa al tocar una palabra y un acorde. Funciones puras, sin red ni pantalla. El documento y sus reglas son los de siempre (lib/editorAcordes.ts); aquí solo se decide DÓNDE se pone y a dónde se avanza.
//
// Una selección tiene DOS cosas:
//   · el lugar donde va el próximo acorde (`at`): una palabra, una letra de ella, «antes de la línea» o «después de la línea»;
//   · el acorde que se está cambiando (`obj`): el último que se puso, o el que se tocó. Variantes, mover y quitar actúan SOLO sobre él.
// Poner un acorde lo vuelve `obj` y pasa el lugar a la palabra siguiente (de la línea que sigue, al final de la línea; en la última palabra de la canción se queda ahí).
//
// ANTES DE LA LÍNEA: un acorde se ancla a un carácter, así que para uno que suena antes de la primera palabra la línea empieza con dos espacios (SANGRIA). Se ponen al colocarlo y se van al quitarlo o moverlo.
import { type Acorde, type ItemCompas } from './acordes'
import { acordeEn, aplicarEdicion, estructura, INSTRUMENTAL, iniciosDePalabra, insertarPieza, lineasDeCompas, moverPieza, ponerAcorde, ponerLineaCompas, quitarAcorde, siguientePalabra, type Documento, type LineaDoc } from './editorAcordes'

export type SelLetra = { tipo: 'letra'; at: number; antes?: true; obj: number | null }
/** Una línea de solo acordes: `idx` = la pieza tocada (null = lo próximo se agrega), `obj` = la pieza que se está cambiando. `linea` igual a la cantidad que hay = una línea nueva. */
export type SelCompas = { tipo: 'compas'; fin: number; linea: number; idx: number | null; obj: number | null }
export type Sel = SelLetra | SelCompas | null
export type Paso = { doc: Documento; sel: Sel }

export const SANGRIA = '  '

const lineaDe = (doc: Documento, at: number): LineaDoc | null => {
  const l = estructura(doc.texto).lineas.find(x => x.ini <= at && at <= x.fin)
  return l && l.rol === 'letra' && l.txt.trim() && l.txt.trim() !== INSTRUMENTAL ? l : null
}
export const mismoAcorde = (a: Acorde | null | undefined, b: Acorde | null | undefined): boolean =>
  !!a && !!b && a.g === b.g && (a.alt ?? '') === (b.alt ?? '') && a.cal === b.cal && a.bajo?.g === b.bajo?.g && (a.bajo?.alt ?? '') === (b.bajo?.alt ?? '')

/* ───────── la palabra y sus letras ───────── */
export type Palabra = { desde: number; hasta: number; texto: string }
export const palabrasDe = (l: { ini: number; txt: string }): Palabra[] => iniciosDePalabra(l).map(desde => { const texto = /^\S+/.exec(l.txt.slice(desde - l.ini))![0]; return { desde, hasta: desde + texto.length, texto } })
/** La palabra que contiene `at`. null en un espacio o al final de la línea (ese lugar es «después de la línea»). */
export function palabraDe(doc: Documento, at: number): Palabra | null {
  const l = lineaDe(doc, at)
  return l ? palabrasDe(l).find(p => p.desde <= at && at < p.hasta) ?? null : null
}
const ORILLAS = new RegExp('^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$', 'gu'), UNA_LETRA = new RegExp('\\P{M}\\p{M}*|\\p{M}+', 'gu')
/** La palabra como se le nombra a la persona: sin la puntuación de los lados («¡Santo!» → «Santo»). */
export const limpia = (t: string): string => t.replace(ORILLAS, '') || t
export type LetraGrande = { at: number; ch: string; acorde: Acorde | null }
const ES_LETRA = new RegExp('[\\p{L}\\p{N}]', 'u')
/** Las letras de una palabra, una por casilla. Una tilde escrita aparte («a» + «´») va con su letra: un acorde nunca puede quedar entre las dos. Los signos van con su letra vecina («¡m», «n:»), salvo que ya tengan un acorde encima. */
export function letrasDe(doc: Documento, p: Palabra): LetraGrande[] {
  const out: LetraGrande[] = []
  Array.from(p.texto.matchAll(UNA_LETRA)).forEach(m => {
    const at = p.desde + (m.index ?? 0), acorde = acordeEn(doc, at), previa = out[out.length - 1]
    if (previa && !acorde && (!ES_LETRA.test(m[0]) || (!ES_LETRA.test(previa.ch) && out.length === 1))) previa.ch += m[0]
    else out.push({ at, ch: m[0], acorde })
  })
  return out
}
/** ¿La palabra es la primera o la última de su línea? Ahí se ofrecen «Antes» y «Después». */
export function orillas(doc: Documento, p: Palabra): { antes: boolean; despues: boolean; ini: number; fin: number } {
  const l = lineaDe(doc, p.desde)
  if (!l) return { antes: false, despues: false, ini: p.desde, fin: p.hasta }
  const ps = palabrasDe(l)
  return { antes: ps[0].desde === p.desde, despues: ps[ps.length - 1].desde === p.desde, ini: l.ini, fin: l.fin }
}

/** Dónde está un lugar, para nombrarlo. Un acorde guardado sobre el espacio entre dos palabras (se podía poner ahí) se nombra por la que sigue. */
export type Donde = { en: 'palabra' | 'antesDe'; palabra: string } | { en: 'antes' | 'despues' }
export function dondeEsta(doc: Documento, at: number): Donde {
  const p = palabraDe(doc, at), l = lineaDe(doc, at)
  if (p) return { en: 'palabra', palabra: limpia(p.texto) }
  const ps = l ? palabrasDe(l) : [], sigue = ps.findIndex(x => x.desde > at)
  return sigue < 0 ? { en: 'despues' } : sigue === 0 ? { en: 'antes' } : { en: 'antesDe', palabra: limpia(ps[sigue].texto) }
}

/* ───────── elegir ───────── */
const elegir = (doc: Documento, at: number): SelLetra => ({ tipo: 'letra', at, obj: acordeEn(doc, at) ? at : null })
/** «Antes de la línea»: si ya empieza con espacios, ese es el lugar; si no, los espacios se ponen al colocar el acorde (`antes`). */
export function elegirAntes(doc: Documento, at: number): SelLetra | null {
  const l = lineaDe(doc, at)
  return !l ? null : /^\s/.test(l.txt) ? elegir(doc, l.ini) : { tipo: 'letra', at: l.ini, antes: true, obj: null }
}
export function elegirDespues(doc: Documento, at: number): SelLetra | null { const l = lineaDe(doc, at); return l ? elegir(doc, l.fin) : null }

/** El lugar elegido al llegar desde fuera (el cursor del modo Letra, un acorde por revisar): el acorde que hay justo ahí, o la palabra de ese sitio. */
export function elegirLugar(doc: Documento, at: number): Sel { return acordeEn(doc, at) ? elegir(doc, at) : tocarPalabra(doc, null, !palabraDe(doc, at) && palabraDe(doc, at - 1) ? at - 1 : at)?.sel ?? null }
/** Tocar una palabra. `trozo` = dónde empieza el pedazo tocado (una palabra con un acorde a mitad se dibuja en dos). Elige el acorde de ese pedazo; si no tiene, el primero de la palabra; si no hay ninguno, el inicio.
 *  `otraVez`: la palabra ya era la elegida → se abren las letras grandes. */
export function tocarPalabra(doc: Documento, sel: Sel, trozo: number): { sel: SelLetra; otraVez: boolean } | null {
  const p = palabraDe(doc, trozo)
  if (!p) return lineaDe(doc, trozo) ? { sel: elegir(doc, trozo), otraVez: false } : null
  const elegida = sel?.tipo === 'letra' && !sel.antes && sel.at >= p.desde && sel.at < p.hasta
  const propio = doc.anclas.find(a => a.at === trozo) ?? doc.anclas.find(a => a.at >= p.desde && a.at < p.hasta)
  const at = propio ? propio.at : elegida ? (sel as SelLetra).at : p.desde
  return { sel: elegir(doc, at), otraVez: elegida && (!acordeEn(doc, trozo) || (sel as SelLetra).at === trozo) }
}

/* ───────── poner y avanzar ───────── */
/** El lugar de una palabra: su acorde si ya tiene uno (aunque esté a mitad: poner otro lo cambia, no lo duplica) o su inicio. */
const lugarDe = (doc: Documento, inicio: number): number => { const p = palabraDe(doc, inicio); return p ? doc.anclas.find(a => a.at >= p.desde && a.at < p.hasta)?.at ?? inicio : inicio }
const avanzar = (doc: Documento, desde: number): number => { const n = siguientePalabra(doc, desde); return n === null ? desde : lugarDe(doc, n) }
export function ponerYAvanzar(doc: Documento, sel: SelLetra, a: Acorde): Paso | null {
  const base = sel.antes ? aplicarEdicion(doc, { s: sel.at, e: sel.at, t: SANGRIA }).doc : doc
  const d = mismoAcorde(acordeEn(base, sel.at), a) && !base.anclas.some(x => x.at === sel.at && x.rev) ? base : ponerAcorde(base, sel.at, a)      // volver a poner el mismo solo avanza: no gasta un «Deshacer» (si estaba por revisar, lo confirma)
  return d ? { doc: d, sel: { tipo: 'letra', at: avanzar(d, sel.at), obj: sel.at } } : null
}
/** Saltar palabra: avanza sin poner nada. null si ya es la última. */
export function saltar(doc: Documento, sel: SelLetra): SelLetra | null {
  const n = sel.antes ? palabrasDe(lineaDe(doc, sel.at) ?? { ini: 0, txt: '' })[0]?.desde ?? null : siguientePalabra(doc, sel.at)
  return n === null ? null : elegir(doc, lugarDe(doc, n))
}
/** Cambia el acorde `obj` (variante, bajo): el lugar elegido no se mueve. */
export function cambiarObjetivo(doc: Documento, sel: SelLetra, a: Acorde): Paso | null {
  if (sel.obj === null || !acordeEn(doc, sel.obj)) return null
  const d = ponerAcorde(doc, sel.obj, a), dudoso = doc.anclas.some(x => x.at === sel.obj && x.rev)      // cambiar cuál es el acorde no dice nada de su lugar: si estaba por revisar, sigue
  return d ? { doc: dudoso ? { ...d, anclas: d.anclas.map(x => (x.at === sel.obj ? { ...x, rev: true as const } : x)) } : d, sel } : null
}

/* ───────── quitar y mover ───────── */
/** Sin acorde en ella, la sangría que se puso para un acorde «antes de la línea» se quita y el texto vuelve a ser el de antes. */
function sinSangria(doc: Documento, ini: number): { doc: Documento; quitada: number } {
  const l = lineaDe(doc, ini)
  if (!l || /^\s*/.exec(l.txt)![0] !== SANGRIA || doc.anclas.some(a => a.at >= l.ini && a.at < l.ini + SANGRIA.length)) return { doc, quitada: 0 }
  return { doc: aplicarEdicion(doc, { s: l.ini, e: l.ini + SANGRIA.length, t: '' }).doc, quitada: SANGRIA.length }
}
const enSangria = (l: LineaDoc, at: number) => at === l.ini && l.txt.startsWith(SANGRIA)
/** Quita el acorde `obj`; el lugar vuelve a donde estaba, listo para poner otro. */
export function quitarObjetivo(doc: Documento, sel: SelLetra): Paso | null {
  const at = sel.obj, l = at === null ? null : lineaDe(doc, at)
  if (at === null || !l || !acordeEn(doc, at)) return null
  const r = enSangria(l, at) ? sinSangria(quitarAcorde(doc, at), at) : { doc: quitarAcorde(doc, at), quitada: 0 }
  return { doc: r.doc, sel: r.quitada ? { tipo: 'letra', at, antes: true, obj: null } : { tipo: 'letra', at, obj: null } }
}
/** Lleva el acorde `obj` al lugar `a` de su misma línea (letras grandes). null si ahí ya hay otro: no se pisan. */
export function llevarA(doc: Documento, sel: SelLetra, a: number): Paso | null {
  const at = sel.obj, l = at === null ? null : lineaDe(doc, at), acorde = at === null ? null : acordeEn(doc, at)
  if (at === null || !l || !acorde || a < l.ini || a > l.fin || a === at || acordeEn(doc, a)) return null
  const movido = ponerAcorde(quitarAcorde(doc, at), a, acorde)
  if (!movido) return null
  const r = enSangria(l, at) ? sinSangria(movido, l.ini) : { doc: movido, quitada: 0 }, donde = a - r.quitada
  return { doc: r.doc, sel: { tipo: 'letra', at: sel.at === at ? donde : avanzar(r.doc, donde), obj: donde } }      // si ya se había avanzado, el próximo lugar sigue siendo la palabra que sigue al acorde
}
export function llevarAntes(doc: Documento, sel: SelLetra): Paso | null {
  const at = sel.obj, l = at === null ? null : lineaDe(doc, at)
  if (at === null || !l || !acordeEn(doc, at)) return null
  if (/^\s/.test(l.txt)) return llevarA(doc, sel, l.ini)
  const d = aplicarEdicion(doc, { s: l.ini, e: l.ini, t: SANGRIA }).doc, n = SANGRIA.length      // el acorde y el lugar se corren con el texto (al final de la línea, también)
  const corrido = d.anclas[doc.anclas.findIndex(x => x.at === at)].at
  return llevarA(d, { tipo: 'letra', at: sel.at === at ? corrido : sel.at + n, obj: corrido }, l.ini)
}
/** Mover ‹ ›: el acorde `obj` pasa a la palabra de al lado, sin salir de su línea (y puede quedar antes de la primera o después de la última). null si no hay a dónde o el lugar está ocupado. */
export function moverObjetivo(doc: Documento, sel: SelLetra, delta: -1 | 1): Paso | null {
  const at = sel.obj, l = at === null ? null : lineaDe(doc, at)
  if (at === null || !l) return null
  const inicios = iniciosDePalabra(l), lugares = Array.from(new Set([...(inicios[0] > l.ini ? [l.ini] : []), ...inicios, l.fin]))
  const a = delta > 0 ? lugares.find(x => x > at) : lugares.filter(x => x < at).pop()
  return a !== undefined ? llevarA(doc, sel, a) : delta < 0 ? llevarAntes(doc, sel) : null
}

/* ───────── líneas de solo acordes ───────── */
const conLinea = (doc: Documento, s: SelCompas, items: ItemCompas[], obj: number | null, idx: number | null = null): Paso | null => {
  const d = ponerLineaCompas(doc, s.fin, s.linea, items)
  return d ? { doc: d, sel: { ...s, idx, obj: items.length ? obj : null } } : null
}
export const piezasDe = (doc: Documento, s: SelCompas): ItemCompas[] => lineasDeCompas(doc, s.fin)[s.linea] ?? []
/** Agrega una pieza después de la que se está cambiando (o al final) y sigue ahí mismo: lo próximo va después. */
export function agregarPieza(doc: Documento, s: SelCompas, pieza: ItemCompas): Paso | null { const r = insertarPieza(piezasDe(doc, s), s.idx ?? s.obj, pieza); return conLinea(doc, s, r.items, r.idx) }
/** Un acorde de la barra: cambia el que se tocó, o se agrega. */
export function acordeEnCompas(doc: Documento, s: SelCompas, a: Acorde): Paso | null {
  const l = piezasDe(doc, s), x = s.idx === null ? undefined : l[s.idx]
  return x && 'acorde' in x ? conLinea(doc, s, l.map((y, i) => (i === s.idx ? { acorde: a } : y)), s.idx) : agregarPieza(doc, s, { acorde: a })
}
export const cambiarPieza = (doc: Documento, s: SelCompas, items: ItemCompas[]): Paso | null => conLinea(doc, s, items, s.obj, s.idx)
export function quitarPieza(doc: Documento, s: SelCompas): Paso | null { return s.obj === null ? null : conLinea(doc, s, piezasDe(doc, s).filter((_, i) => i !== s.obj), s.obj > 0 ? s.obj - 1 : null) }
export function moverPiezaObjetivo(doc: Documento, s: SelCompas, delta: -1 | 1): Paso | null { const c = s.obj === null ? null : moverPieza(piezasDe(doc, s), s.obj, delta); return c ? conLinea(doc, s, c, s.obj! + delta, s.idx === null ? null : s.obj! + delta) : null }

/* ───────── Deshacer y Rehacer: un paso completo ───────── */
/** Lo que cambió cada paso en la selección, guardado con el documento que produjo: Deshacer devuelve también el lugar donde se estaba, y Rehacer vuelve a avanzar. */
export type Rastro = WeakMap<Documento, { antes: Documento; selAntes: Sel; selDespues: Sel }>
export function selTrasCambio(rastro: Rastro, previo: Documento, doc: Documento, sel: Sel): Sel {
  const ida = rastro.get(doc), vuelta = rastro.get(previo)
  if (ida?.antes === previo) return ida.selDespues
  if (vuelta?.antes === doc) return vuelta.selAntes
  return selValida(doc, sel)
}
/** Tras un cambio que no salió de la barra (la letra, una parte, un borrador): la selección que ya no apunta a nada se suelta. */
export function selValida(doc: Documento, sel: Sel): Sel {
  if (!sel) return null
  if (sel.tipo === 'letra') return lineaDe(doc, sel.at) ? (sel.obj !== null && !acordeEn(doc, sel.obj) ? { ...sel, obj: null } : sel) : null
  const l = estructura(doc.texto).lineas.find(x => x.fin === sel.fin && x.rol === 'letra'), n = l ? lineasDeCompas(doc, sel.fin) : []
  if (!l || sel.linea > n.length) return null
  const largo = (n[sel.linea] ?? []).length
  return (sel.idx ?? -1) < largo && (sel.obj ?? -1) < largo ? sel : { ...sel, idx: null, obj: null }
}

/* ───────── nombres para el lector de pantalla ───────── */
/** «C♯m7» → «C sostenido menor 7»; «F/A» → «F con bajo en A». Los números («6m») igual. */
export const nombreHablado = (t: string): string => t.replace(/([A-G])b/g, '$1♭').replace(/\//g, ' con bajo en ').replace(/[♯#]/g, ' sostenido').replace(/♭/g, ' bemol').replace(/dim|°/g, ' disminuido').replace(/maj/g, ' mayor ')
  .replace(/([A-G1-7]|sostenido|bemol)m(?=\d|\(|\s|s|a|$)/g, '$1 menor ').replace(/sus/g, ' suspendido ').replace(/add/g, ' con ').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
