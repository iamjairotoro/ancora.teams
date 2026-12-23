// Corregir el tono ESCRITO de una canción sin que cambie lo que suena. Los acordes se guardan como grados medidos contra la tónica mayor (lib/acordes.ts): si el tono estaba mal anotado, cada grado se vuelve a medir contra el tono nuevo. Funciones puras.
import { tonicaMayor, type Acorde, type Alteracion, type Grado, type LineaF2 } from './acordes'
import { indexOf } from './chords'

const SEMITONOS = [0, 2, 4, 5, 7, 9, 11]
const PASOS: ReadonlyArray<readonly [Grado, Alteracion?]> = [[1], [2, 'b'], [2], [3, 'b'], [3], [4], [5, 'b'], [5], [6, 'b'], [6], [7, 'b'], [7]]
const indice = (tono: string): number | null => { const t = tonicaMayor(tono); return t === null ? null : indexOf(t) }

/** ¿Los dos tonos se miden contra la MISMA tónica mayor (G y Em, F# y Gb)? Entonces pasar de uno a otro no mueve ningún acorde. */
export function mismaTonica(a: string, b: string): boolean { const x = indice(a), y = indice(b); return x !== null && x === y }

/** El MISMO acorde que suena en el tono `de`, medido contra el tono `nuevo`: G en tono G (grado 1) → grado 4 en tono D, que se sigue leyendo G. La calidad no cambia. null si algún tono no es válido. */
export function regrado(a: Acorde, de: string, nuevo: string): Acorde | null {
  const t0 = indice(de), t1 = indice(nuevo)
  if (t0 === null || t1 === null) return null
  const mover = (g: Grado, alt?: Alteracion) => { const [g2, alt2] = PASOS[(((t0 + SEMITONOS[g - 1] + (alt === '#' ? 1 : alt === 'b' ? -1 : 0) - t1) % 12) + 12) % 12]; return alt2 ? { g: g2, alt: alt2 } : { g: g2 } }
  return { ...mover(a.g, a.alt), cal: a.cal, ...(a.bajo ? { bajo: mover(a.bajo.g, a.bajo.alt) } : {}) }
}
/** Una línea guardada en grados con sus acordes medidos contra otro tono (suena igual). null si algo no se puede traducir. */
export function regradarLinea(l: LineaF2, de: string, nuevo: string): LineaF2 | null {
  let mal = false
  const r = (a: Acorde) => { const x = regrado(a, de, nuevo); if (!x) mal = true; return x ?? a }
  const out: LineaF2 = l.kind === 'bars' ? { ...l, items: l.items.map(i => ('acorde' in i ? { acorde: r(i.acorde) } : i)) } : { ...l, segments: l.segments.map(s => (s.acorde ? { ...s, acorde: r(s.acorde) } : s)) }
  return mal ? null : out
}
