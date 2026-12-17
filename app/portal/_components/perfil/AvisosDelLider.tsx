'use client'
// La misma invitación a activar los avisos, para líderes y administradores en /home y /admin (teléfono). Entran con su sesión de Google (sin token de invitación), y la suscripción queda de esa persona.
// Se monta SOLO en teléfono: en escritorio ni siquiera se registra el service worker desde aquí.
import { usePush } from './usePush'
import { useInvitacionAvisos } from './useInvitacionAvisos'
import InvitacionAvisos from './InvitacionAvisos'

export default function AvisosDelLider({ memberId }: { memberId: string | null }) {
  const push = usePush(null, memberId || undefined)
  const avisos = useInvitacionAvisos(push, memberId || undefined)
  if (!avisos.tipo) return null
  return <InvitacionAvisos tipo={avisos.tipo} fase={avisos.fase} onActivar={avisos.activar} onAhoraNo={avisos.ahoraNo} onEntendido={avisos.entendido} />
}
