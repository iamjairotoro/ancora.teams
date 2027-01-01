// POST /api/posicion-aviso { servicio, personas } — avisa (solo notificación, sin correo) a quien YA había confirmado y quedó con otra posición en el mismo equipo. Lo piden el panel del admin y el del líder al terminar de ajustar
// (lib/posicion/avisarCambio.ts). Quién recibe lo decide el servidor: nadie pendiente, nadie que dijo que no, y solo de equipos donde quien guarda puede escribir. No cambia ninguna respuesta.
import { NextRequest } from 'next/server'
import { cerrado, entrar, esId, falloDeBase, listo, prohibido, puedeEnEquipo, rechazo, registrar, servicioDe } from '@/lib/lider/escritura'
import { cambiosPorAvisar } from '@/lib/posicion/servidor'
import { fechaConDia } from '@/lib/portal/fechas'
import { sendPushToMember } from '@/lib/push'
import { ERRORES_LIDER as E } from '@/lib/textos/servicioLider'
import { textoCambioPosicion, TITULO_CAMBIO_POSICION } from '@/lib/textos/posicion'

export const dynamic = 'force-dynamic'
const CAMPOS = ['servicio', 'personas'] as const
const MAX_PERSONAS = 60

export async function POST(req: NextRequest) {
  const e = await entrar(req, CAMPOS); if ('fallo' in e) return e.fallo
  const { a, b } = e
  if (!esId(b.servicio) || !Array.isArray(b.personas) || !b.personas.length || b.personas.length > MAX_PERSONAS || !b.personas.every(esId)) return rechazo(400, E.pedido)
  const sv = await servicioDe(a, b.servicio)
  if (sv === 'error') return falloDeBase()
  if (!sv) return prohibido()
  if (cerrado(sv)) return listo({ avisados: 0 })
  const cambios = await cambiosPorAvisar(a.admin, sv.id, Array.from(new Set<string>(b.personas)), t => puedeEnEquipo(a, t))
  if (cambios === 'error') return falloDeBase()
  const largo = fechaConDia(sv.fecha).replace(', ', ' '), fecha = largo.charAt(0).toLocaleLowerCase('es') + largo.slice(1)
  // Una notificación por persona, aunque le hayan cambiado la posición en dos equipos.
  const porPersona = new Map<string, { teamId: string; posiciones: string[] }>()
  for (const c of cambios) { const p = porPersona.get(c.memberId); if (p) p.posiciones.push(...c.posiciones); else porPersona.set(c.memberId, { teamId: c.teamId, posiciones: [...c.posiciones] }) }
  await Promise.all(Array.from(porPersona).map(async ([memberId, p]) => {
    try { await sendPushToMember(memberId, { title: TITULO_CAMBIO_POSICION, body: textoCambioPosicion(p.posiciones, fecha), url: `/portal?servicio=${sv.id}&equipo=${p.teamId}`, tag: `posicion-${sv.id}` }) }
    catch (x: any) { console.error('[posicion-aviso] no se pudo avisar:', x?.message || x) }
  }))
  registrar(a, 'aviso-posicion', { servicio: sv.id, avisados: porPersona.size })
  return listo({ avisados: porPersona.size })
}
