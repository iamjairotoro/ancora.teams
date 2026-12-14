// Reordenar una lista de ítems (checklist del líder, teléfono): lógica pura de «mover», «soltar tras arrastrar» y «orden completo con lo escondido». La usa la pantalla y se prueba aparte.

/** La lista con `id` movido a la posición `destino` (0 = primero). Un id que no está o un destino fuera de rango deja todo igual. */
export function moverA(ids: string[], id: string, destino: number): string[] {
  const k = ids.indexOf(id); if (k < 0 || destino < 0 || destino >= ids.length || destino === k) return [...ids]
  const sin = ids.filter(x => x !== id); sin.splice(destino, 0, id); return sin
}

/** Dónde queda una fila que se arrastró `dy` píxeles: cuántas OTRAS filas tienen su centro por encima del centro de la arrastrada. `centros` = el centro vertical de cada fila antes de arrastrar, en orden. */
export function indiceDestino(centros: number[], desde: number, dy: number): number {
  if (desde < 0 || desde >= centros.length) return desde
  const c = centros[desde] + dy
  return centros.filter((x, i) => i !== desde && x < c).length
}

/** El orden COMPLETO a mandar al servidor: lo que se ve va en el orden nuevo y lo que está escondido (esperando el plazo de «Deshacer») conserva su lugar. */
export function aplicarOrdenVisible(completo: string[], visiblesNuevo: string[]): string[] {
  const visibles = new Set(visiblesNuevo), salida = [...completo]; let k = 0
  for (let i = 0; i < salida.length; i++) if (visibles.has(salida[i])) salida[i] = visiblesNuevo[k++]
  return salida
}
