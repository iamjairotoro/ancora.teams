// Cambio de posición de alguien que YA confirmó, dentro del mismo equipo. La base marca la convocatoria (`needs_reassignment_confirm`, 037b: las posiciones de hoy no son las que vio): aquí se lee esa marca para avisarle y se apaga
// cuando abre el servicio. Nunca cambia el `status`: sigue confirmado. Solo servidor.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { equipoDePosicion, etiquetaDePosicion } from '@/lib/bandaPosicion'

export interface CambioDePosicion { memberId: string; teamId: string; posiciones: string[] }

/** De `personas`, las que confirmaron y hoy tienen otra posición en un equipo donde quien guarda puede escribir. Quien quedó sin posición, está pendiente o dijo que no, no recibe este aviso. */
export async function cambiosPorAvisar(admin: SupabaseClient, serviceId: string, personas: string[], puede: (teamId: string) => boolean): Promise<CambioDePosicion[] | 'error'> {
  const [inv, bda] = await Promise.all([
    admin.from('invitations').select('member_id, team_id').eq('service_id', serviceId).in('member_id', personas).eq('status', 'confirmado').eq('needs_reassignment_confirm', true).not('sent_at', 'is', null),
    admin.from('banda_assignments').select('member_id, team_position_id, posicion, team_position:team_positions(name, team_id, teams(name))').eq('service_id', serviceId).in('member_id', personas),
  ])
  if (inv.error || bda.error) return 'error'
  const out: CambioDePosicion[] = []
  for (const i of (inv.data || []) as any[]) {
    if (!i.team_id || !puede(i.team_id)) continue
    const posiciones = ((bda.data || []) as any[]).filter(a => a.member_id === i.member_id && equipoDePosicion(a)?.teamId === i.team_id).map(a => etiquetaDePosicion(a))
    if (posiciones.length) out.push({ memberId: i.member_id, teamId: i.team_id, posiciones })
  }
  return out
}

/** La persona abrió el servicio: lo que tiene hoy pasa a ser lo que vio y la marca se apaga. Solo SUS convocatorias confirmadas. */
export async function marcarPosicionVista(admin: SupabaseClient, memberId: string, serviceId: string): Promise<boolean> {
  const inv = await admin.from('invitations').select('id, team_id').eq('service_id', serviceId).eq('member_id', memberId).eq('status', 'confirmado').eq('needs_reassignment_confirm', true)
  if (inv.error) return false
  if (!inv.data?.length) return true
  const bda = await admin.from('banda_assignments').select('member_id, team_position_id, posicion, team_position:team_positions(name, team_id, teams(name))').eq('service_id', serviceId).eq('member_id', memberId)
  if (bda.error) return false
  for (const i of inv.data as any[]) {
    const ids = ((bda.data || []) as any[]).filter(a => equipoDePosicion(a)?.teamId === i.team_id).map(a => a.team_position_id as string).sort()      // mismo orden que la base (por id)
    if (!ids.length) continue
    const w = await admin.from('invitations').update({ confirmed_position_ids: ids, needs_reassignment_confirm: false }).eq('id', i.id).eq('member_id', memberId).eq('status', 'confirmado')
    if (w.error) return false
  }
  return true
}
