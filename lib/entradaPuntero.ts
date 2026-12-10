// El anillo de foco (:focus-visible) solo debe verse con TECLADO. Al cerrar una ventana, Presente devuelve el foco al botón que la abrió con focus() de script, y algunos navegadores lo dibujan como foco de teclado aunque la persona haya tocado:
// el botón se queda con un borde negro grueso. Aquí se recuerda cómo fue la última entrada (teclado o puntero/toque) y, si fue un toque, el botón lleva `data-foco-puntero` (el CSS de .anc-bt lo deja sin anillo) hasta que pierde el foco o se
// pulsa una tecla. Con teclado nada cambia: el anillo sigue (2 px de --anc-ink, contraste ≥ 3:1).
let teclado = false
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', () => { teclado = true }, true)
  document.addEventListener('pointerdown', () => { teclado = false }, true)
}
export const ultimaEntradaFueTeclado = (): boolean => teclado

export function enfocarSegunEntrada(el: HTMLElement, opciones?: FocusOptions): void {
  el.focus(opciones)
  if (teclado || typeof document === 'undefined') return
  el.setAttribute('data-foco-puntero', '')
  const quitar = () => { el.removeAttribute('data-foco-puntero'); el.removeEventListener('blur', quitar); document.removeEventListener('keydown', quitar, true) }
  el.addEventListener('blur', quitar); document.addEventListener('keydown', quitar, true)
}
