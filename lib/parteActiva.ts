// Qué parte se marca en la tira mientras se desplaza la canción (editor del teléfono y lectura del músico): la última cuyo borde de arriba ya llegó a la línea de lectura.
// Las últimas partes no pueden subir hasta esa línea. Desde que llega la última que sí puede, la línea baja poco a poco hasta el borde de abajo: así todas se marcan alguna vez, y al llegar al final, la última.
/** `tops`: el borde de arriba de cada parte, en la pantalla, en orden (null = no está). `arriba` y `abajo`: la línea de lectura y el borde visible. `pos` de `recorrido`: cuánto se ha desplazado. */
export function lineaActiva(o: { tops: readonly (number | null)[]; arriba: number; abajo: number; pos: number; recorrido: number }): number {
  const llegadas = o.tops.filter((t): t is number => t !== null).map(t => o.pos + t - o.arriba), alcanzan = llegadas.filter(y => y <= o.recorrido), desde = Math.max(0, ...alcanzan)
  const falta = alcanzan.length < llegadas.length && o.recorrido > 0, tramo = o.recorrido - desde
  return !falta || o.pos < desde ? o.arriba : o.arriba + (o.abajo - o.arriba) * (tramo > 0 ? Math.min(1, (o.pos - desde) / tramo) : 1)
}

/** La parte que se tocó en la tira: manda mientras dura el salto y hasta que la persona se desplaza. El dedo y la rueda la sueltan enseguida (`current = null`); lo que desplaza sin ellos (tocar la barra de estado del iPhone, el lector de pantalla, el teclado)
 *  la suelta cuando el salto ya se asentó y la pantalla se mueve más allá. `donde`: la posición del desplazamiento. Se usa como una ref. */
export interface Toque { current: number | null; mover: () => void; fin: () => void }
export const REPOSO_MS = 250, HOLGURA_PX = 48
export function toqueDeTira(donde: () => number): Toque {
  let parte: number | null = null, asiento: number | null = null, t: ReturnType<typeof setTimeout> | undefined
  const reposar = () => { if (t) clearTimeout(t); t = setTimeout(() => { asiento = donde() }, REPOSO_MS) }, fin = () => { if (t) clearTimeout(t); t = undefined }
  return {
    get current() { return parte }, set current(i: number | null) { parte = i; asiento = null; if (i === null) fin(); else reposar() },
    mover() { if (parte === null) return; if (asiento === null) reposar(); else if (Math.abs(donde() - asiento) > HOLGURA_PX) this.current = null },
    fin,
  }
}
