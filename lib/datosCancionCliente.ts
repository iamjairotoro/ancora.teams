// Lo que la hoja «Datos» manda al servidor: lo que la persona veía (`antes`) y solo los campos que cambió. Sin pantalla ni red.
import type { Song } from '@/lib/types'

export type ModoTono = 'transportar' | 'corregir'
type Fila = Record<string, unknown>
const CAMPOS = ['nombre', 'artista', 'autor', 'traductor', 'tono_original', 'bpm', 'compas', 'caratula_url', 'link_spotify', 'link_letras', 'link_recursos', 'notas', 'duracion_min', 'original_title', 'ccli', 'copyright'] as const

export const antesDe = (c: Song): Fila => Object.fromEntries(CAMPOS.map(k => [k, (c as unknown as Fila)[k] ?? null]))
/** Los campos cuyo valor cambió entre dos `payloadDatos`. */
export const cambiosDe = (antes: Fila, ahora: Fila): Fila => Object.fromEntries(Object.entries(ahora).filter(([k, v]) => v !== antes[k]))

/** ¿La canción que leyó la ficha tiene acordes puestos? false si aún no se leyó (el servidor lo comprueba de nuevo y, si hace falta, pide elegir). */
export function cargaTieneAcordes(c: unknown): boolean {
  const x = c as { secciones?: { kind: string; segments?: { acorde?: unknown }[]; items?: unknown[] }[][] | null; sinConvertir?: number } | null
  return !!x && (!!x.sinConvertir || !!x.secciones?.some(ls => ls.some(l => (l.kind === 'bars' ? l.items?.some(i => !!i && typeof i === 'object' && 'acorde' in i) : l.segments?.some(s => s.acorde)))))
}
