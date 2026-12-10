// Piezas puras de /api/lider/posiciones (viven aquí porque un archivo de ruta de Next solo puede exportar sus manejadores).
export const MAX_POSICIONES = 40
export const mismoNombre = (x: string, y: string): boolean => x.trim().toLowerCase() === y.trim().toLowerCase()
/** El código corto de una posición (lo pide la tabla): las primeras 8 letras o cifras; si el nombre no da ninguna, «POS»; si ya lo usa otra posición activa del equipo, se le agrega un número. */
export function codigoDePosicion(nombre: string, usados: string[]): string {
  const base = (nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().slice(0, 8).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'POS').slice(0, 8)
  const ocupado = new Set(usados.map(c => c.toLowerCase()))
  if (!ocupado.has(base.toLowerCase())) return base
  for (let n = 2; n < 100; n++) { const c = base.slice(0, 8 - String(n).length) + n; if (!ocupado.has(c.toLowerCase())) return c }
  return base
}

