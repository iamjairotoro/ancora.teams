// El checklist del líder y el admin en teléfono, recordado EN MEMORIA (lib/cache/datosMovil.ts): se muestra lo último visto y se pide lo nuevo por detrás. Una sola petición a la vez por checklist: si la precarga (al abrir el equipo)
// sigue en camino cuando la persona lo abre, la pantalla espera esa misma respuesta en vez de pedir otra.
import { generacionActual, guardarCache, olvidarTodo } from './datosMovil'

export type RespuestaChecklist<V> = { vista: V } | { vista: null; permiso: boolean }
const enCurso = new Map<string, { generacion: number; p: Promise<RespuestaChecklist<unknown>> }>()

export const recursoChecklist = (servicioId: string, herramientaId: string): string => `checklist:${servicioId}:${herramientaId}`

async function traer(servicioId: string, herramientaId: string): Promise<RespuestaChecklist<unknown>> {
  try {
    const r = await fetch(`/api/admin/checklist?servicio=${encodeURIComponent(servicioId)}&herramienta=${encodeURIComponent(herramientaId)}`, { cache: 'no-store' })
    if (r.status === 401 || r.status === 403) { olvidarTodo(); return { vista: null, permiso: true } }
    return r.ok ? { vista: await r.json() } : { vista: null, permiso: false }
  } catch { return { vista: null, permiso: false } }
}

/** Nunca lanza. `clave` null = sin persona u organización: se pide igual, pero no se recuerda. */
export function pedirChecklist<V>(clave: string | null, servicioId: string, herramientaId: string): Promise<RespuestaChecklist<V>> {
  const desde = generacionActual(), previa = clave ? enCurso.get(clave) : undefined
  if (previa && previa.generacion === desde) return previa.p as Promise<RespuestaChecklist<V>>
  const p = traer(servicioId, herramientaId).then(r => { if (r.vista) guardarCache(clave, r.vista, desde); return r })
  if (clave) { const mia = { generacion: desde, p }; enCurso.set(clave, mia); void p.then(() => { if (enCurso.get(clave) === mia) enCurso.delete(clave) }) }
  return p as Promise<RespuestaChecklist<V>>
}
