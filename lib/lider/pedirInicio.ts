// El lado del navegador de /api/lider/inicio: arma los parámetros (la hora de pared del navegador, las ventanas que ya calculaba el Home) y pide todo de una vez.
// Lanza si la respuesta no es la esperada (la pantalla muestra «Reintentar»).
import { blocksWindow } from '@/lib/teamBlocks'
import type { DatosInicio } from '@/lib/lider/inicio'

const dos = (n: number) => String(n).padStart(2, '0')
/** «AAAA-MM-DDTHH:MM:SS» en la hora local del navegador: con ella el servidor decide el próximo servicio igual que lo decidía el Home. */
export const ahoraDePared = (d: Date = new Date()): string => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`
/** La ventana de «respuesta por equipo» y carga de voluntarios: los últimos 3 meses hasta hoy (las mismas cuentas que hacía el Home). */
export function ventanaRespuestas(ahora: Date = new Date()): { desde: string; hasta: string } {
  const corte = new Date(ahora); corte.setMonth(corte.getMonth() - 3)
  return { desde: corte.toISOString().slice(0, 10), hasta: ahora.toISOString().slice(0, 10) }
}

export const pedirInicio = async (servicio?: string | null): Promise<DatosInicio> => (await pedirInicioConCuenta(servicio)).datos

/** Lo mismo, y además de qué cuenta es la respuesta (cabecera X-Usuario-Id): lo necesita lib/home/adelanto.ts, que pide antes de que la puerta confirme la sesión. */
export async function pedirInicioConCuenta(servicio?: string | null): Promise<{ datos: DatosInicio; usuario: string | null }> {
  const ahora = new Date(), v = ventanaRespuestas(ahora), b = blocksWindow(ahora)
  const q = new URLSearchParams({ ahora: ahoraDePared(ahora), desde: v.desde, hasta: v.hasta, bloqueosDesde: b.from, bloqueosHasta: b.to })
  if (servicio) q.set('servicio', servicio)
  const r = await fetch(`/api/lider/inicio?${q}`, { cache: 'no-store', credentials: 'same-origin' })
  if (!r.ok) throw new Error(`inicio ${r.status}`)
  const d = await r.json()
  for (const k of ['members', 'teams', 'teamPositions', 'teamMembers', 'teamMemberPositions', 'services', 'bloqueos', 'conAcordes'] as const) if (!d || !Array.isArray(d[k])) throw new Error('inicio: respuesta inesperada')
  if (!d.ventana || !Array.isArray(d.ventana.banda) || !Array.isArray(d.ventana.invitaciones)) throw new Error('inicio: respuesta inesperada')
  return { datos: d as DatosInicio, usuario: r.headers?.get('X-Usuario-Id') ?? null }
}
