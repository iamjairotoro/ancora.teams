// Las preferencias de la persona (tema, letra, acordes) se piden UNA vez por apertura de la app y se comparten entre pantallas: antes cada una las volvía a pedir al montarse. Un cambio se aplica al momento a lo
// recordado y se guarda en el servidor como siempre. Vive solo en memoria (se pierde al recargar, que es lo que pasa al cerrar sesión); por cuenta o por el enlace de invitación. Una lectura fallida no se recuerda.
import { portalFetch } from './portalFetch'
import { duenoActual } from '../cache/guardado'

type Preferencias = Record<string, any>
const recordadas = new Map<string, Promise<Preferencias | null>>()
const clave = (token: string | null) => token ?? `sesion:${duenoActual() ?? ''}`

export function olvidarPreferencias(): void { recordadas.clear() }

export function leerPreferencias(token: string | null): Promise<Preferencias | null> {
  const k = clave(token)
  let p = recordadas.get(k)
  if (!p) {
    p = portalFetch(token, '/api/portal/preferencias').then(r => (r.ok ? r.json() : null)).catch(() => null)
    recordadas.set(k, p)
    void p.then(d => { if (!d && recordadas.get(k) === p) recordadas.delete(k) })
  }
  return p
}

export function cambiarPreferencias(token: string | null, cambio: Preferencias): Promise<Response> {
  const k = clave(token), antes = recordadas.get(k)
  if (antes) recordadas.set(k, antes.then(d => {
    if (!d) return d
    const nuevo = { ...d }
    for (const [campo, v] of Object.entries(cambio)) nuevo[campo] = v && typeof v === 'object' ? { ...(d[campo] || {}), ...v } : v
    return nuevo
  }))
  return portalFetch(token, '/api/portal/preferencias', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cambio) })
    .then(r => { if (!r.ok) recordadas.delete(k); return r }, e => { recordadas.delete(k); throw e })      // si no se guardó, la próxima lectura vuelve a preguntar
}
