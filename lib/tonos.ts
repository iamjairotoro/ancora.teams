// Los tonos de la app: una sola fuente para TODOS los selectores (Canciones, Orden del servicio y portal), la ruta /api/service-blocks y la base.
// Se ofrecen doce tonos mayores, en este orden y con UN solo nombre por nota. La base admite también los nombres de antes (A#, C#, D#, F#, G#) y los menores: el formato es el de migrations/054b-restricciones-de-tono.sql.
// Un tono guardado con un nombre de antes se MUESTRA y se elige con su equivalente (`tonoVisto`); lo guardado no se toca hasta que la persona guarde otro cambio. Suena igual y los grados son los mismos: es la misma nota.
// Vacío («sin tono») es válido. Mayúsculas y sin espacios: «sol», «Sol», «G/A» o « C» no son tonos.
export const TONOS: readonly string[] = ['A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab']
/** Los menores, tal como estaban. Solo se ofrecen cuando la canción YA está en un tono menor. */
export const TONOS_MENORES: readonly string[] = ['A', 'A#', 'Bb', 'B', 'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab'].map(n => `${n}m`)
export const TONO_FORMATO = /^([A-G][#b]?m?)?$/
/** true si es un texto con el formato de tono (o vacío). null y undefined no son texto: quien los admita debe comprobarlo antes. */
export const esTonoValido = (v: unknown): v is string => typeof v === 'string' && TONO_FORMATO.test(v)

const EQUIVALENTE: Readonly<Record<string, string>> = { 'A#': 'Bb', 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', Cb: 'B', 'B#': 'C', Fb: 'E', 'E#': 'F' }
/** Con qué nombre se ve un tono guardado: «F#» → «Gb». Los menores y lo que no se reconozca quedan como están; vacío o null → «». */
export const tonoVisto = (t: string | null | undefined): string => (t ? EQUIVALENTE[t] ?? t : '')

/** ¿El tono es menor («Am», «C#m»)? Solo mira el formato: quien lo llame ya validó el tono. */
export const esTonoMenor = (t: string): boolean => t.endsWith('m')
/** Lo que ofrece un selector: los doce. `tonos` son los que ya tiene la canción (el elegido, el original…): si alguno es menor se agregan los menores, y uno que no esté en la lista va primero, para que el selector nunca quede vacío. */
export function opcionesDeTono(...tonos: (string | null | undefined)[]): readonly string[] {
  const vistos = tonos.map(tonoVisto).filter(Boolean), lista = vistos.some(esTonoMenor) ? TONOS.concat(TONOS_MENORES) : TONOS
  const raros = vistos.filter((t, i) => lista.indexOf(t) < 0 && vistos.indexOf(t) === i)
  return raros.length ? raros.concat(lista) : lista
}
/** Los tonos que se pueden elegir para una canción en este tono: solo los de SU modo (Em ofrece menores; G, mayores). El tono de una canción en otro modo no es una transposición, es otra canción. */
export const tonosDelMismoModo = (t: string): readonly string[] => (esTonoMenor(t) ? TONOS_MENORES : TONOS)
/** ¿`candidato` es un tono válido y del mismo modo que `base`? */
export const mismoModo = (base: string, candidato: unknown): candidato is string => typeof candidato === 'string' && candidato !== '' && esTonoValido(candidato) && esTonoMenor(base) === esTonoMenor(candidato)
