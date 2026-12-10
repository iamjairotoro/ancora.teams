// Textos de interfaz que se repetían al pie de la letra en varias pantallas: el botón de reintento, los avisos de «no se pudo cargar / guardar» y el de acceso denegado.
export const TEXTOS = {
  reintentar: 'Reintentar',
  noPudimosActualizar: 'No pudimos actualizar.',      // aviso discreto cuando falla la recarga en segundo plano y ya hay datos en pantalla (con «Reintentar»)
  revisaConexion: 'Revisa tu conexión e intenta de nuevo.',
  noSePudoCargar: 'No se pudo cargar. Revisa tu conexión e intenta de nuevo.',
  noSePudoGuardarConexion: 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.',
  noSePudoGuardar: 'No se pudo guardar. Intenta de nuevo.',
  sinAcceso: 'No tienes acceso a esta sección',
} as const
