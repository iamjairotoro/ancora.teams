// La capa «Cambiando a Modo …» (components/modo/BotonModo.tsx): cambiar de modo es una navegación completa (otro documento) y entre el toque y la primera pintura de la pantalla nueva el teléfono sigue mostrando la
// pantalla vieja. Desde el toque hay SIEMPRE una señal: el anillo del botón al instante y, si pasan más de CAPA_ESPERA_MS, esta capa a pantalla completa. Si la pantalla nueva llega antes, la capa nunca se pinta
// (el documento viejo se descarta con su temporizador): sin parpadeo. Lógica pura aquí; la pantalla solo la usa.
export const CAPA_ESPERA_MS = 150

/** Programa `mostrar` para dentro de `ms` y devuelve cómo cancelarlo (p. ej. si la navegación se cancela o el botón se desmonta). */
export function programarCapa(mostrar: () => void, ms: number = CAPA_ESPERA_MS): () => void {
  const t = setTimeout(mostrar, ms)
  return () => clearTimeout(t)
}
