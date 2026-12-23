// Una versión guardada de una canción, tal como la muestra la hoja «Volver a la versión anterior» del teléfono. Sin servidor.
/** Qué tiene de distinto una versión frente a lo que hay ahora, en el orden en que se dice. */
export const DISTINTO = ['letra', 'acordes', 'tono', 'partes', 'orden'] as const
export type Distinto = (typeof DISTINTO)[number]
export type ParteVersion = { nombre: string; lineas: string[] }
/** `fecha`: cuándo se cambió por la siguiente. `por`: quién hizo ese cambio (null = no se sabe). `partes`: en el orden que veía el músico; vacía si la canción solo tenía letra. */
export type Version = { id: string; fecha: string; por: string | null; tono: string; letra: string; partes: ParteVersion[]; distinto: Distinto[] }
export type Versiones = { versiones: Version[]; guardadas: number; huella: string; orden: string }
