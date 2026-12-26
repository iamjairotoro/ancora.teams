// Pegar una canción (canciones, etapa 7B), parte 2: de las líneas pegadas a los mismos renglones que da un PDF; de ahí en adelante todo es igual (lib/importar/cancionPdf.ts). Funciones puras.
// REGLAS: ninguna línea desaparece (la que no se reconoce es letra; la que parece de la página web queda aparte y se ve) · un acorde solo se da por seguro cuando se sabe dónde iba; si no, queda por revisar · lo que puede ser letra o acorde («La», «A») se pregunta.
import { aDocumento, esAcorde, interpretar, type CancionLeida, type Duda } from './cancionPdf'
import type { Pegado, Renglon, Trozo } from './leerPdf'
import { pxArial, TAM, type Cruda } from './htmlPegado'

export const MAX_PEGADO = 40_000      // caracteres; una canción larga no llega a 10.000
export type Elegidas = Record<string, Duda['como']>
const PASO = 9, FILA = 19              // en un texto de ancho fijo: lo que mide cada columna y cada fila

/* ───────── nombres de parte ───────── */
const INGLES: [RegExp, string][] = [[/^pre[\s-]?(?:chorus|estribillo)/i, 'PRE CORO'], [/^post[\s-]?chorus/i, 'POST CORO'], [/^chorus/i, 'CORO'], [/^verse/i, 'VERSO'], [/^bridge/i, 'PUENTE'], [/^interlude/i, 'INTERLUDIO'], [/^(?:outro|ending|coda final)/i, 'FINAL'], [/^refrain/i, 'ESTRIBILLO'], [/^transition/i, 'TRANSICIÓN'], [/^introducci[oó]n|^introduction/i, 'INTRO'], [/^transicion/i, 'TRANSICIÓN'], [/^pre[\s-]?coro/i, 'PRE CORO'], [/^post[\s-]?coro/i, 'POST CORO']]
const PARTE = '(?:intro(?:ducci[oó]n|duction)?|versos?|estrofa|pre[\\s-]?(?:coro|estribillo|chorus)|post[\\s-]?(?:coro|chorus)|coro|estribillo|puente|transici[oó]n|transition|interludio|instrumental|solo|tag|coda|vamp|refr[aá]n|final|outro|ending|verse|chorus|refrain|bridge|interlude|turnaround|hook)'
const NOMBRE = new RegExp(`^(${PARTE})(?:\\s*[#nN°º.]*\\s*(\\d{1,2}|[ivx]{1,4}|[a-d]))?\\s*(?:\\(([^)]*)\\)|((?:x\\s?\\d+|\\d+\\s?(?:x|veces))))?$`, 'i')
const ORDEN: Record<string, string> = { primer: '1', primera: '1', '1er': '1', '1era': '1', segundo: '2', segunda: '2', tercer: '3', tercera: '3', cuarto: '4', cuarta: '4' }
const ROMANOS: Record<string, string> = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6' }
/** El nombre de parte que trae una línea, en el español de la app, y lo que sobra: una indicación («x2») o el resto de la línea después de «:». null = no es un título. */
export function tituloDe(linea: string): { nombre: string; nota: string | null; resto: string; desde: number } | null {
  const limpio = linea.replace(/[\uD800-\uDFFF\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, ' ')      // un emoji o una flecha de adorno no cambian el nombre
  let t = limpio.trim().replace(/^[#*_=~\-–—•>\s]+|[*_=~\-–—<\s]+$/g, ''), resto = '', desde = linea.length, nota: string | null = null
  const caja = /^(?:\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\}|<([^>]+)>)\s*:?\s*(.*)$/.exec(t)
  if (caja && !/^\s*$/.test(caja[1] ?? caja[2] ?? caja[3] ?? caja[4])) { t = (caja[1] ?? caja[2] ?? caja[3] ?? caja[4]).trim(); resto = caja[5]; const d = /^([^:]+):\s*(.+)$/.exec(t); if (d) { t = d[1].trim(); nota = d[2].trim() } }
  else { const d = /^([^:]{3,28}):\s*(.*)$/.exec(t); if (d) { t = d[1].trim(); resto = d[2] } }
  t = t.replace(/[\s:.]+$/, '')
  const o = /^(\S+?)[.ªº°]?\s+(verso|estrofa|coro|puente)$/i.exec(t), num = o ? ORDEN[o[1].toLowerCase()] ?? (/^\d{1,2}$/.test(o[1]) ? o[1] : null) : null; if (o && num) t = `${o[2]} ${num}`
  const m = NOMBRE.exec(t); if (!m) return null
  if (m[2] && /^[a-z]+$/.test(m[2])) return null                                                 // «final a», «solo i»: es una frase
  if (/^(?:solo|tag|hook)$/i.test(t) && t !== t.toUpperCase() && !caja && !/:\s*$/.test(linea)) return null      // «Solo» suelto es una palabra de la letra
  if (resto) { desde = linea.lastIndexOf(resto); if (desde < 0) return null }
  const base = INGLES.find(([re]) => re.test(m[1]))?.[1] ?? m[1].toUpperCase(), n = m[2] ? (ROMANOS[m[2].toLowerCase()] ?? m[2].toUpperCase()) : ''
  return { nombre: `${base}${n ? ` ${n}` : ''}`, nota: [m[3] ?? m[4], nota].filter(Boolean).join(' · ') || null, resto, desde }
}

/* ───────── acordes ───────── */
const NOTAS: Record<string, string> = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' }
const LATINO = /^(do|re|mi|fa|sol|la|si)([#♯b♭])?([^/]*)(?:\/(do|re|mi|fa|sol|la|si)([#♯b♭])?)?$/i
const signo = (s: string | undefined) => (!s ? '' : s === '♯' || s === '#' ? '#' : 'b')
/** Un acorde escrito de cualquiera de las dos formas, como lo entiende la app; null si no lo es. `latino`: venía como Do, Re, Mi. */
export function acordeDe(p: string): { a: string; latino: boolean } | null {
  const entre = /^\((.+)\)$/.exec(p), t = (entre ? entre[1] : p).replace(/º/g, '°'), dar = (a: string, latino: boolean) => ({ a: entre ? `(${a})` : a, latino })
  if (esAcorde(t)) return dar(t, false)
  const m = LATINO.exec(t); if (!m) return null
  const a = `${NOTAS[m[1].toLowerCase()]}${signo(m[2])}${m[3].replace(/^M$/, '').replace(/^(?:7M|M7)/, 'maj7').replace(/^menor$/i, 'm').replace(/^mayor$/i, '')}${m[4] ? `/${NOTAS[m[4].toLowerCase()]}${signo(m[5])}` : ''}`
  return esAcorde(a) ? dar(a, true) : null
}
const BARRA = /^(?:[|\/%.\-–:‖]+)$/, VUELTA = /^(?:x\d+|\d+x|N\.?C\.?)$/i
type Pieza = { t: string; i: number; a: { a: string; latino: boolean } | null; tipo: 'acorde' | 'barra' | 'nota' }
/** Las piezas de una línea si toda ella son acordes (con barras, repeticiones o indicaciones entre paréntesis); null si trae algo más. */
function piezasDe(t: string): Pieza[] | null {
  const out: Pieza[] = [], re = /\([^)]*\)|\S+/g; let m: RegExpExecArray | null, hay = false
  while ((m = re.exec(t))) {
    const p = m[0], a = acordeDe(p)
    if (a) { out.push({ t: p, i: m.index, a, tipo: 'acorde' }); hay = true; continue }
    if (BARRA.test(p)) { out.push({ t: p, i: m.index, a: null, tipo: 'barra' }); continue }
    if (VUELTA.test(p) || (/^\(.+\)$/.test(p) && out.length)) { out.push({ t: p, i: m.index, a: null, tipo: 'nota' }); continue }
    // acordes pegados con guiones, comas o barras: «G-D-Em», «|G|D|»
    const sub = p.split(/([|,\-–]+)/).filter(Boolean); let i = m.index
    if (sub.length < 2 || !sub.every(s => /^[|,\-–]+$/.test(s) || acordeDe(s))) return null
    for (const s of sub) { const b = acordeDe(s); if (b) { out.push({ t: s, i, a: b, tipo: 'acorde' }); hay = true } else if (/\|/.test(s)) out.push({ t: s, i, a: null, tipo: 'barra' }); i += s.length }
  }
  return hay ? out : null
}
const huecos = (ps: Pieza[]) => ps.slice(1).map((p, k) => p.i - ps[k].i - ps[k].t.length)
const DUDOSA = /^(?:la|si|sol|mi|A|E|LA|SI|SOL|MI|La|Si|Sol|Mi)$/
/** Qué es la línea: acordes, letra o algo que puede ser las dos cosas. Do/Re/Mi en minúsculas solo cuenta si hay algo que no sea una palabra («sol re mim»). */
function claseDe(t: string): { ps: Pieza[] | null; duda: boolean } {
  const ps = piezasDe(t); if (!ps) return { ps: null, duda: false }
  const ac = ps.filter(p => p.a), solos = ac.length === ps.length
  if (solos && ac.every(p => DUDOSA.test(p.t)) && huecos(ps).every(h => h < 2)) {
    const iguales = ac.every(p => p.t.toLowerCase() === ac[0].t.toLowerCase())
    if (ac.length >= 3 && iguales && !/^[AE]$/.test(ac[0].t)) return { ps: null, duda: false }      // «la la la»
    if (ac.length <= 4 && (ac.length === 1 || ac[0].a!.latino || iguales)) return { ps, duda: true }
  }
  if (ac.every(p => p.a!.latino && /^[a-z]/.test(p.t.replace(/^\(/, ''))) && !(ac.length >= 2 && ac.some(p => !DUDOSA.test(p.t)))) return { ps: null, duda: false }
  return { ps, duda: false }
}

/* ───────── lo que no es de la canción ───────── */
const ENLACE = /https?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|net|org)(?:\/|\b)|\b[a-z0-9-]+\.(?:es|cl|ar|mx|io|tv|app|info|co)(?:\/\S*)?$|\S+@\S+\.\S+/i
const PALABRA_WEB = /^(?:men[uú]|inicio|home|buscar|search|contacto|contact|artistas?|artists|g[eé]neros|top(?: \d+)?|novedades|letras?|lyrics|acordes|chords|canciones|songs|[aá]lbum(?:es)?|albums|traducci[oó]n(?:es)?|comentarios?|comments?|publicidad|anuncios?|advertisements?|patrocinado|sponsored|imprimir|print|login|log in|sign (?:in|up)|registrarse|reg[ií]strate|iniciar sesi[oó]n|crear cuenta|mi cuenta|favoritos?|compartir|share|copiar(?: enlace)?|descargar(?: pdf)?|download|auto ?scroll|transponer|transpose|simplificar|cejilla|afinador|tuner|facebook|twitter|instagram|whatsapp|telegram|pinterest|tiktok|youtube|spotify|apple music|deezer|cookies|aceptar|rechazar|cerrar|close|volver|siguiente|anterior|next|previous|ver v[ií]deo|v[ií]deo|tabs?|tablaturas?|blog|ayuda|help|faq|acerca de|about|aviso legal|privacidad|privacy|leer m[aá]s|ver m[aá]s|ver todo|m[aá]s)$/i
const FRASE_WEB = /^(?:m[aá]s (?:canciones|letras|acordes) de |(?:canciones|letras|acordes) (?:relacionad|similares|populares|m[aá]s )|ver (?:m[aá]s|todo|todas|el v[ií]deo|acordes|tablatura)$|ver m[aá]s (?:canciones|letras|acordes)|compartir (?:en (?:facebook|twitter|whatsapp|x$)|por (?:whatsapp|correo|email)|esta (?:canci|letra))|suscr[ií]bete\b|s[ií]guenos\b|descarga (?:la app|el pdf|gratis|nuestra app)|pol[ií]tica de |t[eé]rminos (?:de|y) |aceptar? (?:todas )?(?:las )?cookies|(?:este|nuestro) sitio (?:web )?(?:usa|utiliza)|usamos cookies|we use cookies|anuncio\s*(?:[:\d]|$)|publicidad\b|advertisement\b|letra y acordes de |acordes de guitarra|enviad[ao] por |transcrito por |corregid[ao] por |[\d.,]+ ?[km]? (?:vistas|visitas|views|comentarios|comments|votos|likes|me gusta)\b|(?:capo|cejilla|cejuela|afinaci[oó]n|tuning|dificultad|difficulty)\b\s*[:=\d]|sin (?:capo|cejilla)$|cargando\s*(?:…|\.\.\.|$))/i
const TABLATURA = /^[eEBbGgDdAa]?\s?[|‖][-\dhpbrsx~\/\\()|.\s]{6,}$/
const ANUNCIO = /public|anunci|advert|patroc|sponsor|cookies|imprimir|print|descarg|copiar|scroll|transpo/i
function esDeLaWeb(t: string, entreLetra = false): boolean {
  const s = t.replace(/[\uD800-\uDFFF\u2190-\u21FF\u2300-\u27BF\uFE0F]/g, ' ').replace(/^[\s•·>»*]+|[\s:»>…]+$/g, ''); if (!s) return false
  if (PALABRA_WEB.test(s) && !(entreLetra && !ANUNCIO.test(s))) return true                      // «Volver» o «Siguiente» en medio de una estrofa es letra
  if (ENLACE.test(t) || FRASE_WEB.test(s) || TABLATURA.test(s)) return true
  const ps = s.split(/\s*[|·•›»]\s*|\s+[>\/]\s+|\s{2,}/).filter(Boolean); return ps.length >= 2 && ps.filter(p => PALABRA_WEB.test(p)).length >= Math.max(2, ps.length / 2)
}

/* ───────── corchetes: el acorde ya trae su lugar ───────── */
const CORCHETE = /\[([^\[\]]{1,40})\]/g
const deCorchete = (s: string): { a: string; o: string }[] | null => { const xs = s.trim().split(/\s+|,/).filter(Boolean).map(o => ({ a: acordeDe(o)?.a ?? '', o })); return xs.length && xs.every(x => x.a) ? xs : null }
const tieneCorchetes = (t: string): boolean => { let m: RegExpExecArray | null; CORCHETE.lastIndex = 0; while ((m = CORCHETE.exec(t))) if (deCorchete(m[1])) return true; return false }
/** La persona nunca ve corchetes: «[Todos]» queda como «(Todos)». */
const sinCajas = (t: string) => t.replace(/\[([^\[\]]*)\]/g, '($1)')
const ES_LETRA = /[A-Za-zÀ-ÿ\u0100-\u024F]/
/** «[G]Cuán [D]grande» → la letra limpia y cada acorde en su lugar EXACTO, también dentro de una palabra («san[G]to»): no hay nada que revisar. Siguen por revisar dos casos en que el resultado no es igual a lo pegado: dos acordes en el mismo punto (hay que separarlos) y uno entre paréntesis. */
export function quitarCorchetes(t: string): { texto: string; acordes: NonNullable<Pegado['fijos']> } {
  let texto = '', q = 0; const acordes: NonNullable<Pegado['fijos']> = []; let m: RegExpExecArray | null; const re = new RegExp(CORCHETE.source, 'g')
  const sumar = (s: string) => { for (const c of s) { if (c === ' ' && (texto === '' || texto.endsWith(' ')) && !acordes.some(a => a.at === texto.length - 1 || (texto === '' && a.at === 0))) continue; texto += c } }
  while ((m = re.exec(t))) {
    const as = deCorchete(m[1]); if (!as) continue
    sumar(sinCajas(t.slice(q, m.index))); q = m.index + m[0].length
    const sigue = /^ (?=[^\s\[])/.test(t.slice(q)); if (sigue && (texto === '' || texto.endsWith(' '))) q++        // «[G] Santo»: el acorde es de la palabra que sigue
    as.forEach(({ a: a0, o }, k) => {
      const a = a0.replace(/^\((.*)\)$/, '$1')
      const previo = acordes[acordes.length - 1]; let junto = false
      if (previo && previo.at >= texto.length) { junto = ES_LETRA.test(texto[texto.length - 1] ?? '') && ES_LETRA.test(t[q] ?? ''); texto += '  ' }
      acordes.push({ a, o, at: texto.length, dudoso: junto || a !== a0 || (k > 0 && as.length > 1) })
    })
  }
  sumar(sinCajas(t.slice(q))); return { texto: texto.replace(/\s+$/, m => (acordes.some(a => a.at > texto.length - m.length) ? m : '')), acordes }
}

/* ───────── las directivas de ChordPro ───────── */
const DIRECTIVA = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i
function directiva(t: string): string | null {
  const m = DIRECTIVA.exec(t.trim()); if (!m) return null
  const k = m[1].toLowerCase(), v = m[2] ?? ''
  if (/^(?:start_of_|so)(chorus|c$)/.test(k)) return `[${v || 'Coro'}]`; if (/^(?:start_of_|so)(verse|v$)/.test(k)) return `[${v || 'Verso'}]`; if (/^(?:start_of_|so)(bridge|b$)/.test(k)) return `[${v || 'Puente'}]`
  if (/^(?:comment|c|ci|cb)$/.test(k) && v) return tituloDe(v) ? `[${v}]` : `(${v})`
  return null
}
const DATO: Record<string, string> = { title: 'titulo', t: 'titulo', artist: 'Artista: ', a: 'Artista: ', composer: 'Autor: ', key: 'Tono: ', tempo: 'BPM: ', time: 'Compás: ', copyright: 'Copyright © ' }

/* ───────── ¿dónde iba cada acorde? ───────── */
const VOCAL = /[aeiouáéíóúü]/i
/** ¿Las columnas del texto dicen la verdad? Solo si los acordes caen donde empieza una palabra o una sílaba muchas más veces de lo que daría el azar, y no se pasan del final de la letra. */
export function columnasCiertas(pares: { ac: number[]; letra: string }[]): boolean {
  let n = 0, pal = 0, sil = 0, fuera = 0
  for (const { ac, letra } of pares) for (const c of ac) {
    if (!c) continue
    if (c > letra.length + 6) { fuera++; continue } if (c >= letra.length) continue
    n++; const e = letra[c], p = letra[c - 1]
    if (e !== ' ' && p === ' ') { pal++; sil++ } else if (e !== ' ' && ES_LETRA.test(p) && !VOCAL.test(e) && VOCAL.test(letra[c + 1] ?? '')) sil++
  }
  const mas = (k: number, p: number) => k > n * p + 2.6 * Math.sqrt(n * p * (1 - p))
  return n >= 5 && fuera <= (n + fuera) * 0.08 && (mas(pal, 0.25) || mas(sil, 0.45))
}

const LARGO = 300
/** Un párrafo sin saltos de línea se parte entre palabras: una línea no puede medir más de lo que se guarda. */
function partir(c: Cruda): Cruda[] {
  const out: Cruda[] = []; let t = c.t.trim(); while (t.length > LARGO) { const q = t.lastIndexOf(' ', LARGO), n = q > LARGO / 2 ? q : LARGO - (/[\uD800-\uDBFF]/.test(t[LARGO - 1]) ? 1 : 0); out.push({ t: t.slice(0, n).trim() }); t = t.slice(n).trim() }
  return t ? out.concat([{ t }]) : out
}
/** Lo que admite el servidor (LIMITES en lib/admin/guardarAcordes.ts; la prueba comprueba que son los mismos). */
export const TOPES = { secciones: 40, lineas: 200, segmentos: 80, texto: 400, letra: 20000 }
/** ¿Cabe en una canción? Se dice al pegar, no al final de la revisión. */
export function cabe(c: CancionLeida): boolean {
  const { texto } = aDocumento(c, 'C').doc
  return texto.length <= TOPES.letra && c.partes.length <= TOPES.secciones && c.partes.every(p => p.lineas.length < TOPES.lineas && p.lineas.every(l => (l.texto ?? '').length <= TOPES.texto && l.acordes.length < TOPES.segmentos))
}

type L = { c: Cruda; t: string; clase: 'vacia' | 'titulo' | 'aparte' | 'fijos' | 'acordes' | 'letra' | 'dato'; ps?: Pieza[]; extra?: ReturnType<typeof tituloDe>; duda?: string }

/** El texto pegado como la canción leída, igual que la de un PDF. `elegidas`: lo que la persona ya decidió sobre las líneas dudosas. */
export function interpretarPegado(pegadas: Cruda[], elegidas: Elegidas = {}): CancionLeida {
  const crudas = pegadas.reduce<Cruda[]>((a, c, k) => a.concat(c.t.length > LARGO && !piezasDe(pegadas[k - 1]?.t ?? '') ? partir(c) : [c]), [])
  // 1 · qué es cada línea
  const enlaces = crudas.filter(c => c.enlace).length, llenas = crudas.filter(c => c.t.trim()).length, pocos = enlaces < llenas * 0.35
  let nombre: string | null = null
  const ls: L[] = []
  crudas.forEach((c, k) => {
    const crudo = c.t.replace(/\[\/?(?:ch|tab)\]/gi, ''), t0 = crudo.trim(); if (!t0) { ls.push({ c, t: '', clase: 'vacia' }); return }
    const d = DIRECTIVA.exec(t0), dato = d ? DATO[d[1].toLowerCase()] : undefined
    if (d && dato && d[2]) { if (dato === 'titulo' && !nombre) { nombre = d[2]; ls.push({ c: { ...c, titular: true }, t: d[2], clase: 'letra' }) } else ls.push({ c, t: `${dato === 'titulo' ? '' : dato}${d[2]}`, clase: 'dato' }); return }
    const rotulado = /^(?:t[ií]tulo|title|canci[oó]n)\s*:\s*(\S.*)$/i.exec(t0); if (rotulado && !nombre) { nombre = rotulado[1]; ls.push({ c: { ...c, titular: true }, t: rotulado[1], clase: 'letra' }); return }
    const t = directiva(t0) ?? crudo; if (d && t === crudo) { ls.push({ c, t, clase: 'aparte' }); return }
    const v = crudas[k - 1], s = crudas[k + 1], pegada = (o?: Cruda) => !!o?.t.trim() && !o.enlace && !o.menu && !esDeLaWeb(o.t), entreLetra = pegada(v) && pegada(s)
    const extra = tituloDe(t), cl = claseDe(t)
    if (extra && !(cl.ps && !cl.duda)) { ls.push({ c, t, clase: 'titulo', extra }); return }
    if (tieneCorchetes(t)) {
      const sin = t.replace(CORCHETE, (x, y) => (deCorchete(y) ? '' : x))
      if (/[^\s|\/\-–.:%]/.test(sin.replace(/\b(?:x\d+|\d+x)\b/gi, ''))) { ls.push({ c, t, clase: 'fijos' }); return }
      const limpia = t.replace(CORCHETE, (x, y) => (deCorchete(y) ? `${y}`.padEnd(x.length) : x)).replace(/\s+$/, ''), ps = piezasDe(limpia); if (ps) { ls.push({ c: { ...c, px: undefined }, t: limpia, clase: 'acordes', ps }); return }
    }
    if (cl.ps) { ls.push({ c, t, clase: 'acordes', ps: cl.ps, ...(cl.duda ? { duda: t0.replace(/\s+/g, ' ') } : {}) }); return }
    if (c.menu || (c.enlace && pocos && !entreLetra) || esDeLaWeb(t, entreLetra)) { ls.push({ c, t, clase: 'aparte' }); return }
    ls.push({ c, t: sinCajas(t), clase: 'letra' })
  })
  // 2 · líneas con un renglón vacío entre todas: ese vacío no separa nada
  const conTexto = ls.map((l, i) => (l.clase !== 'vacia' ? i : -1)).filter(i => i >= 0); let sueltos = 0; conTexto.forEach((i, k) => { if (k && i - conTexto[k - 1] === 2) sueltos++ })
  const doble = conTexto.length > 5 && sueltos > (conTexto.length - 1) * 0.7
  const vs: (L & { y: number })[] = []; let y = 0, vacias = 0
  for (const l of ls) { if (l.clase === 'vacia') { vacias++; continue } if (vs.length) y -= FILA + (vacias > (doble ? 1 : 0) ? FILA + 8 : 0); vs.push({ ...l, y }); vacias = 0 }
  const cerca = (i: number) => vs[i + 1] && vs[i].y - vs[i + 1].y === FILA
  // 3 · las que pueden ser letra o acordes: se propone una lectura y se pregunta
  const claras = vs.filter(l => l.ps && !l.duda), latinas = claras.filter(l => l.ps!.some(p => p.a?.latino)).length, dudas: Duda[] = []
  vs.forEach((l, i) => {
    if (!l.duda) return
    const s = vs[i + 1], latina = l.ps!.some(p => p.a?.latino), usa = latina ? latinas >= 2 : claras.length - latinas >= 2
    const ya = dudas.filter(d => d.texto === l.duda)[0], como = elegidas[l.duda] ?? ya?.como ?? (usa && cerca(i) && s.clase === 'letra' ? 'acorde' : 'letra')
    if (ya) ya.veces++; else dudas.push({ texto: l.duda, veces: 1, como })
    if (como === 'letra') { l.clase = 'letra'; l.ps = undefined }
  })
  // 4 · el título y el artista: las primeras líneas, si de verdad están antes de la canción
  const primero = vs.findIndex(l => l.clase === 'titulo'), cab = (primero < 0 ? [] : vs.slice(0, primero)).filter(l => l.clase === 'letra' && !l.duda), titular = vs.filter(l => l.c.titular && l.clase === 'letra')[0]
  const esDato = (t: string) => /^(?:tono|tonalidad|key|bpm|tempo|comp[aá]s|time|m[eé]trica|autor(?:es)?|compositor(?:es)?|letra y m[uú]sica|m[uú]sica|artista|int[eé]rprete|artist|traducci[oó]n|traductor(?:es)?|adaptaci[oó]n|by|por|written|words)\b[^:=]{0,24}[:=]/i.test(t.trim()) || /^\d{2,3}\s*bpm\b/i.test(t.trim())
  vs.forEach(l => { if (l.clase === 'letra' && esDato(l.t) && (primero < 0 || vs.indexOf(l) < primero)) l.clase = 'dato' })
  const libres = cab.filter(l => l.clase === 'letra' && l !== titular); let deTitulo: L | undefined = titular
  const bloque = (i: number) => { let n = 1; while (cerca(i + n - 1)) n++; return n }
  if (primero >= 0 && vs.slice(0, primero).every(l => l.clase !== 'acordes' && l.clase !== 'fijos')) {
    if (libres.length <= 3) { if (!deTitulo) deTitulo = libres.shift(); if (libres[0] && !/^\(|\d|^(?:por|by)\b/i.test(libres[0].t.trim())) libres[0].t = `Artista: ${libres[0].t.trim()}` } else libres.forEach(l => { l.clase = 'aparte' })
  } else if (primero < 0 && !deTitulo) {
    const a = vs.findIndex(l => l.clase !== 'aparte'), l = vs[a]
    if (l && l.clase === 'letra' && !l.duda && bloque(a) === 1 && l.t.trim().length <= 60 && !/[.,;!?…]$/.test(l.t.trim()) && vs.length - a > 4 && vs.slice(a + 1).some((_, k) => bloque(a + 1 + k) >= 2)) deTitulo = l
  }
  // 5 · ¿se puede creer en los espacios?
  const pares = vs.map((l, i) => ({ l, s: vs[i + 1], i })).filter(({ l, s, i }) => l.clase === 'acordes' && cerca(i) && s.clase === 'letra' && !l.ps!.some(p => p.tipo === 'barra' && /[|\/]/.test(p.t)))
  const margen = (l: L) => l.ps![0].i, conEspacios = vs.some(l => l.clase === 'acordes' && (margen(l) > 0 || huecos(l.ps!).some(h => h > 1))), entraDespues = pares.some(({ l }) => margen(l) > 0)
  const simples = pares.filter(({ l, s }) => l.c.f === undefined && s.c.f === undefined && !l.c.tab && !s.c.tab), ciertas = columnasCiertas(simples.map(({ l, s }) => ({ ac: l.ps!.filter(p => p.a).map(p => p.i), letra: s.t })))
  const emoji = (t: string) => /[\uD800-\uDFFF\uFE0F]/.test(t)
  const rs: Renglon[] = [], sinCarga = (t: string) => t.replace(/\s+$/, '')
  const hacer = (l: L & { y: number }, t: string, px: number[], grupo: string, pegado: Pegado, trozos?: Trozo[]): Renglon => {
    const out: Trozo[] = trozos ?? []; if (!trozos) { const re = /\S+/g; let m: RegExpExecArray | null; while ((m = re.exec(t))) out.push({ t: m[0], x: px[m.index], w: px[m.index + m[0].length] - px[m.index] }) }
    const r: Renglon = { t, px, y: l.y, h: l === deTitulo ? TAM * 1.5 : TAM, negra: false, grupo, trozos: out, pegado }; rs.push(r); return r
  }
  const columnas = (t: string) => Array.from({ length: t.length + 1 }, (_, i) => i * PASO)
  // las piezas como un renglón de acordes ya traducido («Sol» → «G»), cada una en su lugar; las barras y repeticiones se conservan
  const deAcordes = (l: L & { y: number }, px: number[], pegado: Pegado, desde = 0) => {
    let t = ''; const p2: number[] = [], tz: Trozo[] = []
    for (const p of l.ps!) {
      const x = px[p.i + desde], w = (px[p.i + desde + p.t.length] ?? x) - x, s = p.a ? p.a.a : p.tipo === 'nota' && !/^\(/.test(p.t) ? `(${p.t})` : p.t
      if (t) { t += ' '; p2.push(x) } for (let i = 0; i < s.length; i++) { t += s[i]; p2.push(x) } tz.push({ t: p.t, x, w: w || PASO })
    }
    p2.push(px[px.length - 1]); hacer(l, t, p2, 'una', pegado, tz)
  }
  vs.forEach((l, i) => {
    const t = sinCarga(l.t), arial = l.c.f === 'arial' && l.c.px && l.t === l.c.t
    if (l.clase === 'aparte') { hacer(l, t, columnas(t), 'una', { aparte: true }); return }
    if (l.clase === 'dato') { hacer(l, t, columnas(t), 'una', { rotulo: true, letra: true }); return }
    if (l.clase === 'titulo') {
      const e = l.extra!, junto = e.nota ? `${e.nombre} (${e.nota.replace(/[()]/g, '')})` : e.nombre; hacer(l, junto, columnas(junto), 'titulo', { titulo: true }, [{ t: t.replace(/[\[\]{}]/g, ' ').trim(), x: 0, w: t.trim().length * PASO }])
      if (e.resto) {                                                                            // «Intro: G D», «Coro: Santo, santo»
        const c = claseDe(e.resto); if (c.ps && !(c.duda && elegidas[e.resto.trim()] !== 'acorde')) deAcordes({ ...l, ps: c.ps }, columnas(e.resto), { solo: true })
        else if (tieneCorchetes(e.resto)) { const q = quitarCorchetes(e.resto); hacer(l, q.texto, columnas(q.texto), 'una', { fijos: q.acordes }) }
        else hacer(l, e.resto, columnas(e.resto), 'una', { letra: true })
      }
      return
    }
    if (l.clase === 'fijos') { const q = quitarCorchetes(t); hacer(l, q.texto, columnas(q.texto), 'una', { fijos: q.acordes }); return }
    if (l.clase === 'acordes') {
      const s = vs[i + 1], par = pares.some(p => p.i === i); if (!par) { deAcordes(l, columnas(l.t), l.duda ? { dudar: 0 } : {}); return }
      const ps = l.ps!, ac = ps.filter(p => p.a), largo = s.t.trim().length, ancho = ps[ps.length - 1].i + ps[ps.length - 1].t.length - ps[0].i, seguidos = ac.length > 1 && huecos(ps).every(h => h < 2)
      const mono = l.c.f === 'mono' && s.c.f === 'mono', medida = !!arial && s.c.f === 'arial' && !!s.c.px
      if (seguidos && (!conEspacios || (largo > ancho * 2.2 && !(medida || mono) ) || (largo > ancho * 2.2 && ac.length > 2))) { deAcordes(l, columnas(l.t), { perdidos: true }); return }
      const fiable = (mono || medida || (ciertas && l.c.f === undefined && s.c.f === undefined)) && !l.c.tab && !s.c.tab && !(emoji(l.t) || (emoji(s.t) && !medida))
      // de un texto copiado a medias, la primera línea pudo perder los espacios de su comienzo; y si ninguna línea empieza con espacios, quizá se perdieron en todas
      const corrida = l.duda || !conEspacios || (i === 0 && margen(l) === 0) || (!(mono || medida) && !entraDespues)
      deAcordes(l, medida ? l.c.px! : mono || ciertas || !l.t.trim() ? columnas(l.t) : pxArial(l.t), corrida ? { dudar: 0 } : fiable ? {} : { dudar: 1 }); return
    }
    // letra: con las mismas medidas que los acordes que lleva encima
    const arriba = pares.filter(p => p.s === l)[0], medida = !!arriba && arriba.l.c.f === 'arial' && !!arriba.l.c.px && !!arial, mono = !arriba || (arriba.l.c.f === 'mono' && l.c.f === 'mono') || ciertas
    const px = medida ? l.c.px!.slice(0, t.length + 1) : mono ? columnas(t) : pxArial(t), unir: number[] = []
    if (arriba) {                                                                                // «pala - bra»: el guion se quita solo si un acorde cae justo en la sílaba que sigue
      const xs = arriba.l.ps!.filter(p => p.a).map(p => (medida ? arriba.l.c.px! : mono ? columnas(arriba.l.t) : pxArial(arriba.l.t))[p.i]), re = /\S(\s+[-–]\s*|[-–]\s+)(?=[a-záéíóúüñ])/g; let m: RegExpExecArray | null
      while ((m = re.exec(t))) { const q = m.index + 1 + m[1].length; if (xs.some(x => Math.abs(x - px[q]) <= PASO)) unir.push(m.index + 1) }
      if (unir.length) { const r = rs[rs.length - 1]; if (r?.pegado && !r.pegado.perdidos) r.pegado.dudar = Math.min(r.pegado.dudar ?? Infinity, 1) }
    }
    hacer(l, t, px, 'una', { letra: true, ...(unir.length ? { unir } : {}) })
  })
  const leida = interpretar([{ h: TAM, renglones: rs }]); leida.partes.forEach(p => p.lineas.forEach(l => cuidarEmoji(l)))
  return dudas.length ? { ...leida, dudas } : leida
}
/** Un acorde nunca queda en medio de un emoji: se corre a su comienzo. */
function cuidarEmoji(l: CancionLeida['partes'][number]['lineas'][number]): void {
  if (l.texto) for (const a of l.acordes) while (a.at > 0 && /[\uDC00-\uDFFF\uFE0F\u200D]/.test(l.texto[a.at] ?? '') && !l.acordes.some(b => b !== a && b.at === a.at - 1)) { a.at--; a.dudoso = true }
}
export const hayCancion = (c: CancionLeida): boolean => c.partes.some(p => p.lineas.length > 0)
