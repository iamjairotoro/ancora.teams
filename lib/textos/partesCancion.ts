// Textos de las partes en el editor del teléfono (canciones, etapa 6). Le hablan de tú.
import { contar } from './plural'

export const TEXTOS_PARTES = {
  hoja: (nombre: string) => `Parte ${nombre}`, cerrar: 'Cerrar', lugar: (i: number, n: number, veces: number) => `Lugar ${i} de ${n} · aparece ${contar(veces, 'vez', 'veces')}`, sinNombre: 'Sin nombre',
  cambiarNombre: 'Cambiar nombre o número', cambiarNombreAyuda: 'Verso, Coro, Puente, Transición…', enSusLugares: (n: number) => `Cambia en sus ${n} lugares.`,
  mover: 'Mover este lugar', subir: 'Subir', bajar: 'Bajar',
  repetir: 'Repetir aquí', repetirAyuda: 'Otra vez, con la misma letra', duplicar: 'Duplicar', duplicarAyuda: 'Una copia aparte: la cambias sin tocar esta', limite: 'La canción ya tiene el máximo de partes.',
  quitar: 'Quitar', quitarRepeticion: 'Sale solo este lugar; la letra se queda', quitarPregunta: 'Te preguntamos qué hacer con sus repeticiones', quitarUnica: 'Se va con su letra y sus acordes',
  nombreTitulo: 'Nombre de la parte', tipo: 'Tipo de parte', numero: 'Número', sinNumero: 'Sin número', menos: 'Bajar el número', mas: 'Subir el número',
  seLlamara: (n: string) => `Se llamará «${n}».`, ocupado: (n: string) => `Ya hay otra parte que se llama «${n}». Elige otro número.`, eligeTipo: 'Elige un tipo de parte.', renumerar: 'Numerar todos los versos en orden', listo: 'Listo',
  mismaLetra: 'Se repite: es la misma letra', irAlOriginal: (nombre: string) => `Editar en ${nombre}`,
  fuera: 'El músico no ve esta parte.', mostrar: 'Agregarla al final',
  agregarTras: (nombre: string) => `Queda justo después de ${nombre}.`,
  // quitar una parte que se repite
  repetidaTitulo: (nombre: string) => `¿Qué hacemos con ${nombre}?`, repetidaCuerpo: (n: number) => `Esta es la original y se repite en ${contar(n, 'lugar más', 'lugares más')}.`,
  soloEste: 'Quitar solo este lugar', soloEsteAyuda: 'La letra queda en los demás.', todas: (n: number) => `Quitar los ${n} lugares y su letra`, cancelar: 'Cancelar',
  // lo que pasó (con «Deshacer» al lado)
  repeticionQuitada: (nombre: string) => `Se quitó un lugar de ${nombre}`, duplicada: (nombre: string) => `Se creó ${nombre}`,
  copiarAcordes: (nombre: string) => `Copiar los acordes de ${nombre}`,
  copiados: (n: number, dudosos: number, sobran: number) => [n === 1 ? 'Se copió 1 acorde' : `Se copiaron ${n} acordes`, dudosos ? `${dudosos} por revisar` : '', sobran ? `${sobran} no ${sobran === 1 ? 'cabe' : 'caben'}: este verso tiene menos líneas` : ''].filter(Boolean).join(' · '),
  ordenResumen: (partes: string) => `El músico verá este orden: ${partes}`,
} as const
