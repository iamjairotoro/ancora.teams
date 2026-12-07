// Textos de la vista Equipos del teléfono (tarjetas, hoja «Ordenar equipos», menú «···» y «Nuevo equipo»). Todo número delante pasa por plural.ts.
import { contar, plural } from './plural'

export const TEXTOS_EQUIPOS = {
  titulo: 'Equipos',
  ayuda: 'Toca un equipo para ver sus posiciones e integrantes.',
  cuenta: (n: number) => contar(n, 'equipo', 'equipos'),
  integrantes: (n: number) => plural(n, 'integrante', 'integrantes'),
  posiciones: (n: number) => contar(n, 'posición', 'posiciones'),
  lideres: (n: number) => contar(n, 'líder', 'líderes'),
  sinNada: 'Sin posiciones ni integrantes',
  /** «3 posiciones · 1 líder» (debajo del número de integrantes de la tarjeta). */
  detalle: (pos: number, lid: number) => `${contar(pos, 'posición', 'posiciones')} · ${contar(lid, 'líder', 'líderes')}`,
  /** «17 integrantes · 3 posiciones · 3 líderes» (cabecera del menú «···»). */
  resumen: (int: number, pos: number, lid: number) => `${contar(int, 'integrante', 'integrantes')} · ${contar(pos, 'posición', 'posiciones')} · ${contar(lid, 'líder', 'líderes')}`,
  opciones: (nombre: string) => `Más acciones de ${nombre}`,
  abrirEquipo: (nombre: string) => `Abrir ${nombre}`,

  ordenar: 'Ordenar',
  ordenarTitulo: 'Ordenar equipos',
  ordenarAyuda: 'Usa las flechas para cambiar el orden. Se guarda al tocar cada flecha.',
  subir: (nombre: string) => `Subir ${nombre}`,
  bajar: (nombre: string) => `Bajar ${nombre}`,
  listo: 'Listo',
  noSePudoOrdenar: 'No se pudo guardar el nuevo orden. Revisa tu conexión e intenta de nuevo.',

  editar: 'Editar equipo',
  editarAyuda: 'Nombre y color',
  archivar: 'Archivar equipo',
  archivarAyuda: 'Deja de verse; no se borra nada.',
  cerrar: 'Cerrar',

  nuevo: 'Nuevo equipo',
  nombre: 'Nombre',
  nombreAyuda: 'Nombre del equipo',
  color: 'Color',
  colorEtiqueta: (nombreColor: string, elegido: boolean) => (elegido ? `${nombreColor}, seleccionado` : nombreColor),
  vistaPrevia: 'Así se verá en las listas',
  cancelar: 'Cancelar',
  crear: 'Crear equipo',
  creando: 'Creando…',
  noSePudoCrear: 'No se pudo crear el equipo. Intenta de nuevo.',
} as const

/** Hoja «Agregar integrante» (teléfono, dentro de un equipo o de una posición). */
export const TEXTOS_AGREGAR = {
  titulo: 'Agregar integrante',
  destino: (nombre: string) => `Se agregan a ${nombre}`,
  buscar: 'Buscar por nombre o correo',
  enElEquipo: 'En el equipo',
  enLaPosicion: 'En la posición',
  seleccionar: (nombre: string) => `Seleccionar a ${nombre}`,
  crearPersona: (texto: string) => `Crear persona nueva: "${texto}"`,
  nadie: 'No hay nadie con ese nombre',
  sinPersonas: 'No hay personas para agregar. Escribe un nombre arriba para crear una nueva.',
  cancelar: 'Cancelar',
  agregar: 'Agregar',
  agregarN: (n: number) => `Agregar ${n}`,
  agregando: 'Agregando…',
  /** «Se agregaron 3 personas» / «Se agregó 1 persona». */
  agregadas: (n: number) => (n === 1 ? 'Se agregó 1 persona' : `Se agregaron ${n} personas`),
  /** Resultado parcial: quién entró y a quién no. */
  parcial: (entraron: string[], fallaron: { nombre: string; motivo: string }[]) =>
    `${entraron.length ? `Se agregó a: ${entraron.join(', ')}. ` : 'No se agregó a nadie. '}No se pudo agregar a: ${fallaron.map(f => `${f.nombre} (${f.motivo})`).join('; ')}.`,
} as const

/** Detalle de un equipo (teléfono): cabecera, fichas, filas, hojas «de una persona», «Cambiar posiciones» y «Posiciones», y Ajustes. */
export const TEXTOS_DETALLE = {
  volver: 'Equipos',
  integrantes: 'Integrantes',
  ajustes: 'Ajustes',
  fichaTodos: 'Todos',
  fichaLideres: 'Líderes',
  /** Contador de la fila de herramientas según la ficha elegida. */
  cuenta: (n: number, filtro: 'all' | 'leaders' | 'pos', posicion?: string) =>
    filtro === 'all' ? contar(n, 'integrante', 'integrantes') : filtro === 'leaders' ? contar(n, 'líder', 'líderes') : `${contar(n, 'integrante', 'integrantes')} en ${posicion ?? ''}`,
  posiciones: 'Posiciones',
  posicionesDe: (equipo: string) => `Posiciones de ${equipo}`,
  agregar: 'Agregar integrante',
  vacio: 'Aún no hay integrantes. Toca «Agregar integrante».',
  vacioLideres: 'Aún no hay líderes en este equipo.',
  vacioPosicion: 'Nadie tiene esta posición todavía.',
  lider: 'Líder',
  sinPosiciones: 'Sin posiciones',
  abrirFicha: (nombre: string) => `Abrir la ficha de ${nombre}`,
  opciones: (nombre: string) => `Más acciones de ${nombre}`,
  fichaEtiqueta: (nombre: string, n: number) => `${nombre}, ${n}`,

  // hoja de una persona
  cambiarPosiciones: 'Cambiar posiciones',
  cambiarPosicionesAyuda: 'Elige en qué posiciones está en este equipo',
  hacerLider: 'Hacer líder',
  hacerLiderAyuda: 'Podrá ver y gestionar este equipo',
  quitarLider: 'Quitar como líder',
  quitarLiderAyuda: 'Sigue en el equipo',
  quitarDelEquipo: 'Quitar del equipo',
  quitarDelEquipoAyuda: 'Sale del equipo y de sus posiciones',
  cerrar: 'Cerrar',
  /** Confirmación (misma ventana de siempre). El título es lo que va antes del primer «?». */
  confirmarQuitar: (nombre: string, equipo: string) => `¿Quitar a ${nombre} del equipo ${equipo}? Sale del equipo y de sus posiciones. Si tiene asignaciones en servicios próximos, seguirá en esas listas hasta que lo cambies allí.`,
  quitarAccion: 'Quitar del equipo',
  quitado: (nombre: string) => `${nombre} salió del equipo`,
  noSePudoLider: 'No se pudo cambiar el liderazgo. Revisa los permisos e intenta de nuevo.',
  noSePudoQuitar: 'No se pudo quitar del equipo. Revisa los permisos e intenta de nuevo.',

  // «Cambiar posiciones»
  guardar: 'Guardar',
  cancelar: 'Cancelar',
  guardando: 'Guardando…',
  sinPosicionesEquipo: 'Este equipo aún no tiene posiciones. Créalas en «Posiciones».',
  posicionesGuardadas: (nombre: string) => `Posiciones de ${nombre} guardadas`,
  parcialPosiciones: (hechas: string[], fallaron: { nombre: string; motivo: string }[]) =>
    `${hechas.length ? `Se guardó: ${hechas.join(', ')}. ` : 'No se guardó ningún cambio. '}No se pudo guardar: ${fallaron.map(f => `${f.nombre} (${f.motivo})`).join('; ')}.`,

  // hoja «Posiciones de [equipo]»
  ordenAyuda: 'Usa las flechas para cambiar el orden. Toca el nombre para editarla.',
  nuevaPosicionFila: 'Nueva posición',
  integrantesN: (n: number) => contar(n, 'integrante', 'integrantes'),
  subirPosicion: (n: string) => `Subir ${n}`,
  bajarPosicion: (n: string) => `Bajar ${n}`,
  editarPosicionDe: (n: string) => `Editar ${n}`,
  listo: 'Listo',
  volverPosiciones: 'Posiciones',
  sinPosiciones2: 'Este equipo aún no tiene posiciones.',
  nuevaPosicion: 'Nueva posición',
  nombrePosicion: 'Nombre',
  codigo: 'Código',
  codigoChoque: (codigo: string) => `Ya hay una posición con un código parecido («${codigo}») en este equipo. Ajústalo.`,
  crearPosicion: 'Crear posición',
  creando: 'Creando…',
  editarPosicion: 'Editar posición',
  guardarNombre: 'Guardar nombre',
  archivarPosicion: 'Archivar posición',
  archivarPosicionAyuda: 'Deja de verse; no se borra ningún historial.',
  posicionCreada: (n: string) => `«${n}» agregada`,
  posicionArchivada: (n: string) => `«${n}» archivada`,
  noSePudoOrdenarPosiciones: 'No se pudo guardar el nuevo orden. Revisa tu conexión e intenta de nuevo.',
  noSePudoCrearPosicion: 'No se pudo crear la posición. Revisa los permisos e intenta de nuevo.',
  noSePudoRenombrar: 'No se pudo guardar el nombre. Revisa los permisos e intenta de nuevo.',
  noSePudoArchivar: 'No se pudo archivar la posición. Revisa los permisos e intenta de nuevo.',

  // Ajustes
  nombreEquipo: 'Nombre',
  colorEquipo: 'Color',
  guardarCambios: 'Guardar cambios',
  cambiosGuardados: 'Cambios guardados',
  noSePudoGuardar: 'No se pudo guardar. Revisa los permisos e intenta de nuevo.',
  zonaArchivar: 'Archivar equipo',
} as const
