// Pegar una canción (canciones, etapa 7B), parte 1: del portapapeles a LÍNEAS. El HTML se lee como texto, letra por letra: nunca se convierte en una página, no se ejecuta, no carga nada y no se guarda. De él solo queda, por línea, con qué letra estaba escrita y si era un enlace o un menú.
// El texto simple MANDA: las líneas son las suyas. El HTML solo ayuda a las que coinciden con una suya (para saber dónde iba cada acorde).

/** Una línea pegada. `f`: con qué letra venía (`mono` = todas miden lo mismo; `arial` = se conocen sus anchos y `px` dice dónde empieza cada carácter). `tab`: traía tabulaciones. */
export type Cruda = { t: string; f?: 'mono' | 'arial' | 'otra'; px?: number[]; tab?: true; enlace?: true; menu?: true; titular?: true }

export const TAM = 16      // el tamaño de letra con el que se miden los renglones de un texto pegado
const ANCHO = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number)
const NEGRA = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number)
/** Lo que mide un carácter en Arial, en px a TAM. Una letra con tilde mide lo que su letra. */
export function anchoArial(c: string, negra = false): number {
  let k = c.charCodeAt(0) - 32; if (k < 0 || k > 94) k = c.normalize('NFD').charCodeAt(0) - 32
  return ((negra ? NEGRA : ANCHO)[k] ?? (/[\uDC00-\uDFFF\u0300-\u036F\uFE0F]/.test(c) ? 0 : 750)) * TAM / 1000
}
export const pxArial = (t: string): number[] => { const px: number[] = []; let x = 0; for (let i = 0; i < t.length; i++) { px.push(x); x += anchoArial(t[i]) } px.push(x); return px }

/** Un texto cualquiera en líneas: saltos de Windows y de Mac antiguo, espacios raros, tildes sueltas y caracteres invisibles, todo a lo normal. */
const normal = (s: string) => s.replace(/\r\n?|[\u2028\u2029\u0085\v\f]/g, '\n').replace(/[\u200B\u200C\u2060\uFEFF\u00AD]/g, '').replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ').replace(/[\u0000-\u0008\u000E-\u001F\u007F-\u0084\u0086-\u009F]/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|([^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g, '$1').normalize('NFC')
function sinTab(t: string): { t: string; tab?: true } {
  if (t.indexOf('\t') < 0) return { t }
  let out = ''; for (let i = 0; i < t.length; i++) out += t[i] === '\t' ? ' '.repeat(8 - (out.length % 8)) : t[i]
  return { t: out, tab: true }
}
export const lineasDeTexto = (s: string): Cruda[] => normal(s).split('\n').map(l => { const x = sinTab(l); return { ...x, t: x.t.replace(/\s+$/, '') } })

/* ───────── el HTML, letra por letra ───────── */
type Estilo = { tag: string; pre: boolean; f?: Cruda['f']; negra: boolean; tam: number; enlace: boolean; menu: boolean; acorde: number; titular: boolean }
type Car = { c: string; e: Estilo }
const NADA = /^(?:script|style|head|title|noscript|template|svg|math|iframe|object|canvas|audio|video|select|textarea)$/, VACIAS = /^(?:br|hr|img|input|meta|link|wbr|col|area|base|embed|source|track|param)$/
const BLOQUE = /^(?:address|article|aside|blockquote|body|center|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|html|li|main|nav|ol|p|pre|section|table|tbody|thead|tfoot|tr|ul)$/
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '', copy: '©', reg: '®', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', middot: '·', iexcl: '¡', iquest: '¿', deg: '°', ordm: 'º', ordf: 'ª', sharp: '♯', flat: '♭', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', Uuml: 'Ü' }
const entidades = (s: string) => s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));?/gi, (todo, d, x, n) => { if (n) return ENT[n] ?? todo; const k = d ? Number(d) : parseInt(x, 16); return k > 0 && k <= 0x10FFFF && (k < 0xD800 || k > 0xDFFF) ? String.fromCodePoint(k) : '' })
const atributo = (a: string, n: string) => { const m = new RegExp(`(?:^|\\s)${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(a); return m ? entidades(m[1] ?? m[2] ?? m[3] ?? '') : '' }
const familia = (s: string): Cruda['f'] => { const f = s.split(',')[0].replace(/["']/g, '').trim().toLowerCase(); return !f ? undefined : /mono|courier|consolas|menlo|monaco|typewriter/.test(f) ? 'mono' : /^(?:arial|helvetica|liberation sans|arimo|helvetica neue)$/.test(f) ? 'arial' : 'otra' }

function estiloDe(tag: string, attrs: string, p: Estilo, n: number): Estilo {
  const css = atributo(attrs, 'style').toLowerCase(), de = (k: string) => new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`).exec(css)?.[1]?.trim() ?? '', clase = `${atributo(attrs, 'class')} ${atributo(attrs, 'id')}`.toLowerCase()
  const ws = de('white-space'), fam = familia(de('font-family') || atributo(attrs, 'face')), peso = de('font-weight'), tam = /^([\d.]+)(px|pt)/.exec(de('font-size'))
  return {
    tag, pre: ws ? /^(?:pre|break-spaces)/.test(ws) : tag === 'pre' || p.pre, f: fam ?? (/^(?:pre|code|tt|kbd|samp)$/.test(tag) ? 'mono' : p.f),
    negra: peso ? /bold|[6-9]00/.test(peso) : /^(?:b|strong|h[1-6]|th)$/.test(tag) || p.negra, tam: tam ? Number(tam[1]) * (tam[2] === 'pt' ? 4 / 3 : 1) || p.tam : p.tam,
    enlace: p.enlace || tag === 'a', titular: p.titular || /^h[12]$/.test(tag),
    menu: p.menu || /^(?:nav|footer|aside|button)$/.test(tag) || /(?:^|[\s_-])(?:ads?|adsbygoogle|publicidad|anuncio|banner|menu|nav|navbar|sidebar|footer|share|social|cookies?|breadcrumbs?)(?:$|[\s_-])/.test(clase),
    acorde: p.acorde || (/(?:^|[\s_-])(?:chords?|acordes?|cifra|crd)(?:$|[\s_-])/.test(clase) && !BLOQUE.test(tag) ? n : 0),
  }
}
/** Un acorde metido dentro de la letra (`<span class="chord">G</span>Santo`) pasa a «[G]Santo», que es como lo entiende el resto. */
function conMarcas(cs: Car[]): Cruda | null {
  let t = '', k = 0, marcas = false; const px: number[] = []; let x = 0, tab: true | undefined
  const fuera = cs.filter(c => !c.e.acorde && /[^\s|\/\-–.:]/.test(c.c)).length > 0
  while (k < cs.length) {
    const { c, e } = cs[k]
    if (fuera && e.acorde) { let j = k, a = ''; while (j < cs.length && cs[j].e.acorde === e.acorde) a += cs[j++].c; if (a.trim()) { t += `[${a.trim()}]`; marcas = true } k = j; continue }
    if (c === '\t') { tab = true; const n = 8 - (t.length % 8); for (let i = 0; i < n; i++) { px.push(x); t += ' '; x += anchoArial(' ', e.negra) * e.tam / TAM } k++; continue }
    px.push(x); t += c; x += anchoArial(c, e.negra) * e.tam / TAM; k++
  }
  px.push(x)
  const fin = t.replace(/\s+$/, '').length; if (!fin) return null
  const ver = cs.filter(c => c.c.trim()), fs = ver.map(c => c.e.f), f = fs.every(y => y === fs[0]) ? fs[0] : 'otra'
  return { t: t.slice(0, fin), ...(f ? { f } : {}), ...(f === 'arial' && !marcas ? { px: px.slice(0, fin + 1).map(v => Math.round(v * 100) / 100) } : {}), ...(tab ? { tab } : {}), ...(ver.every(c => c.e.enlace) ? { enlace: true as const } : {}), ...(ver.every(c => c.e.menu) ? { menu: true as const } : {}), ...(ver.every(c => c.e.titular) ? { titular: true as const } : {}) }
}
/** Del HTML del portapapeles, solo lo que se copió. */
export const fragmento = (html: string): string => /<!--StartFragment-->([\s\S]*?)(?:<!--EndFragment-->|$)/.exec(html)?.[1] ?? html
export function lineasDeHtml(html: string): Cruda[] {
  const cuerpo = fragmento(html)
  const raiz: Estilo = { tag: '', pre: false, negra: false, tam: TAM, enlace: false, menu: false, acorde: 0, titular: false }, pila: Estilo[] = [raiz], out: Cruda[] = []
  let cs: Car[] = [], n = 0, saltar = ''
  const cerrar = (vacia: boolean) => { const l = conMarcas(cs); cs = []; if (l) out.push(l); else if (vacia) out.push({ t: '' }) }
  const re = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][a-z0-9:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+|<)/gi; let m: RegExpExecArray | null
  while ((m = re.exec(cuerpo))) {
    const tag = m[2]?.toLowerCase(), cierra = m[1] === '/'
    if (saltar) { if (tag === saltar && cierra) saltar = ''; continue }
    if (tag) {
      if (NADA.test(tag)) { if (!cierra && !/\/\s*$/.test(m[3])) saltar = tag; continue }
      if (tag === 'br' || tag === 'hr') { cerrar(true); continue }
      if (BLOQUE.test(tag) && cs.length) cerrar(false)
      if (VACIAS.test(tag)) continue
      if (!cierra) { n++; pila.push(estiloDe(tag, m[3], pila[pila.length - 1], n)); if (tag === 'td' || tag === 'th') { if (cs.length) for (let i = 0; i < 2; i++) cs.push({ c: ' ', e: pila[pila.length - 1] }) } continue }
      for (let i = pila.length - 1; i > 0; i--) if (pila[i].tag === tag) { pila.length = i; break }
      if (tag === 'p') out.push({ t: '' })
      continue
    }
    if (!m[4]) continue
    // fuera de un «pre» los espacios seguidos cuentan como uno; los espacios duros (\uE000 mientras se lee) se respetan todos
    const e = pila[pila.length - 1], t = entidades(m[4]), w = normal(e.pre ? t : t.replace(/[ \t\r\n\f]+/g, ' ').replace(/\u00A0/g, '\uE000'))
    for (let i = 0; i < w.length; i++) {
      const c = w[i]; if (c === '\n') { cerrar(true); continue }
      if (!e.pre && c === ' ' && (!cs.length || cs[cs.length - 1].c === ' ')) continue
      cs.push({ c: c === '\uE000' ? ' ' : c, e })
    }
  }
  cerrar(false)
  return out
}

const compacta = (t: string) => t.replace(/[\s\[\]]+/g, '')
/** Las líneas del portapapeles: las del texto simple, con lo que el HTML sabe de cada una. Sin texto simple, las del HTML. */
export function lineasDelPortapapeles(texto: string, html = ''): Cruda[] {
  const simple = lineasDeTexto(texto), conHtml = html ? lineasDeHtml(html.slice(0, 2_000_000)) : []
  if (!texto.trim()) return conHtml
  const h = conHtml.filter(l => l.t), claves = h.map(l => compacta(l.t)); let j = 0
  return simple.map(l => {
    if (!l.t || !h.length) return l
    const c = compacta(l.t); let k = j; while (k < h.length && k < j + 60 && claves[k] !== c) k++
    if (claves[k] !== c) return l
    j = k + 1; const x = h[k], ayuda = x.f === 'mono' || x.f === 'arial' || /\[[^\]]+\]/.test(x.t)
    return ayuda ? x : { ...l, ...(x.f ? { f: x.f } : {}), ...(x.enlace ? { enlace: x.enlace } : {}), ...(x.menu ? { menu: x.menu } : {}), ...(x.titular ? { titular: x.titular } : {}) }
  })
}
