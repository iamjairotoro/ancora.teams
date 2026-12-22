// Teléfono, abrir /home desde cero: los datos se piden AL MISMO TIEMPO que la sesión (/api/sesion) en vez de esperar su respuesta. Lo pedido queda aquí, en memoria y sin mostrarse: la pantalla solo lo toma cuando la puerta
// (lib/AuthGateContext.tsx) ya confirmó la sesión y el rol, y solo si es de LA MISMA cuenta. Permisos: los de siempre, los comprueba cada ruta en el servidor; esto no concede nada.
//   · /api/lider/inicio responde con el id de la cuenta que preguntó (cabecera X-Usuario-Id). Las dos peticiones salen juntas, con la misma sesión: si ese id no es el de la puerta, se descartan las dos.
//   · /api/admin/servicios-resumen es solo de administradores. Al abrir desde cero aún no se sabe el rol: para un líder responde 403 (sin datos) y aquí se descarta en silencio. Con el rol ya conocido no se adelanta nada
//     (la pantalla pide solo lo suyo), así que a un líder no se le vuelve a pedir.
//   · Cualquier falla = «no hay adelanto»: la pantalla lo pide como siempre, con su error y su «Reintentar». Se usa una sola vez, caduca, y no sirve si mientras tanto se guardó algo o se vació la caché.
import type { DatosInicio } from '@/lib/lider/inicio'
import type { ServicioResumen } from '@/lib/admin/resumenServicios'
import { pedirInicioConCuenta } from '@/lib/lider/pedirInicio'
import { generacionActual } from '@/lib/cache/datosMovil'

export const CADUCA_MS = 30000
type Adelanto = { inicio: Promise<{ datos: DatosInicio; usuario: string | null } | null>; resumen: Promise<ServicioResumen[] | null>; generacion: number; cuando: number; tomado: { inicio: boolean; resumen: boolean } }
let actual: Adelanto | null = null

async function pedirResumen(): Promise<ServicioResumen[] | null> {
  const r = await fetch('/api/admin/servicios-resumen', { cache: 'no-store' })
  if (!r.ok) return null
  const d = await r.json()
  return Array.isArray(d?.servicios) ? d.servicios : null
}

export function adelantarHome(): void {
  if (actual) return
  const yo: Adelanto = { inicio: pedirInicioConCuenta().catch(() => null), resumen: pedirResumen().catch(() => null), generacion: generacionActual(), cuando: Date.now(), tomado: { inicio: false, resumen: false } }
  actual = yo
  setTimeout(() => { if (actual === yo) actual = null }, CADUCA_MS)      // no se queda guardado: pasado el plazo se suelta, se haya usado o no
}

/** Sin sesión, sin permiso o en otra cuenta: lo adelantado no se usa. */
export function descartarAdelanto(): void { actual = null }

async function vigente(cual: 'inicio' | 'resumen', usuario: string | null): Promise<Adelanto | null> {
  const a = actual
  if (!a || !usuario || a.tomado[cual] || Date.now() - a.cuando > CADUCA_MS) return null
  a.tomado[cual] = true
  const i = await a.inicio
  return i && i.usuario === usuario && a === actual && a.generacion === generacionActual() ? a : null
}

export async function tomarInicio(usuario: string | null): Promise<DatosInicio | null> {
  const a = await vigente('inicio', usuario)
  return a ? (await a.inicio)?.datos ?? null : null
}

export async function tomarResumen(usuario: string | null): Promise<ServicioResumen[] | null> {
  const a = await vigente('resumen', usuario)
  if (!a) return null
  const s = await a.resumen
  return a === actual && a.generacion === generacionActual() ? s : null
}
