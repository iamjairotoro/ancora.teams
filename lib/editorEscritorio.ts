// Editor de canciones de ESCRITORIO (paso 1: letra, secciones y datos). Lógica pura, sin red ni pantalla; el documento, el historial y la regla de posición de los acordes son los de lib/editorAcordes.ts (los mismos del teléfono).
//
// CÓDIGOS DE SECCIÓN. Cada sección lleva un código corto («V1», «C») que sale de su nombre. El arreglo de la canción (songs.default_arrangement) y service_song_arrangements se enlazan con las secciones por `sectionId` (el id de la fila),
// NO por código: el `label` de cada entrada del arreglo es solo una copia del código y el lector no lo usa para encontrar la sección. Por eso cambiar un código es seguro: el guardado actualiza `code` en la MISMA fila (las filas se emparejan por
// identidad, lib/identidadPartes.ts) y el arreglo sigue apuntando a ella. Aun así, un cambio de código de una sección que el arreglo usa pide la misma confirmación de siempre (lib/resumenGuardado.ts → afectadas).
// El documento no guarda códigos (solo texto y acordes), así que los que escribe la persona viajan aparte: `CodigosPropios`, por NOMBRE de sección. Un nombre repetido no puede llevar código propio (no se sabría de cuál es).
import { aSecciones, aplicarEdicion, conPartes, desdeSecciones, docVacio, estructura, MAX_SECCIONES, type Documento, type Quitados, type SeccionChart } from '@/lib/editorAcordes'
import { conservarCodigos } from '@/lib/codigosSeccion'
import { looksLikeHeader } from '@/lib/parseLyrics'
import { conIdentidad } from '@/lib/identidadPartes'
import type { LineaF2 } from '@/lib/acordes'

/** El código que admite la ruta de guardado: letras, números y «-», de 1 a 6; nunca empieza con «__» (la marca de sección dada de baja). */
export const CODIGO_VALIDO = /^[A-Za-z0-9-]{1,6}$/
export type CodigosPropios = Record<string, string>      // nombre de la sección → código que la persona escribió
export const NOMBRE_MAXIMO = 40                           // lo que admite un encabezado (lib/parseLyrics.ts → looksLikeHeader)

/** Lo que la ruta de carga devuelve de una canción (la parte que usa el editor). */
export type CargaEditor = { letra: string; secciones: LineaF2[][] | null; actual?: { secciones: { id: string }[] } }

/** El documento con el que arranca el editor: el texto con sus acordes si lo guardado encaja exactamente con la letra; si no, solo el texto (sin adivinar), igual que el teléfono. */
export function documentoDeCarga(c: CargaEditor): { doc: Documento; conAcordes: boolean; encaja: boolean } {
  const d0 = c.secciones ? desdeSecciones(c.letra, c.secciones) : null, d = d0 && c.actual ? conPartes(d0, c.actual.secciones.map(s => s.id)) : d0
  return { doc: d ?? { ...docVacio(c.letra), partes: [] }, conAcordes: !!d && d.anclas.length + d.interludios.length > 0, encaja: !c.secciones || !!d }
}

/** Las secciones listas para la ruta de guardado, con los códigos que escribió la persona. Los códigos propios válidos y sin choque reemplazan al automático; los demás se ignoran (la lista ya los marca). */
export function seccionesParaGuardar(doc: Documento, propios: CodigosPropios = {}): SeccionChart[] {
  const base = aSecciones(doc), repetidos = nombresRepetidos(base.map(s => s.nombre))
  const quiere = base.map(s => (!repetidos.has(s.nombre) && propios[s.nombre] !== undefined ? propios[s.nombre].trim() : null))
  const finales = base.map((s, i) => (quiere[i] !== null && CODIGO_VALIDO.test(quiere[i]!) && !quiere[i]!.startsWith('__') ? quiere[i]! : s.codigo))
  // dos secciones no pueden terminar con el mismo código: la propia que choque con otra cae al automático
  return base.map((s, i) => ({ ...s, codigo: quiere[i] !== null && finales.filter(x => x === finales[i]).length > 1 ? s.codigo : finales[i] }))
}

const nombresRepetidos = (nombres: string[]): Set<string> => new Set(nombres.filter((n, i) => nombres.indexOf(n) !== i))

/** Una fila de la lista de secciones detectadas (el panel de la derecha del paso 1). */
export type FilaSeccion = {
  indice: number
  nombre: string                 // sin nombre = «Sin nombre» en pantalla; aquí '' (el bloque no tiene encabezado)
  codigo: string                 // el que se guardaría
  propio: boolean                // el código lo escribió la persona
  lineas: number                 // líneas de letra
  acordes: number                // acordes puestos en la sección
  errorCodigo: 'formato' | 'repetido' | null
  nombreRepetido: boolean        // con otra sección del mismo nombre no se puede dar código propio
}

/** Las secciones detectadas en el texto con el código que cada una llevaría al guardar. `actuales` (las secciones activas guardadas, en orden) mantiene los códigos antiguos como hace el guardado. */
export function filasDeSecciones(doc: Documento, propios: CodigosPropios = {}, actuales: { id?: string; codigo: string; nombre: string }[] = []): FilaSeccion[] {
  const est = estructura(doc.texto), base = aSecciones(doc), repetidos = nombresRepetidos(base.map(s => s.nombre))
  const guardadas = actuales.map((a, i) => ({ ...a, id: a.id ?? String(i) })), quien = conIdentidad(doc, seccionesParaGuardar(doc, propios), guardadas, null).secciones
  const efectivos = conservarCodigos(quien.map(s => guardadas.find(g => g.id === s.id)), quien.map(s => ({ codigo: s.codigo, nombre: s.nombre })))
  // lo que cada sección PIDE: su código propio si es válido; si no, el que tendría. Dos que piden lo mismo chocan las dos (al guardar, ambas caen al automático), así que el aviso va en las dos y no se pierde en silencio.
  const pide = base.map((s, i) => { const e = propios[s.nombre]; const t = !repetidos.has(s.nombre) && e !== undefined ? e.trim() : null; return t !== null && CODIGO_VALIDO.test(t) && !t.startsWith('__') ? t : efectivos[i] })
  return base.map((s, i) => {
    const escrito = propios[s.nombre]
    const intento = !repetidos.has(s.nombre) && escrito !== undefined ? escrito.trim() : null
    const formato = intento !== null && (!CODIGO_VALIDO.test(intento) || intento.startsWith('__'))
    const choca = intento !== null && !formato && pide.some((c, j) => j !== i && c === intento)
    const l = est.secciones[i].lineas.map(k => est.lineas[k]).filter(x => x.rol === 'letra')
    const acordes = doc.anclas.filter(a => l.some(x => a.at >= x.ini && a.at <= x.fin)).length
    return { indice: i, nombre: s.nombre, codigo: efectivos[i], propio: intento !== null && !formato && !choca, lineas: l.filter(x => x.txt.trim()).length, acordes, errorCodigo: formato ? 'formato' : choca ? 'repetido' : null, nombreRepetido: repetidos.has(s.nombre) }
  })
}

/** ¿Hay algo que impida guardar en los códigos o nombres? (Los que tienen error no se aplican, pero se avisa antes de guardar para que no sorprenda.) */
export const hayErrorDeCodigos = (filas: FilaSeccion[]): boolean => filas.some(f => f.errorCodigo !== null)

/** La mejor lectura de un código escrito: sin espacios alrededor. Vacío = volver al automático. */
export const limpiarCodigo = (t: string): string => t.replace(/\s+/g, '').slice(0, 6)

/* ───────── renombrar una sección ───────── */
export type ResultadoNombre = { doc: Documento; quitados: Quitados } | { error: 'vacio' | 'largo' | 'formato' | 'repetido' | 'inexistente' | 'limite' }

/** Un nombre de sección válido: lo mismo que un encabezado del texto (de 1 a 4 palabras, cada una con mayúscula o dígito al empezar, sin coma ni punto, hasta 40 letras). */
export function nombreDeSeccionValido(nombre: string): 'vacio' | 'largo' | 'formato' | null {
  const t = nombre.trim().replace(/:\s*$/, '')
  if (!t) return 'vacio'
  if (t.length > NOMBRE_MAXIMO) return 'largo'
  return looksLikeHeader(t) ? null : 'formato'
}

/** Cambia el nombre de la sección `k` editando su encabezado en el texto («VERSO 1:» → «ESTROFA 1:»); si la sección no tiene encabezado, se lo pone arriba. Es UNA edición de texto: los acordes siguen a su letra. El nombre no puede repetir el de otra sección. */
export function renombrarSeccionTexto(doc: Documento, k: number, nombre: string): ResultadoNombre {
  const limpio = nombre.trim().replace(/:\s*$/, ''), motivo = nombreDeSeccionValido(limpio)
  if (motivo) return { error: motivo }
  const est = estructura(doc.texto), sec = est.secciones[k]
  if (!sec) return { error: 'inexistente' }
  if (est.secciones.some((x, i) => i !== k && x.nombre.trim().toLowerCase() === limpio.toLowerCase())) return { error: 'repetido' }
  const cab = est.lineas.find(l => l.rol === 'encabezado' && l.seccion === k)
  if (cab) {
    const sufijo = /\s*(\([^)]*\))\s*:?\s*$/.exec(cab.txt)?.[1]
    const t = `${limpio}${sufijo ? ' ' + sufijo : ''}:`
    if (t === cab.txt.trim()) return { doc, quitados: { acordes: 0, interludios: 0 } }
    return aplicarEdicion(doc, { s: cab.ini, e: cab.fin, t })
  }
  if (est.secciones.length > MAX_SECCIONES) return { error: 'limite' }
  const primera = est.lineas[sec.lineas[0]]
  return aplicarEdicion(doc, { s: primera.ini, e: primera.ini, t: `${limpio}:\n` })
}

/** Cuando una sección cambia de nombre, su código propio la sigue (no queda colgado del nombre viejo). Los códigos de nombres que ya no existen se descartan. */
export function conCodigoAlRenombrar(propios: CodigosPropios, antes: string, despues: string, nombresAhora: string[]): CodigosPropios {
  const salida: CodigosPropios = {}
  for (const [n, c] of Object.entries(propios)) { const nuevo = n === antes ? despues : n; if (nombresAhora.includes(nuevo)) salida[nuevo] = c }
  return salida
}

/** Poda los códigos propios de nombres que ya no están en el texto (al deshacer, escribir o borrar secciones). */
export function podarCodigos(propios: CodigosPropios, doc: Documento): CodigosPropios {
  const nombres = estructura(doc.texto).secciones.map(s => s.nombre)
  const salida: CodigosPropios = {}
  for (const [n, c] of Object.entries(propios)) if (nombres.includes(n)) salida[n] = c
  return salida
}

/* ───────── el guardado (lo que viaja a /api/admin/canciones/acordes) ───────── */
// `conservarBorrador: true` va SIEMPRE: guardar desde este editor nunca publica una canción en borrador (solo «Publicar», explícito, lo hace). En una ya publicada no cambia nada.
export type Guardadas = { secciones: { id: string; nombre: string }[]; lineas: LineaF2[][] | null }      // lo que se cargó: las filas activas y sus líneas, para decir de quién es cada parte
export type CuerpoGuardado = { songId: string; tono: string; letra: string; secciones: (SeccionChart & { id?: string })[]; quitadas: string[]; base: string; conservarBorrador: true; confirmarArreglo?: boolean }
export const cuerpoDeGuardado = (o: { songId: string; tono: string; doc: Documento; propios?: CodigosPropios; base: string; guardadas: Guardadas; confirmarArreglo?: boolean }): CuerpoGuardado => ({
  songId: o.songId, tono: o.tono, letra: o.doc.texto, ...conIdentidad(o.doc, seccionesParaGuardar(o.doc, o.propios), o.guardadas.secciones, o.guardadas.lineas), base: o.base, conservarBorrador: true, ...(o.confirmarArreglo ? { confirmarArreglo: true } : {}),
})

/** El texto que la persona puede copiar si el guardado se rechaza (el mismo que se guardaría, con «NOMBRE:» y su letra). Nunca recorta ni normaliza. */
export const textoParaCopiar = (doc: Documento): string => doc.texto

/** Cuántas líneas de letra y secciones tiene un documento (la franja de estado del paso 1). */
export function contarDocumento(doc: Documento): { lineas: number; secciones: number; acordes: number } {
  const est = estructura(doc.texto)
  return { lineas: est.lineas.filter(l => l.rol === 'letra' && l.txt.trim()).length, secciones: est.secciones.length, acordes: doc.anclas.length }
}
