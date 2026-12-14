// Server-Timing de las rutas AUTENTICADAS (líder y portal): cuánto tarda cada tramo en el servidor, para saber dónde se va el tiempo sin adivinar. Solo mide; no cambia ninguna respuesta ni ningún dato.
// Rutas que lo emiten: /api/lider/servicio y /api/lider/asignar (tramos sesion, lectura, validacion, escritura) y las del portal /api/portal/me, /api/all-services, /api/all-songs, /api/portal/favoritos
// y /api/portal/bloqueos (tramos auth y los de lectura que se nombran abajo). Los tramos que corren EN PARALELO se miden cada uno por separado: su suma puede pasar de `total`; el que más pesa es el cuello.
// Nombres GENÉRICOS (sesion, lectura, validacion, escritura, total): nunca ids, nombres ni datos. Solo lo llevan las respuestas de quien ya pasó la validación de sesión (un 401 o 403 no trae la cabecera).
// APAGAR: variable de entorno SERVER_TIMING=0 (apaga todas) o LIDER_SERVER_TIMING=0 (el nombre de antes, vale igual) (en Vercel: Settings → Environment Variables, y volver a desplegar). Sin esas variables, o con cualquier otro valor, está encendido.
// LEER: en el navegador (Network → la petición → Timing → «Server Timing») o con `curl -i`; Vercel no lo muestra en su panel. El «refetch» de la pantalla es la propia petición GET /api/lider/servicio que sigue a una escritura.
export type Tramo =
  | 'sesion' | 'lectura' | 'validacion' | 'escritura'
  // portal: la identidad (auth) y cada lectura grande de /api/portal/me
  | 'auth' | 'miembro' | 'armado' | 'equipos' | 'administracion' | 'cumpleanos' | 'biblioteca' | 'favoritos' | 'bloqueos'
  // inicio del líder: la lectura de todo /home en una llamada
  | 'inicio'

export const timingActivo = (): boolean => process.env.LIDER_SERVER_TIMING !== '0' && process.env.SERVER_TIMING !== '0'

export interface Tiempos {
  /** Empieza a medir un tramo y devuelve la función que lo cierra. Un tramo medido varias veces se suma. */
  tramo(nombre: Tramo): () => void
  /** Las cabeceras de la respuesta: `Server-Timing` (vacío si está apagado o no se midió nada). */
  cabeceras(): Record<string, string>
}

export function crearTiempos(ahora: () => number = () => performance.now()): Tiempos {
  const activo = timingActivo(), inicio = ahora(), suma = new Map<Tramo, number>()
  return {
    tramo(nombre) { const t0 = ahora(); return () => { suma.set(nombre, (suma.get(nombre) ?? 0) + (ahora() - t0)) } },
    cabeceras() {
      if (!activo || suma.size === 0) return {} as Record<string, string>
      const partes = Array.from(suma.entries()).map(([n, ms]) => `${n};dur=${ms.toFixed(1)}`)
      partes.push(`total;dur=${(ahora() - inicio).toFixed(1)}`)
      return { 'Server-Timing': partes.join(', ') }
    },
  }
}

/** Mide lo que tarda una promesa y la devuelve igual (mismo valor, mismo error). Un tramo medido varias veces se suma. */
export async function medir<T>(t: Tiempos, nombre: Tramo, trabajo: PromiseLike<T>): Promise<T> {
  const fin = t.tramo(nombre)
  try { return await trabajo } finally { fin() }
}

/** Agrega la cabecera Server-Timing a una respuesta ya armada (si está encendido y se midió algo). Devuelve la misma respuesta. */
export function conTiempos<R extends { headers: any }>(respuesta: R, t: Tiempos): R {
  for (const [k, v] of Object.entries(t.cabeceras())) {
    if (typeof respuesta.headers?.set === 'function') respuesta.headers.set(k, v)      // NextResponse real
    else if (respuesta.headers && typeof respuesta.headers === 'object') respuesta.headers[k] = v   // objeto plano (las respuestas simuladas de las pruebas)
  }
  return respuesta
}
