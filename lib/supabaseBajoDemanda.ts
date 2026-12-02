'use client'
// El cliente de Supabase del navegador se carga BAJO DEMANDA en el portal del músico (diagnóstico de rendimiento, B1): son ≈ 230 KB sin comprimir (≈ 69 KB gzip) que el portal solo necesita para
// «Cerrar sesión» (Perfil) y «Continuar con Google» (PortalLogin); el resto del portal habla con /api. Importarlo de forma estática lo metía en el primer arranque de todo músico.
//   · `cargarSupabase()` devuelve el cliente (una sola carga; si falla —sin conexión— se puede volver a intentar).
//   · `precargarSupabase()` empieza a bajarlo sin esperar y sin avisar de errores: se llama al enfocar o tocar el botón y en reposo, para que el primer toque no tenga demora.
//   · `precargarEnReposo()` lo baja cuando el navegador está libre (requestIdleCallback, con respaldo de setTimeout); devuelve cómo cancelarlo.
// El resto de la app (admin, home, /login) sigue importando `@/lib/supabase` directo: allí sí hace falta desde el principio. En `app/portal/**` NO se importa de forma estática (lo vigila tests/portal/supabase-bajo-demanda.test.js).
import type { SupabaseClient } from '@supabase/supabase-js'

let carga: Promise<SupabaseClient> | null = null

export function cargarSupabase(): Promise<SupabaseClient> {
  if (!carga) carga = import('@/lib/supabase').then(m => m.supabase as SupabaseClient).catch(e => { carga = null; throw e })
  return carga
}

export function precargarSupabase(): void { cargarSupabase().catch(() => {}) }

export function precargarEnReposo(): () => void {
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
  if (w.requestIdleCallback) { const id = w.requestIdleCallback(precargarSupabase, { timeout: 4000 }); return () => w.cancelIdleCallback?.(id) }
  const t = setTimeout(precargarSupabase, 1500)
  return () => clearTimeout(t)
}
