// «Reemplazar letra» (canciones en el teléfono): lo leído de un PDF o de un texto pegado ocupa el lugar de TODA la letra, los acordes y las partes de una canción que ya tenía. Sin pantalla.
// Lo que había queda en respaldo (lo hace el servidor). Título, tono, tempo y lo demás solo cambian si la persona lo eligió. Se guarda contra lo que la persona vio al empezar (`visto`): si alguien cambió la canción mientras tanto, no se pisa sin avisar.
import { aSecciones, partesDeDocumento } from '@/lib/editorAcordes'
import { aEntradasDeLugares } from '@/lib/ordenPartes'
import { cambiosDe } from '@/lib/datosCancionCliente'
import { payloadDatos, type DatosNueva } from '@/lib/nuevaCancion'
import type { CancionLeida } from './cancionPdf'
import { CAMPOS_PDF, type CampoPdf } from './datosPdf'
import type { Importacion, Revision } from './borradorImportar'
import type { Puertas, Resultado } from './guardarImportada'

const RUTA = '/api/admin/canciones/acordes'
/** Lo que la canción tenía al empezar: contra qué se guarda y qué se le dice a la persona que va a reemplazar. */
export type Visto = { huella: string; orden: string; partes: number; lineas: number }

/** La canción que cargó el servidor, como `Visto`. null si la respuesta no sirve. */
export function vistoDe(c: any): Visto | null {
  if (!c || typeof c.huella !== 'string' || typeof c.ordenHuella !== 'string') return null
  const s = Array.isArray(c.actual?.secciones) ? c.actual.secciones.length : 0, letra = typeof c.letra === 'string' ? c.letra : ''
  return { huella: c.huella, orden: c.ordenHuella, partes: s || partesDeDocumento(letra).length, lineas: contarLineas(letra) }
}
const contarLineas = (letra: string): number => { const n = letra.split('\n').filter(l => l.trim()).length - partesDeDocumento(letra).length; return n > 0 ? n : 0 }

/** Todo lo que el archivo dice distinto, también lo que en la canción está vacío: aquí nada se completa solo, se pregunta. */
export const distintosDe = (completa: CampoPdf[], distinto: CampoPdf[]): CampoPdf[] => CAMPOS_PDF.filter(k => completa.indexOf(k) >= 0 || distinto.indexOf(k) >= 0)
/** Los datos de la canción con SOLO lo que se eligió usar. */
export function datosElegidos(actual: DatosNueva, c: CancionLeida, usar: readonly string[]): DatosNueva {
  const out = { ...actual }
  for (const k of CAMPOS_PDF) if (usar.indexOf(k) >= 0 && c.datos[k]?.trim()) out[k] = c.datos[k]!.trim()
  return out
}

export function cuerpoDeReemplazo(x: Importacion, r: Revision, publicar: boolean, v: Visto): Record<string, unknown> {
  return { songId: x.id, tono: r.tono, letra: r.doc.texto, secciones: aSecciones(r.doc), estructura: aEntradasDeLugares(r.doc), reemplazar: true, base: v.huella, baseOrden: v.orden, ...(publicar ? {} : { conservarBorrador: true }) }
}

/** `antes`: los datos de la canción tal como se veían. */
export async function guardarReemplazo(x: Importacion, r: Revision, publicar: boolean, antes: Record<string, unknown>, p: Pick<Puertas, 'pedir' | 'anotar'>): Promise<Resultado> {
  const leer = async () => { const g = await p.pedir(`${RUTA}?id=${encodeURIComponent(x.id)}`); return { status: g.status, visto: g.status === 200 ? vistoDe(g.cuerpo?.cancion) : null, cuerpo: g.cuerpo } }
  const a = await leer(); if (!a.visto) return { ok: false, paso: 'acordes', status: a.status === 200 ? 500 : a.status, cuerpo: a.status === 200 ? null : a.cuerpo }
  const visto = x.visto ?? a.visto
  if (a.visto.huella === visto.huella && a.visto.orden === visto.orden) {
    // Los datos que la persona eligió cambiar. El tono no va aquí: se escribe junto con los acordes nuevos (cambiarlo antes transportaría los que se van). Lo que un intento anterior ya guardó no se repite.
    const ya: Record<string, unknown> = x.datosListos ?? {}, previos = { ...antes, ...ya }, nuevos = payloadDatos(x.datos) as Record<string, unknown>
    const cambios = cambiosDe(previos, Object.fromEntries(Object.entries(nuevos).filter(([k, v]) => k !== 'tono_original' && (v ?? '') !== (previos[k] ?? ''))))
    if (Object.keys(cambios).length) {
      const q = await p.pedir('/api/admin/canciones/datos', { songId: x.id, antes: previos, cambios }); if (q.status !== 200) return { ok: false, paso: 'datos', ...q }
      p.anotar({ datosListos: { ...ya, ...cambios } })
    }
  }      // si no coincide se manda igual: el servidor contesta «ya está» (era un intento nuestro que sí llegó) o 409, y no escribe nada
  const q = await p.pedir(RUTA, cuerpoDeReemplazo(x, r, publicar, visto))
  if (q.status === 200) return { ok: true }
  // Otra persona cambió la canción, o un intento nuestro quedó a medias: se anota cómo está ahora. La persona lo lee y, si vuelve a confirmar, se reemplaza eso.
  if ((q.status === 409 && q.cuerpo?.campo === 'base') || q.cuerpo?.parcial) { const c = await leer(); if (c.visto) p.anotar({ visto: c.visto }) }
  return { ok: false, paso: 'acordes', ...q }
}
