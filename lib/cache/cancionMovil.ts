// Las canciones ya abiertas en esta sesión, recordadas EN MEMORIA (lib/cache/datosMovil.ts), solo en teléfono: al volver a abrir una se ve al instante y se actualiza por detrás. Una petición por apertura; nunca en disco.
// `clave` null (escritorio, o sin persona u organización) = se pide como siempre y no se recuerda nada.
import { generacionActual, guardarCache, leerCache, olvidarTodo } from './datosMovil'

export const recursoCancion = (id: string): string => `cancion:${id}`

/** «nada» = esa canción ya no está (404) o el permiso cambió (401/403): lo que se veía se retira. «fallo» = sin red o error del servidor: lo que se veía se queda. */
export type RespuestaCancion<D> = { tipo: 'ok'; datos: D; igual: boolean } | { tipo: 'nada' } | { tipo: 'fallo' }

export async function pedirCancion<D>(clave: string | null, pedir: () => Promise<Response>, valida: (d: any) => boolean = Boolean): Promise<RespuestaCancion<D>> {
  const desde = generacionActual()
  try {
    const r = await pedir()
    if (r.status === 401 || r.status === 403) { olvidarTodo(); return { tipo: 'nada' } }
    if (r.status === 404) { guardarCache(clave, null, generacionActual()); return { tipo: 'nada' } }
    const datos = r.ok ? await r.json() : null
    if (!valida(datos)) return { tipo: 'fallo' }
    const previa = leerCache<D>(clave), igual = !!previa && JSON.stringify(previa) === JSON.stringify(datos)
    guardarCache(clave, datos, desde)
    return { tipo: 'ok', datos, igual }
  } catch { return { tipo: 'fallo' } }
}
