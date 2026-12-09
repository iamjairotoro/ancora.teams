// La lógica compartida del selector «Todos / Elegir» equipos de las hojas de bloqueo del teléfono (Inicio, Disponibilidad: día y rango). Pura, sin acceso a datos. Lo que se guarda lo decide el servidor
// (/api/portal/bloqueos → set_date_blocks_v2): `teamIds` null = todos los equipos de la persona (también uno que se sume después); una lista = solo esos.
export type ModoEquipos = 'todos' | 'elegir'

/** «Ana, Luis y Eva». */
export const listaNombres = (n: string[]): string => (n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : (n[0] || ''))

/** Con un solo equipo no hay nada que elegir: la hoja muestra «tu equipo». */
export const hayQueElegir = (total: number): boolean => total > 1

/** ¿Alcanza lo marcado para guardar? Con un solo equipo (o ninguno) siempre; con varios, al menos uno. */
export const equiposListos = (total: number, marcados: number): boolean => !hayQueElegir(total) || marcados > 0

/** `teamIds` del POST: null = todos (un solo equipo, o todos marcados); si no, los marcados. */
export const equiposAGuardar = (todos: string[], marcados: string[]): string[] | null => (!hayQueElegir(todos.length) || marcados.length === todos.length ? null : marcados)

/** La línea de ayuda sobre el botón. Vacía con un solo equipo. */
export const ayudaEquipos = (total: number, marcados: number): string =>
  !hayQueElegir(total) ? ''
  : marcados === 0 ? 'Elige al menos un equipo.'
  : marcados === total ? 'Se bloqueará en todos tus equipos.'
  : `Se bloqueará en ${marcados} ${marcados === 1 ? 'equipo' : 'equipos'}.`
