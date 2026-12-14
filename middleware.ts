import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Dispara el refresh del token si está por expirar y reescribe la cookie.
  await supabase.auth.getUser()

  return response
}

export const config = {
  // Sin pasar por Supabase Auth: lo estático de /public (imágenes, íconos, manifest, service worker y el worker de PDF de 1,3 MB). Son archivos iguales para todos y no necesitan renovar la sesión; antes cada uno costaba
  // una llamada a Auth (`getUser`) cuando la persona tenía sesión. Páginas y /api siguen pasando por aquí exactamente igual (prueba: tests/auth/middleware-matcher.test.js).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest\\.json$|sw\\.js$|pdfjs/|.*\\.(?:png|webp|svg|jpg|jpeg|gif|ico)$).*)'],
}
