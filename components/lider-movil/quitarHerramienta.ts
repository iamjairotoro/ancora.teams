// «Quitar esta herramienta» del líder: pregunta y, si acepta, la OCULTA en SU equipo (POST /api/lider/herramientas, acción «quitar»; sus datos se conservan y reaparecen al volver a añadirla). Devuelve null si salió bien, 'cancelado'
// si la persona no confirmó, o el mensaje del servidor. Quien lo llama vuelve a cargar y regresa a la pantalla del equipo.
import { enviar } from '@/lib/lider/cliente'
import { confirmar } from '@/lib/ventanas/ventanas'
import { TEXTOS_LIDER_EDICION as TE } from '@/lib/textos/servicioLider'

export async function quitarHerramientaLider(equipo: string, tipo: string): Promise<string | null | 'cancelado'> {
  if (!(await confirmar(TE.confirmarQuitarHerramienta, { accion: TE.quitarAccion, peligro: true }))) return 'cancelado'
  const r = await enviar('herramientas', { accion: 'quitar', equipo, tipo })
  return r.ok ? null : r.error
}
