// Los textos de los adjuntos de una canción en teléfono (subir, abrir y quitar por el servidor).
export const TEXTOS_ADJUNTOS = {
  tipo: 'Este tipo de archivo no se puede subir. Se aceptan PDF e imágenes (hasta 25 MB) y audio MP3, M4A o AAC (hasta 20 MB).',
  tamano: 'El archivo pesa más de lo permitido: 25 MB para PDF e imágenes, 20 MB para audio.',
  noValido: 'No se pudo reconocer el archivo. Vuelve a elegirlo.',
  falta: 'El archivo no terminó de subir. Inténtalo de nuevo.',
  errorSubir: 'No se pudo subir el archivo. Inténtalo de nuevo.',
  sinConexion: 'Se cortó la conexión mientras se subía el archivo. Inténtalo de nuevo.',
  sinPermiso: 'No tienes permiso para cambiar los adjuntos de esta canción.',
  enlaceNoValido: 'Ese enlace no es válido. Tiene que empezar con https://',
  errorEnlace: 'No se pudo agregar el enlace. Inténtalo de nuevo.',
  errorAbrir: 'No se pudo abrir el archivo. Inténtalo de nuevo.',
  yaNoEsta: 'Este adjunto ya no está.',
  errorQuitar: 'No se pudo quitar. El adjunto sigue aquí. Inténtalo de nuevo.',
  errorLista: 'No se pudieron cargar los adjuntos.',
  quitarPregunta: (n: string) => `¿Quitar «${n}»? Los músicos dejarán de verlo. Esta acción no se puede deshacer.`, quitar: 'Quitar',
} as const
