// Rótulos del modo (components/modo/BotonModo.tsx, lib/modo.ts): el botón dice a DÓNDE vas y la etiqueta de la barra dice DÓNDE estás.
export const TEXTOS_MODO = {
  botonAdmin: 'Modo Admin',
  botonLider: 'Modo Líder',
  botonUsuario: 'Modo Usuario',
  etiquetaAdmin: 'MODO ADMIN',
  etiquetaLider: 'MODO LÍDER',
} as const

// Capa a pantalla completa mientras se cambia de modo (BotonModo): «Cambiando a Modo Usuario…» / «… Modo Admin…» / «… Modo Líder…». `modo` es el texto del botón.
export const TEXTOS_CAPA_MODO = {
  cambiandoA: (modo: string) => `Cambiando a ${modo}…`,
} as const
