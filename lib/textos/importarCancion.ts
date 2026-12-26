// Textos de «Canción nueva» y «Agregar letra» desde un PDF (canciones, etapa 7A). Le hablan de tú; cada error dice qué pasó y qué se puede hacer.
import type { MotivoPdf } from '@/lib/importar/leerPdf'
import type { CampoPdf } from '@/lib/importar/datosPdf'
import { contar } from './plural'

export const TEXTOS_IMPORTAR = {
  tituloNueva: 'Nueva canción', tituloLetra: 'Agregar letra', cerrar: 'Cerrar', volver: 'Volver',
  pregunta: '¿Cómo quieres empezar?',
  elegirPdf: 'Elegir PDF', elegirPdfAyuda: 'Leemos la letra y los acordes, y tú los revisas antes de guardar.',
  escribir: 'Escribir', escribirAyuda: 'Empieza en blanco y escribe parte por parte.',
  pegar: 'Pegar', pegarAyuda: 'Copia la canción de un mensaje, un documento o una página y pégala aquí.',
  notaPdf: 'El PDF se lee en tu teléfono. No se sube a ningún lado. Hasta 10 MB y 10 páginas.',
  leyendo: 'Leyendo el PDF…',
  pendienteTitulo: 'Dejaste una importación sin terminar', pendienteDe: (nombre: string) => (nombre ? `«${nombre}». Sigue donde quedó.` : 'Sigue donde quedó.'), continuar: 'Continuar', descartar: 'Descartar',
  descartarTitulo: '¿Descartar la importación?', descartarCuerpo: 'Se pierde lo que habías revisado. El PDF no se toca.', cancelar: 'Cancelar',
  tituloDatos: 'Lo que leímos',
  resumen: (partes: number, lineas: number, acordes: number, dudosos: number) => `${contar(partes, 'parte', 'partes')} · ${contar(lineas, 'línea de letra', 'líneas de letra')} · ${acordes ? contar(acordes, 'acorde', 'acordes') : 'sin acordes'}${dudosos ? ` · ${dudosos} por revisar` : ''}`,
  datosNueva: 'Confirma los datos', datosExistente: 'Datos de la canción',
  completados: 'Estaban vacíos y se completan con el PDF:', nadaNuevo: 'El PDF no trae datos distintos a los que ya tienes.',
  distintoTitulo: 'El PDF dice otra cosa', distintoAyuda: 'Si no eliges, se queda lo que ya tienes.', dejar: (v: string) => `Dejar ${v}`, usar: (v: string) => `Usar ${v} del PDF`,
  tonoCambia: 'Los acordes suenan como en el PDF con cualquiera de los dos tonos.',
  tonoSugerido: (t: string) => `El PDF no dice el tono. Por los acordes parece ${t}: confírmalo.`, tonoFalta: 'El PDF no dice el tono. Elígelo para seguir.',
  masDatos: 'Título original, autor, traductor, CCLI, copyright',
  repetirTitulo: 'Partes que solo traen el título', repetirAqui: 'Repetir aquí', noRepetir: 'No incluir',
  repetirAyuda: (nombre: string, lugar: number) => `${nombre}, lugar ${lugar}: usa la misma letra de la otra ${nombre}.`, sinIgual: (nombre: string) => `${nombre}: no hay otra parte igual, así que queda sin letra. Puedes escribirla después.`,
  sueltasTitulo: (n: number) => (n === 1 ? '1 línea que no usamos' : `${n} líneas que no usamos`), sueltasAyuda: 'Parecen créditos o el número de página. Si alguna es parte de la letra, agrégala.', agregarLinea: 'Agregar', lineaAgregada: '✓ Agregada',
  revisar: 'Revisar letra y acordes', revisarLetra: 'Revisar letra', seguirRevisando: 'Seguir revisando',
  errorCrear: 'No se pudo guardar la canción. Lo que revisaste sigue aquí: vuelve a intentarlo.', errorDatos: 'No se pudieron guardar los datos. Lo que revisaste sigue aquí: vuelve a intentarlo.', datosCambiaron: 'Alguien más cambió los datos de esta canción. Vuelve a la lista, ábrela de nuevo y elige «Continuar».',
  errorAbrir: 'No se pudo abrir la canción. Revisa tu conexión y vuelve a intentarlo.', reintentar: 'Reintentar',
  listoTitulo: 'Canción guardada', listoPublicada: 'Los músicos ya la ven.', listoBorrador: 'Quedó como borrador. La publicas desde la canción.',
  adjuntoPregunta: '¿Guardas también el PDF como adjunto de la canción?', adjuntoSi: 'Guardar el PDF', adjuntoNo: 'No, gracias', adjuntoListo: 'El PDF quedó en los adjuntos.', listo: 'Listo',
} as const

/** «Reemplazar letra»: la misma revisión, en una canción que ya tenía letra. */
export const TEXTOS_REEMPLAZAR = {
  menu: 'Reemplazar letra', titulo: 'Reemplazar letra', pregunta: '¿De dónde sale la letra nueva?',
  explica: (partes: number, lineas: number) => `Se cambian la letra, los acordes y el orden de las partes. Ahora hay ${contar(partes, 'parte', 'partes')} y ${contar(lineas, 'línea de letra', 'líneas de letra')}.`,
  noCambia: 'El título, el tono, el tempo, los adjuntos y los setlists se quedan como están, salvo lo que elijas cambiar.',
  nadaAun: 'Nada cambia hasta que lo revises y confirmes.', cargando: 'Abriendo la canción…',
  dejarVacio: 'Dejar vacío',
  confirmarTitulo: '¿Reemplazar la letra?', confirmarSale: (partes: number, lineas: number) => `Sale: ${contar(partes, 'parte', 'partes')} y ${contar(lineas, 'línea de letra', 'líneas de letra')}, con sus acordes y su orden.`,
  confirmarEntra: (partes: number, lineas: number) => `Entra: ${contar(partes, 'parte', 'partes')} y ${contar(lineas, 'línea de letra', 'líneas de letra')}.`,
  confirmarDatos: (campos: string[]) => (campos.length ? `También cambia: ${campos.join(', ')}. Lo demás se queda como está.` : 'El título, el tono, el tempo, los adjuntos y los setlists no cambian.'),
  respaldo: 'La versión anterior queda en respaldo.', seguir: 'Seguir revisando', confirmar: 'Reemplazar',
  huboCambios: 'Alguien cambió esta canción mientras revisabas, y no reemplazamos nada. Sal y mira cómo quedó: lo que revisaste se guarda en este teléfono. Si aun así quieres reemplazarla, toca «Guardar» otra vez.',
  listo: 'La letra quedó reemplazada', listoRespaldo: 'La versión anterior quedó en respaldo.',
} as const

/** «Volver a la versión anterior» (menú ⋯ de la ficha en teléfono). */
export const TEXTOS_VERSION = {
  menu: 'Volver a la versión anterior', titulo: 'Versiones anteriores', cargando: 'Buscando las versiones…', ninguna: 'Esta canción todavía no tiene una versión anterior.',
  explica: 'Cada vez que alguien guarda un cambio, lo que había queda aquí. Toca una para verla.',
  cambiada: (fecha: string) => `Se cambió el ${fecha}`, por: (nombre: string) => `La cambió ${nombre}`, sinPor: 'No sabemos quién la cambió',
  resumen: (tono: string, partes: number) => [tono ? `Tono ${tono}` : 'Sin tono', partes ? contar(partes, 'parte', 'partes') : 'Solo letra'].join(' · '),
  distinto: (que: string[]) => `Distinto de lo de ahora: ${que.map(k => ({ letra: 'la letra', acordes: 'los acordes', tono: 'el tono', partes: 'las partes', orden: 'el orden' } as Record<string, string>)[k] ?? k).join(', ')}.`,
  ver: 'Así estaba', instrumental: 'Instrumental', sinLetra: 'Esta versión no tiene letra.',
  vuelven: 'Vuelven juntos la letra, el tono, los acordes, las partes y su orden. Lo que hay ahora queda guardado como otra versión, así que también puedes deshacerlo.',
  confirmar: 'Volver a esta versión', volviendo: 'Volviendo…', otra: 'Ver otra versión',
  huboCambios: 'Alguien guardó un cambio en esta canción mientras mirabas, y no cambiamos nada. Revisa las versiones otra vez.', recargar: 'Ver las versiones de ahora',
  noCompleta: 'Esa versión ya no está completa y no se puede volver a ella. No cambiamos nada.',
  errorLeer: 'No se pudieron cargar las versiones. Revisa tu conexión.', errorNadaCambio: 'No se pudo volver a esa versión. La canción sigue como estaba. Inténtalo otra vez.',
  errorAMedias: 'Se cortó a la mitad y la canción puede haber quedado incompleta. Tócalo otra vez para terminar.', reintentar: 'Reintentar',
} as const

/** Lo mismo, cuando la canción viene de un texto pegado (etapa 7B). */
export const TEXTOS_PEGAR = {
  titulo: 'Pegar', campo: 'La canción', campoAyuda: 'Mantén presionado el recuadro y toca «Pegar». Sirve con acordes encima, con Do, Re, Mi o solo la letra.', leer: 'Leer lo que pegué',
  descartarCuerpo: 'Se pierde lo que habías revisado.',
  completados: 'Estaban vacíos y se completan con lo que pegaste:', nadaNuevo: 'Lo que pegaste no trae datos distintos a los que ya tienes.',
  distintoTitulo: 'Lo que pegaste dice otra cosa', usar: (v: string) => `Usar ${v}`,
  tonoCambia: 'Los acordes suenan como en lo que pegaste con cualquiera de los dos tonos.',
  tonoSugerido: (t: string) => `Lo que pegaste no dice el tono. Por los acordes parece ${t}: confírmalo.`, tonoFalta: 'Lo que pegaste no dice el tono. Elígelo para seguir.',
  dudasTitulo: '¿Letra o acorde?', dudasAyuda: 'Estas líneas pueden ser las dos cosas. Dinos cuál es cada una.', esLetra: 'Es letra', esAcorde: 'Es acorde', dudaVeces: (t: string, n: number) => (n > 1 ? `${t} (${n} veces)` : t),
  sueltasTitulo: (n: number) => (n === 1 ? '1 línea que no parece de la canción' : `${n} líneas que no parecen de la canción`), sueltasAyuda: 'Parecen menús, publicidad, enlaces o créditos, y no se guardan. Si alguna es parte de la letra, agrégala.',
} as const

export type MotivoPegado = 'vacio' | 'sinLetra' | 'largo'
export const ERROR_PEGAR: Record<MotivoPegado, { titulo: string; cuerpo: string }> = {
  vacio: { titulo: 'Todavía no hay nada pegado', cuerpo: 'Copia la canción donde la tengas, vuelve aquí y pégala en el recuadro.' },
  sinLetra: { titulo: 'No encontramos letra ni acordes', cuerpo: 'Lo que pegaste parece el menú o la publicidad de una página. Copia solo la canción y pégala otra vez. No se creó nada.' },
  largo: { titulo: 'Es demasiado largo para una canción', cuerpo: 'Deja solo una canción en el recuadro y vuelve a intentarlo. No se creó nada.' },
}

export const ETIQUETA_CAMPO: Record<CampoPdf, string> = { nombre: 'Título', tono: 'Tono', bpm: 'BPM', compas: 'Compás', artista: 'Artista', original_title: 'Título original', autor: 'Autor (letra y música)', traductor: 'Traductor', ccli: 'CCLI', copyright: 'Copyright' }

export const ERROR_PDF: Record<MotivoPdf | 'sinLetra', { titulo: string; cuerpo: string }> = {
  noPdf: { titulo: 'Ese archivo no es un PDF', cuerpo: 'Elige un archivo PDF. No se creó nada.' },
  grande: { titulo: 'El PDF es demasiado grande', cuerpo: 'Puede medir hasta 10 MB. No se creó nada.' },
  paginas: { titulo: 'El PDF tiene demasiadas páginas', cuerpo: 'Puede tener hasta 10. Si es un cancionero, guarda aparte las páginas de esta canción. No se creó nada.' },
  clave: { titulo: 'El PDF tiene contraseña', cuerpo: 'Guarda una copia sin contraseña y vuelve a elegirlo. No se creó nada.' },
  danado: { titulo: 'No se pudo abrir el PDF', cuerpo: 'El archivo está dañado o incompleto. Prueba con otra copia. No se creó nada.' },
  escaneado: { titulo: 'Este PDF es una imagen', cuerpo: 'Es una foto o un escaneo y no trae texto que se pueda leer. Usa el PDF original o elige «Escribir». No se creó nada.' },
  sinLetra: { titulo: 'No encontramos letra en este PDF', cuerpo: 'Tiene texto, pero no parece una canción. Prueba con otro o elige «Escribir». No se creó nada.' },
  lector: { titulo: 'No se pudo cargar el lector', cuerpo: 'Revisa tu conexión y vuelve a elegir el PDF. No se creó nada.' },
}
