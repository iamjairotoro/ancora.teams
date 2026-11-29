// Tiempos de la pantalla de arranque (teléfono): se muestra SOLO si la carga pasa de ARRANQUE_ESPERA_MS, y una vez mostrada se mantiene hasta que termine el trazado del anillo (ARRANQUE_TRAZO_MS) antes de salir con un fundido de
// ARRANQUE_SALIDA_MS (= --anc-dur-fast de app/globals.css; una prueba los compara). Lógica pura: el hook que la usa es lib/useArranque.ts y el dibujo, components/arranque/PantallaArranque.tsx.
export const ARRANQUE_ESPERA_MS = 300
export const ARRANQUE_TRAZO_MS = 1600
export const ARRANQUE_SALIDA_MS = 160

/** espera: carga en curso, aún sin logo (solo el fondo del tema, para que no haya destello) · visible: logo animado · saliendo: fundido de salida · fuera: desmontada. */
export type FaseArranque = 'espera' | 'visible' | 'saliendo' | 'fuera'

/** Milisegundos que faltan, cuando la carga ya terminó, para empezar la salida: si el logo está visible hay que dejar completar el trazado (no se corta a mitad de dibujo); con «reducir movimiento» no hay trazado y sale al tiro. */
export function esperaAntesDeSalir(e: { fase: FaseArranque; ahora: number; desde: number; reducido: boolean }): number {
  if (e.fase !== 'visible' || e.reducido) return 0
  return Math.max(0, e.desde + ARRANQUE_TRAZO_MS - e.ahora)
}
