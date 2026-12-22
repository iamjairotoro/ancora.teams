// Teléfono: el portal se dibuja con la PRIMERA RONDA (mi agenda y los servicios), sin esperar canciones, favoritas ni bloqueos: cada una de esas partes muestra su propio estado de carga. Puro, con pruebas.
//   · Con una canción en la dirección (enlace directo o recarga con ?cancion=) se espera todo, como siempre: si no, se vería un momento la pantalla equivocada.
//   · Una recarga con la pantalla ya dibujada no cambia nada. El escritorio espera todo, como siempre.
export const dibujarConPrimeraRonda = (a: { esRecarga: boolean; telefono: boolean; cancionEnUrl: boolean }): boolean => a.telefono && !a.esRecarga && !a.cancionEnUrl

/** Mientras el catálogo viene en camino, las canciones del orden de los servicios se pueden abrir igual (se verá su espera): ya se sabe que existen. */
export function cancionesDeLosServicios(entradas: { setlist?: unknown }[]): Set<string> {
  const out = new Set<string>()
  for (const e of entradas) if (Array.isArray(e.setlist)) for (const b of e.setlist as any[]) { const id = b?.song_id ?? b?.song?.id; if (b?.tipo === 'cancion' && typeof id === 'string') out.add(id) }
  return out
}

/** ¿Teléfono (≤ 768 px) en este momento? La misma medida que useTelefonoYa, para usarla dentro de la carga. */
export const esTelefonoAhora = (): boolean => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
