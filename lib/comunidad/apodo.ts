// El apodo («¿Cómo te dicen?»). Puro, sin datos ni servidor: lo usan el navegador y las rutas. Sin apodo, el nombre.
export const MAX_APODO = 30

/** Espacios juntados, recortado a 30 caracteres; vacío o que no sea texto → null. */
export function limpiarApodo(v: unknown): string | null {
  if (typeof v !== 'string') return null
  return Array.from(v.replace(/\s+/g, ' ').trim()).slice(0, MAX_APODO).join('').trim() || null
}

/** Para saludar, cumpleaños y chat. */
export const comoLeDicen = (m?: { apodo?: string | null; nombre?: string | null } | null): string => limpiarApodo(m?.apodo) || m?.nombre || ''

/** Para las listas: el nombre completo y el apodo al lado. */
export function nombreConApodo(nombreCompleto: string, apodo?: string | null): string {
  const a = limpiarApodo(apodo)
  return a ? `${nombreCompleto} (${a})` : nombreCompleto
}

/** Para las rutas que solo LEEN (listas del líder, moderación): el apodo va pegado al apellido (o al nombre si no hay apellido, así las iniciales no cambian). Nunca usar sobre datos que se puedan volver a guardar. */
export function conApodoAlLado<T extends { nombre?: string | null; apellido?: string | null }>(p: T, apodo?: string | null): T {
  if (!limpiarApodo(apodo)) return p
  return p.apellido ? { ...p, apellido: nombreConApodo(p.apellido, apodo) } : { ...p, nombre: nombreConApodo(p.nombre || '', apodo) }
}
