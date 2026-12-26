// Importar una canción desde un PDF (canciones, etapa 7A), parte 1: del archivo a RENGLONES con la posición de cada letra. Se ejecuta en el teléfono: el archivo no sale de él.
// La librería (pdf.js) llega de fuera, para que este archivo no la arrastre: la pantalla la descarga solo al elegir un PDF, y las pruebas usan la misma. Aquí no se decide qué es letra y qué es acorde (eso es lib/importar/cancionPdf.ts).

export const MAX_PDF_BYTES = 10 * 1024 * 1024
export const MAX_PDF_PAGINAS = 10

export type MotivoPdf = 'noPdf' | 'grande' | 'paginas' | 'clave' | 'danado' | 'escaneado' | 'lector'
export class ErrorPdf extends Error { motivo: MotivoPdf; constructor(motivo: MotivoPdf) { super(motivo); Object.setPrototypeOf(this, ErrorPdf.prototype); this.motivo = motivo } }

/** Una letra en la página: dónde empieza, cuánto mide y sobre qué línea va (y crece hacia arriba, como en el PDF). */
type Letra = { c: string; x: number; w: number; y: number; h: number; negra: boolean }
/** Un trozo de texto tal como está en el PDF: para mostrar la línea original junto al resultado. */
export type Trozo = { t: string; x: number; w: number }
/** `px[i]` = dónde empieza el carácter i de `t`; el último valor es donde termina la línea. `grupo`: cabecera, columna o pie (dos renglones de grupos distintos nunca se juntan). */
export type Renglon = { t: string; px: number[]; y: number; h: number; negra: boolean; grupo: string; trozos: Trozo[]; pegado?: Pegado }
/** Lo que ya se sabe de un renglón que viene de texto pegado (lib/importar/pegado.ts); un PDF no lo trae. `titulo`: es el nombre de una parte (el texto canónico). `letra`: es letra aunque parezca acorde. `aparte`: no es de la canción. `fijos`: los acordes ya vienen con su lugar en `t` (`o`: como estaba escrito). `dudar`: desde qué x los acordes quedan por revisar. `perdidos`: se perdieron los espacios. `unir`: los guiones que separan una sílaba para un acorde. `solo`: no lleva letra debajo. */
export type Pegado = { titulo?: boolean; letra?: boolean; aparte?: boolean; fijos?: { a: string; at: number; dudoso: boolean; o: string }[]; dudar?: number; perdidos?: boolean; unir?: number[]; solo?: boolean; rotulo?: boolean }
export type Pagina = { renglones: Renglon[]; h: number }

const mediana = (xs: number[]): number => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : 0)

/** Los anchos reales de cada letra de cada fuente (en milésimas del tamaño), leídos de lo que el PDF manda dibujar. */
function anchosDe(lib: any, ops: any): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {}; let f: Record<string, number> | null = null
  ops.fnArray.forEach((fn: number, i: number) => {
    const a = ops.argsArray[i]
    if (fn === lib.OPS.setFont) f = out[a[0]] ?? (out[a[0]] = {})
    else if (fn === lib.OPS.showText && f && Array.isArray(a?.[0])) for (const g of a[0]) if (g && typeof g === 'object' && g.unicode) f[g.unicode] = g.width
  })
  return out
}

async function letrasDe(lib: any, pagina: any): Promise<Letra[]> {
  const contenido = await pagina.getTextContent(), anchos = anchosDe(lib, await pagina.getOperatorList()), out: Letra[] = []
  for (const it of contenido.items as { str?: string; width: number; transform: number[]; fontName: string }[]) {
    if (!it.str || !it.str.trim()) continue
    let negra = false; try { negra = /bold|black|heavy|semib/i.test(pagina.commonObjs.get(it.fontName).name) } catch { /* sin nombre de fuente: no cuenta como negrita */ }
    const f = anchos[it.fontName] ?? {}, cs = Array.from(it.str), h = Math.hypot(it.transform[0], it.transform[1]) || Math.abs(it.transform[3])
    const w = cs.map(c => f[c] ?? 500), total = w.reduce((a, b) => a + b, 0) || 1
    let x = it.transform[4]
    cs.forEach((c, i) => { const an = (w[i] / total) * it.width; out.push({ c, x, w: an, y: it.transform[5], h, negra }); x += an })
  }
  return out
}

/** Las letras que comparten línea, de arriba abajo. Una letra un poco más alta (un superíndice) sigue en la suya. */
function filasDe(letras: Letra[]): Letra[][] {
  const out: Letra[][] = []
  for (const l of [...letras].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const f = out[out.length - 1]
    if (f && Math.abs(f[0].y - l.y) <= Math.max(f[0].h, l.h) * 0.4) f.push(l); else out.push([l])
  }
  return out.map(f => f.sort((a, b) => a.x - b.x))
}

function renglon(cs: Letra[], grupo: string): Renglon {
  let t = ''; const px: number[] = [], trozos: Trozo[] = []
  cs.forEach((c, i) => {
    const p = cs[i - 1]
    if (p && c.c !== ' ' && p.c !== ' ' && c.x - p.x - p.w > c.h * 0.18) { t += ' '; px.push(p.x + p.w) }
    for (let k = 0; k < c.c.length; k++) { t += c.c[k]; px.push(c.x + (c.w * k) / c.c.length) }
    const u = trozos[trozos.length - 1]
    if (c.c === ' ') return
    if (u && p && p.c !== ' ' && c.x - p.x - p.w <= c.h * 0.18) { u.t += c.c; u.w = c.x + c.w - u.x } else trozos.push({ t: c.c, x: c.x, w: c.w })
  })
  const u = cs[cs.length - 1]; px.push(u.x + u.w)
  const visibles = cs.filter(c => c.c !== ' ')
  return { t, px, y: cs[0].y, h: mediana(visibles.map(c => c.h)), negra: visibles.every(c => c.negra), grupo, trozos }
}

/** ¿Hay una franja vertical vacía hacia el centro? Entonces son dos columnas: dónde empieza la franja. null = una sola. */
const FRANJA = 8
function corteDe(filas: Letra[][], h: number, ancho: number): number | null {
  const cuerpo = filas.filter(f => Math.abs(mediana(f.map(c => c.h)) - h) < 0.6); if (cuerpo.length < 6) return null
  for (let x = ancho * 0.35; x < ancho * 0.65; x += 2) {
    const cruzan = cuerpo.filter(f => f.some(c => c.c !== ' ' && c.x < x + FRANJA && c.x + c.w > x)).length
    const izq = cuerpo.filter(f => f.some(c => c.x < x)).length, der = cuerpo.filter(f => f.some(c => c.x > x + FRANJA)).length
    if (cruzan <= cuerpo.length * 0.06 && der >= cuerpo.length * 0.25 && izq >= cuerpo.length * 0.25) return x
  }
  return null
}

function paginaDe(letras: Letra[], ancho: number): Pagina {
  const h = mediana(letras.map(c => c.h)), filas = filasDe(letras), corte = corteDe(filas, h, ancho)
  if (corte === null) return { h, renglones: filas.map(f => renglon(f, 'una')) }
  const cruza = (f: Letra[]) => f.some(c => c.c !== ' ' && c.x < corte + FRANJA && c.x + c.w > corte), derecha = (f: Letra[]) => f.filter(c => c.x >= corte)
  const conDerecha = filas.filter(f => !cruza(f) && derecha(f).length), arriba = Math.max(...conDerecha.map(f => f[0].y)), abajo = Math.min(...filas.filter(f => !cruza(f)).map(f => f[0].y))
  const cab: Renglon[] = [], izq: Renglon[] = [], der: Renglon[] = [], pie: Renglon[] = []
  for (const f of filas) {
    const y = f[0].y
    if (y > arriba + 2) cab.push(renglon(f, 'cabecera'))                                       // el título y los datos, a todo el ancho
    else if (cruza(f) && y < abajo) pie.push(renglon(f, 'pie'))
    else { const i = f.filter(c => c.x < corte), d = derecha(f); if (i.length) izq.push(renglon(i, 'izquierda')); if (d.length) der.push(renglon(d, 'derecha')) }
  }
  return { h, renglones: [...cab, ...izq, ...der, ...pie] }
}

/** El PDF como renglones. Lanza ErrorPdf con el motivo: con clave, dañado, sin texto (escaneado) o demasiadas páginas. */
export async function leerPaginas(lib: any, bytes: Uint8Array): Promise<Pagina[]> {
  if (bytes.length > MAX_PDF_BYTES) throw new ErrorPdf('grande')
  let doc: any
  const carga = lib.getDocument({ data: bytes, verbosity: 0, useWorkerFetch: false, enableXfa: false, isEvalSupported: false })
  carga.onPassword = () => { throw new ErrorPdf('clave') }
  try { doc = await carga.promise } catch (e: any) { void carga.destroy?.().catch?.(() => {}); throw e instanceof ErrorPdf ? e : new ErrorPdf(e?.name === 'PasswordException' ? 'clave' : /worker|fetch|module|network/i.test(String(e?.message)) ? 'lector' : 'danado') }
  try {
    if (doc.numPages > MAX_PDF_PAGINAS) throw new ErrorPdf('paginas')
    const out: Pagina[] = []
    for (let n = 1; n <= doc.numPages; n++) { const p = await doc.getPage(n), letras = await letrasDe(lib, p); out.push(paginaDe(letras, p.getViewport({ scale: 1 }).width)); p.cleanup?.() }
    if (out.every(p => !p.renglones.length)) throw new ErrorPdf('escaneado')
    return out
  } catch (e) { throw e instanceof ErrorPdf ? e : new ErrorPdf('danado') } finally { void carga.destroy?.().catch?.(() => {}) }
}
