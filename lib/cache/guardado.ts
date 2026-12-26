// Lo último visto, guardado en el teléfono para pintarlo al instante al volver a abrir (la pantalla pide igual lo nuevo, y mientras tanto lo guardado es SOLO para mirar: components/SoloLectura.tsx).
// Reglas: solo lo de lib/cache/listaBlanca.ts; separado por cuenta y organización; vence a los 7 días; lleva número de versión (si cambia el formato, se descarta); se borra al cerrar sesión, al cambiar de cuenta u
// organización, cuando el servidor responde 401 o 403 y apenas se guarda o borra algo (quedaría viejo). Solo teléfono (≤ 768 px): en escritorio no se lee ni se escribe nada.
import { DEFAULT_ORGANIZATION_ID } from '../constants'
import { FORMAS, recortar, type Recurso } from './listaBlanca'

export const VERSION_GUARDADO = 2      // 2: el cumpleaños va sin año
export const VENCE_MS = 7 * 24 * 3600 * 1000
export const PREFIJO = 'anc-visto:'

type Sobre = { v: number; t: number; u: string; o: string; d: unknown }

// La primera vez que se toca el almacén en cada apertura se borra TODO lo de otra versión, también lo que ninguna pantalla vuelva a leer.
let limpio: Storage | null = null
function descartarViejos(a: Storage): void {
  if (limpio === a) return
  limpio = a
  try {
    for (let i = a.length - 1; i >= 0; i--) {
      const k = a.key(i)
      if (!k || !k.startsWith(PREFIJO)) continue
      let v: unknown
      try { v = (JSON.parse(a.getItem(k) || '') as Sobre).v } catch {}
      if (v !== VERSION_GUARDADO) a.removeItem(k)
    }
  } catch {}
}
const almacen = (): Storage | null => { try { if (typeof window === 'undefined') return null; const a = window.localStorage; descartarViejos(a); return a } catch { return null } }
export const esTelefonoParaGuardar = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 768px)').matches

let dueno: string | null = null
/** La puerta de sesión dice de quién es la pantalla: los ganchos de datos guardan y leen sin tener que conocerla. */
export function fijarDueno(usuario: string | null): void { dueno = usuario }
export const duenoActual = (): string | null => dueno

export function guardar(recurso: Recurso, quien: string | null | undefined, datos: unknown, ahora = Date.now()): void {
  const a = almacen(), usuario = quien ?? dueno
  if (!a || !usuario || !esTelefonoParaGuardar()) return
  const sobre: Sobre = { v: VERSION_GUARDADO, t: ahora, u: usuario, o: DEFAULT_ORGANIZATION_ID, d: recortar(datos, FORMAS[recurso]) }
  try { a.setItem(PREFIJO + recurso, JSON.stringify(sobre)) } catch { /* sin espacio: simplemente no se recuerda */ }
}

/** Lo guardado de ESA cuenta, o null. Lo vencido, de otra versión, de otra cuenta u organización, o ilegible, se borra. */
export function leer<T>(recurso: Recurso, quien?: string | null, ahora = Date.now()): T | null {
  const a = almacen(), usuario = quien ?? dueno
  if (!a || !usuario || !esTelefonoParaGuardar()) return null
  try {
    const texto = a.getItem(PREFIJO + recurso)
    if (!texto) return null
    const s = JSON.parse(texto) as Sobre
    if (s.u !== usuario || s.o !== DEFAULT_ORGANIZATION_ID) { borrarGuardado(); return null }
    if (s.v !== VERSION_GUARDADO || !(ahora - s.t >= 0 && ahora - s.t <= VENCE_MS)) { a.removeItem(PREFIJO + recurso); return null }
    return s.d as T
  } catch { try { a.removeItem(PREFIJO + recurso) } catch {} return null }
}

export function borrarGuardado(): void {
  const a = almacen()
  if (!a) return
  try { for (let i = a.length - 1; i >= 0; i--) { const k = a.key(i); if (k && k.startsWith(PREFIJO)) a.removeItem(k) } } catch {}
}
