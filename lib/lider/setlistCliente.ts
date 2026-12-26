// Lo que el teléfono pide a /api/lider/setlist: el líder de Alabanza (todo) y el administrador (solo ordenar). El servidor decide; aquí solo se manda y se traduce la respuesta.
import { ERRORES_SETLIST as E } from '@/lib/textos/setlistLider'

/** `actual`: lo que se veía ya no es lo que hay (otra persona lo cambió, o el servicio pasó): hay que volver a leer. */
export type ResultadoSetlist = { ok: true } | { ok: false; error: string; actual: boolean }

export async function cambiarSetlist(servicio: string, cuerpo: { accion: 'agregar' | 'editar' | 'quitar' | 'ordenar' } & Record<string, unknown>): Promise<ResultadoSetlist> {
  try {
    const r = await fetch('/api/lider/setlist', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ servicio, ...cuerpo }) })
    const d = await r.json().catch(() => null)
    if (r.ok && d?.ok) return { ok: true }
    return { ok: false, error: typeof d?.error === 'string' && d.error ? d.error : E.noSePudoGuardar, actual: !!(d?.conflicto || d?.cerrado) }
  } catch { return { ok: false, error: E.noSePudoGuardar, actual: false } }
}
export const ordenarSetlist = (servicio: string, base: string[], ids: string[]) => cambiarSetlist(servicio, { accion: 'ordenar', base, ids })

/** Los mismos elementos en el orden pedido (los que no estén en `ids` quedan al final, como estaban). */
export function enOrden<T extends { id: string }>(xs: T[], ids: string[]): T[] {
  const lugar = (x: T) => { const k = ids.indexOf(x.id); return k < 0 ? ids.length : k }
  return xs.map((x, i) => ({ x, i })).sort((a, b) => lugar(a.x) - lugar(b.x) || a.i - b.i).map(y => y.x)
}
