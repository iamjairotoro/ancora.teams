// Tiempos de la pantalla de carga del teléfono: el logo se ve desde el primer momento (como en la apertura, lib/apertura/guion.ts, que espera los datos con el logo completo y quieto) y, al terminar la carga, sale con un
// fundido de ARRANQUE_SALIDA_MS (= --anc-dur-fast de app/globals.css; una prueba los compara). La usa lib/useArranque.ts; el dibujo es components/arranque/PantallaArranque.tsx.
export const ARRANQUE_SALIDA_MS = 160

/** visible: fondo y logo · saliendo: fundido de salida · fuera: desmontada. */
export type FaseArranque = 'visible' | 'saliendo' | 'fuera'
