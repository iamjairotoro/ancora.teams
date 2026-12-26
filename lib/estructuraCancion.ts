// La ESTRUCTURA como lista de CLAVES de parte (`claveDeParte`: su nombre + su lugar entre las de igual nombre), que es como la guardan una importación y los borradores. El editor del teléfono lleva el orden dentro del documento (lib/ordenPartes.ts).
// · Se guarda en `songs.default_arrangement` ({sectionId, label, repeat}, lo que lee la lectura del músico): las referencias SEGUIDAS a la misma parte se comprimen en UNA entrada con `repeat` (de 1 a 9); las no seguidas son entradas separadas.
// · La estructura por defecto (cada parte una vez y en el orden del texto) NO escribe arreglo: la lectura usa las secciones en orden, como siempre.
import { claveDeParte, REPETICION_MAX, type EntradaArreglo } from '@/lib/arregloCancion'

/** Tope de referencias en una estructura (los círculos de la tira). */
export const MAX_PASOS = 60
/** Tope de referencias seguidas a la misma parte que caben en UNA entrada del arreglo (el `repeat` máximo). */
export const MAX_SEGUIDAS = REPETICION_MAX

/** La estructura: una clave de parte por paso, en orden. */
export type Estructura = string[]

/** Las claves de las partes del texto, en su orden. */
export const clavesDeLasPartes = (nombres: string[]): string[] => nombres.map((_, i) => claveDeParte(nombres, i))

/** La estructura por defecto: cada parte una vez, en el orden del texto. */
export const estructuraPorDefecto = (nombres: string[]): Estructura => clavesDeLasPartes(nombres)

const iguales = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

/** ¿Esta estructura es la de por defecto de estas partes? (Solo entonces no se escribe arreglo.) */
export const esPorDefecto = (est: Estructura, nombres: string[]): boolean => iguales(est, estructuraPorDefecto(nombres))

/** La estructura bien formada para estas partes: se sueltan las referencias a partes que ya no existen (y las que sobran sobre el tope) y las partes que no aparecen entran al final, en el orden del texto. */
export function normalizar(est: Estructura, nombres: string[]): Estructura {
  const claves = clavesDeLasPartes(nombres), validas = new Set(claves)
  const sig = est.filter(c => validas.has(c)).slice(0, MAX_PASOS)
  for (const c of claves) if (!sig.includes(c) && sig.length < MAX_PASOS) sig.push(c)
  return sig
}

/** Las entradas {indice, repeat} que se mandan al servidor (el índice es el de la parte en el texto): las referencias seguidas a la misma parte van en UNA entrada (hasta 9; una tanda más larga se parte); las no seguidas, en entradas separadas. */
export function aEntradas(est: Estructura, nombres: string[]): EntradaArreglo[] {
  const indice = new Map(clavesDeLasPartes(nombres).map((c, i) => [c, i] as const)), out: EntradaArreglo[] = []
  for (const c of est) {
    const i = indice.get(c)
    if (i === undefined) continue
    const ult = out[out.length - 1]
    if (ult && ult.indice === i && ult.repeat < MAX_SEGUIDAS) ult.repeat++
    else out.push({ indice: i, repeat: 1 })
  }
  return out
}

/** Las mismas entradas en su forma CANÓNICA (la que guarda el servidor): se expanden a una referencia por paso y se vuelven a comprimir; así dos entradas seguidas a la misma parte se funden (hasta 9) y una tanda larga se parte. El servidor no se fía de que el cliente comprima bien. */
export function compactar(entradas: EntradaArreglo[]): EntradaArreglo[] {
  const out: EntradaArreglo[] = []
  for (const e of entradas) for (let k = 0; k < e.repeat; k++) {
    const ult = out[out.length - 1]
    if (ult && ult.indice === e.indice && ult.repeat < MAX_SEGUIDAS) ult.repeat++
    else out.push({ indice: e.indice, repeat: 1 })
  }
  return out
}

/** ¿Estas entradas (ya compactadas) son la estructura de por defecto de `n` partes: cada una una vez y en orden? */
export const entradasPorDefecto = (entradas: EntradaArreglo[], n: number): boolean => entradas.length === n && entradas.every((e, i) => e.indice === i && e.repeat === 1)

/** Lo que se manda al guardar: `undefined` si la estructura (normalizada) es la de por defecto (entonces NO se manda nada y la canción queda sin arreglo propio); si no, las entradas. */
export function estructuraParaGuardar(est: Estructura, nombres: string[]): EntradaArreglo[] | undefined {
  const n = normalizar(est, nombres)
  return esPorDefecto(n, nombres) ? undefined : aEntradas(n, nombres)
}
