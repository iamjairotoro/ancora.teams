// Textos del setlist del LÍDER de Alabanza en teléfono (components/lider-movil/SetlistLider.tsx), del orden arrastrable (components/orden/OrdenTelefono.tsx) y de su ruta (/api/lider/setlist).
export const TEXTOS_SETLIST_LIDER = {
  anadirCancion: 'Añadir canción',
  soloCanciones: 'Puedes cambiar las canciones y moverlas. Los demás bloques los cambia quien administra.',
  mantenParaMover: 'Mantén apretada una canción para moverla.',
  mantenParaMoverTodo: 'Mantén apretado un elemento para moverlo.',
  servicioPasado: 'Este servicio ya pasó: el orden no se puede cambiar.',
  agregadaAlFinal: 'La canción se agregó al final: no se pudo poner después de «Canciones». Puedes moverla desde la lista.',
  subir: 'Subir',
  bajar: 'Bajar',
} as const

export const ERRORES_SETLIST = {
  pedido: 'No se pudo guardar el cambio. Revisa los datos.',
  noSePudoGuardar: 'No se pudo guardar el cambio. Inténtalo de nuevo.',
  servicioPasado: 'Este servicio ya pasó: el orden no se puede cambiar.',
  cambioMientras: 'Otra persona cambió el orden mientras tanto. No se guardó tu cambio; te mostramos el orden actual.',
  cancionNoSirve: 'Esa canción ya no está disponible. Elige otra.',
  personaNoSirve: 'Esa persona ya no está asignada en este servicio. Elige otra.',
  soloCanciones: 'Solo puedes cambiar las canciones.',
} as const

export const lugarEnElOrden = (n: number, total: number) => `Lugar ${n} de ${total} en el orden`
