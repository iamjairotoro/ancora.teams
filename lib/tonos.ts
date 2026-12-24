// Los tonos de la app: una sola fuente para TODOS los selectores (Canciones, Orden del servicio y portal), la ruta /api/service-blocks y la base.
// Se ofrecen dos grupos, «Mayores» y «Menores», de doce tonos cada uno y con UN solo nombre por nota. La base admite también los nombres de antes (A#, F#, Dbm, G#…): el formato es el de migrations/054b-restricciones-de-tono.sql.
// Un tono guardado con un nombre de antes se MUESTRA y se elige con su equivalente (`tonoVisto`); lo guardado no se toca hasta que la persona guarde otro cambio. Suena igual y los grados son los mismos: es la misma nota.
// Vacío («sin tono») es válido. Mayúsculas y sin espacios: «sol», «Sol», «G/A» o « C» no son tonos.
export const TONOS: readonly string[] = ['A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab']
export const TONOS_MENORES: readonly string[] = ['Am', 'Bbm', 'Bm', 'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m']
export const TONO_FORMATO = /^([A-G][#b]?m?)?$/
/** true si es un texto con el formato de tono (o vacío). null y undefined no son texto: quien los admita debe comprobarlo antes. */
export const esTonoValido = (v: unknown): v is string => typeof v === 'string' && TONO_FORMATO.test(v)

const EQUIVALENTE: Readonly<Record<string, string>> = { 'A#': 'Bb', 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', Cb: 'B', 'B#': 'C', Fb: 'E', 'E#': 'F',
  'A#m': 'Bbm', Dbm: 'C#m', 'D#m': 'Ebm', Gbm: 'F#m', Abm: 'G#m', Cbm: 'Bm', 'B#m': 'Cm', Fbm: 'Em', 'E#m': 'Fm' }
/** Con qué nombre se ve un tono guardado: «F#» → «Gb», «Abm» → «G#m». Lo que no se reconozca queda como está; vacío o null → «». */
export const tonoVisto = (t: string | null | undefined): string => (t ? EQUIVALENTE[t] ?? t : '')

/** ¿El tono es menor («Am», «C#m»)? Solo mira el formato: quien lo llame ya validó el tono. */
export const esTonoMenor = (t: string): boolean => t.endsWith('m')
export type GrupoTonos = { nombre: 'Mayores' | 'Menores'; tonos: readonly string[]; apagado: boolean }
/** Lo que ofrece un selector (components/OpcionesTono.tsx). `tonos` son los que ya tiene la canción (el elegido, el original…): uno que no esté en ningún grupo va suelto y primero, para que el selector nunca quede vacío.
 *  `cancion`: el tono de la canción al elegir el de un servicio; el grupo del otro modo va apagado (tonoDeLectura lo ignoraría). */
export function gruposDeTono(tonos: (string | null | undefined)[], cancion?: string | null): { raros: string[]; grupos: GrupoTonos[] } {
  const vistos = tonos.map(tonoVisto).filter(Boolean), c = tonoVisto(cancion)
  return {
    raros: vistos.filter((t, i) => TONOS.indexOf(t) < 0 && TONOS_MENORES.indexOf(t) < 0 && vistos.indexOf(t) === i),
    grupos: [{ nombre: 'Mayores', tonos: TONOS, apagado: !!c && esTonoMenor(c) }, { nombre: 'Menores', tonos: TONOS_MENORES, apagado: !!c && !esTonoMenor(c) }],
  }
}
/** ¿Pasar de un tono a otro cambia entre mayor y menor? No es transportar: es decir de otra forma en qué tono está la canción. */
export const cambiaDeModo = (de: string | null | undefined, a: string | null | undefined): boolean => !!de && !!a && esTonoMenor(de) !== esTonoMenor(a)
/** Los tonos que se pueden elegir para una canción en este tono: solo los de SU modo (Em ofrece menores; G, mayores). El tono de una canción en otro modo no es una transposición, es otra canción. */
export const tonosDelMismoModo = (t: string): readonly string[] => (esTonoMenor(t) ? TONOS_MENORES : TONOS)
/** ¿`candidato` es un tono válido y del mismo modo que `base`? */
export const mismoModo = (base: string, candidato: unknown): candidato is string => typeof candidato === 'string' && candidato !== '' && esTonoValido(candidato) && esTonoMenor(base) === esTonoMenor(candidato)
