// Quién entra al chat de un servicio o de un ensayo. UNA sola regla, sin excepciones por rol: la usan leer, escribir, contar los no leídos (lib/portal/chatScope.ts) y los avisos (app/api/chat-notify).
//   · Ensayo:   quien tiene su convocatoria ENVIADA y no la declinó.
//   · Servicio: además, tiene que estar asignada. Quien declinó en un equipo y sigue convocada en otro conserva el acceso.
// Sin acceso a datos ni a servidor.
export type InvitacionChat = { sent_at?: string | null; status?: string | null }

export const convocatoriaVigente = (i: InvitacionChat): boolean => !!i.sent_at && i.status !== 'declinado'

export function entraAlChat(tipo: string | null | undefined, asignada: boolean, invitaciones: readonly InvitacionChat[]): boolean {
  return (tipo === 'ensayo' || asignada) && invitaciones.some(convocatoriaVigente)
}
