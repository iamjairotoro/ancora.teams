// Editor de canciones de ESCRITORIO, paso 2 (acordes): lógica pura de la vista, sin red ni pantalla. El documento, la regla de posición y las operaciones (poner, quitar, mover) son los de lib/editorAcordes.ts: los MISMOS del teléfono.
//
// Cada acorde se ancla a un CARÁCTER del texto (`at`), no a una sílaba: la pantalla resalta la palabra o el tramo donde va a quedar. Por dentro se guarda en grados del tono (lib/acordes.ts), igual que en el teléfono.
// Un texto que no se lee como acorde NO se guarda (el documento solo guarda grados): la caja lo marca con «?» y no deja ponerlo, así nunca queda basura en la canción ni se pierde nada de lo ya puesto.
import { aGrado, mostrarAcorde, paleta, normalizarTono, type Acorde } from '@/lib/acordes'
import type { Trozo } from '@/lib/palabrasConAcordes'
import { INSTRUMENTAL, estructura, iniciosDePalabra, type Documento } from '@/lib/editorAcordes'

export type MotivoNoLeido = 'vacio' | 'ilegible' | 'sinTono'
export type LecturaAcorde = { ok: true; acorde: Acorde } | { ok: false; motivo: MotivoNoLeido }

/** Lo que la persona escribió en la caja → un acorde en grados del tono. Sin tono no se puede traducir; vacío y texto raro tampoco (ver arriba). */
export function leerAcordeEscrito(texto: string, tono: string): LecturaAcorde {
  const t = normalizarTono(tono), s = texto.trim().replace(/♯/g, '#').replace(/♭/g, 'b')
  if (!s) return { ok: false, motivo: 'vacio' }
  if (!t) return { ok: false, motivo: 'sinTono' }
  const a = aGrado(s, t)
  return a ? { ok: true, acorde: a } : { ok: false, motivo: 'ilegible' }
}

/** Cómo se ve un acorde puesto en el editor: americano (C#m, D/F#). */
export const etiquetaAcorde = (a: Acorde, tono: string): string => mostrarAcorde(a, tono, 'american')

/** Los acordes de la escala del tono que ofrece la caja y el panel (I ii iii IV V vi vii°). Vacío si no hay tono válido. */
export const acordesDelTono = (tono: string): { acorde: Acorde; letra: string; principal: boolean }[] => paleta(tono)

/* ───────── la vista: secciones → líneas → celdas ───────── */
export type Celda = { at: number; ch: string; acorde: Acorde | null; clicable: boolean }
export type LineaVista = { ini: number; fin: number; texto: string; celdas: Celda[] }
export type SeccionVista = { indice: number; nombre: string; lineas: LineaVista[]; instrumentales: number[] }
export type VistaAcordes = { secciones: SeccionVista[]; interludios: number; conLetra: boolean }

/** Una celda por carácter de cada línea de letra (más una al final, para un acorde después de la última letra). Es clicable donde hay una letra (no un espacio) o donde ya hay un acorde. Las líneas «(instrumental)» y los compases no llevan franja. */
export function vistaDeAcordes(doc: Documento): VistaAcordes {
  const est = estructura(doc.texto), porAt = new Map(doc.anclas.map(a => [a.at, a.acorde]))
  const secciones: SeccionVista[] = est.secciones.map((s, indice) => {
    const lineas: LineaVista[] = [], instrumentales: number[] = []
    for (const k of s.lineas) {
      const l = est.lineas[k]
      if (l.txt.trim() === INSTRUMENTAL) { instrumentales.push(l.ini); continue }
      if (!l.txt.trim()) continue
      const celdas: Celda[] = []
      for (let i = 0; i <= l.txt.length; i++) {
        const at = l.ini + i, ch = i < l.txt.length ? l.txt[i] : '', acorde = porAt.get(at) ?? null
        celdas.push({ at, ch, acorde, clicable: acorde !== null || (ch !== '' && /\S/.test(ch)) })
      }
      lineas.push({ ini: l.ini, fin: l.fin, texto: l.txt, celdas })
    }
    return { indice, nombre: s.nombre, lineas, instrumentales }
  })
  return { secciones, interludios: doc.interludios.length, conLetra: secciones.some(s => s.lineas.length > 0) }
}

/** La palabra (o tramo sin espacios) que contiene el lugar `at`: el rango que la pantalla resalta al pasar el ratón o al elegir. null si ahí hay un espacio o no hay letra. */
export function tramoDe(doc: Documento, at: number): { desde: number; hasta: number; palabra: string } | null {
  const l = estructura(doc.texto).lineas.find(x => x.rol === 'letra' && x.ini <= at && at <= x.fin)
  if (!l || !l.txt.trim() || l.txt.trim() === INSTRUMENTAL) return null
  const re = /\S+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(l.txt))) { const d = l.ini + m.index, h = d + m[0].length; if (d <= at && at < h) return { desde: d, hasta: h, palabra: m[0] } }
  return null
}

/** Dónde empieza cada palabra de la línea que contiene `at`: los puntos por donde se entra con el teclado. */
export function iniciosEnLinea(doc: Documento, at: number): number[] {
  const l = estructura(doc.texto).lineas.find(x => x.rol === 'letra' && x.ini <= at && at <= x.fin)
  return l ? iniciosDePalabra(l) : []
}

/** Los trozos de una línea: el texto cortado donde empieza cada acorde, igual que los segmentos que guarda y dibuja la hoja del músico. Un acorde al final de la línea es un trozo sin texto. La pantalla los agrupa con `agruparPalabras`, la misma función de la hoja del músico. */
export function trozosDeLinea(l: LineaVista): Trozo<Acorde>[] {
  const out: Trozo<Acorde>[] = []
  let cur: Trozo<Acorde> | null = null
  for (const c of l.celdas) {
    if (c.ch === '') { if (c.acorde) out.push({ texto: '', acorde: c.acorde }); continue }
    if (c.acorde || !cur) { cur = { texto: c.ch, ...(c.acorde ? { acorde: c.acorde } : {}) }; out.push(cur) } else cur.texto += c.ch
  }
  return out
}
