// A dónde entra quien ya tiene sesión de Google: la regla de siempre, compartida por /auth/callback (al iniciar sesión) y «/» (al abrir la app). Solo decide A DÓNDE: no concede nada, cada pantalla de destino
// vuelve a comprobar el permiso por su cuenta. Las consultas van con la sesión de la persona, nunca con la llave de servicio.
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_ORGANIZATION_ID } from '../constants'
import { findMemberByEmail } from '../findMemberByEmail'

export type DestinoDeEntrada = '/home' | '/portal' | '/login?error=not-member'

export async function destinoDeEntrada(db: SupabaseClient, email: string): Promise<DestinoDeEntrada> {
  // Administrador, dueño o líder de algún equipo → /home (que distingue entre ellos). Un error al consultar no concede: se sigue como persona del equipo.
  const [{ data: isOrgAdmin }, { data: isAnyTeamLeader }] = await Promise.all([
    db.rpc('is_org_admin', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
    db.rpc('is_any_team_leader', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
  ])
  if (isOrgAdmin || isAnyTeamLeader) return '/home'
  // Persona del equipo (sin distinguir mayúsculas; con dos personas con ese correo no se adivina) → /portal, que resuelve en el servidor quién es.
  const found = await findMemberByEmail(email, db)
  return found.status === 'found' ? '/portal' : '/login?error=not-member'
}
