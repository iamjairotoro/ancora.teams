// Validación pura de lo ÚNICO que un líder puede cambiar de una persona ya creada (/api/lider/persona): nombre, apellido y apodo. Solo salen los campos que vinieron; null si alguno no vale.
import { MAX_APODO } from '../comunidad/apodo'

export const MAX_NOMBRE = 60
const RARO = /[\u0000-\u001f\u007f<>]/
const limpio = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim().replace(/ +/g, ' ')
  return Array.from(t).length <= max && !RARO.test(t) ? t : null
}

export function cambiosDeNombre(b: Record<string, unknown>): { nombre?: string; apellido?: string; apodo?: string | null } | null {
  const out: { nombre?: string; apellido?: string; apodo?: string | null } = {}
  if (b.nombre !== undefined) { const t = limpio(b.nombre, MAX_NOMBRE); if (!t) return null; out.nombre = t }
  if (b.apellido !== undefined) { const t = limpio(b.apellido, MAX_NOMBRE); if (t === null) return null; out.apellido = t }
  if (b.apodo !== undefined) { const t = limpio(b.apodo, MAX_APODO); if (t === null) return null; out.apodo = t || null }      // vacío = quitarlo
  return out
}
