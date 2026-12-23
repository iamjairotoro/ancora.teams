// Borrador automático del editor de letra en teléfono. iOS puede matar la página en segundo plano y todo lo escrito vive en memoria hasta pulsar Guardar: mientras se edita, se guarda un borrador
// POR CANCIÓN en localStorage (contenido editado, hora y la «huella» del servidor sobre la que se editó). Todo con try/catch: sin localStorage (modo privado, cuota llena) el editor funciona igual.
// Regla de oro: un borrador NUNCA se escribe en el servidor por sí solo; solo se ofrece, y la persona decide. Lógica pura aquí; la pantalla (components/canciones/EditorCancionMovil.tsx) solo la usa.
import { tonoVisto } from './tonos'
import { mismoContenido, type Documento } from './editorAcordes'

export type Borrador = { v: 1; songId: string; doc: Documento; tono: string; propia: string[] | null; en: number; base: string | null; o?: 1 }
// `o`: el editor que lo hizo ya sabía del orden de las partes (etapa 6). Sin él, el documento no dice nada del orden y se le pone el de la canción.
export type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & Partial<Pick<Storage, 'key' | 'length'>>
export const RETRASO_BORRADOR_MS = 600
export const MAX_BORRADOR_CARACTERES = 400_000          // por encima de esto no se guarda (la cuota de localStorage es chica y un fallo no debe romper nada)

// La clave lleva el id de la PERSONA (auth user id): en un teléfono compartido, otra cuenta nunca ve ni recibe el borrador de la anterior. Sin usuario no hay borrador.
export const PREFIJO_BORRADORES = 'ancora-borrador-cancion:'
export const claveBorrador = (usuario: string, songId: string) => `${PREFIJO_BORRADORES}${usuario}:${songId}`

/** El almacén del navegador, o null si no hay o no se puede ni tocar (algunos navegadores lanzan solo al leer `localStorage`). */
export function almacenLocal(): Almacen | null { try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null } catch { return null } }

const esDoc = (d: any): d is Documento => !!d && typeof d.texto === 'string' && Array.isArray(d.anclas) && Array.isArray(d.interludios)

export function guardarBorrador(almacen: Almacen | null, usuario: string | null, b: Borrador): boolean {
  if (!almacen || !usuario) return false
  try { const s = JSON.stringify({ v: 1, songId: b.songId, doc: b.doc, tono: b.tono, propia: b.propia, en: b.en, base: b.base, o: 1 });      // lista cerrada: solo contenido, tono, hora y huella (más versión, canción y estructura propia); nada más llega al disco
       if (s.length > MAX_BORRADOR_CARACTERES) return false; almacen.setItem(claveBorrador(usuario, b.songId), s); return true } catch { return false }
}

export function leerBorrador(almacen: Almacen | null, usuario: string | null, songId: string): Borrador | null {
  if (!almacen || !usuario) return null
  try {
    const crudo = almacen.getItem(claveBorrador(usuario, songId)); if (!crudo) return null
    const b = JSON.parse(crudo)
    if (!b || b.v !== 1 || b.songId !== songId || !esDoc(b.doc) || typeof b.tono !== 'string' || !Number.isFinite(b.en) || !(b.base === null || typeof b.base === 'string')) return null      // lo que no tiene la forma esperada se ignora, nunca se aplica
    return { v: 1, songId, doc: b.doc, tono: tonoVisto(b.tono), propia: Array.isArray(b.propia) ? b.propia : null, en: b.en, base: b.base, ...(b.o === 1 ? { o: 1 as const } : {}) }
  } catch { return null }
}

export function borrarBorrador(almacen: Almacen | null, usuario: string | null, songId: string): void { if (!almacen || !usuario) return; try { almacen.removeItem(claveBorrador(usuario, songId)) } catch { /* sin almacén: nada que borrar */ } }

/** Borra TODOS los borradores de letra (al cerrar sesión), o todos menos los de `conservarDe` (al cambiar de usuario: lo de otra cuenta, y lo anterior a que la clave llevara usuario, se va). */
export function borrarBorradores(almacen: Almacen | null, conservarDe: string | null = null): void {
  if (!almacen || typeof almacen.key !== 'function' || typeof almacen.length !== 'number') return
  try {
    const propios = conservarDe ? `${PREFIJO_BORRADORES}${conservarDe}:` : null, claves: string[] = []
    for (let i = 0; i < almacen.length; i++) { const k = almacen.key(i); if (k && k.startsWith(PREFIJO_BORRADORES) && !(propios && k.startsWith(propios))) claves.push(k) }
    for (const k of claves) almacen.removeItem(k)
  } catch { /* sin almacén: nada que borrar */ }
}

export type Contenido = { doc: Documento; tono: string; propia: string[] | null }
/** ¿Lo que hay en el editor es distinto de lo que se abrió? Compara el CONTENIDO (letra, acordes, compases, tono y estructura): escribir algo y dejarlo como estaba no es un cambio, y sin cambios Guardar no envía nada. */
export const hayCambios = (antes: Contenido, ahora: Contenido): boolean =>
  antes.tono !== ahora.tono || JSON.stringify(antes.propia) !== JSON.stringify(ahora.propia) || !mismoContenido(antes.doc, ahora.doc)

export type Servidor = { doc: Documento; tono: string; huella: string | null }
/**
 * Qué hacer con el borrador al abrir la canción:
 *  - 'ninguno': no hay, o es igual a lo guardado (no aporta nada: se borra).
 *  - 'restaurar': hay cambios sin publicar y la canción NO cambió en el servidor desde que se hizo el borrador (misma huella).
 *  - 'conflicto': la canción cambió en el servidor desde entonces: no se pisa en silencio, la persona elige.
 */
export function decidirBorrador(b: Borrador | null, s: Servidor): 'ninguno' | 'restaurar' | 'conflicto' {
  if (!b) return 'ninguno'
  if (tonoVisto(b.tono) === tonoVisto(s.tono) && mismoContenido(b.doc, s.doc)) return 'ninguno'
  return b.base === s.huella ? 'restaurar' : 'conflicto'
}
