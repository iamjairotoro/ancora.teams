// Orden de los equipos (Personas › Equipos). Funciones puras: qué filas de `teams` hay que actualizar al subir o bajar un equipo, y qué `sort_order` recibe uno nuevo.
// Mismo intercambio de siempre (dos equipos se cambian el sort_order), con una diferencia: si hay sort_order IGUALES (el intercambio no cambiaría nada) se renumera en memoria, 0, 1, 2…, y solo se actualizan las filas cuyo valor cambia.
// No toca datos de producción por sí misma: lo que se escriba lo decide quien llama (una fila por equipo, con la comprobación de filas devueltas).
export interface EquipoOrden { id: string; sort_order: number }

/** El orden en que se ven: por sort_order y, si empatan, por la posición en que llegaron (estable). */
export function enOrden<T extends EquipoOrden>(equipos: readonly T[]): T[] {
  return equipos.map((e, i) => ({ e, i })).sort((a, b) => a.e.sort_order - b.e.sort_order || a.i - b.i).map(x => x.e)
}

/** Las filas a actualizar al mover `id` una posición hacia arriba o abajo. Vacío si no se puede mover (ya está en el extremo, o no existe). */
export function planOrden(equipos: readonly EquipoOrden[], id: string, direccion: 'up' | 'down'): EquipoOrden[] {
  const lista = enOrden(equipos), i = lista.findIndex(e => e.id === id), j = direccion === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= lista.length) return []
  const valores = lista.map(e => e.sort_order)
  const repetidos = new Set(valores).size !== valores.length
  const nuevos = lista.slice(); [nuevos[i], nuevos[j]] = [nuevos[j], nuevos[i]]
  const cambios: EquipoOrden[] = []
  nuevos.forEach((e, k) => {
    const valor = repetidos ? k : valores[k]      // sin repetidos: el equipo toma el valor del lugar al que llega (el intercambio de siempre)
    if (valor !== e.sort_order) cambios.push({ id: e.id, sort_order: valor })
  })
  return cambios
}

/** El sort_order de un equipo nuevo: el máximo de los que hay + 1 (0 si no hay ninguno). */
export function siguienteOrden(equipos: readonly EquipoOrden[]): number {
  return equipos.length ? Math.max(...equipos.map(e => e.sort_order)) + 1 : 0
}
