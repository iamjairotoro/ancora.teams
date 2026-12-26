// Importar una canción desde un PDF (canciones, etapa 7A), parte 2: de los renglones a partes, letra, acordes y datos. Funciones puras.
// NADA SE PIERDE EN SILENCIO: un renglón que no se reconoce queda como letra; los que no son de la canción (créditos, número de página) salen en `sueltas` para que la persona los vea; un acorde sin lugar claro queda en su lugar más probable, `dudoso`.
import { aGrado, type Acorde, type ItemCompas } from '@/lib/acordes'
import { indexOf, parseChord } from '@/lib/chords'
import { claveDeParte } from '@/lib/arregloCancion'
import { INSTRUMENTAL, notaDeCompas, type Documento } from '@/lib/editorAcordes'
import { looksLikeHeader } from '@/lib/parseLyrics'
import { esTonoValido, tonoVisto } from '@/lib/tonos'
import type { Pagina, Renglon, Trozo } from './leerPdf'

/** La línea tal como está en el PDF (acordes arriba, letra debajo), con el lugar de cada trozo. */
export type Original = { ancho: number; h: number; filas: Trozo[][]; de?: 'texto' }      // `de`: viene de un texto pegado, no de un PDF
export type AcordeLeido = { a: string; at: number; dudoso: boolean }
export type LineaLeida = { texto: string | null; acordes: AcordeLeido[]; compases: string[]; notas: string[]; orig: Original }      // `texto` null = una línea de solo acordes (compases)
/** `repite`: el título viene sin contenido; es el lugar (en `partes`) de la parte que se propone repetir ahí, o null si no hay ninguna igual. */
export type ParteLeida = { nombre: string; lineas: LineaLeida[]; repite?: number | null; orig: Original | null }
export type ClaveLeida = 'nombre' | 'original_title' | 'autor' | 'traductor' | 'artista' | 'tono' | 'bpm' | 'compas' | 'ccli' | 'copyright'
export type CancionLeida = { datos: Partial<Record<ClaveLeida, string>>; tonoSugerido: string | null; partes: ParteLeida[]; sueltas: string[]; dudas?: Duda[] }
/** Una línea que puede ser letra o acordes («La», «Sol», «A»): cómo se está leyendo. La persona lo confirma o lo cambia. */
export type Duda = { texto: string; veces: number; como: 'letra' | 'acorde' }

const MAY = 'A-ZÁÉÍÓÚÜÑ', MIN = 'a-záéíóúüñ', ES_LETRA = new RegExp(`[${MAY}${MIN}]`), ES_MINUSCULA = new RegExp(`[${MIN}]`)
const TITULO = /^\[?\s*((?:intro(?:ducci[oó]n)?|verso|estrofa|pre[\s-]?coro|post[\s-]?coro|coro|estribillo|puente|transici[oó]n|interludio|instrumental|solo|tag|coda|vamp|refr[aá]n|final|outro|ending|verse|pre[\s-]?chorus|chorus|bridge|interlude|turnaround)(?:\s+(?:\d+|[ivx]+|[a-d]))?)\s*(?:\((.+)\)|(x\s?\d+|\d+\s?x))?\s*\]?\s*:?$/i
const VUELTAS = /^\(?(x\s?\d+|\d+\s?x|bis)\)?$/i
const CREDITO = /ccli|copyright|©|derechos reservados|all rights reserved/i
const NEUTRO = /^(?:[|\/%.\-–:‖]+|x\d+|\d+x|N\.?C\.?)$/i

const limpiar = (a: string) => a.replace(/^\((.*)\)$/, '$1').replace(/♯/g, '#').replace(/♭/g, 'b')
export const esAcorde = (t: string): boolean => { const a = aGrado(limpiar(t), 'C'); return a !== null && a.cal.length <= 12 }      // 12: lo que admite el servidor
type Ficha = { t: string; i: number; x: number }
const fichasDe = (r: Renglon): Ficha[] => { const out: Ficha[] = [], re = /\([^)]*\)|\S+/g; let m: RegExpExecArray | null; while ((m = re.exec(r.t))) out.push({ t: m[0], i: m.index, x: r.px[m.index] }); return out }
const esNota = (t: string) => /^\(.*\)$/.test(t) && !esAcorde(t)
/** ¿El renglón trae solo acordes (con barras, repeticiones o una indicación entre paréntesis)? */
const deAcordes = (r: Renglon): boolean => { if (r.pegado && (r.pegado.letra || r.pegado.titulo || r.pegado.aparte || r.pegado.fijos)) return false; const f = fichasDe(r); return f.some(k => esAcorde(k.t)) && f.every(k => esAcorde(k.t) || NEUTRO.test(k.t) || esNota(k.t)) }

/** El nombre de una parte como lo entiende la app (sin guion ni corchetes, en mayúsculas). Lo que no quepa en el nombre vuelve como indicación. */
function nombreDe(t: string): { nombre: string; nota: string | null } {
  const m = TITULO.exec(t.trim()), base = (m ? m[1] : t).toUpperCase().replace(new RegExp(`[^${MAY}0-9 ]+`, 'g'), ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ') || 'PARTE'
  const extra = m ? (m[2] ?? m[3] ?? '').trim() : '', con = extra ? `${base} (${extra.replace(/[()]/g, '')})` : base
  return looksLikeHeader(con) ? { nombre: con, nota: null } : { nombre: base, nota: extra || null }
}

const mediana = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0
const originalDe = (rs: Renglon[]): Original => {
  const x0 = Math.min(...rs.map(r => r.trozos[0]?.x ?? 0)), x1 = Math.max(...rs.map(r => r.px[r.px.length - 1])), n = (v: number) => Math.round(v * 10) / 10
  return { ancho: n(x1 - x0), h: n(mediana(rs.map(r => r.h))), filas: rs.map(r => r.trozos.map(t => ({ t: t.t, x: n(t.x - x0), w: n(t.w) }))), ...(rs[0].pegado ? { de: 'texto' as const } : {}) }
}

/* ───────── un renglón de acordes sobre uno de letra ───────── */
/** La letra sin los guiones que solo separan sílabas para calzar un acorde («pala - bra»), con el lugar de cada letra. `silabas` = dónde empezaba una sílaba. */
function sinGuiones(r: Renglon): { tx: string; px: number[]; silabas: number[] } {
  let tx = ''; const px: number[] = [], silabas: number[] = []
  for (let q = 0; q < r.t.length; q++) {
    const m = /^(?:\s+[-–]\s*|[-–]\s+)/.exec(r.t.slice(q)), sig = m ? r.t[q + m[0].length] : ''
    if (m && ES_LETRA.test(r.t[q - 1] || '') && ES_MINUSCULA.test(sig || '') && (!r.pegado || (r.pegado.unir ?? []).indexOf(q) >= 0)) { q += m[0].length - 1; silabas.push(tx.length); continue }
    tx += r.t[q]; px.push(r.px[q])
  }
  px.push(r.px[r.px.length - 1])
  return { tx, px, silabas }
}

/** Pone cada acorde sobre la letra que tiene debajo. Seguro: donde empieza una palabra (o una sílaba separada con guion), antes de la primera y después de la última. Dentro de una palabra, siempre dudoso. */
export function calzar(acordes: Renglon, letra: Renglon, h: number): { texto: string; acordes: AcordeLeido[] } {
  const { tx, px, silabas } = sinGuiones(letra), sp = h * 0.278, fin = tx.replace(/\s+$/, '').length, ini = tx.length - tx.replace(/^\s+/, '').length
  const palabras: number[] = []; for (let i = ini; i < fin; i++) if (tx[i] !== ' ' && (i === ini || tx[i - 1] === ' ' || silabas.indexOf(i) >= 0)) palabras.push(i)
  const antes: AcordeLeido[] = [], en: AcordeLeido[] = [], despues: AcordeLeido[] = []
  for (const k of fichasDe(acordes).filter(f => esAcorde(f.t))) {
    const a = limpiar(k.t), raro = a !== k.t.replace(/♯/g, '#').replace(/♭/g, 'b')      // un acorde entre paréntesis es opcional: se conserva y se avisa
    if (k.x >= px[fin] - 1) { despues.push({ a, at: 0, dudoso: raro }); continue }
    if (k.x < px[ini] - sp) { antes.push({ a, at: 0, dudoso: raro }); continue }
    let p = palabras[0]; for (const q of palabras) if (Math.abs(px[q] - k.x) < Math.abs(px[p] - k.x)) p = q
    let b = ini; for (let q = ini; q < fin; q++) if (Math.abs(px[q] - k.x) < Math.abs(px[b] - k.x)) b = q
    const lejos = Math.abs(px[p] - k.x), hueco = tx[b] === ' ' && (tx[b - 1] === ' ' || tx[b + 1] === ' ') && lejos > sp * 1.9
    const angosta = !!letra.pegado && p + 1 < fin && Math.abs(px[p + 1] - k.x) <= sp * 0.505      // texto con espacios: medio espacio de error alcanza para confundir el comienzo con la segunda letra («f», «l», «i»)
    en.push(lejos <= sp * 0.6 ? { a, at: p, dudoso: raro || angosta } : hueco ? { a, at: b, dudoso: raro } : lejos <= sp * 1.9 ? { a, at: p, dudoso: true } : { a, at: b, dudoso: true })
  }
  // dos acordes nunca caen en el mismo lugar ni cambian de orden: el segundo se corre a la letra siguiente, y se avisa
  let previo = -1; for (const x of en) { if (x.at <= previo) { x.at = previo + 1; x.dudoso = true } previo = x.at }
  while (en.length && en[en.length - 1].at > fin) despues.unshift(en.pop() as AcordeLeido)
  // los huecos de más (que en el PDF solo abrían sitio a un acorde) se cierran, salvo el que sostiene uno
  let texto = '', q = ini
  const nuevos: number[] = en.map(x => x.at)
  while (q < fin) {
    if (tx[q] !== ' ') { nuevos.forEach((at, i) => { if (at === q) en[i].at = texto.length }); texto += tx[q++]; continue }
    let e = q; while (e < fin && tx[e] === ' ') e++
    const sostiene = nuevos.some(at => at >= q && at < e)
    for (let i = q; i < e; i++) { nuevos.forEach((at, n) => { if (at === i) en[n].at = texto.length }); if (sostiene || i === q) texto += ' ' }
    q = e
  }
  nuevos.forEach((at, i) => { if (at === fin) en[i].at = texto.length })
  const sangria = '  '.repeat(antes.length); antes.forEach((x, i) => { x.at = i * 2 }); en.forEach(x => { x.at += sangria.length })
  texto = sangria + texto
  despues.forEach((x, i) => { const ocupado = i > 0 || en.some(y => y.at === texto.length); if (ocupado) texto += '  '; x.at = texto.length })
  return { texto, acordes: [...antes, ...en, ...despues] }
}

/* ───────── datos ───────── */
const LATINAS: Record<string, string> = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' }
/** «E», «C#m», «Mi», «Fa# menor», «Bbm», «F# minor», «E-» → un tono de la app; null si no lo es. En «E - 74 bpm» el guion separa: no es menor. */
export function leerTono(t: string): string | null {
  const m = /^\s*(do|re|mi|fa|sol|la|si|[a-g])(?:\s*(#|♯|sostenido|b(?=\s*(?:m|min|minor|menor)?(?![a-z]))|♭|bemol))?(\s*(?:m|min|minor|menor)(?![a-záéíóú])|-(?=\s|$))?/i.exec(t); if (!m) return null
  const x = (LATINAS[m[1].toLowerCase()] ?? m[1].toUpperCase()) + (!m[2] ? '' : /^(#|♯|s)/i.test(m[2]) ? '#' : 'b') + (m[3] ? 'm' : '')
  return esTonoValido(x) ? tonoVisto(x) : null
}
/** Lee los datos rotulados de un renglón de la cabecera («Tono: E | BPM: 74 | Compás: 4/4»). true si todo lo que encontró quedó guardado (un segundo «Traducción: …» distinto no pisa al primero: el renglón se muestra aparte). */
function leerRotulos(t: string, d: CancionLeida['datos']): boolean {
  let algo = false, sobra = false; const pon = (k: ClaveLeida, v: string | null | undefined) => { if (v && v.trim()) { algo = true; if (!d[k]) d[k] = v.trim(); else if (d[k] !== v.trim()) sobra = true } }
  pon('tono', leerTono(/(?:tono(?:\s+original)?|tonalidad|key)\s*[:=]\s*(.{1,14})/i.exec(t)?.[1] ?? ''))
  pon('bpm', /(?:bpm|tempo)\s*[:=]?\s*(\d{2,3})\b/i.exec(t)?.[1] ?? /\b(\d{2,3})\s*bpm/i.exec(t)?.[1])
  pon('compas', /(?:comp[aá]s|time|m[eé]trica)\s*[:=]?\s*(\d{1,2}\/\d{1,2})/i.exec(t)?.[1])
  pon('traductor', /^(?:traducci[oó]n|traductor(?:es)?|adaptaci[oó]n|versi[oó]n en espa[nñ]ol)(?:\s+oficial)?(?:\s+(?:por|de)\b\s*:?|\s*:)\s*(.+)$/i.exec(t)?.[1])
  pon('artista', /^(?:artista|int[eé]rprete|artist)\s*[:.]\s*(.+)$/i.exec(t)?.[1])
  pon('autor', /^(?:autor(?:es)?|compositor(?:es)?|letra y m[uú]sica|m[uú]sica y letra|words and music|written by|escrita por|por|by)(?:\s+(?:de|por|by))?\s*[:.]?\s+(.+)$/i.exec(t)?.[1])
  return algo && !sobra
}
/** Lo que queda de un renglón pegado después de sacar los datos («Tono: G  Capo: 2» → «Capo: 2»): se muestra aparte, no se pierde. */
const restoDe = (t: string): string => (/^(?:traducci|traductor|adaptaci|versi|artista|int[eé]rprete|artist|autor|compositor|letra y|m[uú]sica|words|written|escrita|por\b|by\b)/i.test(t) ? '' : t.replace(/(?:tono(?:\s+original)?|tonalidad|key)\s*[:=]\s*(?:do|re|mi|fa|sol|la|si|[a-g])\s*(?:#|♯|sostenido|b(?=\s*(?:m|min|minor|menor)?(?![a-z]))|♭|bemol)?\s*(?:mayor|major|menor|minor|min\b|m\b|-)?/i, ' ').replace(/(?:bpm|tempo)\s*[:=]?\s*\d{2,3}\b(?:\s*bpm)?|\b\d{2,3}\s*bpm/i, ' ').replace(/(?:comp[aá]s|time(?:\s+signature)?|m[eé]trica)\s*[:=]?\s*\d{1,2}\/\d{1,2}/i, ' ').replace(/^[\s|·,;\-–]+|[\s|·,;\-–]+$/g, ''))
const DIATONICOS = [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [9, 'm']] as const
/** El tono mayor en el que caben más acordes (con ventaja para el primero y el último). Es una sugerencia: siempre se confirma. */
export function sugerirTono(acordes: string[]): string | null {
  const cs = acordes.map(a => parseChord(a)).filter((c): c is NonNullable<typeof c> => !!c && indexOf(c.root) >= 0); if (cs.length < 3) return null
  let mejor: string | null = null, max = -1
  for (const t of ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'B', 'Ab', 'Gb', 'Db']) {
    const i = indexOf(t), cabe = (c: (typeof cs)[number]) => DIATONICOS.some(([s, m]) => (i + s) % 12 === indexOf(c.root) && (/^m(?!aj)/.test(c.quality) ? 'm' : '') === m)
    const n = cs.filter(cabe).length + (indexOf(cs[0].root) === i ? 1.5 : 0) + (indexOf(cs[cs.length - 1].root) === i ? 1.5 : 0)
    if (n > max) { max = n; mejor = t }
  }
  return mejor
}

/* ───────── la canción entera ───────── */
export function interpretar(paginas: Pagina[]): CancionLeida {
  const datos: CancionLeida['datos'] = {}, partes: ParteLeida[] = [], sueltas: string[] = [], creditos: string[] = [], sinRotulo: string[] = []
  const con = paginas.filter(p => p.renglones.length), texto = (r: Renglon) => r.t.trim(), suelta = (t: string) => { if (sueltas.indexOf(t) < 0) sueltas.push(t) }
  // lo que se repite igual en el borde de TODAS las páginas no es de la canción
  const bordes = con.map(p => { const ts = p.renglones.map(texto); return { ts, y: p.renglones.map(r => r.y) } })
  const repetido = (t: string) => con.length > 1 && bordes.every(b => { const n = b.ts.indexOf(t); return n >= 0 && (n < 6 || n >= b.ts.length - 6) }) && !TITULO.test(t)      // (un texto pegado es una sola página)
  const cuerpoNegro = (() => { const rs = con.reduce<Renglon[]>((a, p) => a.concat(p.renglones), []); return rs.filter(r => r.negra).length > rs.length / 2 })()
  const esNombre = (r: Renglon) => (r.pegado ? !!r.pegado.titulo : TITULO.test(texto(r)))
  const hayTitulos = con.some(p => p.renglones.some(esNombre))
  const esTitulo = (r: Renglon) => { const t = texto(r); return esNombre(r) || (!r.pegado && hayTitulos && r.negra && !cuerpoNegro && t === t.toUpperCase() && ES_LETRA.test(t) && t.length <= 24 && looksLikeHeader(t) && !deAcordes(r)) }
  // el título de la canción: el renglón más grande de la primera página, si de verdad es más grande que el resto
  const grande = con[0]?.renglones.reduce<Renglon | null>((a, r) => (!TITULO.test(texto(r)) && ES_LETRA.test(texto(r)) && (!a || r.h > a.h) ? r : a), null) ?? null, titulo = grande && grande.h > con[0].h * 1.25 ? grande : null
  if (titulo) datos.nombre = texto(titulo)
  let cur: ParteLeida | null = null, sinNombre = 0
  const parte = (nombre: string, orig: Original | null): ParteLeida => { const p: ParteLeida = { nombre, lineas: [], orig }; partes.push(p); return p }
  const abierta = (): ParteLeida => cur ?? (cur = parte(`PARTE ${++sinNombre}`, null))

  con.forEach((p, np) => {
    const rs = p.renglones, normales = rs.filter(r => r.h >= p.h * 0.8), techo = Math.max(...normales.map(r => r.y)), suelo = Math.min(...normales.map(r => r.y))
    for (let i = 0; i < rs.length; i++) {
      const r = rs[i], t = texto(r), previo = rs[i - 1]
      if (r === titulo) continue
      if (r.pegado?.aparte) { suelta(t); continue }
      if (r.pegado?.fijos) {                                                                    // los acordes ya venían con su lugar (entre corchetes)
        if (!hayTitulos && cur && cur.lineas.length && previo && previo.y - r.y > p.h * 2.1) cur = null
        abierta().lineas.push({ texto: r.t, acordes: r.pegado.fijos.map(({ a, at, dudoso }) => ({ a, at, dudoso })), compases: [], notas: [], orig: originalDe([deFijos(r), r]) }); continue
      }
      if (!esTitulo(r) && !deAcordes(r)) {
        const enBorde = repetido(t) || (r.h < p.h * 0.8 && (r.y > techo || r.y < suelo))
        if (CREDITO.test(t) || enBorde || /^(?:p[aá]g(?:ina|\.)?\s*)?\d+(?:\s*(?:de|\/)\s*\d+)?$/i.test(t)) {
          const c = /ccli[^\d]*(\d{4,})/i.exec(t); if (c && !datos.ccli) datos.ccli = c[1]
          if (/copyright|©|derechos reservados|all rights/i.test(t) && creditos.indexOf(t) < 0) creditos.push(t); else if (t !== datos.nombre) suelta(t)
          continue
        }
        if (t === datos.nombre && np > 0 && i < 3) continue                                    // el título repetido arriba de otra página (dentro de la canción, esa misma frase es letra)
        if (!cur && hayTitulos) {                                                              // la cabecera: datos con rótulo, el título original entre paréntesis y los autores
          if (leerRotulos(t, datos)) { const s = r.pegado ? restoDe(t) : ''; if (s) suelta(s); continue }
          if (/^\(.+\)$/.test(t) && !datos.original_title) { datos.original_title = t.slice(1, -1).trim(); continue }
          sinRotulo.push(t)
          continue
        }
        if (!cur && (!r.pegado || r.pegado.rotulo) && leerRotulos(t, datos)) { const s = r.pegado ? restoDe(t) : ''; if (s) suelta(s); continue }
      }
      if (esTitulo(r)) { const n = nombreDe(t); cur = parte(n.nombre, originalDe([r])); if (n.nota) cur.lineas.push({ texto: null, acordes: [], compases: [], notas: [`(${n.nota})`], orig: originalDe([r]) }); continue }
      const conTitulo = r.pegado ? null : /^([^:|]{3,24}):\s+(\S.*)$/.exec(t)                                     // «INTRO: E / / / | A»
      if (conTitulo && TITULO.test(conTitulo[1])) {
        const desde = r.t.indexOf(conTitulo[2], r.t.indexOf(':')), resto: Renglon = { ...r, t: r.t.slice(desde), px: r.px.slice(desde) }
        if (deAcordes(resto)) { cur = parte(nombreDe(conTitulo[1]).nombre, null); cur.lineas.push(compas(resto, r)); continue }
      }
      // sin títulos en el PDF, un espacio grande entre renglones separa las partes
      if (!hayTitulos && cur && cur.lineas.length && previo && (previo.grupo !== r.grupo || previo.y - r.y > p.h * 2.1)) cur = null
      const q = abierta()
      if (VUELTAS.test(t)) { q.lineas.push({ texto: null, acordes: [], compases: [], notas: [`(${t.replace(/[()]/g, '')})`], orig: originalDe([r]) }); continue }
      if (deAcordes(r)) {
        const s = rs[i + 1], conBarras = /\||‖|(?:^|\s)\/(?:\s|$)/.test(r.t), notas = fichasDe(r).filter(k => esNota(k.t)).map(k => k.t)
        const debajo = s && !conBarras && !(r.pegado?.solo || s.pegado?.aparte || s.pegado?.fijos) && s.grupo === r.grupo && r.y - s.y < Math.max(p.h, s.h) * 1.9 && !esTitulo(s) && !deAcordes(s) && !CREDITO.test(s.t) && !VUELTAS.test(texto(s)) && s !== titulo
        if (!debajo) { q.lineas.push(compas(r, r)); continue }
        const x = r.pegado?.perdidos ? alFinal(r, s) : calzar(r, s, p.h), dudar = r.pegado?.dudar; if (dudar !== undefined) fichasDe(r).filter(k => esAcorde(k.t)).forEach((k, n) => { if (k.x >= dudar) x.acordes[n].dudoso = true })
        q.lineas.push({ texto: x.texto, acordes: x.acordes, compases: [], notas, orig: originalDe([r, s]) }); i++; continue
      }
      q.lineas.push({ texto: sinGuionesSiHay(r, con), acordes: [], compases: [], notas: [], orig: originalDe([r]) })
    }
  })
  // un renglón de la cabecera sin rótulo suele ser la autoría (se confirma siempre); lo demás se muestra aparte
  sinRotulo.forEach(t => { if (!datos.autor && !/traducci|oficial|official|translation|acordes|chord|letra|lyrics|\d/i.test(t)) datos.autor = t; else suelta(t) })
  if (creditos.length) datos.copyright = creditos.join(' ').slice(0, 600)
  // un título solo: se propone repetir la parte anterior del mismo nombre (o la primera que venga después)
  partes.forEach((p, i) => {
    if (p.lineas.length) return
    let r = -1; for (let k = i - 1; k >= 0 && r < 0; k--) if (partes[k].nombre === p.nombre && partes[k].lineas.length) r = k
    for (let k = i + 1; k < partes.length && r < 0; k++) if (partes[k].nombre === p.nombre && partes[k].lineas.length) r = k
    p.repite = r < 0 ? null : r
  })
  const acordes = acordesDe({ partes }); return { datos, tonoSugerido: datos.tono ? null : sugerirTono(acordes), partes, sueltas }
}
/** Los acordes que venían entre corchetes, como una fila sobre su letra: así se muestra lo pegado, sin corchetes. */
function deFijos(r: Renglon): Renglon {
  let fin = -Infinity; const trozos = (r.pegado?.fijos ?? []).map(a => { const x = Math.max(fin, r.px[Math.min(a.at, r.px.length - 1)] ?? 0), w = a.o.length * r.h * 0.56; fin = x + w + 4; return { t: a.o, x, w } })
  return { ...r, t: trozos.map(t => t.t).join(' '), px: [fin], trozos }
}
/** Se perdieron los espacios y no se sabe dónde iba cada acorde: quedan todos juntos al final de su línea, por revisar, sin repartirlos. */
function alFinal(acordes: Renglon, letra: Renglon): { texto: string; acordes: AcordeLeido[] } {
  let texto = letra.t.trim().replace(/\s+/g, ' ')
  return { acordes: fichasDe(acordes).filter(k => esAcorde(k.t)).map(k => { texto += '    '; return { a: limpiar(k.t), at: texto.length, dudoso: true } }), texto }
}
function compas(r: Renglon, orig: Renglon): LineaLeida { const f = fichasDe(r); return { texto: null, acordes: [], compases: f.filter(k => !esNota(k.t)).map(k => limpiar(k.t)), notas: f.filter(k => esNota(k.t)).map(k => k.t), orig: originalDe([orig]) } }
/** Una línea de letra sin acordes encima, en un PDF que sí los trae, también puede traer sílabas partidas. En un PDF de solo letra un guion es un guion. */
function sinGuionesSiHay(r: Renglon, con: Pagina[]): string { return (con.some(p => p.renglones.some(deAcordes)) ? sinGuiones(r).tx : r.t).trim().replace(/\s+/g, ' ') }

/** Todos los acordes leídos, en orden. */
export const acordesDe = (c: Pick<CancionLeida, 'partes'>): string[] => c.partes.reduce<string[]>((a, p) => p.lineas.reduce((b, l) => b.concat(l.acordes.map(x => x.a), l.compases.filter(esAcorde)), a), [])
export type Cuenta = { partes: number; soloTitulo: number; lineas: number; compases: number; acordes: number; dudosos: number }
export function contarLeida(c: CancionLeida): Cuenta {
  const ls = c.partes.reduce<LineaLeida[]>((a, p) => a.concat(p.lineas), [])
  return { partes: c.partes.length, soloTitulo: c.partes.filter(p => !p.lineas.length).length, lineas: ls.filter(l => l.texto !== null).length, compases: ls.filter(l => l.texto === null).length, acordes: acordesDe(c).length, dudosos: ls.reduce((n, l) => n + l.acordes.filter(a => a.dudoso).length, 0) }
}

/* ───────── al documento del editor ───────── */
/** Lo que el editor necesita: el documento, la estructura (con las repeticiones propuestas) y, por cada línea de letra o de acordes, cómo estaba en el PDF. */
export type LineaOriginal = { texto: string; orig: Original[] }
export type Importada = { doc: Documento; propia: string[] | null; originales: LineaOriginal[] }
/** Lo que la persona eligió sobre lo leído: las líneas sueltas que sí son de la letra y las partes (su lugar) que no quiere repetir. */
export type Eleccion = { agregadas?: string[]; sinRepetir?: number[] }
/** Las partes que en el PDF traen solo el título: su lugar, su nombre y si hay otra igual que repetir. */
export const soloTitulos = (c: CancionLeida): { i: number; nombre: string; hayIgual: boolean }[] => c.partes.map((p, i) => ({ i, nombre: p.nombre, hayIgual: typeof p.repite === 'number', solo: !p.lineas.length })).filter(x => x.solo).map(({ i, nombre, hayIgual }) => ({ i, nombre, hayIgual }))

/** El documento en el tono elegido. Los acordes se miden contra ESE tono, así que suenan igual que en el PDF aunque el tono de la canción sea otro. */
export function aDocumento(c: CancionLeida, tono: string, { agregadas = [], sinRepetir = [] }: Eleccion = {}): Importada {
  let texto = ''; const anclas: Documento['anclas'] = [], interludios: Documento['interludios'] = [], originales: LineaOriginal[] = [], nombres: string[] = [], lugar: number[] = []
  const grado = (a: string): Acorde => aGrado(a, tono) as Acorde
  const parte = (nombre: string, lineas: LineaLeida[]) => {
    texto += `${texto ? '\n\n' : ''}${nombre}:`; nombres.push(nombre)
    const filas = lineas.length && lineas[0].texto !== null ? lineas : [null, ...lineas]                       // unos compases (o un título sin nada) necesitan una línea arriba: «(instrumental)»
    for (const l of filas) {
      if (l === null) { texto += `\n${INSTRUMENTAL}`; originales.push({ texto: INSTRUMENTAL, orig: [] }); continue }
      if (l.texto !== null) {
        texto += '\n'; const ini = texto.length; texto += l.texto
        for (const a of l.acordes) anclas.push({ at: ini + a.at, acorde: grado(a.a), ...(a.dudoso ? { rev: true as const } : {}) })
        originales.push({ texto: l.texto, orig: [l.orig] })
      } else originales[originales.length - 1].orig.push(l.orig)
      const items: ItemCompas[] = [...l.compases.map(k => (esAcorde(k) ? { acorde: grado(k) } : { texto: k.slice(0, 8) })), ...l.notas.map(notaDeCompas)]
      for (let i = 0; i < items.length; i += 60) interludios.push({ at: texto.length, items: items.slice(i, i + 60) })
    }
  }
  if (agregadas.length) { parte('PARTE', agregadas.map(t => ({ texto: t, acordes: [], compases: [], notas: [], orig: { ancho: 0, h: 0, filas: [] } }))) }
  const extra = nombres.length
  c.partes.forEach((p, i) => { if (p.lineas.length || p.repite === null || p.repite === undefined) { lugar[i] = nombres.length; parte(p.nombre, p.lineas) } })
  const claves = nombres.map((_, i) => claveDeParte(nombres, i)), orden = [...claves.slice(0, extra), ...c.partes.map((p, i) => (sinRepetir.indexOf(i) >= 0 && typeof p.repite === 'number' ? '' : claves[lugar[i] ?? lugar[p.repite as number]])).filter(Boolean)]
  const propia = orden.length === claves.length && orden.every((k, i) => k === claves[i]) ? null : orden
  return { doc: { texto, anclas, interludios }, propia, originales }
}

/** Qué original va con cada línea actual, después de editar: las que siguen iguales se emparejan en orden; entre dos que coinciden, si quedan tantas líneas como originales, se emparejan una a una (una línea corregida conserva su original). */
export function alinearOriginales(originales: LineaOriginal[], textos: string[]): (Original[] | null)[] {
  const limpio = (t: string) => t.replace(/\s+/g, ' ').trim(), a = originales.map(o => limpio(o.texto)), b = textos.map(limpio), n = a.length, m = b.length
  const L = a.map(() => new Array<number>(m + 1).fill(0)).concat([new Array<number>(m + 1).fill(0)])
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out: (Original[] | null)[] = b.map(() => null); let i = 0, j = 0, i0 = 0, j0 = 0
  const hueco = (i1: number, j1: number) => { if (i1 - i0 === j1 - j0) for (let k = 0; k < i1 - i0; k++) out[j0 + k] = originales[i0 + k].orig }
  while (i < n && j < m) {
    if (a[i] === b[j] && L[i][j] === L[i + 1][j + 1] + 1) { hueco(i, j); out[j] = originales[i].orig; i++; j++; i0 = i; j0 = j } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++
  }
  hueco(n, m)
  return out
}
