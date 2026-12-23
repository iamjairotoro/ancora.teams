// El modo Letra del teléfono (canciones, etapa 4): se edita UNA línea a la vez y los acordes se recolocan comparando las palabras de antes con las de ahora. Funciones puras, sin red ni pantalla.
//
// CÓMO SE RECOLOCA. Mientras se escribe, el documento se calcula siempre desde la línea COMO ESTABA al empezar a editarla (`base`), nunca desde el estado a medias: borrar una palabra letra a letra y escribir otra da lo mismo que cambiarla de golpe.
//   1. Lo que no se tocó sigue siendo lo mismo: cada letra recuerda de dónde viene (`origen`), así «santo santo santo» no se confunde al quitar una de las tres.
//   2. Lo demás se empareja por parecido (sin tildes, mayúsculas, signos ni comillas) y solo cuenta como seguro si hay UNA sola forma de emparejarlo.
//   3. Una palabra cambiada por otra en el mismo hueco conserva su acorde; «tan bien» ↔ «también», también.
// Un acorde sin lugar claro va a su posición más probable con la marca `rev` («por revisar»). Ningún acorde se pierde al escribir. Si más de la mitad de la línea es otra letra, todo lo que se dedujo por parecido queda por revisar.
//
// Los espacios que sostienen un acorde ANTES de la línea (o después) no se le muestran a la persona: `sangria` y `cola` se guardan aparte y vuelven a su sitio.
import { aplicarEdicion, diffTexto, estructura, INSTRUMENTAL, moverPartes, tipoDeNombre, type Ancla, type Documento, type Historial, type Interludio, type LineaDoc, type Quitados } from './editorAcordes'
import { looksLikeHeader } from './parseLyrics'

export const TOPE_LINEA = 400      // el mismo límite del guardado (LIMITES.texto)
const SIN_QUITADOS: Quitados = { acordes: 0, interludios: 0 }
const esEspacio = (c: string | undefined) => c !== undefined && /\s/.test(c)

/* ───────── palabras y letras ───────── */
const LETRA = new RegExp('[\\p{L}\\p{N}]', 'u'), NO_LETRAS = new RegExp('[^\\p{L}\\p{N}]', 'gu'), GRAFEMA = new RegExp('\\P{M}\\p{M}*|\\p{M}+', 'gu')
/** Una palabra para comparar: sin tildes, mayúsculas, signos ni comillas («¡Corazón!» = «corazon», «pa’» = «pa'»). Una palabra de solo signos o emojis se compara tal cual. */
export const norma = (t: string): string => t.normalize('NFD').replace(NO_LETRAS, '').toLowerCase() || t
type Pal = { ini: number; fin: number; n: string; letras: number[] }      // `letras`: dónde empieza cada letra (una tilde escrita aparte va con la suya)
function palabras(t: string): Pal[] {
  return Array.from(t.matchAll(/\S+/g)).map(m => {
    const ini = m.index ?? 0
    return { ini, fin: ini + m[0].length, n: norma(m[0]), letras: Array.from(m[0].matchAll(GRAFEMA)).filter(g => LETRA.test(g[0])).map(g => ini + (g.index ?? 0)) }
  })
}
function distancia(a: string, b: string): number {
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) { const sig = [i]; for (let j = 1; j <= b.length; j++) sig[j] = Math.min(fila[j] + 1, sig[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); fila = sig }
  return fila[b.length]
}
/** 1 = la misma palabra; entre 0,6 y 0,9 = una corrección de la misma; 0 = otra. */
function parecido(a: string, b: string): number {
  if (a === b) return 1
  const largo = Math.max(a.length, b.length)
  if (largo < 4) return 0
  const p = 1 - distancia(a, b) / largo
  return p >= 0.6 ? p * 0.9 : 0
}

/* ───────── emparejar palabras ───────── */
type Par = { j: number; seguro: boolean }
type Tramo = { i0: number; i1: number; j0: number; j1: number }
const IGUAL = 1e-6
/** Empareja un tramo por parecido. Un par es seguro solo si aparece en TODAS las formas mejores de emparejar; si hay varias (palabras repetidas), queda el más probable, sin seguridad. */
function alinear(V: Pal[], N: Pal[], { i0, i1, j0, j1 }: Tramo, pares: (Par | null)[]): void {
  const m = i1 - i0, n = j1 - j0
  if (!m || !n) return
  const p = Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => parecido(V[i0 + i].n, N[j0 + j].n)))
  const F = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0)), B = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) F[i][j] = Math.max(F[i - 1][j], F[i][j - 1], p[i - 1][j - 1] ? F[i - 1][j - 1] + p[i - 1][j - 1] : 0)
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) B[i][j] = Math.max(B[i + 1][j], B[i][j + 1], p[i][j] ? B[i + 1][j + 1] + p[i][j] : 0)
  const total = F[m][n], optimo = (i: number, j: number) => p[i][j] > 0 && F[i][j] + p[i][j] + B[i + 1][j + 1] > total - IGUAL
  const saltaI = (i: number) => F[i].some((f, j) => f + B[i + 1][j] > total - IGUAL), saltaJ = (j: number) => F.some((f, i) => f[j] + B[i][j + 1] > total - IGUAL)
  let piso = 0
  for (let i = 0; i < m; i++) {
    const js: number[] = []; for (let j = 0; j < n; j++) if (optimo(i, j)) js.push(j)
    if (!js.length) continue
    const unico = js.length === 1 && !saltaI(i) && !saltaJ(js[0]) && !p.some((_, x) => x !== i && optimo(x, js[0]))
    const libres = js.filter(j => j >= piso); if (!libres.length) continue
    const cerca = m > 1 ? (i / (m - 1)) * (n - 1) : 0, j = unico ? js[0] : libres.reduce((a, b) => (Math.abs(b - cerca) < Math.abs(a - cerca) ? b : a))
    pares[i0 + i] = { j: j0 + j, seguro: unico }; piso = j + 1
  }
}
/** Los huecos que quedan entre las palabras ya emparejadas. */
function huecos(pares: (Par | null)[], m: number, n: number): Tramo[] {
  const out: Tramo[] = []; let i0 = 0, j0 = 0
  for (let i = 0; i <= m; i++) {
    const par = i < m ? pares[i] : { j: n }
    if (!par) continue
    if (i > i0 || par.j > j0) out.push({ i0, i1: i, j0, j1: par.j })
    i0 = i + 1; j0 = par.j + 1
  }
  return out
}

/* ───────── recolocar ───────── */
export type AnclaRel = { at: number; acorde: Ancla['acorde']; rev?: true }
/**
 * Lleva los acordes de `viejo` a `nuevo` (los dos sin sangría y sin espacios al final; `nuevo` puede traer saltos de línea). `origen[k]` = de qué carácter de `viejo` viene el carácter k de `nuevo`, o -1 si se escribió.
 * Las posiciones que devuelve nunca se repiten; las que pasan de `nuevo.length` son lugares después de la última línea.
 */
export function recolocar(viejo: string, anclas: AnclaRel[], nuevo: string, origen: number[]): AnclaRel[] {
  if (!anclas.length) return []
  const V = palabras(viejo), N = palabras(nuevo), m = V.length, n = N.length, pares: (Par | null)[] = V.map(() => null)
  const llegoA = new Map<number, number>(); origen.forEach((o, k) => { if (o >= 0) llegoA.set(o, k) })

  // 1 · lo que no se tocó (o se tocó a medias): sus letras siguen ahí
  const sobreviven = V.map(v => { const c = new Map<number, number>(); for (let o = v.ini; o < v.fin; o++) { const k = llegoA.get(o), j = k === undefined ? -1 : N.findIndex(w => w.ini <= k && k < w.fin); if (j >= 0) c.set(j, (c.get(j) ?? 0) + 1) } return c })
  let piso = 0
  V.forEach((v, i) => {
    const c = Array.from(sobreviven[i].entries())
    if (c.length !== 1 || c[0][1] * 2 < v.fin - v.ini || c[0][0] < piso || sobreviven.some((x, k) => k !== i && x.has(c[0][0]))) return
    pares[i] = { j: c[0][0], seguro: true }; piso = c[0][0] + 1
  })
  const evidente = pares.map(p => !!p)
  // 2 · lo demás, por parecido, entre lo que ya es seguro
  huecos(pares, m, n).forEach(t => alinear(V, N, t, pares))
  // más de la mitad de la línea es otra: lo que se dedujo por parecido no basta
  const reescrita = !(m === 1 && n === 1) && pares.filter(Boolean).length < Math.max(m, n) / 2
  // 3 · una por una en el mismo hueco, y palabras partidas o unidas
  const sueltos: Tramo[] = [], porLetras = new Map<number, Tramo>()
  huecos(pares, m, n).forEach(t => {
    const vecino = (i: number) => i < 0 || i >= m || !!pares[i]?.seguro, firme = vecino(t.i0 - 1) && vecino(t.i1), a = V.slice(t.i0, t.i1), b = N.slice(t.j0, t.j1)
    if (a.length && b.length && a.map(x => x.n).join('') === b.map(x => x.n).join('')) { if (firme) { a.forEach((_, k) => porLetras.set(t.i0 + k, t)); return } }
    if (a.length === 1 && b.length === 1) pares[t.i0] = { j: t.j0, seguro: firme }
    else if (a.length) sueltos.push(t)
  })
  if (reescrita) pares.forEach((p, i) => { if (p && !evidente[i]) p.seguro = false })

  type Destino = { at: number; seguro: boolean }
  const enPalabra = (i: number, j: number, at: number, seguro: boolean): Destino => {
    const v = V[i], w = N[j]
    if (at === v.ini) return { at: w.ini, seguro }
    const vivo = llegoA.get(at)
    if (vivo !== undefined && vivo >= w.ini && vivo < w.fin) return { at: vivo, seguro }
    const k = v.letras.findIndex(x => x >= at), a = v.letras.length, b = w.letras.length
    if (k < 0 || !b) return { at: w.ini, seguro: false }
    if (v.n === w.n && a === b) return { at: w.letras[k], seguro }
    let pre = 0; while (pre < Math.min(v.n.length, w.n.length) && v.n[pre] === w.n[pre]) pre++
    let suf = 0; while (suf < Math.min(v.n.length, w.n.length) - pre && v.n[v.n.length - 1 - suf] === w.n[w.n.length - 1 - suf]) suf++
    if (v.n.length === a && w.n.length === b) { if (k < pre) return { at: w.letras[k], seguro }; if (k >= a - suf) return { at: w.letras[b - (a - k)], seguro } }
    return { at: w.letras[Math.min(b - 1, Math.round((k / a) * b))], seguro: false }
  }
  const palabra = (i: number, at: number): Destino => {
    const t = porLetras.get(i)
    if (t) {                                                                        // «tan bien» ↔ «también»: letra por letra
      const viejas = V.slice(t.i0, t.i1).flatMap(x => x.letras), nuevas = N.slice(t.j0, t.j1).flatMap(x => x.letras), k = viejas.findIndex(x => x >= at)
      if (k >= 0 && viejas.length === nuevas.length) { const w = N.find(x => x.letras[0] === nuevas[k]); return { at: w ? w.ini : nuevas[k], seguro: !reescrita } }
    }
    const p = pares[i]
    if (p) return enPalabra(i, p.j, at, p.seguro)
    if (!n) return { at: 0, seguro: false }
    const usadas = new Set(pares.map(x => x?.j)), iguales = N.map((w, j) => ({ w, j })).filter(x => !usadas.has(x.j) && x.w.n === V[i].n)
    if (iguales.length === 1) return { at: iguales[0].w.ini, seguro: false }         // la palabra cambió de lugar: se va con ella, por revisar
    const s = sueltos.find(x => i >= x.i0 && i < x.i1), nv = s ? s.i1 - s.i0 : 1, nn = s ? s.j1 - s.j0 : 0
    if (s && nn) return { at: N[s.j0 + (nv > 1 ? Math.round(((i - s.i0) / (nv - 1)) * (nn - 1)) : 0)].ini, seguro: false }
    const sig = s ? s.j1 : 0
    return { at: sig < n ? N[sig].ini : N[n - 1].fin, seguro: false }
  }
  const destino = (at: number): Destino => {
    if (at >= (V[m - 1]?.fin ?? 0)) return { at: nuevo.length + (at - (V[m - 1]?.fin ?? 0)), seguro: true }      // después de la línea
    const i = V.findIndex(v => at < v.fin)
    if (at >= V[i].ini) return palabra(i, at)
    const p = pares[i], q = i > 0 ? pares[i - 1] : null                                                  // sobre el espacio entre dos palabras: antes de la que sigue
    if (p) { const tope = p.j > 0 ? N[p.j - 1].fin : 0; return { at: Math.max(tope, N[p.j].ini - (V[i].ini - at)), seguro: p.seguro && !!q?.seguro && q.j + 1 === p.j } }
    if (q) return { at: N[q.j].fin, seguro: false }
    return palabra(i, V[i].ini)
  }

  // Primero los seguros: uno dudoso nunca le quita el sitio a uno que sí lo tiene.
  const ocupado = new Set<number>(), sitios = new Set(N.flatMap(w => [w.ini, ...w.letras])), out: AnclaRel[] = []
  const vale = (x: number) => x >= 0 && !ocupado.has(x) && (x >= nuevo.length || sitios.has(x) || esEspacio(nuevo[x]))
  const poner = (a: AnclaRel, at: number, seguro: boolean) => { ocupado.add(at); out.push({ at, acorde: a.acorde, ...(a.rev || !seguro ? { rev: true as const } : {}) }) }
  const todos = anclas.map(a => ({ a, d: destino(a.at) }))
  const chocan: typeof todos = []
  todos.filter(x => x.d.seguro).forEach(x => (ocupado.has(x.d.at) ? chocan.push(x) : poner(x.a, x.d.at, true)))
  todos.filter(x => !x.d.seguro).concat(chocan).forEach(({ a, d }) => {
    if (vale(d.at)) { poner(a, d.at, false); return }
    if (esEspacio(nuevo[d.at - 1]) && vale(d.at - 1)) { poner(a, d.at - 1, false); return }              // justo antes de la palabra
    let x = d.at + 1; while (!vale(x)) x++
    poner(a, x, false)
  })
  return out.sort((x, y) => x.at - y.at)
}

/* ───────── la línea como la ve la persona ───────── */
export type Visible = { sangria: number; texto: string; cola: string }
/** La línea sin los espacios que solo sostienen un acorde antes de ella o después. Los espacios del principio nunca se muestran: no se ven y parecerían un error. */
export function visible(doc: Documento, l: LineaDoc): Visible {
  const sangria = /^\s*/.exec(l.txt)![0].length, resto = l.txt.slice(sangria), util = resto.replace(/\s+$/, '').length
  const conCola = doc.anclas.some(a => a.at > l.ini + sangria + util && a.at <= l.fin)
  return { sangria, texto: conCola ? resto.slice(0, util) : resto, cola: conCola ? resto.slice(util) : '' }
}
export const esInstrumental = (l: LineaDoc): boolean => l.txt.trim() === INSTRUMENTAL
/** Un encabezado recién agregado, todavía sin letra debajo («CORO:»): se dibuja como parte, no como una línea que se pueda editar. */
export const encabezadoSolo = (est: ReturnType<typeof estructura>, k: number): boolean => {
  const s = est.secciones[k], t = s && !s.nombre && s.lineas.length === 1 ? est.lineas[s.lineas[0]].txt.trim() : ''
  return !!t && looksLikeHeader(t) && (/:$/.test(t) || tipoDeNombre(t) !== null)
}
/** Acordes por revisar de todo el documento, o de una línea. */
export const porRevisar = (doc: Documento, l?: LineaDoc): number => doc.anclas.filter(a => a.rev && (!l || (a.at >= l.ini && a.at <= l.fin))).length
export const siguientePorRevisar = (doc: Documento, desde: number): number | null => { const xs = doc.anclas.filter(a => a.rev).map(a => a.at); return xs.find(x => x > desde) ?? xs[0] ?? null }
/** «Está bien»: el acorde se queda donde está y se le quita la marca. */
export const confirmarAcorde = (doc: Documento, at: number): Documento => ({ ...doc, anclas: doc.anclas.map(a => { if (a.at !== at || !a.rev) return a; const { rev: _r, ...sin } = a; void _r; return sin }) })

/* ───────── editar una línea ───────── */
/** Lo que se está escribiendo. `base` no cambia mientras se edita la misma línea. `linea` = su índice en el documento actual; `virtual` = todavía no (o ya no) está en el documento porque no tiene letra. */
export type Edicion = { base: Documento; linea: number; nueva: boolean; ini: number; fin: number; v: Visible; valor: string; origen: number[]; doc: Documento; virtual: boolean; quitados: Quitados }
export type Seleccion = { s: number; e: number }

export function abrirLinea(doc: Documento, linea: number): Edicion | null {
  const l = estructura(doc.texto).lineas[linea]
  if (!l || l.rol !== 'letra') return null
  const v = visible(doc, l)
  return { base: doc, linea, nueva: false, ini: l.ini, fin: l.fin, v, valor: v.texto, origen: Array.from({ length: v.texto.length }, (_, k) => k), doc, virtual: false, quitados: SIN_QUITADOS }
}
/** Una línea nueva ANTES de la línea `linea` (o al final si es igual a la cantidad de líneas). No existe en el documento hasta que tenga letra: una línea vacía partiría la parte en dos. */
export function abrirNueva(doc: Documento, linea: number): Edicion {
  const ls = estructura(doc.texto).lineas, n = linea >= ls.length && !ls[ls.length - 1].txt ? ls.length - 1 : Math.min(linea, ls.length), at = ls[n] ? ls[n].ini : doc.texto.length
  return { base: doc, linea: n, nueva: true, ini: at, fin: at, v: { sangria: 0, texto: '', cola: '' }, valor: '', origen: [], doc, virtual: true, quitados: SIN_QUITADOS }
}

/** Saltos de línea de cualquier origen, espacios raros y caracteres que el guardado no acepta. */
function limpiar(valor: string, origen: number[]): { t: string; o: number[] } {
  let t = ''; const o: number[] = []
  for (let k = 0; k < valor.length; k++) {
    const c = valor[k]
    if (c === '\r') { if (valor[k + 1] !== '\n') { t += '\n'; o.push(-1) } continue }
    if (/[\u2028\u2029\u000B\u000C\u0085]/.test(c)) { t += '\n'; o.push(-1); continue }
    if (/[\u0000-\u0008\u000E-\u001F\u007F\uFFFC\uFEFF]/.test(c)) continue
    t += c !== '\n' && /\s/.test(c) ? ' ' : c; o.push(origen[k] ?? -1)
  }
  return { t, o }
}
type Trozo = { desde: number; a: number; b: number; hasta: number; antes: boolean }      // [a,b) sin espacios a los lados; `antes`: lleva una línea vacía encima (empieza una parte)
function trozos(t: string): Trozo[] {
  const out: Trozo[] = []; let pos = 0, vacia = false
  for (const l of t.split('\n')) {
    const a = pos + (/^\s*/.exec(l)![0].length), b = pos + l.replace(/\s+$/, '').length
    // una línea vacía pegada separa partes solo si lo que sigue es el nombre de una; si no, partiría la parte en dos sin avisar
    if (b > a) { const x = t.slice(a, b); out.push({ desde: pos, a, b, hasta: pos + l.length, antes: out.length > 0 && looksLikeHeader(x) && (vacia || /:$/.test(x)) && tipoDeNombre(x) !== null }); vacia = false } else vacia = true
    pos += l.length + 1
  }
  return out
}

/** El documento con la línea en edición puesta como dice `valor`. Siempre se calcula desde `base`. */
function componer(ed: Edicion, valor: string, origen: number[]): { doc: Documento; virtual: boolean; quitados: Quitados } {
  const { base, ini, fin, v, nueva } = ed, T = base.texto
  if (!nueva && valor === v.texto) return { doc: base, virtual: false, quitados: SIN_QUITADOS }
  const { t, o } = limpiar(valor, origen), ts = trozos(t)
  if (!ts.length) {
    if (nueva) return { doc: base, virtual: true, quitados: SIN_QUITADOS }
    const r = quitarLinea(base, ed.linea)
    return r ? { doc: r.doc, virtual: true, quitados: r.quitados } : { doc: base, virtual: true, quitados: SIN_QUITADOS }
  }
  const p0 = ini + v.sangria, propias = nueva ? [] : base.anclas.filter(a => a.at >= ini && a.at <= fin), util = t.replace(/\s+$/, '')
  const rel = recolocar(v.texto, propias.filter(a => a.at >= p0).map(a => ({ ...a, at: a.at - p0 })), util, o)
  let texto = T.slice(ini, p0)
  const sale = ts.map((x, k) => { if (k) texto += x.antes ? '\n\n' : '\n'; const en = texto.length; texto += t.slice(x.a, x.b); return en }), finLetra = texto.length
  const lugar = (at: number) => { if (at >= util.length) return finLetra + at - util.length; let k = 0; ts.forEach((x, i) => { if (x.desde <= at) k = i }); return sale[k] + Math.max(0, Math.min(ts[k].b - ts[k].a, at - ts[k].a)) }
  // al recortar los espacios de los lados dos acordes pueden caer en el mismo sitio: el segundo se corre, por revisar
  const puestas: Ancla[] = [], usado = new Set<number>()
  propias.filter(a => a.at < p0).map(a => ({ ...a, at: a.at - ini })).concat(rel.map(a => ({ ...a, at: lugar(a.at) }))).forEach(a => {
    let x = a.at; while (usado.has(x)) x++
    usado.add(x); puestas.push(x === a.at ? a : { ...a, at: x, rev: true })
  })
  texto += ' '.repeat(Math.max(0, ...puestas.map(a => a.at - texto.length), v.cola.length))      // los espacios que sostienen un acorde después de la línea

  const alFinal = nueva && ini === T.length, pre = alFinal && T && !T.endsWith('\n') ? '\n' : '', post = nueva && !alFinal ? '\n' : ''
  const delta = pre.length + texto.length + post.length - (fin - ini), previo = (at: number) => at < ini || alFinal
  const anclas = [...base.anclas.filter(a => previo(a.at)), ...puestas.map(a => ({ ...a, at: ini + pre.length + a.at })), ...base.anclas.filter(a => !previo(a.at) && (nueva || a.at > fin)).map(a => ({ ...a, at: a.at + delta }))]
  const interludios: Interludio[] = base.interludios.map(x => (previo(x.at) ? x : { ...x, at: x.at + delta }))
  const queda = T.slice(0, ini) + pre + texto + post + T.slice(fin), partes = moverPartes(base, { s: ini, e: fin, t: pre + texto + post }, queda)
  const r = sanear({ texto: queda, anclas: anclas.sort((a, b) => a.at - b.at), interludios, ...(partes ? { partes } : {}) })
  return { doc: JSON.stringify(r.doc) === JSON.stringify(base) ? base : r.doc, virtual: false, quitados: r.quitados }
}

/** Una línea que pasó a ser el nombre de una parte (o «(instrumental)») no puede llevar acordes: se van a la línea de letra más cercana, por revisar. Solo si no hay ninguna se quitan, y se cuentan. */
function sanear(doc: Documento): { doc: Documento; quitados: Quitados } {
  const est = estructura(doc.texto), acepta = (l: LineaDoc) => l.rol === 'letra' && !!l.txt.trim() && !esInstrumental(l), lineaDe = (at: number) => est.lineas.findIndex(l => l.ini <= at && at <= l.fin)
  const malas = doc.anclas.filter(a => !acepta(est.lineas[lineaDe(a.at)])), sinSitio = doc.interludios.filter(x => { const l = est.lineas[lineaDe(x.at)]; return l.rol !== 'letra' || l.fin !== x.at })
  if (!malas.length && !sinSitio.length) return { doc, quitados: SIN_QUITADOS }
  const cerca = (at: number, ok: (l: LineaDoc) => boolean) => { const k = lineaDe(at); return est.lineas.slice(k).find(ok) ?? est.lineas.slice(0, k).reverse().find(ok) ?? null }
  const anclas = doc.anclas.filter(a => !malas.includes(a)), q = { acordes: 0, interludios: 0 }
  for (const a of malas) {
    const l = cerca(a.at, acepta); let x = l ? l.ini : -1
    while (l && x <= l.fin && (anclas.some(b => b.at === x) || !(x === l.fin || esEspacio(doc.texto[x]) || LETRA.test(doc.texto[x])))) x++
    if (!l || x > l.fin) q.acordes++; else anclas.push({ ...a, at: x, rev: true })
  }
  const interludios = doc.interludios.flatMap(x => { if (!sinSitio.includes(x)) return [x]; const l = cerca(x.at, y => y.rol === 'letra'); if (!l) { q.interludios++; return [] } return [{ ...x, at: l.fin }] })
  return { doc: { ...doc, anclas: anclas.sort((a, b) => a.at - b.at), interludios: interludios.sort((a, b) => a.at - b.at) }, quitados: q }
}

/** Lo que cambió entre dos valores del campo. Con algo seleccionado se sabe exactamente qué se reemplazó; si no, manda el cursor. `cierto` = el cursor confirma el lugar; si no, no se puede decir qué letras siguen siendo las mismas y se comparan solo las palabras. */
export function cambioDe(viejo: string, nuevo: string, caret: number, sel: Seleccion | null): { s: number; e: number; t: string; cierto: boolean } {
  if (sel && sel.e > sel.s && sel.e <= viejo.length) {
    const fin = nuevo.length - (viejo.length - sel.e)
    if (fin >= sel.s && nuevo.slice(0, sel.s) === viejo.slice(0, sel.s) && nuevo.slice(fin) === viejo.slice(sel.e)) return { s: sel.s, e: sel.e, t: nuevo.slice(sel.s, fin), cierto: true }
  }
  const d = diffTexto(viejo, nuevo, caret)
  return { ...d, cierto: d.s + d.t.length === caret }
}
/** Escribir, borrar, pegar, dictar o corregir en la línea abierta. `sel` = lo que había seleccionado justo antes. */
export function escribir(ed: Edicion, valor: string, caret: number, sel: Seleccion | null = null): Edicion {
  const c = cambioDe(ed.valor, valor, caret, sel), origen = c.cierto ? [...ed.origen.slice(0, c.s), ...Array.from({ length: c.t.length }, () => -1), ...ed.origen.slice(c.e)] : Array.from({ length: valor.length }, () => -1), r = componer(ed, valor, origen)
  return { ...ed, valor, origen, ...r }
}
/** Tras un salto de línea (Intro, pegar, dictar «nueva línea»): en qué línea queda el cursor. `nueva` = ahí todavía no hay letra: se abre una línea por escribir. */
export function trasSalto(ed: Edicion, caret: number): { linea: number; caret: number; nueva: boolean } {
  const { t } = limpiar(ed.valor, ed.origen), antes = limpiar(ed.valor.slice(0, caret), []).t.length, ts = trozos(t)
  if (ts.length && antes <= ts[0].a && ts[0].desde > 0) return { linea: ed.linea, caret: 0, nueva: true }      // Intro al principio: la línea por escribir queda arriba
  const ini = antes ? t.lastIndexOf('\n', antes - 1) + 1 : 0
  const k = ts.findIndex(x => x.desde === ini), previas = ts.filter(x => x.desde < ini)
  const saltos = (xs: Trozo[]) => xs.reduce((n, x) => n + 1 + (x.antes ? 1 : 0), 0)
  if (k >= 0) return { linea: ed.linea + saltos(ts.slice(0, k)) + (ts[k].antes ? 1 : 0), caret: Math.max(0, Math.min(ts[k].b, antes) - ts[k].a), nueva: false }
  return { linea: ed.linea + saltos(previas), caret: 0, nueva: true }
}

/* ───────── quitar y juntar líneas ───────── */
/** Quita una línea. Sus acordes se van con ella (se cuentan, para avisar y poder Deshacer); una línea de acordes que iba debajo se queda, pegada a la línea anterior de su parte. */
export function quitarLinea(doc: Documento, linea: number): { doc: Documento; quitados: Quitados } | null {
  const est = estructura(doc.texto), l = est.lineas[linea], T = doc.texto
  if (!l || l.rol !== 'letra') return null
  const previa = est.lineas[linea - 1], conPrevia = !!previa && previa.rol === 'letra' && previa.seccion === l.seccion
  const s = l.fin < T.length ? l.ini : Math.max(0, l.ini - 1), e = l.fin < T.length ? l.fin + 1 : l.fin, menos = e - s, q = { acordes: 0, interludios: 0 }
  const anclas = doc.anclas.flatMap(a => { if (a.at >= l.ini && a.at <= l.fin) { q.acordes++; return [] } return [a.at > l.fin ? { ...a, at: a.at - menos } : a] })
  const interludios = doc.interludios.flatMap(x => { if (x.at !== l.fin) return [x.at > l.fin ? { ...x, at: x.at - menos } : x]; if (conPrevia) return [{ ...x, at: previa.fin }]; q.interludios++; return [] })
  const queda = T.slice(0, s) + T.slice(e), partes = moverPartes(doc, { s, e, t: '' }, queda)
  const r = sanear({ texto: queda, anclas, interludios, ...(partes ? { partes } : {}) })
  return { doc: r.doc, quitados: { acordes: q.acordes + r.quitados.acordes, interludios: q.interludios + r.quitados.interludios } }
}
/** ¿Se puede juntar con la de arriba? No con el nombre de la parte, con «(instrumental)» ni si hay una línea de acordes en medio. */
export function puedeJuntar(doc: Documento, linea: number): boolean {
  const ls = estructura(doc.texto).lineas, a = ls[linea - 1], b = ls[linea]
  return !!a && !!b && a.rol === 'letra' && b.rol === 'letra' && a.seccion === b.seccion && !esInstrumental(a) && !esInstrumental(b) && !doc.interludios.some(x => x.at === a.fin) && a.txt.length + b.txt.length < TOPE_LINEA
}
/** Junta la línea con la anterior. Ninguna letra cambia, así que cada acorde se queda en la suya. `caret` = dónde se unieron, en el texto que ve la persona. */
export function juntar(doc: Documento, linea: number): { doc: Documento; linea: number; caret: number } | null {
  if (!puedeJuntar(doc, linea)) return null
  const ls = estructura(doc.texto).lineas, a = ls[linea - 1], b = ls[linea], choque = doc.anclas.some(x => x.at === a.fin) && doc.anclas.some(x => x.at === b.ini)
  const sep = !choque && (esEspacio(a.txt[a.txt.length - 1]) || esEspacio(b.txt[0])) ? '' : ' '
  const d = aplicarEdicion(doc, { s: a.fin, e: a.fin + 1, t: sep }).doc
  return { doc: d, linea: linea - 1, caret: Math.max(0, a.txt.length + sep.length + /^\s*/.exec(b.txt)![0].length - /^\s*/.exec(a.txt)![0].length) }
}

/* ───────── historial y teclas de React ───────── */
/** Una edición de línea es UN paso de Deshacer, por larga que sea. Si la línea vuelve a quedar como estaba, el paso desaparece (Deshacer nunca «no hace nada»). */
export function registrarLinea(h: Historial, doc: Documento, clave: string, base: Documento): Historial {
  const misma = h.clave === clave
  if (doc === base) return misma && h.pasado.length ? { ...h, presente: base, pasado: h.pasado.slice(0, -1), futuro: [], clave: null } : h
  if (doc === h.presente) return h
  if (misma) return { ...h, presente: doc, futuro: [] }
  return { pasado: [...h.pasado, h.presente].slice(-100), presente: doc, futuro: [], clave }
}
/** Identidad de cada línea entre dos textos, para que el campo donde se escribe no se vuelva a crear (en el iPhone se cerraría el teclado). `nueva` = la identidad reservada para una línea que acaba de nacer. */
export function identidades(antes: string[], ids: string[], ahora: string[], crear: () => string, nueva?: { linea: number; id: string } | null): string[] {
  let p = 0; const max = Math.min(antes.length, ahora.length)
  while (p < max && antes[p] === ahora[p] && !(nueva && p === nueva.linea)) p++
  let f = 0; while (f < max - p && antes[antes.length - 1 - f] === ahora[ahora.length - 1 - f]) f++
  const medio = ahora.length - p - f, viejas = ids.slice(p, ids.length - f).filter(x => x !== nueva?.id)
  const m = Array.from({ length: medio }, (_, k) => (nueva && p + k === nueva.linea ? nueva.id : null))
  let v = 0
  return [...ids.slice(0, p), ...m.map(x => x ?? viejas[v++] ?? crear()), ...ids.slice(ids.length - f)]
}
