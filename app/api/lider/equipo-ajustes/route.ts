// POST /api/lider/equipo-ajustes — el líder cambia el NOMBRE y/o el COLOR de SU equipo (no archivado). Escribe SOLO teams.name y teams.color; nunca la biblioteca (library_access), el archivado ni los líderes. El equipo sale del pedido y se valida con
// requireLiderDeLaSesion + puedeEnEquipo. Nombre de 1 a 40 caracteres, sin repetir el de OTRO equipo activo de la organización (sin distinguir mayúsculas ni espacios); color solo de la paleta de la app (lib/teamColors.ts, TEAM_COLOR_ORDER).
import { NextRequest } from 'next/server'
import { entrar, equipoDeLaPersona, falloDeBase, limpio, listo, prohibido, rechazo, registrar } from '@/lib/lider/escritura'
import { mismoNombre } from '@/lib/lider/posiciones'
import { isTeamColor } from '@/lib/teamColors'
import { ERRORES_LIDER as E } from '@/lib/textos/servicioLider'

export const dynamic = 'force-dynamic'
const CAMPOS = ['equipo', 'nombre', 'color'] as const

export async function POST(req: NextRequest) {
  const e = await entrar(req, CAMPOS); if ('fallo' in e) return e.fallo
  const { a, b } = e; const { admin } = a
  const ok = await equipoDeLaPersona(a, b.equipo)
  if (ok === 'error') return falloDeBase()
  if (!ok) return prohibido()
  const cambios: { name?: string; color?: string } = {}
  if (b.nombre !== undefined) {
    const nombre = limpio(b.nombre, 40)
    if (!nombre) return rechazo(400, E.nombreEquipoInvalido)
    const otros = await admin.from('teams').select('id, name').eq('organization_id', a.organizationId).is('archived_at', null)
    if (otros.error) return falloDeBase()
    if (((otros.data || []) as any[]).some(t => t.id !== b.equipo && mismoNombre(String(t.name), nombre))) return rechazo(409, E.nombreEquipoRepetido)
    cambios.name = nombre
  }
  if (b.color !== undefined) { if (!isTeamColor(b.color)) return rechazo(400, E.colorInvalido); cambios.color = b.color }
  if (!Object.keys(cambios).length) return rechazo(400, E.sinCambios)
  const w = await admin.from('teams').update(cambios).eq('id', b.equipo).eq('organization_id', a.organizationId)
  if (w.error) return falloDeBase()
  registrar(a, 'equipo-ajustes', { equipo: b.equipo, nombre: cambios.name !== undefined, color: cambios.color !== undefined })
  return listo()
}
