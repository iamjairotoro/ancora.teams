// «Asignar a…» en «Seleccionar varios» (teléfono): a quién se puede repartir un lote de ítems. Lógica pura.
// Regla: solo aparece quien sirve para TODAS las posiciones de los ítems elegidos (la intersección); un ítem de «General» (sin posición) no tiene encargado, así que con uno de esos no aparece nadie.
export interface Elegible { id: string; nombre: string; pendiente: boolean }

/** `listas` = los elegibles de la posición de cada ítem elegido (null = «General»). Orden de la primera lista; «pendiente» si lo es en alguna. */
export function elegiblesComunes(listas: (Elegible[] | null)[]): Elegible[] {
  if (listas.length === 0 || listas.some(l => l === null)) return []
  const [primera, ...resto] = listas as Elegible[][]
  return primera.filter(p => resto.every(l => l.some(x => x.id === p.id))).map(p => ({ ...p, pendiente: listas.some(l => (l as Elegible[]).some(x => x.id === p.id && x.pendiente)) }))
}

export type AvisoLote = 'general' | 'varias' | null
/** Qué explicar en la hoja: con un ítem de «General» no hay encargado; con varias posiciones solo aparece quien sirve para todas (y si nadie, elegir de una sola posición). */
export function avisoDelLote(posicionesDeLosItems: (string | null)[]): AvisoLote {
  if (posicionesDeLosItems.some(p => p === null)) return 'general'
  return new Set(posicionesDeLosItems).size > 1 ? 'varias' : null
}
