// Qué filas dibujar en un bloque (y qué bloques en una posición) mientras se arrastra algo: lo arrastrado sale de su lugar y en el destino queda un HUECO (arrastre con el dedo) o la fila misma «levantada» (teclado).
// Lógica pura: la pantalla solo recorre el resultado.
import type { Destino } from './arrastre'

export type Fila<T> = { item: T; levantado?: boolean } | { hueco: true; fuera?: boolean }
export interface ArrastreItem { id: string; origen: Destino; dest: Destino | null; modo: 'puntero' | 'teclado' }

/** Las filas del bloque `grupoId`. `dest === null` = el dedo está sobre otra posición: el hueco queda en el lugar de origen, apagado (al soltar, vuelve). */
export function filasDeGrupo<T extends { id: string }>(items: T[], grupoId: string | null, a: ArrastreItem | null, arrastrado: T | null): Fila<T>[] {
  if (!a || !arrastrado) return items.map(item => ({ item }))
  const base = items.filter(i => i.id !== a.id), filas: Fila<T>[] = base.map(item => ({ item }))
  const d = a.dest ?? a.origen; if (d.grupoId !== grupoId) return filas
  filas.splice(Math.max(0, Math.min(d.indice, base.length)), 0, a.modo === 'teclado' ? { item: arrastrado, levantado: true } : { hueco: true, fuera: a.dest === null })
  return filas
}

export type EntradaBloque<G> = { g: G; levantado?: boolean } | { hueco: true; fuera?: boolean }
export interface ArrastreBloque { id: string; origen: number; dest: number | null; modo: 'puntero' | 'teclado' }

/** Los bloques de una posición: el suelto (sin id) siempre primero; los con nombre sin el arrastrado y con el hueco (o el bloque levantado) en `dest` (índice entre los de nombre). */
export function bloquesConArrastre<G extends { id: string | null }>(grupos: G[], a: ArrastreBloque | null): EntradaBloque<G>[] {
  const arrastrado = a ? grupos.find(g => g.id === a.id) : null
  if (!a || !arrastrado) return grupos.map(g => ({ g }))
  const sueltos = grupos.filter(g => !g.id), nombrados = grupos.filter(g => g.id && g.id !== a.id)
  const salida: EntradaBloque<G>[] = [...sueltos.map(g => ({ g })), ...nombrados.map(g => ({ g }))]
  const k = a.dest ?? a.origen
  salida.splice(sueltos.length + Math.max(0, Math.min(k, nombrados.length)), 0, a.modo === 'teclado' ? { g: arrastrado, levantado: true } : { hueco: true, fuera: a.dest === null })
  return salida
}
