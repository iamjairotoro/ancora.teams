// Guardar una canción importada. Sin pantalla: recibe `pedir` (fetch) y las dos escrituras de la canción (por el servidor: lib/bibliotecaCliente.ts), y va anotando en la importación lo que ya quedó hecho, para poder reintentar sin duplicar.
// Orden: 1) la canción (nueva: se inserta como borrador con el id ya decidido; existente: solo sus datos que cambian) → 2) la letra y los acordes, con `importar: true` (el servidor rechaza si ya tiene letra o partes).
import { aSecciones, partesDeDocumento } from '@/lib/editorAcordes'
import { estructuraParaGuardar, estructuraPorDefecto, normalizar } from '@/lib/estructuraCancion'
import { cambiosDe } from '@/lib/datosCancionCliente'
import { payloadDatos } from '@/lib/nuevaCancion'
import type { Importacion, Revision } from './borradorImportar'

type Fila = Record<string, unknown>
type Respuesta = { status: number; cuerpo: any }
export type Puertas = {
  /** Una petición a la app. Sin conexión: { status: 0 }. */
  pedir: (ruta: string, cuerpo?: unknown) => Promise<Respuesta>
  /** Crea la canción nueva como borrador. 'existe' = ese id ya está (un intento anterior llegó y su respuesta se perdió). */
  insertar: (id: string, datos: Fila) => Promise<'ok' | 'existe' | 'error'>
  actualizar: (id: string, fila: Fila) => Promise<boolean>
  /** Se llama en cuanto algo queda hecho o por hacer: la pantalla lo guarda en el teléfono. */
  anotar: (cambio: Partial<Importacion>) => void
}
export type Resultado = { ok: true } | { ok: false; paso: 'crear' } | ({ ok: false; paso: 'datos' | 'acordes' } & Respuesta)

const RUTA = '/api/admin/canciones/acordes'
export function cuerpoDe(x: Importacion, r: Revision, publicar: boolean): Fila {
  const nombres = partesDeDocumento(r.doc.texto).map(p => p.nombre), entradas = estructuraParaGuardar(r.propia ? normalizar(r.propia, nombres) : estructuraPorDefecto(nombres), nombres)
  return { songId: x.id, tono: r.tono, letra: r.doc.texto, secciones: aSecciones(r.doc), importar: true, ...(publicar ? {} : { conservarBorrador: true }), ...(entradas ? { estructura: entradas } : {}) }
}

/** `antes`: los datos de la canción existente tal como se veían (todas las columnas). */
export async function guardarImportada(x: Importacion, r: Revision, publicar: boolean, antes: Fila | null, p: Puertas): Promise<Resultado> {
  if (x.nueva) {
    let existe = x.creada
    if (!existe) { const q = await p.insertar(x.id, payloadDatos(x.datos)); if (q === 'error') return { ok: false, paso: 'crear' }; p.anotar({ creada: true }); existe = q === 'existe' }
    if (existe && !(await p.actualizar(x.id, payloadDatos(x.datos)))) return { ok: false, paso: 'crear' }      // ya estaba creada: los datos pudieron cambiar desde entonces
  } else if (antes) {
    const nuevos = payloadDatos(x.datos), cambios = cambiosDe(antes, Object.fromEntries(Object.entries(nuevos).filter(([k, v]) => (v ?? '') !== (antes[k] ?? ''))))
    if (Object.keys(cambios).length) { const q = await p.pedir('/api/admin/canciones/datos', { songId: x.id, antes, cambios }); if (q.status !== 200) return { ok: false, paso: 'datos', ...q } }
  }
  const mandar = async (cuerpo: Fila): Promise<Respuesta> => {
    const g = await p.pedir(`${RUTA}?id=${encodeURIComponent(x.id)}`); if (g.status !== 200 || !g.cuerpo?.cancion) return g.status === 200 ? { status: 500, cuerpo: null } : g
    return p.pedir(RUTA, { ...cuerpo, base: g.cuerpo.cancion.huella })
  }
  const cuerpo = cuerpoDe(x, r, publicar), previo = x.intento; let q: Respuesta
  if (previo && previo !== JSON.stringify(cuerpo)) {
    // un intento anterior pudo quedar a medias y después se siguió editando: primero se termina ESE (el servidor lo reconoce como suyo) y luego se guarda lo de ahora, ya como una edición normal
    let viejo: Fila | null = null; try { viejo = JSON.parse(previo) } catch { viejo = null }
    q = await mandar(cuerpo)
    if (q.status === 409 && q.cuerpo?.campo === 'importar' && viejo) {
      const t = await mandar({ ...viejo, ...(x.nueva ? { conservarBorrador: true } : {}) }); if (t.status !== 200) return { ok: false, paso: 'acordes', ...t }
      const { importar: _i, ...normal } = cuerpo; void _i; q = await mandar({ ...normal, confirmarArreglo: true })
    }
  } else { p.anotar({ intento: JSON.stringify(cuerpo) }); q = await mandar(cuerpo) }
  if (q.status === 200) return { ok: true }
  return { ok: false, paso: 'acordes', ...q }
}
