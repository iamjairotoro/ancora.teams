// Los HECHOS de la sesión que la puerta de /home y /admin (lib/AuthGateContext.tsx) necesita: quién es la persona y qué roles tiene. Es lo que antes pedía el navegador con cuatro consultas a Supabase
// (is_org_admin, is_any_team_leader, is_org_owner y la búsqueda de la persona por correo); ahora las hace /api/sesion en el servidor, CON LA SESIÓN DE LA PERSONA (nunca con la llave de servicio):
// la base aplica las mismas políticas de siempre, así que el alcance es idéntico al de la consulta desde el navegador.
// Reglas (las mismas que tenía la puerta; las verifica tests/auth/sesion-ruta.test.js):
//   · un rol solo es verdadero si su consulta respondió SIN error y con `true` exacto;
//   · «dueño» solo cuenta si además es administrador;
//   · si alguna consulta falla, ese dato queda en falso/null y `incompleto` va en verdadero (el cliente decide: en el ingreso no concede nada; en una revisión silenciosa conserva lo que había);
//   · una excepción NO se atrapa acá: sube (la ruta responde 503 y el cliente no da acceso).
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_ORGANIZATION_ID } from '../constants'
import { findMemberByEmail } from '../findMemberByEmail'

export type SesionResuelta = {
  memberId: string | null
  isOrgAdmin: boolean
  isOrgOwner: boolean
  isAnyTeamLeader: boolean
  incompleto: boolean
}

/** `db` es el cliente CON LA SESIÓN de la persona (createServerSupabase), no el de servicio. Las cuatro consultas salen juntas. */
export async function resolverSesion(db: SupabaseClient, email: string): Promise<SesionResuelta> {
  const [admin, lider, dueno, persona] = await Promise.all([
    db.rpc('is_org_admin', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
    db.rpc('is_any_team_leader', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
    db.rpc('is_org_owner', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
    findMemberByEmail(email, db),      // sin distinguir mayúsculas (la misma comparación que usan las funciones de rol)
  ])
  const isOrgAdmin = !admin.error && admin.data === true
  const isAnyTeamLeader = !lider.error && lider.data === true
  const isOrgOwner = isOrgAdmin && !dueno.error && dueno.data === true
  return {
    memberId: persona.status === 'found' ? persona.id : null,
    isOrgAdmin, isOrgOwner, isAnyTeamLeader,
    incompleto: !!(admin.error || lider.error || dueno.error || persona.status === 'error'),
  }
}
