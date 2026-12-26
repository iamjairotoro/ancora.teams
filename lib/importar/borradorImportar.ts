// La importación a medias: se guarda en el teléfono mientras se revisa, para recuperarla si la app se cierra. Mismo sitio y misma regla que el borrador del editor (lib/borradorCancion.ts): es de ESTA persona, se borra al cerrar sesión y nunca va sola al servidor.
import type { DatosNueva } from '@/lib/nuevaCancion'
import type { Documento } from '@/lib/editorAcordes'
import { claveBorrador, MAX_BORRADOR_CARACTERES, type Almacen } from '@/lib/borradorCancion'
import type { CancionLeida, LineaOriginal } from './cancionPdf'
import type { Cruda } from './htmlPegado'
import type { Elegidas } from './pegado'
import type { Visto } from './reemplazar'

/** Lo que se está revisando. `tono`: contra qué tono están medidos los acordes. `revisadas`: las partes aprobadas (por su clave). */
export type Revision = { doc: Documento; tono: string; propia: string[] | null; originales: LineaOriginal[]; revisadas: string[] }
/** `visto`: solo en «Reemplazar letra», lo que la canción tenía al empezar (es lo que la distingue de «Agregar letra»). `datosListos`: los datos que un intento anterior ya guardó.
 *  `origen`: 'texto' = pegada (sin él, de un PDF). `crudas`: las líneas pegadas, solo mientras quede por decir si alguna es letra o acorde. `id`: el de la canción; en una nueva se decide aquí, así un reintento o un doble toque nunca crea dos. `creada`: su fila ya existe. `intento`: lo último que se mandó a guardar, para poder terminar un guardado a medias. */
export type Importacion = { v: 1; id: string; nueva: boolean; creada: boolean; leida: CancionLeida; datos: DatosNueva; usar: string[]; agregadas: string[]; sinRepetir: number[]; revision: Revision | null; intento: string | null; en: number; origen?: 'texto'; crudas?: Cruda[]; elegidas?: Elegidas; visto?: Visto; datosListos?: Record<string, unknown> }

const clave = (usuario: string, lugar: string) => claveBorrador(usuario, `importar:${lugar}`)
export const LUGAR_NUEVA = 'nueva', lugarReemplazo = (id: string): string => `reemplazar:${id}`
export const lugarDe = (x: Pick<Importacion, 'id' | 'nueva' | 'visto'>): string => (x.nueva ? LUGAR_NUEVA : x.visto ? lugarReemplazo(x.id) : x.id)

export function guardarImportacion(a: Almacen | null, usuario: string | null, x: Importacion): boolean {
  if (!a || !usuario) return false
  try { let s = JSON.stringify(x); if (s.length > MAX_BORRADOR_CARACTERES) s = JSON.stringify({ ...x, intento: null }); if (s.length > MAX_BORRADOR_CARACTERES) return false; a.setItem(clave(usuario, lugarDe(x)), s); return true } catch { return false }
}
export function borrarImportacion(a: Almacen | null, usuario: string | null, lugar: string): void { if (a && usuario) try { a.removeItem(clave(usuario, lugar)) } catch { /* sin almacén: nada que borrar */ } }

const lista = (x: unknown): boolean => Array.isArray(x)
/** Lo que no tiene la forma esperada se ignora, nunca se aplica. */
function leer(a: Almacen, usuario: string, lugar: string): Importacion | null {
  try {
    const x = JSON.parse(a.getItem(clave(usuario, lugar)) ?? 'null')
    if (!x || x.v !== 1 || typeof x.id !== 'string' || !x.datos || !x.leida || !lista(x.leida.partes) || !lista(x.leida.sueltas) || !lista(x.usar) || !lista(x.agregadas) || !lista(x.sinRepetir) || !Number.isFinite(x.en) || (x.visto !== undefined && (typeof x.visto?.huella !== 'string' || typeof x.visto.orden !== 'string')) || (x.crudas !== undefined && !lista(x.crudas))) return null
    const r = x.revision; if (r && (!r.doc || typeof r.doc.texto !== 'string' || !lista(r.doc.anclas) || !lista(r.doc.interludios) || typeof r.tono !== 'string' || !lista(r.originales) || !lista(r.revisadas))) return null
    return x as Importacion
  } catch { return null }
}
/** La importación pendiente de una canción que ya existe (`songId`) o de una nueva (null). Una nueva cuya canción ya se creó también se encuentra desde esa canción. */
export function leerImportacion(a: Almacen | null, usuario: string | null, songId: string | null, reemplazar = false): Importacion | null {
  if (!a || !usuario) return null
  if (reemplazar) { const x = songId ? leer(a, usuario, lugarReemplazo(songId)) : null; return x?.visto ? x : null }
  if (!songId) return leer(a, usuario, LUGAR_NUEVA)
  const propia = leer(a, usuario, songId), nueva = leer(a, usuario, LUGAR_NUEVA)
  return propia ?? (nueva?.id === songId && nueva.creada ? nueva : null)
}
