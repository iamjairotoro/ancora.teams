// Los datos de la canción que trae el PDF: qué se propone, qué se completa y qué se pregunta. Nada de lo que ya está escrito se cambia sin que la persona lo elija.
import { datosVacios, type DatosNueva } from '@/lib/nuevaCancion'
import type { CancionLeida } from './cancionPdf'

/** Los campos que un PDF puede traer, en el orden en que se muestran. */
export const CAMPOS_PDF = ['nombre', 'tono', 'bpm', 'compas', 'artista', 'original_title', 'autor', 'traductor', 'ccli', 'copyright'] as const
export type CampoPdf = (typeof CAMPOS_PDF)[number]

export const datosDelPdf = (c: CancionLeida): DatosNueva => ({ ...datosVacios(), ...c.datos, tono: c.datos.tono ?? c.tonoSugerido ?? '' })

const igual = (k: CampoPdf, a: string, b: string): boolean => (k === 'bpm' ? Number(a) === Number(b) : a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase())
/** Frente a lo que la canción ya tiene: `completa` = estaba vacío (se rellena) · `distinto` = hay otro valor (se pregunta; mientras no se elija, se queda el de la canción). El tono sugerido, que el PDF no dice, nunca discute con uno ya escrito. */
export function compararDatos(actual: DatosNueva, c: CancionLeida): { completa: CampoPdf[]; distinto: CampoPdf[] } {
  const completa: CampoPdf[] = [], distinto: CampoPdf[] = []
  for (const k of CAMPOS_PDF) { const v = c.datos[k]?.trim(); if (!v) continue; if (!actual[k].trim()) completa.push(k); else if (!igual(k, actual[k], v)) distinto.push(k) }
  return { completa, distinto }
}
/** Los datos que quedan: los de la canción, con lo que estaba vacío completado y, de lo distinto, solo lo que se eligió usar. */
export function mezclarDatos(actual: DatosNueva, c: CancionLeida, usar: readonly string[]): DatosNueva {
  const { completa, distinto } = compararDatos(actual, c), out = { ...actual }
  for (const k of [...completa, ...distinto.filter(x => usar.indexOf(x) >= 0)]) out[k] = c.datos[k]!.trim()
  if (!out.tono) out.tono = c.tonoSugerido ?? ''
  return out
}
