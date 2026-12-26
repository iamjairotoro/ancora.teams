// El lado del navegador de las rutas que crean, publican y ponen la carátula de una canción (teléfono: administrador y líder). Todo por el servidor, nunca directo a la base.
import type { Song } from '@/lib/types'
import { TEXTOS_NUEVA as T } from '@/lib/nuevaCancion'

export type FilaCancion = Record<string, unknown>
const RUTA = '/api/admin/canciones'
type R<X> = ({ ok: true } & X) | { ok: false; error: string; existe?: boolean }

async function mandar(ruta: string, cuerpo: BodyInit, json: boolean, porDefecto: string): Promise<{ j: any; ok: boolean; error: string }> {
  try {
    const r = await fetch(ruta, { method: 'POST', body: cuerpo, ...(json ? { headers: { 'Content-Type': 'application/json' } } : {}) }), j = await r.json().catch(() => null)
    return { j, ok: r.ok, error: r.ok ? '' : r.status < 500 && typeof j?.error === 'string' ? j.error : porDefecto }
  } catch { return { j: null, ok: false, error: porDefecto } }
}
/** `datos` = los campos de datos (payloadDatos). `id` y `reintento`: ver la ruta. */
export async function crearCancion(datos: FilaCancion, o: { id?: string; reintento?: true } = {}): Promise<R<{ cancion: Song }>> {
  const r = await mandar(RUTA, JSON.stringify({ ...o, datos }), true, T.errorCrear)
  return r.ok && r.j?.cancion ? { ok: true, cancion: r.j.cancion as Song } : { ok: false, error: r.error || T.errorCrear, existe: r.j?.campo === 'existe' }
}
export async function publicarCancion(songId: string): Promise<boolean> { const r = await mandar(`${RUTA}/publicar`, JSON.stringify({ songId }), true, T.errorPublicar); return r.ok && r.j?.ok === true }
export async function subirCaratula(f: File): Promise<R<{ url: string }>> {
  if (f.size > 3 * 1024 * 1024) return { ok: false, error: T.caratulaPesada }
  const cuerpo = new FormData(); cuerpo.append('file', f)
  const r = await mandar(`${RUTA}/caratula`, cuerpo, false, T.errorCaratula)
  return r.ok && typeof r.j?.url === 'string' ? { ok: true, url: r.j.url } : { ok: false, error: r.error || T.errorCaratula }
}
