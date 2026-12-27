// ¿Está corrido el SQL 071 (members.apodo y members.bienvenida_at)? Las columnas nuevas NUNCA se agregan a las consultas que ya existen: se leen aparte, aquí, así la app funciona igual sin el SQL.
// Solo «la columna no existe» cuenta como «no está» (y se vuelve a preguntar al minuto: correr el SQL activa lo nuevo sin volver a desplegar). Cualquier otro fallo también oculta lo nuevo, pero no se recuerda.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { limpiarApodo } from './apodo'

const COLUMNA_FALTA = ['42703', 'PGRST204']
const RECORDAR_MS = 60_000
let visto: { hay: boolean; hasta: number } | null = null

export const olvidarDisponibilidad = () => { visto = null }

export async function hayPerfilDeComunidad(admin: SupabaseClient, organizationId: string, ahora: number = Date.now()): Promise<boolean> {
  if (visto && ahora < visto.hasta) return visto.hay
  const { error } = await admin.from('members').select('apodo, bienvenida_at').eq('organization_id', organizationId).limit(1)
  if (error && !COLUMNA_FALTA.includes(error.code)) return false
  visto = { hay: !error, hasta: ahora + RECORDAR_MS }
  return visto.hay
}

/** id → apodo de las personas de la organización que tienen uno. Vacío sin el SQL o si algo falla: nunca rompe la pantalla que lo pide. */
export async function apodosDe(admin: SupabaseClient, organizationId: string | null | undefined): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  try {
    if (!organizationId || !(await hayPerfilDeComunidad(admin, organizationId))) return out
    const { data, error } = await admin.from('members').select('id, apodo').eq('organization_id', organizationId).not('apodo', 'is', null)
    if (error) return out
    for (const m of (data || []) as { id: string; apodo: string | null }[]) { const a = limpiarApodo(m.apodo); if (a) out.set(m.id, a) }
  } catch {}
  return out
}

// ¿Está corrido el SQL 072 (saludos)? Misma regla: solo «la tabla no existe» cuenta como que falta; se vuelve a preguntar cada minuto.
let saludos: { si: boolean; hasta: number } | null = null
export function olvidarSaludos() { saludos = null }
export async function haySaludos(admin: SupabaseClient, ahora = Date.now()): Promise<boolean> {
  if (saludos && saludos.hasta > ahora) return saludos.si
  const { error } = await admin.from('cumple_saludos').select('id').limit(1)
  if (error && !['42P01', 'PGRST205'].includes((error as { code?: string }).code || '')) return false
  saludos = { si: !error, hasta: ahora + 60_000 }
  return !error
}
