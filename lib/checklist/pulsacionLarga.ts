// «Mantener apretado» para levantar un ítem o un bloque (teléfono): si el dedo se queda quieto `ms` milisegundos se activa; si se mueve más de `tolerancia` píxeles ANTES, se cancela (es un scroll). Lógica pura: el temporizador se puede inyectar para probarla.
export interface Temporizador { poner: (f: () => void, ms: number) => unknown; quitar: (h: unknown) => void }
const REAL: Temporizador = { poner: (f, ms) => setTimeout(f, ms), quitar: h => clearTimeout(h as ReturnType<typeof setTimeout>) }

export function crearPulsacionLarga(alActivar: (x: number, y: number) => void, opciones: { ms?: number; tolerancia?: number; temporizador?: Temporizador } = {}) {
  const ms = opciones.ms ?? 300, tol = opciones.tolerancia ?? 8, t = opciones.temporizador ?? REAL
  let h: unknown = null, x0 = 0, y0 = 0, activa = false, enCurso = false
  const parar = () => { if (h !== null) { t.quitar(h); h = null } }
  return {
    abajo(x: number, y: number) { parar(); x0 = x; y0 = y; activa = false; enCurso = true; h = t.poner(() => { h = null; if (enCurso) { activa = true; alActivar(x0, y0) } }, ms) },
    /** Devuelve true si este movimiento canceló la espera (el dedo se fue: es scroll). */
    mueve(x: number, y: number): boolean { if (!enCurso || activa) return false; if (Math.hypot(x - x0, y - y0) > tol) { parar(); enCurso = false; return true } return false },
    /** Termina el gesto; devuelve si llegó a activarse. */
    suelta(): boolean { const a = activa; parar(); enCurso = false; activa = false; return a },
    cancela() { parar(); enCurso = false; activa = false },
    activa: () => activa,
  }
}
