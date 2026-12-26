import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase-server'
import { destinoDeEntrada } from '@/lib/sesion/destinoDeEntrada'

const NEXT_COOKIE = 'ancora-next'
// Marca de «acabo de entrar»: la lee y la borra la apertura del teléfono (lib/apertura/guion.ts) en la primera pantalla después de Google.
const ENTRO_COOKIE = 'anc-entro'

// Primer segmento permitido para "next" — no alcanza con que sea una ruta
// relativa: tiene que ser una de las secciones reales de la app. Así un
// "next" corrupto o con otro origen nunca manda a una ruta arbitraria del
// propio sitio, solo a las tres de siempre.
const ALLOWED_NEXT_PREFIXES = ['/home', '/admin', '/portal']

// "next" viaja en una cookie de un solo uso (ver app/login/page.tsx), no en
// el redirectTo de OAuth — las Redirect URLs de Supabase se validan por URL
// exacta/wildcard, y si la de producción no tiene comodín, un redirectTo
// con query string se descarta en silencio. Se valida acá para que nunca
// sea una URL externa (open redirect):
//   - tiene que empezar con un único "/" (no "//", eso es protocol-relative)
//   - no puede contener "\" ni "://" en ningún punto de la cadena
//   - su primer segmento de ruta tiene que estar en ALLOWED_NEXT_PREFIXES
function safeNext(next: string | null): string | null {
  if (!next) return null
  if (!next.startsWith('/')) return null
  if (next.startsWith('//')) return null
  if (next.includes('\\')) return null
  if (next.includes('://')) return null
  const pathOnly = next.split(/[?#]/)[0]
  const firstSegment = '/' + (pathOnly.split('/').filter(Boolean)[0] || '')
  if (!ALLOWED_NEXT_PREFIXES.includes(firstSegment)) return null
  return next
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')
  const rawNext = req.cookies.get(NEXT_COOKIE)?.value
  const next = safeNext(rawNext ? decodeURIComponent(rawNext) : null)
  const supabase = createServerSupabase()

  // La cookie es de un solo uso: se borra acá se la use o no, para que un
  // valor viejo (ej. una pestaña que quedó a mitad del login) nunca influya
  // en un login posterior.
  function redirect(path: string) {
    const res = NextResponse.redirect(new URL(path, req.url))
    res.cookies.delete(NEXT_COOKIE)
    return res
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) return redirect('/login')
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) return redirect('/login')

  const email = user.email

  function entrar(path: string) {
    const res = redirect(path)
    res.cookies.set(ENTRO_COOKIE, '1', { path: '/', maxAge: 60, sameSite: 'lax' })
    return res
  }

  // Un enlace directo (ej. /admin?tab=canciones) manda su propio destino,
  // sin importar el rol — la pantalla de destino vuelve a chequear el
  // permiso por su cuenta (AuthGateContext), esto solo decide A DÓNDE.
  if (next) return entrar(next)

  return entrar(await destinoDeEntrada(supabase, email))
}
