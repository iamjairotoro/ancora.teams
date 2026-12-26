// La IDENTIDAD de las partes de una canción (etapa 5): qué parte del texto es qué fila guardada. Nunca se decide por el lugar que ocupa: mover, quitar o insertar una en medio no puede cruzar la letra ni los acordes de dos partes.
//
// 1. El editor sabe quién es cada parte: al abrir, cada una lleva la marca de su fila (`Documento.partes`) y la marca sigue al texto en cada edición (lib/editorAcordes.ts → moverPartes). Al guardar viaja el `id` de cada parte y, aparte, `quitadas`: las que la persona quitó.
// 2. Una parte sin marca (se cortó y se pegó en otro lado, o la letra no correspondía a lo guardado) se busca entre las que nadie reclamó, por su contenido y su nombre. Si no hay UNA sola candidata clara, es una parte nueva.
// 3. Un guardado sin identidad (una pestaña abierta con el código anterior) usa en el servidor la misma búsqueda del punto 2 para todas (lib/admin/guardarAcordes.ts → emparejar).
import type { LineaF2 } from '@/lib/acordes'
import { estructura, type Documento, type SeccionChart } from '@/lib/editorAcordes'

export type ParteGuardada = { id: string; nombre: string; lineas: unknown }      // `lineas` null = no se pudieron leer
type ParteNueva = { nombre: string; lineas: unknown }

const canonico = (x: unknown): string => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v))
/** ¿Dos listas de líneas son el MISMO contenido? Compara con las llaves ordenadas (la base guarda el jsonb con otro orden de llaves que el que manda el editor). */
export function mismasLineas(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return false
  try { return canonico(JSON.parse(JSON.stringify(a))) === canonico(JSON.parse(JSON.stringify(b))) } catch { return false }
}

const plano = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').replace(/:\s*$/, '').trim()
const letraDe = (lineas: unknown): string[] => (Array.isArray(lineas) ? (lineas as LineaF2[]).filter(l => l?.kind === 'lyric' && Array.isArray(l.segments)).map(l => (l.kind === 'lyric' ? plano(l.segments.map(s => s.text ?? '').join('')) : '')).filter(Boolean) : [])
/** Cuánta letra comparten (0 a 1), línea por línea. */
function parecido(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0
  const quedan = b.slice(); let n = 0
  for (const x of a) { const k = quedan.indexOf(x); if (k >= 0) { quedan.splice(k, 1); n++ } }
  return (2 * n) / (a.length + b.length)
}

/** Qué fila guardada es cada parte, mirando SOLO contenido y nombre (nunca el lugar). null = parte nueva. De lo más cierto a lo menos: idéntica · la misma letra · letra parecida · el mismo nombre; las tres últimas, solo si hay una única candidata por los dos lados. */
export function emparejarPorContenido(guardadas: ParteGuardada[], nuevas: ParteNueva[]): (string | null)[] {
  const out: (string | null)[] = nuevas.map(() => null), libres = guardadas.map(() => true)
  const G = guardadas.map(x => ({ n: plano(x.nombre), t: letraDe(x.lineas) })), N = nuevas.map(x => ({ n: plano(x.nombre), t: letraDe(x.lineas) }))
  const unir = (i: number, k: number) => { out[i] = guardadas[k].id; libres[k] = false }
  nuevas.forEach((x, i) => { const k = guardadas.findIndex((g, j) => libres[j] && G[j].n === N[i].n && mismasLineas(g.lineas, x.lineas)); if (k >= 0) unir(i, k) })      // idénticas: aunque haya varias, da igual cuál es cuál
  const unicas = (igual: (i: number, k: number) => boolean) => {
    const pares: [number, number][] = []
    nuevas.forEach((_, i) => {
      if (out[i]) return
      const ks = guardadas.map((_g, k) => k).filter(k => libres[k] && igual(i, k))
      if (ks.length === 1 && nuevas.filter((_n, j) => !out[j] && igual(j, ks[0])).length === 1) pares.push([i, ks[0]])
    })
    pares.forEach(([i, k]) => unir(i, k))
  }
  unicas((i, k) => N[i].t.length > 0 && N[i].t.join('\n') === G[k].t.join('\n') && N[i].n === G[k].n)
  unicas((i, k) => N[i].t.length > 0 && N[i].t.join('\n') === G[k].t.join('\n'))
  const puntos = (i: number, k: number) => { const p = parecido(N[i].t, G[k].t); return p ? p + (N[i].n && N[i].n === G[k].n ? 0.25 : 0) : 0 }
  const mejor = (xs: number[], f: (x: number) => number): number | null => { const m = Math.max(0, ...xs.map(f)), ys = xs.filter(x => f(x) === m); return m >= 0.5 && ys.length === 1 ? ys[0] : null }
  const iLibres = () => nuevas.map((_, i) => i).filter(i => !out[i]), kLibres = () => guardadas.map((_, k) => k).filter(k => libres[k])
  for (let sigue = true; sigue;) {
    sigue = false
    for (const i of iLibres()) { const k = mejor(kLibres(), y => puntos(i, y)); if (k !== null && mejor(iLibres(), x => puntos(x, k)) === i) { unir(i, k); sigue = true } }
  }
  unicas((i, k) => !!N[i].n && N[i].n === G[k].n)
  return out
}

/** Lo que el editor manda: cada sección con el `id` de su fila (sin `id` = parte nueva) y las filas que la persona quitó. `guardadas` = las secciones activas tal como se cargaron; `lineas` = sus líneas, en el mismo orden (null si no se pudieron leer). */
export function conIdentidad(doc: Documento, secciones: SeccionChart[], guardadas: { id: string; nombre: string }[], lineas: LineaF2[][] | null): { secciones: (SeccionChart & { id?: string })[]; quitadas: string[] } {
  const est = estructura(doc.texto), existe = new Set(guardadas.map(g => g.id)), ids: (string | null)[] = secciones.map(() => null)
  for (const p of doc.partes ?? []) { const k = est.secciones.findIndex((_, j) => est.lineas.some(l => l.seccion === j && l.ini <= p.at && p.at <= l.fin)); if (k >= 0 && k < ids.length && !ids[k] && existe.has(p.id) && ids.indexOf(p.id) < 0) ids[k] = p.id }
  const sueltas = guardadas.map((g, k) => ({ id: g.id, nombre: g.nombre, lineas: lineas?.length === guardadas.length ? lineas[k] : null })).filter(g => ids.indexOf(g.id) < 0), faltan = ids.map((_, i) => i).filter(i => !ids[i])
  emparejarPorContenido(sueltas, faltan.map(i => secciones[i])).forEach((id, n) => { ids[faltan[n]] = id })
  return { secciones: secciones.map((s, i) => (ids[i] ? { ...s, id: ids[i] as string } : { ...s })), quitadas: guardadas.filter(g => ids.indexOf(g.id) < 0).map(g => g.id) }
}
