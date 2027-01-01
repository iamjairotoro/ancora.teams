// Navegador: junta los cambios de nómina de un servicio y pide UN aviso cuando el líder o el admin deja de ajustar (20 s sin cambios) o sale de la app. El servidor decide a quién le corresponde
// (/api/posicion-aviso: solo quien ya confirmó y quedó con otra posición en el mismo equipo); aquí solo se dice a quiénes tocó el cambio.
export const ESPERA_AVISO_MS = 20000

const pendientes = new Map<string, { personas: Set<string>; reloj: ReturnType<typeof setTimeout> }>()
let escuchando = false

function enviarAviso(servicioId: string) {
  const p = pendientes.get(servicioId); if (!p) return
  clearTimeout(p.reloj); pendientes.delete(servicioId)
  void fetch('/api/posicion-aviso', { method: 'POST', keepalive: true, cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ servicio: servicioId, personas: Array.from(p.personas) }) }).catch(() => {})
}
const enviarTodo = () => { for (const id of Array.from(pendientes.keys())) enviarAviso(id) }

/** Se llama DESPUÉS de guardar bien: la persona que estaba en el cupo y la que quedó. */
export function anotarCambioDePosicion(servicioId: string, personas: (string | null | undefined)[]) {
  const ids = personas.filter((x): x is string => !!x); if (!ids.length) return
  if (!escuchando) {
    escuchando = true
    window.addEventListener('pagehide', enviarTodo)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') enviarTodo() })
  }
  const previo = pendientes.get(servicioId), juntas = previo?.personas ?? new Set<string>()
  if (previo) clearTimeout(previo.reloj)
  ids.forEach(x => juntas.add(x))
  pendientes.set(servicioId, { personas: juntas, reloj: setTimeout(() => enviarAviso(servicioId), ESPERA_AVISO_MS) })
}
