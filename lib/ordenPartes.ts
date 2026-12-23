// El ORDEN de las partes en el editor del teléfono (etapa 6): lo que se ve aquí es lo que ve el músico, en el mismo orden. Funciones puras sobre `Documento.orden` (lib/editorAcordes.ts).
// Un LUGAR es una aparición: la misma parte puede salir en varios. El primero lleva su letra; los demás la repiten. Todo cambio devuelve UN documento nuevo, así que Deshacer revierte la acción entera (letra, acordes y orden a la vez).
// El texto se acomoda solo: sus partes quedan en el orden en que aparecen por primera vez, que es el que muestran las pantallas que solo enseñan la letra.
import { borrarSeccion, conNombre, estructura, INSTRUMENTAL, lineaDeEncabezado, lineasDeCompas, MAX_SECCIONES, nombreDeTipo, nombreSiguiente, numeroDeParte, ordenLimpio, partesDeDocumento, tipoDeNombre, type Ancla, type Documento, type Interludio, type Quitados, type TipoSeccion } from './editorAcordes'
import { claveDeParte, type EntradaArreglo } from './arregloCancion'
import { encabezadoSolo } from './editorLetraMovil'
import { MAX_PASOS } from './estructuraCancion'
import { looksLikeHeader } from './parseLyrics'

export type Movida = { doc: Documento; lugar: number }
export const nombresDe = (doc: Documento): string[] => partesDeDocumento(doc.texto).map(p => p.nombre)
/** Los lugares, en orden: el índice en el texto de la parte de cada uno. */
export const lugaresDe = (doc: Documento): number[] => doc.orden ?? estructura(doc.texto).secciones.map((_, k) => k)
/** Las partes que el músico no ve: están en la letra y en ningún lugar. */
export const fueraDelOrden = (doc: Documento): number[] => { const o = lugaresDe(doc); return estructura(doc.texto).secciones.map((_, k) => k).filter(k => o.indexOf(k) < 0) }
export const conOrden = (doc: Documento, orden: number[]): Documento => { const { orden: _v, ...d } = doc, o = ordenLimpio(orden, estructura(doc.texto).secciones.length); void _v; return o ? { ...d, orden: o } : d }

/** De lo guardado al documento. Una parte que no está en el orden guardado se queda fuera: el músico no la ve, y el editor lo dice. */
export const conGuardado = (doc: Documento, entradas: EntradaArreglo[] | null | undefined): Documento => (entradas?.length ? conOrden(doc, expandir(entradas, estructura(doc.texto).secciones.length)) : doc)
const expandir = (es: EntradaArreglo[], n: number): number[] => { const out: number[] = []; for (const e of es) if (e.indice >= 0 && e.indice < n) for (let k = 0; k < e.repeat && out.length < MAX_PASOS; k++) out.push(e.indice); return out }
/** El orden como lo guardan una importación y los borradores de antes: una clave por lugar (el nombre y su turno entre las que se llaman igual). null = el de siempre. */
export const aClaves = (doc: Documento): string[] | null => { if (!doc.orden) return null; const n = nombresDe(doc); return doc.orden.map(k => claveDeParte(n, k)) }
export const desdeClaves = (doc: Documento, claves: string[] | null): Documento => {
  if (!claves) return doc
  const n = nombresDe(doc), mias = n.map((_, i) => claveDeParte(n, i)), o = claves.map(c => mias.indexOf(c)).filter(k => k >= 0)
  return conOrden(doc, o.concat(mias.map((_, k) => k).filter(k => o.indexOf(k) < 0)))
}
/** Un borrador hecho antes de que el editor supiera del orden: se le pone el de la canción, nunca el de siempre (guardarlo así borraría el orden propio). */
export function heredarOrden(doc: Documento, de: Documento): Documento {
  if (!de.orden) return doc
  const viejo = nombresDe(de), n = nombresDe(doc), mias = n.map((_, i) => claveDeParte(n, i)), out = de.orden.map(k => mias.indexOf(claveDeParte(viejo, k))).filter(k => k >= 0), fuera = fueraDelOrden(de).map(k => claveDeParte(viejo, k))
  mias.forEach((c, k) => { if (out.indexOf(k) >= 0 || fuera.indexOf(c) >= 0) return; let en = -1; for (let j = k - 1; j >= 0 && en < 0; j--) en = out.indexOf(j); out.splice(en + 1, 0, k) })
  return conOrden(doc, out)
}
/** Lo que viaja al guardar: una entrada por lugar. */
export const aEntradasDeLugares = (doc: Documento): EntradaArreglo[] => lugaresDe(doc).map(indice => ({ indice, repeat: 1 }))

/* ───────── el texto ───────── */
type Bloque = { ini: number; fin: number }
const bloques = (texto: string): Bloque[] => { const e = estructura(texto); return e.secciones.map((_, k) => { const ls = e.lineas.filter(l => l.seccion === k); return { ini: ls[0].ini, fin: ls[ls.length - 1].fin } }) }
/** El mismo documento con sus partes en otro orden (`perm`: qué parte de antes va en cada sitio). Cada una se lleva su letra, sus acordes, sus compases y su identidad. */
function reordenar(doc: Documento, perm: number[]): Documento {
  const T = doc.texto, bs = bloques(T); let texto = T.slice(0, bs[0].ini)
  const corre: number[] = []
  perm.forEach((k, i) => { corre[k] = texto.length - bs[k].ini; texto += T.slice(bs[k].ini, bs[k].fin) + T.slice(bs[i].fin, i + 1 < bs.length ? bs[i + 1].ini : T.length) })
  const de = (at: number) => bs.findIndex(b => b.ini <= at && at <= b.fin), mover = <X extends { at: number }>(xs: X[]): X[] => xs.map(x => ({ ...x, at: x.at + corre[de(x.at)] })).sort((a, b) => a.at - b.at)
  const d: Documento = { ...doc, texto, anclas: mover(doc.anclas), interludios: mover(doc.interludios), ...(doc.partes ? { partes: mover(doc.partes) } : {}) }
  return conOrden(d, lugaresDe(doc).map(k => perm.indexOf(k)))
}
/** Las partes del texto, en el orden en que aparecen por primera vez; las que no aparecen, al final. */
export function acomodar(doc: Documento): Documento {
  const o = lugaresDe(doc), perm = o.filter((k, i) => o.indexOf(k) === i).concat(fueraDelOrden(doc))
  return perm.every((k, i) => k === i) ? doc : reordenar(doc, perm)
}
/** Escribe un bloque nuevo después de la parte `tras` (−1 = al principio) y lo pone en el orden justo después de `lugar`. */
function insertarBloque(doc: Documento, texto: string, lugar: number, anclas: Ancla[] = [], interludios: Interludio[] = []): Movida {
  const o = lugaresDe(doc), n = estructura(doc.texto).secciones.length, T = doc.texto.replace(/\s+$/, ''), pre = T ? '\n\n' : '', en = T.length + pre.length
  const d: Documento = { ...doc, texto: T + pre + texto, anclas: doc.anclas.concat(anclas.map(a => ({ ...a, at: a.at + en }))), interludios: doc.interludios.concat(interludios.map(x => ({ ...x, at: x.at + en }))) }
  const sitio = Math.max(-1, Math.min(lugar, o.length - 1)) + 1
  return { doc: acomodar(conOrden(d, [...o.slice(0, sitio), n, ...o.slice(sitio)])), lugar: sitio }
}

/* ───────── las acciones ───────── */
/** Sube (−1) o baja (+1) SOLO ese lugar. Si la vecina es la misma parte, pasa de largo hasta la primera distinta: así cada toque se nota. null si ya no puede. */
export function mover(doc: Documento, lugar: number, d: -1 | 1): Movida | null {
  const o = lugaresDe(doc); if (o[lugar] === undefined) return null
  let j = lugar + d; while (j >= 0 && j < o.length && o[j] === o[lugar]) j += d
  if (j < 0 || j >= o.length) return null
  const s = o.slice(), [k] = s.splice(lugar, 1); s.splice(j, 0, k)
  return { doc: acomodar(conOrden(doc, s)), lugar: j }
}
/** «Repetir aquí»: otra vez la misma parte, justo después. Usa la misma letra. */
export function repetir(doc: Documento, lugar: number, parte = lugaresDe(doc)[lugar]): Movida | null {
  const o = lugaresDe(doc); if (o.length >= MAX_PASOS || !estructura(doc.texto).secciones[parte]) return null
  const s = o.slice(); s.splice(lugar + 1, 0, parte)
  return { doc: acomodar(conOrden(doc, s)), lugar: lugar + 1 }
}
/** «Duplicar»: una parte nueva con la misma letra y los mismos acordes, justo después. Desde ahí son independientes. */
export function duplicar(doc: Documento, lugar: number): (Movida & { nombre: string }) | null {
  const o = lugaresDe(doc), k = o[lugar], est = estructura(doc.texto), sec = est.secciones[k]
  if (!sec || o.length >= MAX_PASOS || est.secciones.length >= MAX_SECCIONES) return null
  const b = bloques(doc.texto)[k], h = lineaDeEncabezado(est, k), tipo = tipoDeNombre(sec.nombre), nombre = !h ? '' : tipo ? nombreSiguiente(doc, tipo) : libre(doc, sec.nombre), cab = h ? `${nombre}:` : '', desde = h ? h.fin : b.ini, corre = cab.length - desde
  return { ...insertarBloque(doc, cab + doc.texto.slice(desde, b.fin), lugar, doc.anclas.filter(a => a.at >= desde && a.at <= b.fin).map(a => ({ ...a, at: a.at + corre })), doc.interludios.filter(x => x.at >= desde && x.at <= b.fin).map(x => ({ ...x, at: x.at + corre }))), nombre }
}
const libre = (doc: Documento, nombre: string): string => { const raiz = nombre.replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*\d+$/, ''), hay = nombresDe(doc).map(x => x.toLowerCase()); let n = 2; while (hay.indexOf(`${raiz} ${n}`.toLowerCase()) >= 0) n++; return `${raiz} ${n}` }
/** Una parte nueva, sin letra, justo después de `lugar`. Si la de ese lugar sigue sin escribirse, la nueva la reemplaza. `caret`: donde se empieza a escribir. */
export function agregar(doc: Documento, tipo: TipoSeccion, lugar: number): (Movida & { caret: number }) | null {
  const est0 = estructura(doc.texto), k = lugaresDe(doc)[lugar], vacia = k !== undefined && encabezadoSolo(est0, k), base = vacia ? borrarVacia(doc, k) : doc, l = vacia ? lugar - 1 : lugar
  if (estructura(base.texto).secciones.length >= MAX_SECCIONES || lugaresDe(base).length >= MAX_PASOS) return null
  const r = insertarBloque(base, `${nombreSiguiente(base, tipo)}:${tipo === 'interludio' || tipo === 'instrumental' ? `\n${INSTRUMENTAL}` : ''}`, l), b = bloques(r.doc.texto)[lugaresDe(r.doc)[r.lugar]]
  const d = b.fin === r.doc.texto.length ? { ...r.doc, texto: `${r.doc.texto}\n` } : r.doc      // la línea donde se empieza a escribir
  return { doc: d, lugar: r.lugar, caret: b.fin + 1 }
}
/** Quita ese lugar. La letra sigue en los demás; si era el único, null (para eso está `quitarParte`). */
export function quitarLugar(doc: Documento, lugar: number): Movida | null {
  const o = lugaresDe(doc); if (o.filter(k => k === o[lugar]).length < 2) return null
  return { doc: acomodar(conOrden(doc, o.filter((_, i) => i !== lugar))), lugar: Math.min(lugar, o.length - 2) }
}
const borrarVacia = (doc: Documento, k: number): Documento => borrarSeccion(doc, k)?.doc ?? doc
/** Quita la parte: su letra, sus acordes y todos sus lugares. */
export function quitarParte(doc: Documento, k: number): (Movida & { quitados: Quitados }) | null {
  const primero = lugaresDe(doc).indexOf(k), r = borrarSeccion(doc, k); if (!r) return null
  return { doc: acomodar(r.doc), quitados: r.quitados, lugar: Math.max(0, Math.min(primero, lugaresDe(r.doc).length - 1)) }
}
/** Una parte que el músico no ve pasa al final del orden. */
export const mostrarParte = (doc: Documento, k: number): Movida => { const o = lugaresDe(doc).concat([k]); return { doc: acomodar(conOrden(doc, o)), lugar: o.length - 1 } }

/* ───────── nombre y número ───────── */
export const numeroDe = (nombre: string): number | null => { const n = nombre.replace(/\s*\([^)]*\)\s*$/, '').trim(); return /\d+$/.test(n) ? numeroDeParte(n) : null }
/** El nombre que llevaría la parte `k` con ese tipo y ese número (null = sin número). */
export const nombreCon = (tipo: TipoSeccion, numero: number | null): string => `${nombreDeTipo({ texto: '', anclas: [], interludios: [] }, tipo).replace(/ \d+$/, '')}${numero === null ? '' : ` ${numero}`}`
/** ¿Ya hay OTRA parte con ese nombre? */
export const nombreOcupado = (doc: Documento, k: number, nombre: string): boolean => nombresDe(doc).some((x, i) => i !== k && x.replace(/\s*\([^)]*\)\s*$/, '').trim().toLowerCase() === nombre.toLowerCase())
/** El número que se propone al elegir un tipo: el que ya tiene si no cambia de tipo; si no, el que sigue. */
export function numeroPropuesto(doc: Documento, k: number, tipo: TipoSeccion): number | null {
  const mio = nombresDe(doc)[k] ?? ''; if (tipoDeNombre(mio) === tipo) return numeroDe(mio)
  const otros = nombresDe(doc).filter((x, i) => i !== k && tipoDeNombre(x) === tipo)
  return otros.length ? Math.max(...otros.map(numeroDeParte)) + 1 : tipo === 'verso' ? 1 : null
}
/** Cambia el nombre de la parte: en todos sus lugares a la vez. A una parte sin título se le pone uno. */
export function nombrar(doc: Documento, k: number, nombre: string): Documento | null {
  const est = estructura(doc.texto), sec = est.secciones[k]; if (!sec || !looksLikeHeader(nombre)) return null
  const h = lineaDeEncabezado(est, k) ?? (encabezadoSolo(est, k) ? est.lineas[sec.lineas[0]] : null)
  if (h) return conNombre(doc, h, nombre)
  const en = est.lineas[sec.lineas[0]].ini, t = `${nombre}:\n`, corre = <X extends { at: number }>(xs: X[]): X[] => xs.map(x => (x.at >= en ? { ...x, at: x.at + t.length } : x))
  return { ...doc, texto: doc.texto.slice(0, en) + t + doc.texto.slice(en), anclas: corre(doc.anclas), interludios: corre(doc.interludios), ...(doc.partes ? { partes: doc.partes.map(p => (p.at > en ? { ...p, at: p.at + t.length } : p)) } : {}) }
}

/* ───────── copiar los acordes de otro verso ───────── */
const letrasDe = (doc: Documento, k: number) => { const e = estructura(doc.texto); return (e.secciones[k]?.lineas ?? []).map(i => e.lineas[i]).filter(l => l.txt.trim() && l.txt.trim() !== INSTRUMENTAL) }
const acordesDe = (doc: Documento, k: number): number => { const b = bloques(doc.texto)[k]; return b ? doc.anclas.filter(a => a.at >= b.ini && a.at <= b.fin).length : 0 }
/** Si `k` es un verso con letra y sin ningún acorde: el primer verso que sí tiene. null si no hay nada que ofrecer. */
export function fuenteDeAcordes(doc: Documento, k: number): number | null {
  const n = nombresDe(doc); if (tipoDeNombre(n[k] ?? '') !== 'verso' || acordesDe(doc, k) || compasesDe(doc, k) || !letrasDe(doc, k).length) return null
  const j = n.findIndex((x, i) => i !== k && tipoDeNombre(x) === 'verso' && acordesDe(doc, i) > 0)
  return j < 0 ? null : j
}
const compasesDe = (doc: Documento, k: number): number => { const b = bloques(doc.texto)[k]; return b ? doc.interludios.filter(x => x.at >= b.ini && x.at <= b.fin).length : 0 }
const palabras = (t: string): { a: number; b: number }[] => { const out: { a: number; b: number }[] = [], re = /\S+/g; let m: RegExpExecArray | null; while ((m = re.exec(t))) out.push({ a: m.index, b: m.index + m[0].length }); return out }
/**
 * Copia los acordes de la parte `de` a la parte `k`, línea por línea y palabra por palabra. CALZA lo que cae al comienzo de una palabra en una línea con el mismo número de palabras (y lo que va antes o después de la línea): eso queda firme. Todo lo demás se pone en el sitio más parecido, POR REVISAR.
 * `sobran`: los acordes de las líneas que el verso no tiene; no se inventa dónde ponerlos. null si `k` ya tiene algún acorde: nunca se pisa.
 */
export function copiarAcordes(doc: Documento, de: number, k: number): { doc: Documento; puestos: number; dudosos: number; sobran: number } | null {
  if (acordesDe(doc, k) || compasesDe(doc, k) || de === k) return null
  const A = letrasDe(doc, de), B = letrasDe(doc, k); if (!A.length || !B.length) return null
  // `col` = en qué letra de SU línea va cada acorde; una línea corta se alarga con espacios si el acorde va después de la letra
  const nuevos = new Map<number, { col: number; acorde: Ancla['acorde']; rev: boolean }[]>(), barras = new Map<number, Interludio['items'][]>(); let sobran = 0
  A.forEach((l, i) => {
    const suyos = doc.anclas.filter(a => a.at >= l.ini && a.at <= l.fin), m = B[i]
    if (!m) { sobran += suyos.length; return }
    const pa = palabras(l.txt), pb = palabras(m.txt), iguales = pa.length === pb.length, usados = new Set<number>(), finA = pa[pa.length - 1].b, finB = pb[pb.length - 1].b
    const par = (w: number) => pb[iguales ? w : Math.min(pb.length - 1, Math.round((w * pb.length) / pa.length))]
    nuevos.set(m.ini, suyos.map(a => {
      const c = a.at - l.ini, w = pa.findIndex(p => c < p.b); let col: number, rev = !!a.rev
      if (c >= finA) col = finB + c - finA                                                        // después de la letra
      else if (w === 0 && c < pa[0].a) { col = Math.min(c, pb[0].a); rev = rev || col === pb[0].a }      // antes de la letra
      else { const v = par(w), dentro = c - pa[w].a; col = v.a + Math.max(0, Math.min(dentro, v.b - v.a - 1)); rev = rev || !iguales || dentro !== 0 }
      while (usados.has(col)) { col++; rev = true }
      usados.add(col); return { col, acorde: a.acorde, rev }
    }))
    barras.set(m.ini, lineasDeCompas(doc, l.fin))
  })
  const est = estructura(doc.texto), anclas: Ancla[] = [], interludios: Interludio[] = [], partes: NonNullable<Documento['partes']> = [], textos: string[] = []; let ini = 0
  est.lineas.forEach(l => {
    const ns = nuevos.get(l.ini) ?? [], txt = l.txt + ' '.repeat(Math.max(0, ...ns.map(x => x.col - l.txt.length))), fin = ini + txt.length, aqui = (at: number) => at >= l.ini && at <= l.fin
    doc.anclas.forEach(a => { if (aqui(a.at)) anclas.push({ ...a, at: a.at - l.ini + ini }) }); ns.slice().sort((a, b) => a.col - b.col).forEach(x => anclas.push({ at: ini + x.col, acorde: x.acorde, ...(x.rev ? { rev: true as const } : {}) }))
    doc.interludios.forEach(x => { if (aqui(x.at)) interludios.push({ ...x, at: fin }) }); (barras.get(l.ini) ?? []).forEach(items => interludios.push({ at: fin, items }))
    doc.partes?.forEach(p => { if (aqui(p.at)) partes.push({ ...p, at: p.at - l.ini + ini }) })
    textos.push(txt); ini = fin + 1
  })
  const todos = Array.from(nuevos.values()).reduce((a, x) => a.concat(x), [])
  return { doc: { ...doc, texto: textos.join('\n'), anclas, interludios, ...(doc.partes ? { partes } : {}) }, puestos: todos.length, dudosos: todos.filter(x => x.rev).length, sobran }
}
/** La letra sin los títulos que quedaron sin nada debajo (una parte que se agregó y no se escribió): guardarlos los volvería una línea de letra. Una que ya estaba guardada así no se toca. */
export function sinVacias(doc: Documento): Documento {
  const est = estructura(doc.texto)
  for (let k = est.secciones.length - 1; k >= 0; k--) { const l = est.lineas[est.secciones[k].lineas[0]]; if (encabezadoSolo(est, k) && /:\s*$/.test(l.txt) && !doc.partes?.some(p => p.at >= l.ini && p.at <= l.fin)) return sinVacias(borrarVacia(doc, k)) }
  return doc
}
