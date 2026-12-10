// Ejecuta `tarea` cuando el navegador está libre (requestIdleCallback, con respaldo de setTimeout) y devuelve cómo cancelarla. Para trabajo que ayuda pero no urge, como precargar una ruta.
export function esperaOciosa(tarea: () => void, respaldoMs = 1500): () => void {
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
  if (w.requestIdleCallback) { const id = w.requestIdleCallback(tarea, { timeout: 4000 }); return () => w.cancelIdleCallback?.(id) }
  const t = setTimeout(tarea, respaldoMs)
  return () => clearTimeout(t)
}
