// El lado del navegador de los adjuntos en teléfono: todo por /api/admin/canciones/adjuntos, nunca directo a la base ni al almacenamiento (salvo la URL firmada a la que se sube el archivo).
import { BYTES_CABECERA, validarArchivo } from './subidaArchivos'
import { subirConXhr, type XhrLike } from './subidaConProgreso'
import type { ArchivoASubir, ResultadoSubida } from './subirAdjunto'
import { MSG } from './textos/mensajes'
import { TEXTOS_ADJUNTOS as T } from './textos/adjuntosServidor'

const RUTA = '/api/admin/canciones/adjuntos'
type Respuesta = { estado: number; j: any; error: string }      // estado 0 = sin conexión
async function pedir(cuerpo: Record<string, unknown>, porDefecto: string): Promise<Respuesta> {
  try {
    const r = await fetch(RUTA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }), j = await r.json().catch(() => null)
    const bien = r.ok && j?.ok === true
    return { estado: bien ? 200 : r.ok ? 500 : r.status, j, error: bien ? '' : r.status === 401 || r.status === 403 ? T.sinPermiso : typeof j?.error === 'string' && r.status !== 503 ? j.error : porDefecto }
  } catch { return { estado: 0, j: null, error: porDefecto } }
}

export async function listarAdjuntos<F>(songId: string): Promise<{ filas: F[]; error: string | null }> {
  try {
    const r = await fetch(`${RUTA}?id=${encodeURIComponent(songId)}`, { cache: 'no-store' }), j = await r.json().catch(() => null)
    return r.ok && Array.isArray(j?.adjuntos) ? { filas: j.adjuntos, error: null } : { filas: [], error: T.errorLista }
  } catch { return { filas: [], error: T.errorLista } }
}
export async function abrirAdjunto(songId: string, id: string): Promise<{ url: string | null; error: string }> { const r = await pedir({ accion: 'abrir', songId, id }, T.errorAbrir); return { url: typeof r.j?.url === 'string' ? r.j.url : null, error: r.error || T.errorAbrir } }
/** null = hecho; si no, el mensaje. */
export const quitarAdjunto = async (songId: string, id: string): Promise<string | null> => (await pedir({ accion: 'quitar', songId, id }, T.errorQuitar)).error || null
export const agregarEnlace = async (songId: string, url: string, nombre: string): Promise<string | null> => (await pedir({ accion: 'enlace', songId, url, nombre }, T.errorEnlace)).error || null

// Un archivo que ya subió pero cuya confirmación no respondió: «Reintentar» confirma ese, sin subirlo otra vez ni duplicarlo.
const subidos = new WeakMap<object, string>()

export async function subirPorServidor(o: {
  archivo: ArchivoASubir; songId: string; senal?: AbortSignal; headers?: Record<string, string>
  onProgreso?: (bytes: number, total: number) => void; onRegistrando?: () => void; crearXhr?: () => XhrLike
}): Promise<ResultadoSubida> {
  const { archivo, songId } = o, v = validarArchivo(archivo, new Uint8Array(await archivo.slice(0, BYTES_CABECERA).arrayBuffer()))
  if (!v.ok) return { ok: false, mensaje: v.mensaje, reintentable: false }
  const cancelado: ResultadoSubida = { ok: false, mensaje: MSG.subidaCancelada, cancelado: true }
  if (o.senal?.aborted) return cancelado
  const confirmar = async (ruta: string): Promise<ResultadoSubida | null> => {      // null = el archivo ya no está: hay que subirlo
    o.onRegistrando?.()
    const r = await pedir({ accion: 'confirmar', songId, ruta, nombre: archivo.name }, T.errorSubir)
    if (r.estado === 200) { subidos.delete(archivo); return { ok: true, kind: v.kind, bucket: v.bucket, ruta } }
    if (r.estado === 410) { subidos.delete(archivo); return null }
    if (r.estado === 400) subidos.delete(archivo)
    return { ok: false, mensaje: r.error, reintentable: r.estado !== 400 }
  }
  const previa = subidos.get(archivo)
  if (previa) { const r = await confirmar(previa); if (r) return r }
  const firma = await pedir({ accion: 'firmar', songId, nombre: archivo.name, tamano: archivo.size }, T.errorSubir)
  if (firma.estado !== 200 || typeof firma.j?.url !== 'string') return { ok: false, mensaje: firma.error || T.errorSubir, reintentable: firma.estado !== 400 && firma.estado !== 413 }
  const ruta = String(firma.j.ruta), descartar = () => { void pedir({ accion: 'descartar', songId, ruta }, '') }
  if (o.senal?.aborted) return cancelado
  const sube = await subirConXhr({ url: firma.j.url, archivo: archivo.slice(0, archivo.size, v.contentType), headers: o.headers, senal: o.senal, onProgreso: o.onProgreso, crearXhr: o.crearXhr })
  if (!sube.ok) { descartar(); return sube.cancelado ? cancelado : { ok: false, mensaje: sube.status === 0 ? T.sinConexion : T.errorSubir } }
  subidos.set(archivo, ruta)
  return (await confirmar(ruta)) ?? { ok: false, mensaje: T.falta }
}
