// GET /api/lider/inicio — todo lo que /home necesita para pintarse, en UNA llamada (antes ~20 consultas a Supabase desde el navegador, en cuatro oleadas seguidas).
// Quién entra: administrador/dueño o líder de algún equipo, con la MISMA comprobación que hace la puerta de /home (is_org_admin / is_any_team_leader). La persona sale de la SESIÓN (getUser), nunca de un parámetro.
// Las personas y las convocatorias se leen con la llave de servicio, DESPUÉS de comprobar el rol; lo demás, con la sesión de la persona (lib/lider/inicio.ts).
// Un líder que no es administrador lo recibe recortado (lib/lider/recorteInicio.ts): de los equipos que NO lidera, solo «confirmó» o «sin confirmar»; de su gente, los datos completos; de los demás, a lo sumo nombre y apellido.
// Los parámetros solo son fechas/ids con formato estricto: la hora del navegador (para elegir el próximo servicio) y las ventanas que ya calculaba el Home. Respuesta sin caché, sin `token` ni columnas que la pantalla no use.
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase-server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { apodosDe } from '@/lib/comunidad/disponible'
import { findMemberByEmail } from '@/lib/findMemberByEmail'
import { leerInicio } from '@/lib/lider/inicio'
import { recortarInicio } from '@/lib/lider/recorteInicio'
import { lideraConBiblioteca } from '@/lib/auth/authorize'
import { conTiempos, crearTiempos, medir } from '@/lib/lider/timing'
import { DEFAULT_ORGANIZATION_ID as DEFAULT_ORG } from '@/lib/constants'
import { MSG } from '@/lib/textos/mensajes'
import { ERRORES_LIDER as E } from '@/lib/textos/servicioLider'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }
const respuesta = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })
const FECHA = /^\d{4}-\d{2}-\d{2}$/, AHORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const dia = (s: string) => Date.parse(s + 'T00:00:00Z')
const fechaValida = (s: string | null): s is string => !!s && FECHA.test(s) && !Number.isNaN(dia(s)) && new Date(dia(s)).toISOString().slice(0, 10) === s
const DIAS = 86400000

export async function GET(req: NextRequest) {
  const t = crearTiempos()
  const db = createServerSupabase()
  const { data: { user } } = await medir(t, 'sesion', db.auth.getUser())
  if (!user?.email) return respuesta({ error: MSG.noAutorizado }, 401)

  // Los parámetros se validan ANTES de leer nada (formato estricto; ventanas acotadas).
  const q = req.nextUrl.searchParams
  const ahora = q.get('ahora'), desde = q.get('desde'), hasta = q.get('hasta'), bd = q.get('bloqueosDesde'), bh = q.get('bloqueosHasta'), servicio = q.get('servicio')
  if (!ahora || !AHORA.test(ahora) || !fechaValida(desde) || !fechaValida(hasta) || !fechaValida(bd) || !fechaValida(bh) || (servicio !== null && !UUID.test(servicio))
    || dia(desde) > dia(hasta) || dia(hasta) - dia(desde) > 400 * DIAS || dia(bd) > dia(bh) || dia(bh) - dia(bd) > 1500 * DIAS) return respuesta({ error: E.pedido }, 400)

  try {
    // La misma puerta que /home: administrador o líder de algún equipo. Un error al comprobarlo NO concede nada (503); sin ninguno de los dos roles, el mismo 403 genérico de siempre.
    const [admin, lider] = await medir(t, 'auth', Promise.all([
      db.rpc('is_org_admin', { p_email: user.email, p_organization_id: DEFAULT_ORG }),
      db.rpc('is_any_team_leader', { p_email: user.email, p_organization_id: DEFAULT_ORG }),
    ]))
    if (admin.error || lider.error) return respuesta({ error: MSG.servicioNoDisponible }, 503)
    if (admin.data !== true && lider.data !== true) return respuesta({ error: MSG.noAutorizado }, 403)

    const [datos, yo] = await medir(t, 'inicio', Promise.all([
      leerInicio(db, createAdminSupabase(), { ahora, desde, hasta, bloqueosDesde: bd, bloqueosHasta: bh, servicio }),
      admin.data === true ? null : findMemberByEmail(user.email, db),
    ]))
    if (!datos) return respuesta({ error: MSG.servicioNoDisponible }, 503)
    if (yo?.status === 'error') return respuesta({ error: MSG.servicioNoDisponible }, 503)
    // Sin una persona clara (no hallada o repetida) no se sabe qué equipos lidera: todos van recortados.
    const entrega = yo ? recortarInicio(datos, yo.status === 'found' ? yo.id : null, ahora) : datos
    if (yo?.status === 'found' && await lideraConBiblioteca(createAdminSupabase(), yo.id, DEFAULT_ORG).catch(() => false)) entrega.editaCanciones = true      // si no se pudo leer, no se ofrece
    // El apodo se lee aparte (SQL 071): sin la columna no se agrega nada.
    const apodos = await apodosDe(createAdminSupabase(), DEFAULT_ORG)
    if (apodos.size) entrega.members = entrega.members.map(m => (apodos.has(m.id as string) ? { ...m, apodo: apodos.get(m.id as string) } : m))
    // El id de la cuenta que pregunta (el suyo propio, el mismo que ya recibe de /api/sesion): el navegador lo compara con el de la puerta antes de usar una respuesta pedida por adelantado.
    return conTiempos(NextResponse.json(entrega, { headers: { ...NO_STORE, 'X-Usuario-Id': user.id } }), t)
  } catch {
    return respuesta({ error: MSG.servicioNoDisponible }, 503)
  }
}
