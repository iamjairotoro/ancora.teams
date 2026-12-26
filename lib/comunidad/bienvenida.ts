// «Queremos conocerte»: qué es válido. Puro (lo usan la pantalla y la ruta). Obligatorios: nombre, apellido y fecha de nacimiento; opcionales: apodo y teléfono.
import { fechaNacimientoValida } from '@/lib/portal/fechaNacimiento'
import { limpiarApodo } from './apodo'

export interface DatosBienvenida { nombre: string; apellido: string; fecha_nacimiento: string; apodo: string | null; telefono: string }
export type CampoBienvenida = 'nombre' | 'apellido' | 'fecha_nacimiento'
export const ERRORES_BIENVENIDA: Record<CampoBienvenida, string> = { nombre: 'Falta tu nombre.', apellido: 'Falta tu apellido.', fecha_nacimiento: 'Falta tu fecha de nacimiento.' }

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** `hoy` = AAAA-MM-DD. Una fecha futura o anterior a 1900 no vale. */
export function validarBienvenida(b: Record<string, unknown>, hoy: string): { ok: true; datos: DatosBienvenida } | { ok: false; campo: CampoBienvenida; error: string } {
  const falla = (campo: CampoBienvenida) => ({ ok: false as const, campo, error: ERRORES_BIENVENIDA[campo] })
  const nombre = texto(b.nombre, 200), apellido = texto(b.apellido, 200), fecha = texto(b.fecha_nacimiento, 10)
  if (!nombre) return falla('nombre')
  if (!apellido) return falla('apellido')
  if (!fechaNacimientoValida(fecha) || fecha > hoy || fecha < '1900-01-01') return falla('fecha_nacimiento')
  return { ok: true, datos: { nombre, apellido, fecha_nacimiento: fecha, apodo: limpiarApodo(b.apodo), telefono: texto(b.telefono, 30) } }
}
