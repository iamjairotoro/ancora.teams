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
