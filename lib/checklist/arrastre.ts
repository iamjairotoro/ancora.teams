// Arrastrar ítems y bloques del checklist del líder (teléfono): la lógica PURA de «adónde cae» lo que se arrastra y de «un paso con el teclado». La pantalla mide el dibujo y llama a estas funciones; aquí no hay nada del navegador.
// Un ítem solo puede caer en un bloque de SU posición (las posiciones son fijas): quien llama le pasa únicamente los bloques de esa posición.

export interface Destino { grupoId: string | null; indice: number }
/** Un bloque tal como se ve ahora: su caja (arriba y abajo) y el centro vertical de cada ítem REAL (sin el hueco ni lo arrastrado), en orden. */
export interface GeomBloque { grupoId: string | null; top: number; bottom: number; centros: number[] }
export interface GrupoIds { grupoId: string | null; ids: string[] }

/**
 * El lugar nuevo del hueco dentro de una lista cuando el puntero está en `y`: el hueco solo pasa a un vecino cuando el puntero cruza el CENTRO de ese vecino (así no parpadea
 * entre dos lugares). `actual` = el índice del hueco (0 = antes del primero real); `centros` = los centros de los ítems reales.
 */
export function indiceHermano(y: number, actual: number, centros: number[]): number {
  let k = Math.max(0, Math.min(actual, centros.length))
  while (k > 0 && y < centros[k - 1]) k--
  while (k < centros.length && y > centros[k]) k++
  return k
}

/** Adónde cae el ítem con el puntero en `y`: en el bloque cuya caja contiene `y` (si es otro, entra por donde está el puntero; si es el mismo, se mueve entre sus vecinos). Fuera de todo bloque no cambia. */
export function destinoItem(y: number, actual: Destino, bloques: GeomBloque[]): Destino {
  const b = bloques.find(x => y >= x.top && y <= x.bottom); if (!b) return actual
  if (b.grupoId !== actual.grupoId) return { grupoId: b.grupoId, indice: b.centros.filter(c => c < y).length }
  return { grupoId: b.grupoId, indice: indiceHermano(y, actual.indice, b.centros) }
}

/** Lo mismo para reordenar bloques: `centros` = el centro de cada bloque REAL (sin el arrastrado). */
export const destinoBloque = indiceHermano

/** Las listas con `id` sacado de donde estaba y puesto en `destino` (el índice cuenta sin él). Nunca pierde ni repite ids; un grupo de destino que no existe deja todo igual. */
export function colocar(grupos: GrupoIds[], id: string, destino: Destino): GrupoIds[] {
  if (!grupos.some(g => g.grupoId === destino.grupoId) || !grupos.some(g => g.ids.includes(id))) return grupos.map(g => ({ ...g, ids: [...g.ids] }))
  return grupos.map(g => {
    const ids = g.ids.filter(x => x !== id)
    if (g.grupoId === destino.grupoId) ids.splice(Math.max(0, Math.min(destino.indice, ids.length)), 0, id)
    return { ...g, ids }
  })
}

/** Dónde está `id` ahora: su bloque y su lugar. */
export function lugarDe(grupos: GrupoIds[], id: string): Destino | null {
  for (const g of grupos) { const i = g.ids.indexOf(id); if (i >= 0) return { grupoId: g.grupoId, indice: i } }
  return null
}

/** Un paso con el teclado (-1 = arriba, 1 = abajo) desde `actual`: dentro del bloque y, al llegar al borde, al bloque vecino (al final del de arriba o al principio del de abajo). null = ya no hay más. */
export function pasoTeclado(grupos: GrupoIds[], id: string, actual: Destino, delta: -1 | 1): Destino | null {
  const sin = grupos.map(g => ({ ...g, ids: g.ids.filter(x => x !== id) })), k = sin.findIndex(g => g.grupoId === actual.grupoId); if (k < 0) return null
  const n = sin[k].ids.length
  if (delta === -1) { if (actual.indice > 0) return { grupoId: actual.grupoId, indice: Math.min(actual.indice, n) - 1 }; const v = sin[k - 1]; return v ? { grupoId: v.grupoId, indice: v.ids.length } : null }
  if (actual.indice < n) return { grupoId: actual.grupoId, indice: actual.indice + 1 }
  const v = sin[k + 1]; return v ? { grupoId: v.grupoId, indice: 0 } : null
}
