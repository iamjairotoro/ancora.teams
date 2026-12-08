// Hoja «Agregar integrante» (teléfono): lo que se puede probar sin pantalla. Filtrar por nombre y correo sin distinguir mayúsculas ni tildes, y las iniciales del círculo.
import { normalizeText } from '@/lib/personFilters'

export interface PersonaElegible { id: string; nombre: string; email: string; yaEsta: boolean }

/** Sin texto devuelve todo en el orden recibido (alfabético); con texto, solo quien lo contiene en el nombre o en el correo. */
export function filtrarPersonas(personas: readonly PersonaElegible[], consulta: string): PersonaElegible[] {
  const q = normalizeText(consulta)
  return q ? personas.filter(p => normalizeText(p.nombre).includes(q) || normalizeText(p.email).includes(q)) : [...personas]
}

/** Hasta dos iniciales en mayúscula; «?» si no hay nombre. */
export const iniciales = (nombre: string): string => nombre.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0).toUpperCase()).join('') || '?'
