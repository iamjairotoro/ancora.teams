// Textos del checklist por posición (teléfono). Tuteo chileno neutro. NADA promete actualización en vivo: la pantalla se pide al abrirla y al volver a la app, y el botón «Actualizar» la pide a mano (el texto solo dice lo del botón).
import { contar } from './plural'

export const TEXTOS_CHECKLIST = {
  tuPosicion: 'Tu posición',
  tusPosiciones: 'Tus posiciones',
  soloLoTuyo: 'Solo ves lo de tu posición. El líder del equipo ve el checklist completo.',
  soloLoTuyoVarias: 'Solo ves lo de tus posiciones. El líder del equipo ve el checklist completo.',
  liderIntro: 'Se divide por posición. Cada persona ve solo la suya.',
  nominaNota: 'Las posiciones salen de la nómina de este domingo. Si una posición no tiene persona, solo tú ves sus ítems.',
  sinPersona: 'Sin persona este domingo',
  pendiente: 'Pendiente de confirmar',
  general: 'General',
  actualizaNota: 'Toca «Actualizar» si no ves un cambio.',
  actualizar: 'Actualizar',
  actualizando: 'Actualizando…',
  noSePudoActualizar: 'No se pudo actualizar. Revisa tu conexión e inténtalo de nuevo.',
  sinItems: 'Esta posición todavía no tiene ítems.',
  sinChecklist: 'Tu equipo todavía no tiene un checklist para este servicio.',
  noSePudoGuardar: 'No se pudo guardar. Inténtalo de nuevo.',
  sinPermiso: 'No tienes un checklist en este servicio.',
  anadirItem: 'Añadir ítem',
  nuevaSeccion: 'Nuevo bloque',
  crearChecklist: 'Crear checklist',
  sinChecklistLider: 'Este equipo todavía no tiene un checklist para este servicio.',
  soloLoVesTu: 'Solo lo ves tú',
  escribeItem: 'Escribe el ítem',
  tituloSeccion: 'Título del bloque',
  guardar: 'Guardar',
  listo: 'Listo',
  bloque: 'Bloque',
  cancelar: 'Cancelar',
  editarTexto: 'Editar',
  duplicar: 'Duplicar',
  subir: 'Subir',
  bajar: 'Bajar',
  deshacer: 'Deshacer',
  itemEliminado: 'Ítem eliminado',
  bloqueEliminado: 'Bloque eliminado',
  marcarTodo: 'Marcar todo',
  seleccionarVarios: 'Seleccionar varios',
  moverA: 'Mover a…',
  marcarSel: 'Marcar',
  desmarcarTodo: 'Desmarcar todo',
  encargado: 'Encargado',
  sinAsignar: 'Sin asignar',
  pendienteCorto: 'pendiente',
  nadieEnLaPosicion: 'Todavía no hay nadie en esta posición ese día.',
  asignarA: 'Asignar a…',
  avisoLoteGeneral: 'Los ítems de «General» no tienen encargado.',
  avisoLoteVarias: 'Elegiste ítems de posiciones distintas: solo aparece quien sirve para todas. Si no aparece nadie, elige ítems de una sola posición.',
  arrastreAyuda: 'Mantén apretado para arrastrar. Con teclado: flechas arriba y abajo para mover, Enter para soltar, Escape para cancelar.',
  arrastreElegido: 'Elemento levantado. Flechas arriba y abajo para moverlo, Enter para soltarlo, Escape para cancelar.',
  arrastreCancelado: 'Movimiento cancelado.',
  cambioElBloque: 'Otra persona cambió este bloque. Ya lo actualizamos: inténtalo de nuevo.',
  editarItem: 'Editar ítem',
  desmarcar: 'Desmarcar',
  queHayQueHacer: 'Qué hay que hacer',
  moverAOtroGrupo: 'Mover a otro bloque',
  moverTitulo: 'Mover a…',
  opcionesDelBloque: 'Opciones del bloque',
  nombreDelBloque: 'Nombre',
  sinSeccion: 'Sin bloque',
  eliminar: 'Eliminar',
  renombrar: 'Renombrar',
  eliminarSeccion: 'Eliminar bloque',
  accionesDeItem: 'Acciones del ítem',
  accionesDeSeccion: 'Acciones del bloque',
  accionesDelChecklist: 'Acciones del checklist',
  plantillas: 'Plantillas',
  plantillasAyuda: 'Agrega los ítems de una plantilla a este checklist. No se borra ni se cambia nada de lo que ya hay.',
  sinPlantillas: 'Este equipo todavía no tiene plantillas.',
  domingoPasado: 'Empezar con el del domingo pasado',
  domingoPasadoAyuda: 'Copia los ítems sin marcar',
  sinDomingoPasado: 'Todavía no hay un checklist anterior de este equipo',
  guardarComoPlantilla: 'Guardar este como plantilla',
  guardarPlantillaIntro: 'Se guarda lo que hay ahora en este checklist, por posición y bloque, sin marcas ni personas.',
  nombrePlantilla: 'Nombre de la plantilla',
  predeterminada: 'Predeterminada',
  empezarConPlantilla: 'Empezar con una plantilla',
  cerrar: 'Cerrar',
  aplicarAccion: 'Aplicar',
  reemplazarAccion: 'Reemplazar',
  nadaNuevo: 'No hay nada nuevo para agregar: todo ya está en este checklist.',
  vacioParaGuardar: 'Este checklist todavía no tiene ítems para guardar.',
  cambioElChecklist: 'El checklist cambió mientras decidías. Revisa los números y vuelve a confirmar.',
  nombreAmbiguo: 'Hay más de una plantilla con ese nombre. Usa otro nombre.',
  noSePudoPlantillas: 'No se pudieron cargar las plantillas. Inténtalo de nuevo.',
} as const

export const listosDe = (listos: number, total: number): string => `${listos} de ${total} listos`
export const faltan = (n: number): string => `Faltan ${n}`
export const marcadoPor = (quien: string, hora: string): string => `${quien} · ${hora}`
/** Dentro de la hoja «Editar ítem»: quién y cuándo marcó. */
export const marcadoPorBanner = (quien: string, hora: string): string => `Marcado por ${quien} · ${hora}`
export const loMarcasteTu = (hora: string): string => `Lo marcaste tú · ${hora}`
/** «Pasará a Luces»: al elegir un destino de otra posición. */
export const pasaraA = (posicion: string): string => `Pasará a ${posicion}`
export const confirmarEliminarMarcado = 'Este ítem ya está marcado. Si lo eliminas, se pierde quién y cuándo lo marcó.'
export const confirmarEliminarSeccion = (titulo: string, n: number): string => `${n === 1 ? 'Se eliminará 1 ítem' : `Se eliminarán ${n} ítems`} junto con el bloque «${titulo}». ¿Eliminar el bloque?`
export const añadeA = (titulo: string): string => `Se añade a «${titulo}»`
export const seleccionados = (n: number): string => (n === 1 ? '1 seleccionado' : `${n} seleccionados`)
/** Aviso de «Deshacer» tras eliminar uno o varios ítems. */
export const itemsEliminados = (n: number): string => (n === 1 ? 'Ítem eliminado' : `${n} ítems eliminados`)
/** Confirmación de eliminar ítems elegidos en lote: cuántos son y, si alguno ya está marcado, que se pierde quién y cuándo. */
export const confirmarEliminarLote = (n: number, marcados: number): string => {
  const cuerpo = n === 1 ? 'Se eliminará 1 ítem' : `Se eliminarán ${n} ítems`
  const m = marcados === 0 ? '' : marcados === 1 ? ', 1 ya marcado: se pierde quién y cuándo lo marcó' : `, ${marcados} ya marcados: se pierde quién y cuándo los marcó`
  return `${cuerpo}${m}. ${n === 1 ? '¿Eliminarlo?' : '¿Eliminarlos?'}`
}
export const itemsDe = (n: number): string => contar(n, 'ítem', 'ítems')

// ── plantillas ──
const ítems = (n: number) => `${n} ${n === 1 ? 'ítem' : 'ítems'}`
/** Detalle de una plantilla en la lista: «7 ítems · 3 posiciones»; las viejas (sin posiciones), solo «7 ítems». */
/** Título de la ventana de plantillas. */
export const plantillasDe = (equipo: string): string => `Plantillas de ${equipo}`
export const detallePlantilla = (items: number, posiciones: number | null): string => (posiciones === null ? ítems(items) : `${ítems(items)} · ${posiciones} ${posiciones === 1 ? 'posición' : 'posiciones'}`)
export interface ResumenPlan { agregar: number; omitir: number; sinPosiciones: number; aGeneral: { nombre: string; items: number }[] }
/** Aviso de ítems que van a «General» porque su posición no existe este domingo. `futuro` = en la confirmación (antes de aplicar). */
export const avisoGeneral = (aGeneral: { nombre: string; items: number }[], futuro: boolean): string[] =>
  aGeneral.map(x => `${ítems(x.items)} de «${x.nombre}» ${futuro ? (x.items === 1 ? 'pasará' : 'pasarán') : (x.items === 1 ? 'pasó' : 'pasaron')} a General porque esa posición no existe este domingo.`)
export const avisoSinPosiciones = (n: number): string => `Esta plantilla no tiene posiciones: ${n === 1 ? 'el ítem va' : `los ${n} ítems van`} a General y puedes moverlos después.`
/** Texto de la confirmación de aplicar (lo calcula el servidor; aquí solo se redacta). Empieza con la pregunta: la ventana centrada la usa de título y deja el resto como detalle. */
export function confirmarAplicar(r: ResumenPlan): string {
  const detalle: string[] = []
  if (r.omitir > 0) detalle.push(`${r.omitir} ya ${r.omitir === 1 ? 'estaba y se omite' : 'estaban y se omiten'}.`)
  if (r.sinPosiciones > 0) detalle.push(avisoSinPosiciones(r.sinPosiciones))
  detalle.push(...avisoGeneral(r.aGeneral, true))
  detalle.push('No se borra ni se cambia nada de lo que ya hay.')
  return `¿Agregar ${ítems(r.agregar)} a este checklist? ${detalle.join(' ')}`
}
/** Resultado al terminar de aplicar. */
export function aplicadoAviso(r: ResumenPlan): string {
  const omit = r.omitir > 0 ? ` (${r.omitir} ya ${r.omitir === 1 ? 'estaba' : 'estaban'})` : ''
  return [`Se ${r.agregar === 1 ? 'agregó' : 'agregaron'} ${ítems(r.agregar)}${omit}.`, ...avisoGeneral(r.aGeneral, false)].join(' ')
}
/** La pregunta va al final: la ventana centrada la usa de título y deja lo demás como detalle. */
export const existeConfirmar = (nombre: string, predeterminada: boolean): string =>
  `Ya existe «${nombre}».${predeterminada ? ' Es la plantilla predeterminada de servicios: también cambia los servicios nuevos.' : ''} ¿Reemplazarla?`
export const predeterminadaBloqueada = (nombre: string, sugerencia: string): string =>
  `«${nombre}» es la plantilla predeterminada de servicios y solo la puede reemplazar un administrador. Guarda con otro nombre, por ejemplo «${sugerencia}».`
export const plantillaGuardada = (nombre: string, reemplazo: boolean): string => `Plantilla «${nombre}» ${reemplazo ? 'reemplazada' : 'guardada'}.`
/** Botón de crear un bloque, al final de la tarjeta de una posición. */
export const nuevoBloqueEn = (posicion: string): string => `Nuevo bloque en ${posicion}`
/** Título de la hoja «Mover a…»: cuántos ítems se mueven. */
export const moverItemsA = (n: number): string => `Mover ${n === 1 ? '1 ítem' : `${n} ítems`} a…`
/** Aviso de la hoja del bloque: qué se lleva «Eliminar bloque». */
export const avisoEliminarBloque = (n: number): string => (n === 0 ? 'El bloque está vacío.' : n === 1 ? 'Se elimina también su ítem.' : `Se eliminan también sus ${n} ítems.`)

/** Lo que lee el lector de pantalla al mover con el teclado (o al soltar un arrastre). */
export const movidoALaPosicion = (n: number, total: number) => `Movido a la posición ${n} de ${total}.`
/** «Encargado: Beto» (o «Encargado: tú» si eres tú) bajo el ítem. */
export const encargadoLinea = (nombre: string, yo: boolean): string => `Encargado: ${yo ? 'tú' : nombre}`
export const asignarItemsA = (n: number): string => `Asignar ${n === 1 ? '1 ítem' : `${n} ítems`} a…`
/** Lo que ve la persona en su propio checklist del portal: «Asignado a ti» o «Asignado a Beto» (solo nombre de pila). */
export const asignadoA = (nombre: string | null, yo: boolean): string => (yo ? 'Asignado a ti' : nombre ? `Asignado a ${nombre}` : 'Asignado')
