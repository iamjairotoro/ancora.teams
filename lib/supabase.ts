import { borrarBorradores, almacenLocal } from './borradorCancion'
import { createBrowserClient } from '@supabase/ssr'

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// Cerrar sesión (desde cualquier pantalla, incluida otra pestaña) borra los borradores de letra guardados en este dispositivo.
if (typeof window !== 'undefined') supabase.auth.onAuthStateChange(evento => { if (evento === 'SIGNED_OUT') borrarBorradores(almacenLocal()) })
