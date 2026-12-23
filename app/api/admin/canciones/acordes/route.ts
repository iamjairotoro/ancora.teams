// Editor de acordes (etapa C2). GET carga la canción para editar; POST guarda en formato 2. Llave de servicio; la seguridad la da `autorizarCancion`: la organización sale de la
// CANCIÓN, nunca de un parámetro. Sin sesión 401; sin rol, otra organización o canción que no existe, el MISMO 403 genérico (no se filtra si la canción existe). Entran el administrador y el líder de un equipo activo con biblioteca.
// Lo que se valida, se planifica y se escribe vive en lib/admin/guardarAcordes.ts (nada se borra: ver su encabezado).
import { MSG } from '@/lib/textos/mensajes'
import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { autorizarCancion as autorizar, quienGuarda } from '@/lib/admin/autorizarCancion'
import { construirCarga, emparejar, escribir, huellaDelOrden, leerEstado, planificar, seccionesDelArregloAfectadas, sePuedeImportar, textosCoinciden, validarCuerpo, yaReemplazada } from '@/lib/admin/guardarAcordes'
import { armarHojaFicha } from '@/lib/admin/hojaFicha'
import { leerRespaldos, versionesDe } from '@/lib/admin/versiones'
import { esTonoValido } from '@/lib/tonos'
import { TEXTOS_EDITOR } from '@/lib/textos/editorAcordes'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: NO_STORE })

export async function GET(req: NextRequest) {
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID.test(id)) return respuesta({ error: `${MSG.valorNoValido} en id` }, 400)
  let admin; try { admin = createAdminSupabase() } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
  const respaldos = leerRespaldos(admin, id).catch(() => null)
  const a = await autorizar(admin, id)
  if (!a.ok) return a.response
  // Para la ficha de administradora: la hoja con acordes que ve el músico. Si calcularla falla, el editor no se entera (sigue recibiendo `cancion`) y la ficha muestra la letra de siempre.
  let hojaFicha = null
  try { hojaFicha = armarHojaFicha(a.estado) } catch { hojaFicha = null }
  // ¿Hay una versión anterior a la que volver? Solo eso: la lista la da /versiones. Si no se pudo saber, no se ofrece.
  let hayVersiones = false
  try { const f = await respaldos; hayVersiones = !!f && versionesDe(a.estado, f, new Map()).length > 0 } catch { hayVersiones = false }
  return respuesta({ cancion: construirCarga(a.estado), hojaFicha, hayVersiones }, 200)
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const v = validarCuerpo(body)
  if (!v.ok) return respuesta({ error: `${MSG.valorNoValido} en ${v.campo}` }, 400)
  const d = v.datos
  let admin; try { admin = createAdminSupabase() } catch { return respuesta({ error: MSG.servicioNoDisponible }, 503) }
  const a = await autorizar(admin, d.songId)
  if (!a.ok) return a.response
  if (!d.tono || !esTonoValido(d.tono)) return respuesta({ error: TEXTOS_EDITOR.faltaTono, campo: 'tono' }, 400)
  if (!textosCoinciden(d.letra, d.secciones)) return respuesta({ error: `${MSG.valorNoValido} en secciones` }, 400)
  if (d.importar && !sePuedeImportar(a.estado, d)) return respuesta({ error: TEXTOS_EDITOR.yaTieneLetra, campo: 'importar' }, 409)      // importar nunca pisa una canción que ya tiene letra o partes
  if (d.reemplazar && yaReemplazada(a.estado, d)) return respuesta({ ok: true, huella: construirCarga(a.estado).huella }, 200)      // un reintento de lo que ya quedó: nada que escribir
  if (construirCarga(a.estado).huella !== d.base || (d.baseOrden !== undefined && d.baseOrden !== huellaDelOrden(a.estado))) return respuesta({ error: TEXTOS_EDITOR.huboCambios, campo: 'base' }, 409)
  // De quién es cada parte: si el cuerpo trae una identidad que no existe o es de otra canción, o si no se puede saber sin adivinar, se rechaza TODO y no se escribe nada. Recargar lo arregla (el editor vuelve a cargar cada parte con su identidad).
  if (!emparejar(a.estado, d).ok) return respuesta({ error: TEXTOS_EDITOR.huboCambios, campo: 'partes' }, 409)
  // Un guardado que desactiva (o cambia de tipo) una sección que el arreglo usa solo sigue con confirmación explícita; sin ella, 409 con el detalle y NADA escrito.
  // Quien manda `baseOrden` ya vio el orden entero y lo que quitó: no hay nada escondido que confirmar.
  const afectadas = d.baseOrden ? [] : seccionesDelArregloAfectadas(a.estado, d)
  if (afectadas.length && d.confirmarArreglo !== true) return respuesta({ error: TEXTOS_EDITOR.arregloAfectado, campo: 'arreglo', afectadas }, 409)
  const r = await escribir(admin, a.estado, planificar(a.estado, d, new Date(), randomUUID, await quienGuarda(admin, a.email)))
  if (!r.ok && r.motivo === 'cambio') return respuesta({ error: TEXTOS_EDITOR.huboCambios, campo: 'base' }, 409)      // alguien guardó entre la lectura y este momento
  if (!r.ok && r.motivo === 'nada') return respuesta({ error: TEXTOS_EDITOR.sinRespaldo, campo: 'respaldo', parcial: false }, 500)          // no se escribió nada (el respaldo falló, o la función de la base deshizo todo)
  if (!r.ok) return respuesta({ error: TEXTOS_EDITOR.guardadoIncompleto, parcial: r.motivo === 'aMedias' && r.hechas > 0 }, 500)
  const despues = await leerEstado(admin, d.songId).catch(() => null)
  return respuesta({ ok: true, huella: despues ? construirCarga(despues).huella : null }, 200)
}
