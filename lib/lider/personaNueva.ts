// Validación pura de los datos de una persona NUEVA que crea un líder (/api/lider/equipo, acción «crear»). Solo lo mínimo: nombre, apellido, correo y teléfono (nada de fecha de nacimiento, dirección ni otros datos personales).
// Devuelve los datos limpios, o null si algo no vale. El correo sale en minúsculas y sin espacios (igual que findMemberByEmail).
export const MAX_INTEGRANTES = 100
export const MAX_CREADAS_POR_DIA = 20      // personas nuevas que un mismo líder puede crear en 24 horas (se cuenta con members.created_by_member_id y created_at)
const CORREO = /^[^\s@<>()\[\]\\,;:"]+@[^\s@<>()\[\]\\,;:"]+\.[^\s@<>()\[\]\\,;:"]{2,}$/
const sinControl = (t: string) => !/[\u0000-\u001f\u007f]/.test(t)
const texto = (v: unknown, max: number, obligatorio: boolean): string | null | undefined => {
  if (v === undefined || v === null || v === '') return obligatorio ? undefined : null
  if (typeof v !== 'string') return undefined
  const t = v.trim().replace(/\s+/g, ' ')
  if (!t) return obligatorio ? undefined : null
  return t.length <= max && sinControl(t) ? t : undefined
}
export function datosDePersonaNueva(b: Record<string, unknown>): { nombre: string; apellido: string; email: string; telefono: string | null } | null {
  const nombre = texto(b.nombre, 60, true), apellido = texto(b.apellido, 60, false), telefono = texto(b.telefono, 30, false)
  const correo = typeof b.email === 'string' ? b.email.replace(/\s+/g, '').toLowerCase() : ''
  if (!nombre || apellido === undefined || telefono === undefined || correo.length > 120 || !CORREO.test(correo) || /[<>]/.test(nombre) ) return null
  return { nombre, apellido: apellido ?? '', email: correo, telefono }
}
