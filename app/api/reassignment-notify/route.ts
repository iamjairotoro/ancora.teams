import { CORREO } from '@/lib/textos/correo'
import { MSG } from '@/lib/textos/mensajes'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { ES_UUID, todosSonDeLaOrganizacion } from '@/lib/auth/pertenencia'
import { sendPushToMember } from '@/lib/push'
import { LABEL_TECNICA } from '@/lib/equipos'
import { requireOrgAdmin } from '@/lib/auth/authorize'
import { libraryAccessChecker } from '@/lib/auth/libraryAccess'
import { inviteSetlistTable } from '@/lib/emailSetlist'
import { enviarCorreo, limpiarMotivo } from '@/lib/email'
import { crearValidadorCorreo } from '@/lib/emailDominio'
import { etiquetaDePosicion, equipoDePosicion } from '@/lib/bandaPosicion'
import { escapeHtml } from '@/lib/htmlEscape'

// Llamado manualmente desde el botón "Reinvitar" del admin — cuando un
// músico ya había confirmado una posición distinta a la que tiene ahora.
// Punto 52: la convocatoria es de un EQUIPO (teamId): se reinicia y se avisa solo la de ese equipo, con las posiciones de ese equipo.
export async function POST(req: NextRequest) {
  // Punto 50, paso 0a: llave de servicio; solo un administrador/owner de la organización DEL SERVICIO reinvita, y la persona y el equipo deben ser de esa organización.
  const supabase = createAdminSupabase()
  const cuerpo = await req.json().catch(() => null)
  const { memberId, serviceId, teamId } = (cuerpo && typeof cuerpo === 'object' ? cuerpo : {}) as Record<string, unknown>
  if (!memberId || !serviceId || !teamId) return NextResponse.json({ error: MSG.datosIncompletos }, { status: 400 })
  if (typeof memberId !== 'string' || typeof serviceId !== 'string' || typeof teamId !== 'string' || ![memberId, serviceId, teamId].every(v => ES_UUID.test(v))) return NextResponse.json({ error: MSG.datosNoValidos }, { status: 400 })

  const [{ data: member }, { data: service }, { data: posicionesRows }] = await Promise.all([
    supabase.from('members').select('*').eq('id', memberId).single(),
    supabase.from('services').select('*').eq('id', serviceId).single(),
    supabase.from('banda_assignments').select('posicion, team_position:team_positions(name, team_id, teams(name))').eq('service_id', serviceId).eq('member_id', memberId),
  ])

  if (!member || !service) return NextResponse.json({ error: 'Músico o servicio no encontrado' }, { status: 404 })

  const auth = await requireOrgAdmin(service.organization_id)
  if (!auth.ok) return auth.response
  if (!(await todosSonDeLaOrganizacion(supabase, service.organization_id, { members: [memberId], teams: [teamId] }))) return NextResponse.json({ error: MSG.noAutorizado }, { status: 403 })

  const delEquipo = (posicionesRows || []).filter((p: any) => equipoDePosicion(p)?.teamId === teamId)
  const posiciones = delEquipo.map((p: any) => etiquetaDePosicion(p))
  const teamName = (delEquipo[0] ? equipoDePosicion(delEquipo[0])?.teamName : '') || ''
  if (!posiciones.length) return NextResponse.json({ error: 'Este músico ya no tiene ninguna posición asignada en este servicio en ese equipo' }, { status: 400 })

  // Quien ya confirmó en este equipo sigue confirmado aunque le cambien la posición: no se le vuelve a pedir la respuesta (se entera por /api/posicion-aviso).
  const actual = await supabase.from('invitations').select('status').eq('service_id', serviceId).eq('member_id', memberId).eq('team_id', teamId).maybeSingle()
  if (actual.error) return NextResponse.json({ error: MSG.servicioNoDisponible }, { status: 503 })
  if (actual.data?.status === 'confirmado') return NextResponse.json({ message: CORREO.sigueConfirmado(member.nombre) })

  const { data: updatedInv, error: updErr } = await supabase
    .from('invitations')
    .update({
      status: 'pendiente',
      confirmed_posiciones: null,
      confirmed_position_ids: null,      // la foto de lo confirmado, por id (037a)
      needs_reassignment_confirm: false,
      comentario: null,
      responded_at: null,
      sent_at: new Date().toISOString(),
    })
    .eq('service_id', serviceId).eq('member_id', memberId).eq('team_id', teamId)
    .select('token').single()

  if (updErr || !updatedInv?.token) return NextResponse.json({ error: updErr?.message || 'No se pudo reiniciar la invitación' }, { status: 500 })

  const { data: setlist } = await supabase
    .from('service_blocks')
    .select('orden, tono, song:songs(nombre, artista), lead:members(nombre)')
    .eq('service_id', serviceId).eq('tipo', 'cancion')
    .order('orden')

  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  const d = new Date(service.fecha + 'T12:00:00')
  const dias = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
  const fechaFmt = `${dias[d.getDay()]} ${d.getDate()} de ${meses[d.getMonth()]} ${d.getFullYear()}`

  const confirmUrl = `${appUrl}/confirm/${updatedInv.token}?r=si`
  const declineUrl = `${appUrl}/confirm/${updatedInv.token}?r=no`

  // Punto 59: el tono del bloque solo va a quien tiene acceso a la biblioteca (si la lectura falla, sin tono).
  const setlistHtml = setlist?.length ? inviteSetlistTable(setlist as any[], await libraryAccessChecker()(memberId)) : ''

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;background:#F2F1EE;margin:0;padding:20px">
  <div style="max-width:520px;margin:0 auto">

    <div style="text-align:center;margin-bottom:20px">
      <div style="display:inline-block;background:#1A1A1A;border-radius:12px;padding:12px 22px">
        <img src="${appUrl}/logo-icon-cream.png" alt="Áncora" width="56" style="display:block;height:auto"/>
      </div>
    </div>

    <div style="background:white;border-radius:16px;overflow:hidden;border:0.5px solid #D6D5D1">
      <div style="background:#1A1A1A;padding:20px 24px">
        <p style="color:rgba(245,240,230,0.55);margin:0 0 4px;font-size:11px;font-weight:500;letter-spacing:1.5px;text-transform:uppercase">Cambio en tu convocatoria</p>
        <h2 style="color:#F5F0E6;margin:0;font-size:20px;font-weight:700;letter-spacing:-0.3px">${fechaFmt}</h2>
      </div>

      <div style="padding:22px 24px">
        <p style="font-size:16px;font-weight:700;color:#1A1A1A;margin:0 0 4px">Hola, ${member.nombre} 👋</p>
        <p style="font-size:13px;color:#999;margin:0 0 18px;font-weight:400">Tu rol para este servicio cambió — confírmalo de nuevo cuando puedas.</p>

        <div style="background:#F2F1EE;border-radius:10px;padding:12px 16px;margin-bottom:18px;border:0.5px solid #D6D5D1">
          <p style="margin:0 0 4px;font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#999">Tu rol este domingo${teamName ? ' · ' + escapeHtml(teamName) : ''}</p>
          <p style="margin:0;font-weight:700;color:#1A1A1A;font-size:16px">${posiciones.map((p: string) => LABEL_TECNICA[p] || p).join(' · ')}</p>
        </div>

        ${setlist?.length ? `
        <p style="font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#999;margin:0 0 10px">Setlist</p>
        ${setlistHtml}` : ''}

        <p style="font-size:13px;color:#555;margin:22px 0 12px;font-weight:500">¿Puedes asistir con este nuevo rol?</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px">
          <tr>
            <td width="48%" style="padding-right:6px">
              <a href="${confirmUrl}" style="display:block;background:#1A1A1A;color:#F5F0E6;text-align:center;padding:13px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px">✓ Confirmo</a>
            </td>
            <td width="4%"></td>
            <td width="48%" style="padding-left:6px">
              <a href="${declineUrl}" style="display:block;background:white;color:#B91C1C;text-align:center;padding:13px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;border:0.5px solid #FCA5A5">✗ No puedo</a>
            </td>
          </tr>
        </table>

        <p style="color:#BBB;font-size:11px;text-align:center;margin:0">También puedes responder desde tu portal en cualquier momento.</p>
      </div>
    </div>

    <p style="text-align:center;font-size:11px;color:#AAA;margin-top:16px">Áncora - Services · Mi espacio Áncora</p>
  </div>
</body>
</html>`

  // Mismo helper y misma validación que las convocatorias (punto 61): «enviado» solo si el servidor de correo lo ACEPTÓ.
  let emailSent = false
  let emailError = ''
  let emailErrorGuardado = ''      // el texto técnico que se guarda en email_error (emailError es la frase para quien administra)
  if (!member.email) {
    emailError = 'No tiene correo cargado.'; emailErrorGuardado = emailError
  } else {
    const valida = await crearValidadorCorreo()(member.email)
    if (valida.estado === 'bloqueado') {
      emailError = valida.motivo; emailErrorGuardado = valida.guardado
    } else {
      const envio = await enviarCorreo({ to: member.email, subject: `🔄 Cambio en tu convocatoria — ${fechaFmt}${teamName ? ' · ' + teamName : ''}`, html })
      emailSent = envio.ok
      if (!envio.ok) { emailError = envio.motivo; emailErrorGuardado = envio.guardado }
    }
  }

  // Punto 61 (migración 035): el resultado del correo queda guardado para que el chip de la pantalla no muestre un estado viejo.
  // Sin la migración no pasa nada: solo se avisa en el log.
  const { error: estErr } = await supabase.from('invitations').update({
    email_status: emailSent ? 'enviado' : 'falló',
    email_error: emailSent ? null : emailErrorGuardado,
    email_attempted_at: new Date().toISOString(),
  }).eq('service_id', serviceId).eq('member_id', memberId).eq('team_id', teamId)
  if (estErr) console.warn('reassignment-notify: no se pudo guardar el estado del correo (¿corrió la migración 035?):', limpiarMotivo(estErr.message))

  try {
    await sendPushToMember(memberId, {
      title: '🔄 Cambio en tu convocatoria',
      body: `Tu rol cambió para el ${fechaFmt}${teamName ? ' en ' + teamName : ''} — confirma de nuevo`,
      url: '/portal',
      tag: `reasignacion-${serviceId}-${teamId}`,
    })
  } catch (e: any) {
    console.error(`Push de reasignación falló para ${member.nombre}:`, e?.message || e)
  }

  if (!emailSent) return NextResponse.json({ message: CORREO.reinvitadoSinCorreo(emailError), emailOk: false })
  return NextResponse.json({ message: `✓ Se reinvitó a ${member.nombre}` })
}
