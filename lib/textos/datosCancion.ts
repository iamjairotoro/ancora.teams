// Textos de la ficha de la canción en teléfono: la línea de datos, la hoja «Datos» y la hoja «Lectura».
import { tonicaMayor } from '@/lib/acordes'
import { mismaTonica } from '@/lib/regrado'
import { esTonoMenor, tonoVisto } from '@/lib/tonos'
import type { Song } from '@/lib/types'

export const TEXTOS_DATOS = {
  titulo: 'Datos', editarDatos: 'Editar datos', agregarDatos: 'Agregar artista, tono y bpm',
  tono: 'Tono', bpm: 'BPM', compas: 'Compás', masDatos: 'Más datos', guardar: 'Guardar', guardando: 'Guardando…',
  // cambiar el tono de una canción con acordes
  tonoPregunta: '¿Qué hacemos con los acordes?',
  transportar: 'Transportar los acordes', transportarAyuda: (de: string, a: string) => `La canción pasa a tocarse en ${a}. Donde decía ${de} dirá ${a}.`,
  corregir: 'Solo corregir el tono escrito', corregirAyuda: (de: string) => `El tono estaba mal anotado. Los acordes quedan como están: ${de} sigue siendo ${de}.`,
  elegirAcordes: 'Elige qué hacer con los acordes.', faltaTono: 'Esta canción tiene acordes: necesita un tono.',
  noTransporta: 'De un tono mayor a uno menor no se transporta. Vuelve a abrir la canción e inténtalo otra vez.',
  noLegibles: 'Esta canción tiene acordes que no se pueden cambiar desde aquí. Cambia el tono desde «Editar».',
  // otra persona guardó antes · un guardado que falla
  conflicto: 'Otra persona cambió estos datos mientras los editabas.', conflictoVer: 'Ver lo guardado', conflictoMio: 'Guardar lo mío', conflictoRepetir: 'Otra persona cambió estos datos mientras los editabas, y no guardamos nada. Si guardas otra vez, quedan los tuyos.',
  errorNadaCambio: 'No se pudieron guardar los datos. Nada cambió: tus cambios siguen aquí, inténtalo de nuevo.',
  errorAMedias: 'El guardado se cortó a la mitad y los acordes pueden no verse. La letra y los acordes de antes tienen respaldo: no hagas más cambios en esta canción y avisa a soporte.',
  errorRed: 'No se pudo confirmar el guardado. Revisa tu conexión e inténtalo de nuevo.',
  salir: 'Tienes cambios sin guardar.', seguir: 'Seguir editando', descartar: 'Descartar',
  faltanLegales: (ccli: boolean, copyright: boolean) => `Faltan datos legales: ${!ccli && !copyright ? 'CCLI y copyright' : !ccli ? 'CCLI' : 'copyright'}.`,
  ytCorregir: 'Corregir el enlace', ytIgual: 'Guardar de todos modos',
  // la cápsula y la hoja de lectura
  capsula: 'Acciones de la canción', adjuntos: (n: number) => (n > 0 ? `Adjuntos · ${n}` : 'Adjuntos'), lectura: 'Lectura', mas: 'Más acciones de la canción', lecturaAyuda: 'Cómo ves tú las canciones',
} as const

/** «Grupo, tono F, 74 bpm, 4/4»: solo lo que la canción tiene. '' si no tiene nada. */
export const lineaDeDatos = (c: Pick<Song, 'artista' | 'tono_original' | 'bpm' | 'compas'>): string =>
  [c.artista?.trim(), c.tono_original ? `tono ${tonoVisto(c.tono_original)}` : '', c.bpm ? `${c.bpm} bpm` : '', c.compas].filter(Boolean).join(', ')

/** Lo que pasa con los acordes al ir de mayor a menor, o al revés: siguen sonando igual. En números, el 1 es la tónica del relativo mayor (lib/acordes.ts). */
export const cambioDeModo = (de: string, a: string): string => {
  const menor = esTonoMenor(a), t = tonicaMayor(a), igual = mismaTonica(de, a)
  return `La canción pasa a estar en ${menor ? 'menor' : 'mayor'} (${a}). Los acordes siguen sonando igual: no se vuelven ${menor ? 'menores' : 'mayores'} ni se transportan. ${igual ? 'En números tampoco cambia nada.' : `En números, el 1 pasa a ser ${t}.`} Si un servicio la tiene en un tono ${menor ? 'mayor' : 'menor'}, los músicos la verán en ${a} hasta que elijas allí un tono ${menor ? 'menor' : 'mayor'}.`
}
