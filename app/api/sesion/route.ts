// GET /api/sesion — los hechos de la sesión de Google para la puerta de /home y /admin (lib/AuthGateContext.tsx): correo, id, persona y roles. Reemplaza las cuatro consultas que hacía el navegador.
// La identidad sale SOLO de la sesión verificada contra Supabase Auth (getUser); las consultas van con la sesión de la persona, NO con la llave de servicio, así que ve exactamente lo que ya veía.
// Solo devuelve datos de quien pregunta (nunca de otra persona), y nada que la puerta no use. Sin sesión: 401.
import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase-server'
import { resolverSesion } from '@/lib/sesion/resolverSesion'
import { conTiempos, crearTiempos, medir } from '@/lib/lider/timing'
import { MSG } from '@/lib/textos/mensajes'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function GET() {
  const t = crearTiempos()
  const db = createServerSupabase()
  const { data: { user } } = await medir(t, 'sesion', db.auth.getUser())
  if (!user?.email || !user.id) return NextResponse.json({ error: MSG.noAutorizado }, { status: 401, headers: NO_STORE })
  try {
    const r = await medir(t, 'lectura', resolverSesion(db, user.email))
    return conTiempos(NextResponse.json({ email: user.email, userId: user.id, ...r }, { headers: NO_STORE }), t)
  } catch {
    return NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503, headers: NO_STORE })
  }
}
