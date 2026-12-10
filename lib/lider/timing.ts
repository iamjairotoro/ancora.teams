// Server-Timing de las rutas AUTENTICADAS del líder (/api/lider/servicio y /api/lider/asignar): cuánto tarda cada tramo en el servidor, para saber dónde se va el tiempo sin adivinar. Solo mide; no cambia ninguna respuesta ni ningún dato.
// Nombres GENÉRICOS (sesion, lectura, validacion, escritura, total): nunca ids, nombres ni datos. Solo lo llevan las respuestas de quien ya pasó la validación de sesión (un 401 o 403 no trae la cabecera).
// APAGAR: variable de entorno LIDER_SERVER_TIMING=0 (en Vercel: Settings → Environment Variables, y volver a desplegar). Sin esa variable, o con cualquier otro valor, está encendido.
// LEER: en el navegador (Network → la petición → Timing → «Server Timing») o con `curl -i`; Vercel no lo muestra en su panel. El «refetch» de la pantalla es la propia petición GET /api/lider/servicio que sigue a una escritura.
export type Tramo = 'sesion' | 'lectura' | 'validacion' | 'escritura'

export const timingActivo = (): boolean => process.env.LIDER_SERVER_TIMING !== '0'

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
