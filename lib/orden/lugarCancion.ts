// Dónde entra una canción nueva en el orden de un servicio: justo después del bloque «Canciones» (el que dejan las plantillas) o de la última canción que ya va seguida tras él; sin ese bloque, al final.
// La usan el servidor (líder, lib/lider/setlist.ts) y el teléfono del administrador (components/OrdenDelServicio.tsx). El escritorio sigue como siempre: convierte el bloque en la primera canción.
export const esBloqueCanciones = (b: { tipo: string; titulo?: string | null } | undefined): boolean => !!b && b.tipo === 'bloque' && b.titulo === 'Canciones'

/** El índice (0 = primero) en la lista YA ordenada. Con más de un bloque «Canciones», cuenta el primero. */
export function lugarDeCancionNueva(bloques: { tipo: string; titulo?: string | null }[]): number {
  const marca = bloques.findIndex(esBloqueCanciones); if (marca < 0) return bloques.length
  let i = marca + 1
  while (i < bloques.length && bloques[i].tipo === 'cancion') i++
  return i
}
