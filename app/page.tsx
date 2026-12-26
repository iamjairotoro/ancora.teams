// «/» (lo que abre la app instalada): con sesión se entra DIRECTO a la pantalla de cada quien, decidida aquí en el servidor; sin sesión, a /login. Antes pasaba por el navegador y por /auth/callback,
// que ahora solo se usa al iniciar sesión. La identidad sale de la sesión verificada contra Supabase Auth (getUser) y el destino de lib/sesion/destinoDeEntrada.ts; la pantalla de destino vuelve a
// comprobar el permiso. Sin nada que dibujar: esta página siempre redirige.
import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase-server'
import { destinoDeEntrada } from '@/lib/sesion/destinoDeEntrada'

export const dynamic = 'force-dynamic'

export default async function Entrada() {
  const db = createServerSupabase()
  const { data: { user } } = await db.auth.getUser()
  redirect(user?.email ? await destinoDeEntrada(db, user.email) : '/login')
}
