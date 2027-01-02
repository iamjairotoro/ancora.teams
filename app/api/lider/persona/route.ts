// /api/lider/persona — el NOMBRE de una persona de SU equipo: GET lee nombre, apellido y apodo por separado (las listas los traen pegados y no se pueden volver a guardar); POST cambia solo esos tres.
// La persona sale SIEMPRE de la fila del integrante (team_members), y el permiso del equipo de esa fila: un equipo que lidera, de su organización y sin archivar. Correo, teléfono, rol, acceso y liderazgo no se aceptan
// (400 por campo de más) ni se escriben: el correo decide quién entra a la cuenta. Un líder de otro equipo, un voluntario, un equipo archivado o una fila que no existe reciben el mismo 403.
import { NextRequest, NextResponse } from 'next/server'
import { entrar, entrarLectura, equipoDeLaPersona, esId, falloDeBase, listo, NO_STORE, prohibido, rechazo, registrar, type AuthLider } from '@/lib/lider/escritura'
import { hayPerfilDeComunidad } from '@/lib/comunidad/disponible'
import { cambiosDeNombre } from '@/lib/lider/nombrePersona'
import { ERRORES_LIDER as E } from '@/lib/textos/servicioLider'

export const dynamic = 'force-dynamic'
const CAMPOS = ['integrante', 'nombre', 'apellido', 'apodo'] as const

async function personaDelIntegrante(a: AuthLider, integrante: unknown): Promise<{ personaId: string; equipoId: string } | null | 'error'> {
  if (!esId(integrante)) return null
  const f = await a.admin.from('team_members').select('member_id, team_id').eq('id', integrante).eq('organization_id', a.organizationId).maybeSingle()
  if (f.error) return 'error'
  const fila = f.data as { member_id: string; team_id: string } | null
  const ok = fila ? await equipoDeLaPersona(a, fila.team_id) : false
  return ok === 'error' ? 'error' : ok && fila ? { personaId: fila.member_id, equipoId: fila.team_id } : null
}

export async function GET(req: NextRequest) {
  const e = await entrarLectura(); if ('fallo' in e) return e.fallo
  const { a } = e, p = await personaDelIntegrante(a, req.nextUrl.searchParams.get('integrante'))
  if (p === 'error') return falloDeBase()
  if (!p) return prohibido()
  const conApodo = await hayPerfilDeComunidad(a.admin, a.organizationId)
  const m = await a.admin.from('members').select(conApodo ? 'nombre, apellido, apodo' : 'nombre, apellido').eq('id', p.personaId).eq('organization_id', a.organizationId).maybeSingle()
  if (m.error) return falloDeBase()
  if (!m.data) return prohibido()
  const d = m.data as { nombre?: string | null; apellido?: string | null; apodo?: string | null }
  return NextResponse.json({ nombre: d.nombre || '', apellido: d.apellido || '', ...(conApodo ? { apodo: d.apodo || '' } : {}) }, { headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const e = await entrar(req, CAMPOS); if ('fallo' in e) return e.fallo
  const { a, b } = e, p = await personaDelIntegrante(a, b.integrante)
  if (p === 'error') return falloDeBase()
  if (!p) return prohibido()
  const cambios = cambiosDeNombre(b)
  if (!cambios) return rechazo(400, E.nombrePersonaInvalido)
  if (!Object.keys(cambios).length) return rechazo(400, E.sinCambios)
  const w = await a.admin.from('members').update(cambios).eq('id', p.personaId).eq('organization_id', a.organizationId)
  if (w.error) return falloDeBase()
  registrar(a, 'persona-nombre', { equipo: p.equipoId, persona: p.personaId, campos: Object.keys(cambios) })      // qué campos, nunca los valores
  return listo()
}
