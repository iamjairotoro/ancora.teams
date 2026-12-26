// /api/lider/equipo — la composición de SU equipo: quién está y con qué posiciones. GET lee (solo de un equipo que lidera); POST agrega o quita a una persona EXISTENTE o cambia sus posiciones.
// El equipo sale de la fila del integrante (team_members.team_id); solo en «agregar», donde el recurso es el propio equipo, viene en el pedido y se valida contra los equipos que lidera.
// Escribe SOLO team_members (member_id, team_id, organization_id, is_leader SIEMPRE false) y team_member_positions. NUNCA toca is_leader (ni lo acepta), roles, team_admins ni datos de la persona; crear personas nuevas o cambiar correos
// es de quien administra. No se puede quitar a un líder ni quitarse a uno mismo, ni a quien tenga asignaciones o convocatorias en servicios próximos de ese equipo (409 con el detalle; limpiar eso es de quien administra).
import { apodosDe } from '@/lib/comunidad/disponible'
import { conApodoAlLado } from '@/lib/comunidad/apodo'
import { NextRequest, NextResponse } from 'next/server'
import { entrar, entrarLectura, equipoDeLaPersona, esId, falloDeBase, listo, NO_STORE, prohibido, puedeEnEquipo, rechazo, registrar } from '@/lib/lider/escritura'
import { findMemberByEmail } from '@/lib/findMemberByEmail'
import { MAX_CREADAS_POR_DIA, MAX_INTEGRANTES, datosDePersonaNueva } from '@/lib/lider/personaNueva'
import { mensajeProximos, proximosDe } from '@/lib/lider/proximos'
import { ERRORES_LIDER as E } from '@/lib/textos/servicioLider'

export const dynamic = 'force-dynamic'
const CAMPOS = ['accion', 'equipo', 'persona', 'integrante', 'posiciones', 'nombre', 'apellido', 'email', 'telefono'] as const
const ACCIONES = ['agregar', 'quitar', 'posiciones', 'crear']
const DATOS_NUEVA = ['nombre', 'apellido', 'email', 'telefono'] as const

export async function GET(req: NextRequest) {
  const e = await entrarLectura(); if ('fallo' in e) return e.fallo
  const { a } = e; const { admin } = a
  const equipo = req.nextUrl.searchParams.get('equipo')
  const ok = await equipoDeLaPersona(a, equipo)
  if (ok === 'error') return falloDeBase()
  if (!ok) return prohibido()
  const [tm, pos] = await Promise.all([
    admin.from('team_members').select('id, member_id, is_leader').eq('team_id', equipo).eq('organization_id', a.organizationId),
    admin.from('team_positions').select('id, name, sort_order').eq('team_id', equipo).eq('organization_id', a.organizationId).is('archived_at', null).order('sort_order'),
  ])
  if (tm.error || pos.error) return falloDeBase()
  const filas = (tm.data || []) as any[]
  const enlaces = filas.length ? await admin.from('team_member_positions').select('team_member_id, team_position_id').in('team_member_id', filas.map(x => x.id)) : { data: [] as any[], error: null }
  if (enlaces.error) return falloDeBase()
  const personas = filas.length ? await admin.from('members').select('id, nombre, apellido').in('id', filas.map(x => x.member_id)).eq('organization_id', a.organizationId) : { data: [] as any[], error: null }
  if (personas.error) return falloDeBase()
  const apodos = await apodosDe(admin, a.organizationId)
  const nombre = new Map(((personas.data || []) as any[]).map(m => [m.id, conApodoAlLado(m, apodos.get(m.id))]))
  return NextResponse.json({
    posiciones: ((pos.data || []) as any[]).map(p => ({ id: p.id, nombre: p.name })),
    integrantes: filas.filter(x => nombre.get(x.member_id)).map(x => ({ id: x.id, nombre: nombre.get(x.member_id).nombre || '', apellido: nombre.get(x.member_id).apellido || '', esLider: !!x.is_leader, posiciones: ((enlaces.data || []) as any[]).filter(l => l.team_member_id === x.id).map(l => l.team_position_id) }))
      .sort((p, q) => p.nombre.localeCompare(q.nombre, 'es')),
  }, { headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const e = await entrar(req, CAMPOS); if ('fallo' in e) return e.fallo
  const { a, b } = e; const { admin } = a
  if (!ACCIONES.includes(b.accion)) return rechazo(400, E.pedido)
  if (b.accion !== 'crear' && DATOS_NUEVA.some(k => b[k] !== undefined)) return rechazo(400, E.pedido)      // los datos de una persona solo viajan en «crear»

  if (b.accion === 'crear') {
    // CREAR a una persona NUEVA en SU equipo (sin enviar correos). La organización sale de la SESIÓN; la persona entra como integrante sin rol (nunca administrador ni líder: no se escribe organization_members ni team_admins) y solo en el equipo de quien la crea.
    // Si el correo ya existe en la organización se agrega a ESA persona (no se duplica ni se le cambian los datos); si existe en otra organización, o es ambiguo, se rechaza sin decir por qué.
    if (b.persona !== undefined || b.integrante !== undefined || b.posiciones !== undefined) return rechazo(400, E.pedido)
    const ok = await equipoDeLaPersona(a, b.equipo)
    if (ok === 'error') return falloDeBase()
    if (!ok) return prohibido()
    const datos = datosDePersonaNueva(b)
    if (!datos) return rechazo(400, E.datosPersonaInvalidos)
    const tam = await admin.from('team_members').select('id').eq('team_id', b.equipo).eq('organization_id', a.organizationId)
    if (tam.error) return falloDeBase()
    if ((tam.data || []).length >= MAX_INTEGRANTES) return rechazo(409, E.equipoLleno)
    const hallada = await findMemberByEmail(datos.email, admin)
    if (hallada.status === 'error') return falloDeBase()
    if (hallada.status === 'ambiguous') return rechazo(409, E.personaNoSePuedeAgregar)
    let personaId: string, nueva = false
    if (hallada.status === 'found') {
      const m = await admin.from('members').select('id, organization_id').eq('id', hallada.id).maybeSingle()
      if (m.error) return falloDeBase()
      if (!m.data || (m.data as any).organization_id !== a.organizationId) return rechazo(409, E.personaNoSePuedeAgregar)
      personaId = hallada.id
    } else {
      // FALLA CERRADA: crear personas exige la columna members.created_by_member_id (migración 061). Esta misma consulta comprueba que existe y cuenta lo que ESTE líder creó en las últimas 24 h; si la columna no existe (o la consulta falla) no se crea nada.
      const desde = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
      const hoy = await admin.from('members').select('id, created_by_member_id').eq('created_by_member_id', a.memberId).gte('created_at', desde)
      if (hoy.error) return rechazo(503, E.creacionNoDisponible)
      if ((hoy.data || []).length >= MAX_CREADAS_POR_DIA) return rechazo(429, E.topeDiarioPersonas)
      const ins = await admin.from('members').insert({ nombre: datos.nombre, apellido: datos.apellido, email: datos.email, telefono: datos.telefono, organization_id: a.organizationId }).select('id').single()
      if (ins.error || !ins.data) return falloDeBase()
      personaId = (ins.data as any).id; nueva = true
    }
    const ya = await admin.from('team_members').select('id').eq('member_id', personaId).eq('team_id', b.equipo).maybeSingle()
    if (ya.error) return falloDeBase()
    if (ya.data) return rechazo(409, E.yaEsDelEquipo)
    const w = await admin.from('team_members').insert({ member_id: personaId, team_id: b.equipo, organization_id: a.organizationId, is_leader: false })
    if (w.error) return falloDeBase()
    // Quién la creó: columna members.created_by_member_id (migración 061, sin ejecutar). Se anota sin romper nada si aún no existe (el error se ignora); el registro del servidor lo deja siempre.
    if (nueva) { const marca = await admin.from('members').update({ created_by_member_id: a.memberId }).eq('id', personaId); if (marca.error) console.error('[lider] no se pudo anotar quién creó a la persona', personaId) }
    registrar(a, nueva ? 'persona-crear' : 'equipo-agregar-existente', { equipo: b.equipo, persona: personaId })
    return listo()
  }

  if (b.accion === 'agregar') {
    if (!esId(b.persona)) return rechazo(400, E.pedido)
    const ok = await equipoDeLaPersona(a, b.equipo)
    if (ok === 'error') return falloDeBase()
    if (!ok) return prohibido()
    const m = await admin.from('members').select('id').eq('id', b.persona).eq('organization_id', a.organizationId).maybeSingle()
    if (m.error) return falloDeBase()
    if (!m.data) return rechazo(409, E.personaNoEsDelEquipo)
    const ya = await admin.from('team_members').select('id').eq('member_id', b.persona).eq('team_id', b.equipo).maybeSingle()
    if (ya.error) return falloDeBase()
    if (ya.data) return rechazo(409, E.yaEsDelEquipo)
    const w = await admin.from('team_members').insert({ member_id: b.persona, team_id: b.equipo, organization_id: a.organizationId, is_leader: false })
    if (w.error) return falloDeBase()
    registrar(a, 'equipo-agregar', { equipo: b.equipo, persona: b.persona })
    return listo()
  }

  if (!esId(b.integrante)) return rechazo(400, E.pedido)
  const fila = await admin.from('team_members').select('id, member_id, team_id, organization_id, is_leader').eq('id', b.integrante).eq('organization_id', a.organizationId).maybeSingle()
  if (fila.error) return falloDeBase()
  const f = fila.data as any
  if (!f || !puedeEnEquipo(a, f.team_id)) return prohibido()
  const vivo = await equipoDeLaPersona(a, f.team_id); if (vivo === 'error') return falloDeBase(); if (!vivo) return prohibido()      // equipo archivado: nada

  if (b.accion === 'quitar') {
    if (f.is_leader) return rechazo(409, E.noSePuedeQuitarLider)
    if (f.member_id === a.memberId) return rechazo(409, E.noSePuedeQuitarteTu)
    const proximos = await proximosDe(admin, a.organizationId, f.member_id, f.team_id)
    if (proximos === 'error') return falloDeBase()
    if (proximos.servicios.length > 0) return rechazo(409, mensajeProximos(proximos))
    const d1 = await admin.from('team_member_positions').delete().eq('team_member_id', f.id)
    if (d1.error) return falloDeBase()
    const d2 = await admin.from('team_members').delete().eq('id', f.id)
    if (d2.error) return falloDeBase()
    registrar(a, 'equipo-quitar', { equipo: f.team_id, persona: f.member_id })
    return listo()
  }

  if (!Array.isArray(b.posiciones) || b.posiciones.length > 50 || !b.posiciones.every(esId)) return rechazo(400, E.pedido)
  const pedidas: string[] = Array.from(new Set<string>(b.posiciones))
  if (pedidas.length) {
    const v = await admin.from('team_positions').select('id').in('id', pedidas).eq('team_id', f.team_id).is('archived_at', null)
    if (v.error) return falloDeBase()
    if ((v.data || []).length !== pedidas.length) return rechazo(400, E.pedido)
  }
  const act = await admin.from('team_member_positions').select('team_position_id').eq('team_member_id', f.id)
  if (act.error) return falloDeBase()
  const tiene = new Set(((act.data || []) as any[]).map(x => x.team_position_id as string))
  const quitar = Array.from(tiene).filter(x => !pedidas.includes(x)), agregar = pedidas.filter(x => !tiene.has(x))
  if (quitar.length) { const d = await admin.from('team_member_positions').delete().eq('team_member_id', f.id).in('team_position_id', quitar); if (d.error) return falloDeBase() }
  if (agregar.length) { const i = await admin.from('team_member_positions').insert(agregar.map(id => ({ team_member_id: f.id, team_position_id: id }))); if (i.error) return falloDeBase() }
  registrar(a, 'equipo-posiciones', { equipo: f.team_id, persona: f.member_id, agregadas: agregar.length, quitadas: quitar.length })
  return listo()
}
