// Borrador automático del editor de letra en teléfono. iOS puede matar la página en segundo plano y todo lo escrito vive en memoria hasta pulsar Guardar: mientras se edita, se guarda un borrador
// POR CANCIÓN en localStorage (contenido editado, hora y la «huella» del servidor sobre la que se editó). Todo con try/catch: sin localStorage (modo privado, cuota llena) el editor funciona igual.
// Regla de oro: un borrador NUNCA se escribe en el servidor por sí solo; solo se ofrece, y la persona decide. Lógica pura aquí; la pantalla (components/canciones/EditorCancionMovil.tsx) solo la usa.
import type { Documento } from './editorAcordes'

export type Borrador = { v: 1; songId: string; doc: Documento; tono: string; propia: string[] | null; en: number; base: string | null }
export type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export const RETRASO_BORRADOR_MS = 600
export const MAX_BORRADOR_CARACTERES = 400_000          // por encima de esto no se guarda (la cuota de localStorage es chica y un fallo no debe romper nada)

export const claveBorrador = (songId: string) => `ancora-borrador-cancion:${songId}`

/** El almacén del navegador, o null si no hay o no se puede ni tocar (algunos navegadores lanzan solo al leer `localStorage`). */
export function almacenLocal(): Almacen | null { try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null } catch { return null } }

const esDoc = (d: any): d is Documento => !!d && typeof d.texto === 'string' && Array.isArray(d.anclas) && Array.isArray(d.interludios)

export function guardarBorrador(almacen: Almacen | null, b: Borrador): boolean {
  if (!almacen) return false
  try { const s = JSON.stringify(b); if (s.length > MAX_BORRADOR_CARACTERES) return false; almacen.setItem(claveBorrador(b.songId), s); return true } catch { return false }
}

export function leerBorrador(almacen: Almacen | null, songId: string): Borrador | null {
  if (!almacen) return null
  try {
    const crudo = almacen.getItem(claveBorrador(songId)); if (!crudo) return null
    const b = JSON.parse(crudo)
    if (!b || b.v !== 1 || b.songId !== songId || !esDoc(b.doc) || typeof b.tono !== 'string' || !Number.isFinite(b.en) || !(b.base === null || typeof b.base === 'string')) return null      // lo que no tiene la forma esperada se ignora, nunca se aplica
    return { v: 1, songId, doc: b.doc, tono: b.tono, propia: Array.isArray(b.propia) ? b.propia : null, en: b.en, base: b.base }
  } catch { return null }
}

export function borrarBorrador(almacen: Almacen | null, songId: string): void { if (!almacen) return; try { almacen.removeItem(claveBorrador(songId)) } catch { /* sin almacén: nada que borrar */ } }

export type Servidor = { doc: Documento; tono: string; huella: string | null }
/**
 * Qué hacer con el borrador al abrir la canción:
 *  - 'ninguno': no hay, o es igual a lo guardado (no aporta nada: se borra).
 *  - 'restaurar': hay cambios sin publicar y la canción NO cambió en el servidor desde que se hizo el borrador (misma huella).
 *  - 'conflicto': la canción cambió en el servidor desde entonces: no se pisa en silencio, la persona elige.
 */
export function decidirBorrador(b: Borrador | null, s: Servidor): 'ninguno' | 'restaurar' | 'conflicto' {
  if (!b) return 'ninguno'
  if (b.tono === s.tono && JSON.stringify(b.doc) === JSON.stringify(s.doc)) return 'ninguno'
  return b.base === s.huella ? 'restaurar' : 'conflicto'
}
