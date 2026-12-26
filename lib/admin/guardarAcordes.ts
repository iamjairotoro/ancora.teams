// Guardado del editor de acordes (etapa C2), lado servidor: validación estricta del cuerpo, lectura del estado de una canción, el plan de escrituras y su ejecución. Sin sesión ni permisos: eso lo hace la ruta
// (app/api/admin/canciones/acordes/route.ts) ANTES de llamar a nada de aquí. La organización sale de la canción, nunca del cuerpo.
//
// NADA SE BORRA. Para cada sección: la variante viva se renombra «Respaldo · fecha · id» (y deja de ser la predeterminada), la nueva entra como «Nuevo · …» en formato 2 y, al final, se publica como «Principal».
// Orden de escrituras (0 es el respaldo de letra y tono, antes de todo: si falla, no se escribe nada; cualquier fallo en medio deja la canción SOLO con letra, consistente, y nada destruido; el lector de C1 ignora «Respaldo ·» y «Nuevo ·» y devuelve null si una sección se queda sin variante viva):
// DE QUIÉN ES CADA PARTE (etapa 5): `emparejar` decide qué fila es cada sección del cuerpo, por su identidad y nunca por su lugar; si algo no cuadra, se rechaza todo sin escribir nada.
//   1 secciones nuevas  2 variantes nuevas pendientes  3 respaldar las vivas y actualizar/dar de baja secciones  4 songs (letra y tono)  5 publicar las nuevas
import { createHash } from 'node:crypto'
import { conservarCodigos } from '@/lib/codigosSeccion'
import { afectadasEnArreglo, idsDelArreglo, type Afectada, type ActualGuardado } from '@/lib/resumenGuardado'
import { CALIDAD_VALIDA, convertirVariante, normalizarTono, type Acorde, type LineaF2, type SegmentoGrados } from '@/lib/acordes'
import { esTonoValido, tonoVisto } from '@/lib/tonos'
import { REPETICION_MAX, REPETICION_MIN, repeticionEntre, tieneArregloPropio, type EntradaArreglo } from '@/lib/arregloCancion'
import { desdeSecciones, estructura, INSTRUMENTAL, MAX_NOTA, type SeccionChart } from '@/lib/editorAcordes'
import { compactar, entradasPorDefecto, MAX_PASOS } from '@/lib/estructuraCancion'
import { emparejarPorContenido, mismasLineas } from '@/lib/identidadPartes'
import { elegirVariante, esPendiente, esRespaldo, ETIQUETA_VIVA, PREFIJO_INACTIVA, PREFIJO_PENDIENTE, PREFIJO_RESPALDO, seccionActiva } from '@/lib/variantesAcordes'

export const LIMITES = { secciones: 40, lineas: 200, segmentos: 80, items: 64, texto: 400, letra: 20000, cuerpo: 400_000 } as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SIN_CONTROL = /^[^\u0000-\u0008\u000B-\u001F\u007F]*$/      // sin caracteres de control (se admite «\n» solo en la letra)

/* ───────── validación ───────── */
const soloLlaves = (o: unknown, permitidas: string[]): o is Record<string, unknown> =>
  !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => permitidas.includes(k))
const esGrado = (g: unknown) => typeof g === 'number' && Number.isInteger(g) && g >= 1 && g <= 7
const esAlt = (a: unknown) => a === undefined || a === 'b' || a === '#'

export function acordeValido(a: unknown): a is Acorde {
  if (!soloLlaves(a, ['g', 'alt', 'cal', 'bajo'])) return false
  if (!esGrado(a.g) || !esAlt(a.alt) || typeof a.cal !== 'string' || a.cal.length > 12 || !CALIDAD_VALIDA.test(a.cal)) return false
  if (a.bajo !== undefined && !(soloLlaves(a.bajo, ['g', 'alt']) && esGrado(a.bajo.g) && esAlt(a.bajo.alt))) return false
  return true
}
const textoCorto = (t: unknown, max: number): t is string => typeof t === 'string' && t.length <= max && SIN_CONTROL.test(t)

export function lineaValida(l: unknown): l is LineaF2 {
  if (!l || typeof l !== 'object') return false
  const x = l as Record<string, unknown>
  if (x.kind === 'lyric') {
    if (!soloLlaves(x, ['kind', 'segments']) || !Array.isArray(x.segments) || x.segments.length < 1 || x.segments.length > LIMITES.segmentos) return false
    return x.segments.every((s: unknown) => soloLlaves(s, ['text', 'acorde', 'revisar']) && textoCorto(s.text, LIMITES.texto) && (s.acorde === undefined || acordeValido(s.acorde)) && (s.revisar === undefined || (s.revisar === true && s.acorde !== undefined)))
  }
  if (x.kind === 'bars') {
    if (!soloLlaves(x, ['kind', 'items']) || !Array.isArray(x.items) || x.items.length < 1 || x.items.length > LIMITES.items) return false
    return x.items.every((i: unknown) => (soloLlaves(i, ['acorde']) && acordeValido(i.acorde)) || (soloLlaves(i, ['texto', 'nota']) && i.nota === true && textoCorto(i.texto, MAX_NOTA) && !/\n/.test(i.texto) && !!i.texto.trim()) || (soloLlaves(i, ['texto']) && typeof i.texto === 'string' && (/^[^\s\u0000-\u001F]{1,8}$/.test(i.texto) || /^ {1,8}$/.test(i.texto))))      // una indicación (`nota`): texto corto en una sola línea · una pieza de texto: 1–8 caracteres sin espacio (como siempre) o 1–8 espacios SIMPLES (el ancho de un hueco en una línea de acordes)
  }
  return false
}

export type DatosGuardado = { songId: string; tono: string; letra: string; secciones: (SeccionChart & { id?: string })[]; quitadas?: string[]; base: string; confirmarArreglo?: boolean; conservarBorrador?: boolean; importar?: boolean; arreglo?: EntradaArreglo[]; estructura?: EntradaArreglo[]; baseOrden?: string; reemplazar?: true }
// `arreglo` (opcional, paso D): las repeticiones de cada sección ({ indice en `secciones`, repeat 1–9 }, un índice por sección). Solo se escribe si la canción NO tiene un arreglo propio (ver `armarArreglo`).
// `estructura` (opcional, estructura S2): la estructura de la canción, en orden: entradas { indice en `secciones`, repeat 1–9 } donde el MISMO índice puede aparecer varias veces (también no seguidas). Toda sección aparece al menos una vez; a lo sumo MAX_PASOS pasos
// (la suma de los `repeat`). Si llegan las dos, MANDA `estructura` (`arreglo` queda para clientes viejos). Igual que `arreglo`, solo se escribe si la canción NO tiene un arreglo propio.
// `baseOrden` (opcional, etapa 6): la huella del orden que la pantalla MOSTRABA (`ordenHuella`). Quien la manda enseña el orden entero y lo deja cambiar, así que su `estructura` MANDA también sobre un orden propio, y una sección puede quedar fuera de él. Sin ella (pestañas de antes, escritorio) nada cambia.
// `reemplazar` (opcional, «Reemplazar letra»): todas las partes son nuevas; las que había quedan desactivadas y en respaldo, sin emparejar nada. Exige `baseOrden` y `estructura`; no admite `importar`, `quitadas` ni `arreglo`.
export type Validado = { ok: true; datos: DatosGuardado } | { ok: false; campo: 'cuerpo' | 'songId' | 'tono' | 'letra' | 'secciones' | 'base' | 'arreglo' | 'estructura' }

/** Valida el cuerpo del POST. Llaves de más, tipos o valores raros → { ok:false, campo } (solo el campo, nunca el detalle). Aquí `tono` puede venir vacío: la ruta lo exige aparte para dar su mensaje. */
export function validarCuerpo(body: unknown): Validado {
  if (!soloLlaves(body, ['songId', 'tono', 'letra', 'secciones', 'base', 'confirmarArreglo', 'conservarBorrador', 'importar', 'arreglo', 'estructura', 'quitadas', 'baseOrden', 'reemplazar'])) return { ok: false, campo: 'cuerpo' }
  if (body.confirmarArreglo !== undefined && typeof body.confirmarArreglo !== 'boolean') return { ok: false, campo: 'cuerpo' }
  if (body.conservarBorrador !== undefined && typeof body.conservarBorrador !== 'boolean') return { ok: false, campo: 'cuerpo' }
  if (body.importar !== undefined && typeof body.importar !== 'boolean') return { ok: false, campo: 'cuerpo' }
  // «Reemplazar letra»: cambia TODAS las partes de una vez, así que no habla de partes guardadas, y tiene que decir qué orden vio y cuál deja
  if (body.reemplazar !== undefined && (body.reemplazar !== true || body.importar !== undefined || body.quitadas !== undefined || body.arreglo !== undefined || body.baseOrden === undefined || !Array.isArray(body.secciones) || !body.secciones.length)) return { ok: false, campo: 'cuerpo' }
  let tam = 0; try { tam = JSON.stringify(body).length } catch { return { ok: false, campo: 'cuerpo' } }
  if (tam > LIMITES.cuerpo) return { ok: false, campo: 'cuerpo' }
  if (typeof body.songId !== 'string' || !UUID.test(body.songId)) return { ok: false, campo: 'songId' }
  if (typeof body.tono !== 'string' || !esTonoValido(body.tono)) return { ok: false, campo: 'tono' }
  if (typeof body.letra !== 'string' || body.letra.length > LIMITES.letra || !/^[^\u0000-\u0008\u000B-\u001F\u007F]*$/.test(body.letra.replace(/\n/g, ''))) return { ok: false, campo: 'letra' }
  if (typeof body.base !== 'string' || !/^[0-9a-f]{16,64}$/.test(body.base)) return { ok: false, campo: 'base' }
  if (body.baseOrden !== undefined && (typeof body.baseOrden !== 'string' || !/^[0-9a-f]{16,64}$/.test(body.baseOrden) || body.estructura === undefined)) return { ok: false, campo: 'estructura' }
  if (!Array.isArray(body.secciones) || body.secciones.length > LIMITES.secciones) return { ok: false, campo: 'secciones' }
  const codigos = new Set<string>()
  for (const s of body.secciones as unknown[]) {
    // el código solo admite letras, números y «-»: nunca puede empezar con «__» (la marca de sección dada de baja), así que el cliente no puede darlas de baja ni activarlas
    if (!soloLlaves(s, ['nombre', 'codigo', 'lineas', 'id']) || !textoCorto(s.nombre, 80) || typeof s.codigo !== 'string' || !/^[A-Za-z0-9-]{1,6}$/.test(s.codigo) || codigos.has(s.codigo)) return { ok: false, campo: 'secciones' }
    codigos.add(s.codigo)
    if (!Array.isArray(s.lineas) || s.lineas.length > LIMITES.lineas || !s.lineas.every(lineaValida)) return { ok: false, campo: 'secciones' }
  }
  // la identidad: `quitadas` dice que este editor sabe de quién es cada parte; un `id` sin `quitadas`, repetido o en los dos lados no tiene sentido
  const idsPartes = (body.secciones as { id?: unknown }[]).map(s => s.id).filter(x => x !== undefined), quitadas = body.quitadas
  if (quitadas !== undefined && !Array.isArray(quitadas)) return { ok: false, campo: 'secciones' }
  const todas = idsPartes.concat((quitadas as unknown[] | undefined) ?? [])
  if ((idsPartes.length && quitadas === undefined) || !todas.every(x => typeof x === 'string' && UUID.test(x)) || new Set(todas).size !== todas.length) return { ok: false, campo: 'secciones' }
  if (body.arreglo !== undefined) {
    const a = body.arreglo, n = (body.secciones as unknown[]).length, vistos = new Set<number>()
    if (!Array.isArray(a) || a.length > LIMITES.secciones) return { ok: false, campo: 'arreglo' }
    for (const x of a as unknown[]) {
      if (!soloLlaves(x, ['indice', 'repeat']) || !Number.isInteger(x.indice) || (x.indice as number) < 0 || (x.indice as number) >= n || vistos.has(x.indice as number)) return { ok: false, campo: 'arreglo' }
      if (!Number.isInteger(x.repeat) || (x.repeat as number) < REPETICION_MIN || (x.repeat as number) > REPETICION_MAX) return { ok: false, campo: 'arreglo' }
      vistos.add(x.indice as number)
    }
  }
  if (body.estructura !== undefined) {
    const a = body.estructura, n = (body.secciones as unknown[]).length, usadas = new Set<number>()
    let pasos = 0
    if (!Array.isArray(a) || a.length > MAX_PASOS) return { ok: false, campo: 'estructura' }
    for (const x of a as unknown[]) {
      if (!soloLlaves(x, ['indice', 'repeat']) || !Number.isInteger(x.indice) || (x.indice as number) < 0 || (x.indice as number) >= n) return { ok: false, campo: 'estructura' }
      if (!Number.isInteger(x.repeat) || (x.repeat as number) < REPETICION_MIN || (x.repeat as number) > REPETICION_MAX) return { ok: false, campo: 'estructura' }
      pasos += x.repeat as number; usadas.add(x.indice as number)
    }
    if (pasos > MAX_PASOS || (body.baseOrden === undefined && usadas.size !== n)) return { ok: false, campo: 'estructura' }      // el tope es de PASOS (suma de repeat) y toda sección aparece al menos una vez (salvo que la pantalla enseñe cuáles quedan fuera)
  }
  return { ok: true, datos: body as unknown as DatosGuardado }
}

/** La letra y el chart dicen LO MISMO: mismas secciones (nombre), y el texto de las líneas de letra de cada una es el de su bloque en `letra`. Una sección solo instrumental lleva «(instrumental)» en la letra y solo interludios en el chart. */
export function textosCoinciden(letra: string, secciones: SeccionChart[]): boolean {
  const est = estructura(letra)
  if (est.secciones.length !== secciones.length) return false
  return secciones.every((sec, k) => {
    const d = est.secciones[k]
    if (d.nombre !== sec.nombre) return false
    const lineasLetra = d.lineas.map(i => est.lineas[i].txt)
    const lineasChart = sec.lineas.filter(l => l.kind === 'lyric').map(l => (l.kind === 'lyric' ? l.segments.map((s: SegmentoGrados) => s.text).join('') : ''))
    if (lineasLetra.length === 1 && lineasLetra[0].trim() === INSTRUMENTAL) return lineasChart.length === 0
    if (sec.lineas.length > 0 && sec.lineas[0].kind === 'bars') return false          // un interludio va después de una línea de letra, nunca antes de la primera
    return lineasLetra.length === lineasChart.length && lineasLetra.every((t, i) => t === lineasChart[i])
  })
}

/* ───────── estado de una canción ───────── */
export interface FilaSong { id: string; organization_id: string | null; tono_original: string | null; letra: string | null; default_arrangement?: unknown; publicada?: boolean | null }
export interface FilaSec { id: string; code: string; name: string; sort_order: number | null }
export interface FilaVar { id: string; section_id: string; label: string | null; lines: unknown; is_default: boolean | null; formato: number | null }
export interface Estado { song: FilaSong; secciones: (FilaSec & { variantes: FilaVar[] })[] }

/** Lee la canción, sus secciones y variantes (solo lectura). null si no existe; lanza si una lectura falla. */
export async function leerEstado(admin: any, songId: string): Promise<Estado | null> {
  // `publicada` (migración 056): si la columna aún no existe en la base, la lectura se repite sin ella y el guardado se comporta como siempre (sin publicar nada).
  let s = await admin.from('songs').select('id, organization_id, tono_original, letra, default_arrangement, publicada').eq('id', songId).maybeSingle()
  if (s.error) s = await admin.from('songs').select('id, organization_id, tono_original, letra, default_arrangement').eq('id', songId).maybeSingle()
  if (s.error) throw new Error('lectura songs')
  if (!s.data) return null
  const sec = await admin.from('song_sections').select('id, code, name, sort_order').eq('song_id', songId)
  if (sec.error) throw new Error('lectura song_sections')
  const filas = (sec.data || []) as FilaSec[]
  let vars: FilaVar[] = []
  if (filas.length) {
    const v = await admin.from('song_section_variants').select('id, section_id, label, lines, is_default, formato').in('section_id', filas.map(f => f.id))
    if (v.error) throw new Error('lectura song_section_variants')
    vars = (v.data || []) as FilaVar[]
  }
  return { song: s.data as FilaSong, secciones: filas.map(f => ({ ...f, variantes: vars.filter(x => x.section_id === f.id) })) }
}

/** Las secciones activas, en orden (sort_order y luego id: estable). */
export const activas = (e: Estado) => e.secciones.filter(s => seccionActiva(s.code)).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id.localeCompare(b.id))

/** Lo que el editor carga de una canción: la letra, el tono y, si todo encaja, las líneas guardadas por sección. */
export type Origen = 'formato2' | 'pendiente' | 'formato1' | 'ninguno'
/** Lo que hay guardado en las secciones cuando el editor NO puede arrancar de ellas (la letra no coincide o los acordes no se pueden leer): el texto armado con las líneas de letra de cada sección y, solo si todo se puede leer, sus acordes. El editor lo ofrece; nunca lo carga solo. */
export interface Guardadas { ids: string[]; letra: string; secciones: LineaF2[][] | null; nSecciones: number; sinConvertir: number }
// `arregloPropio`: la canción ya tiene un arreglo guardado (songs.default_arrangement distinto de null); con él «Repetir» queda apagado en el editor de una canción nueva.
// `estructuraGuardada` (estructura S2): ese arreglo propio como entradas { indice de la sección ACTIVA, repeat }, en su orden (null si no hay arreglo o no apunta a ninguna sección); es lo que la pantalla de la estructura muestra, solo para leer, en una canción con arreglo propio.
export interface Cargado { tono: string; letra: string; origen: Origen; secciones: LineaF2[][] | null; sinConvertir: number; huella: string; guardadas: Guardadas | null; actual: ActualGuardado; formatoAntiguo: boolean; arregloPropio: boolean; estructuraGuardada: EntradaArreglo[] | null; ordenHuella: string }

/** Un encabezado que `looksLikeHeader` reconoce (letras y números, hasta 4 palabras) a partir del nombre de la sección; sin nombre usable, «SECCIÓN». */
const encabezadoDe = (s: FilaSec): string => {
  const t = (s.name || s.code || '').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9 ]+/g, ' ').trim().replace(/\s+/g, ' ').toUpperCase().split(' ').slice(0, 4).join(' ')
  return /^[A-ZÁÉÍÓÚÑ]/.test(t) ? t : 'SECCIÓN'
}
/** El texto de las secciones guardadas: «ENCABEZADO:» y sus líneas de letra (las líneas de solo compases no cuentan; una sección sin letra lleva «(instrumental)»). Las secciones sin líneas legibles se saltan. */
function letraDeSecciones(act: (FilaSec & { variantes: FilaVar[] })[], elegidas: ({ v: FilaVar } | null)[]): { letra: string; emitidas: number; ids: string[] } {
  const bloques: string[] = [], ids: string[] = []
  act.forEach((s, i) => {
    const v = elegidas[i]?.v
    if (!v || !Array.isArray(v.lines)) return
    const lineas = (v.lines as { kind?: string; segments?: { text?: unknown }[] }[])
      .filter(l => l && l.kind === 'lyric' && Array.isArray(l.segments))
      .map(l => (l.segments as { text?: unknown }[]).map(x => (typeof x.text === 'string' ? x.text : '')).join('').replace(/\s+$/, ''))
      .filter(t => t.trim())
    ids.push(s.id); bloques.push(`${encabezadoDe(s)}:\n${lineas.length ? lineas.join('\n') : INSTRUMENTAL}`)
  })
  return { letra: bloques.join('\n\n'), emitidas: bloques.length, ids }
}


/** El arreglo propio de la canción como estructura: una entrada { indice, repeat } por cada entrada del arreglo que apunta a una sección ACTIVA (el índice es su lugar entre las activas, que es el de las partes del texto). Una entrada que apunta a otra cosa se salta, como hace la
 *  lectura del músico; un `repeat` raro cuenta 1. null si no hay arreglo (o no es una lista) o ninguna entrada apunta a una sección de la canción. */
export function estructuraGuardada(e: Estado): EntradaArreglo[] | null {
  const a = e.song.default_arrangement
  if (!Array.isArray(a)) return null
  const lugar = new Map(activas(e).map((s, i) => [s.id, i] as const)), out: EntradaArreglo[] = []
  for (const x of a as { sectionId?: unknown; repeat?: unknown }[]) {
    const i = typeof x?.sectionId === 'string' ? lugar.get(x.sectionId) : undefined
    if (i !== undefined) out.push({ indice: i, repeat: repeticionEntre(x.repeat) })
  }
  return out.length ? out : null
}

/** La huella del orden guardado. Va aparte de `huella` para no cambiarla: las pestañas y los borradores de antes siguen valiendo. */
export const huellaDelOrden = (e: Estado): string => createHash('sha256').update(JSON.stringify(e.song.default_arrangement ?? null)).digest('hex').slice(0, 32)

export function construirCarga(e: Estado): Cargado {
  const tono = normalizarTono(e.song.tono_original) ?? ''
  const act = activas(e)
  const elegidas = act.map(s => {
    const viva = elegirVariante(s.variantes)
    if (viva) return { v: viva, pendiente: false }
    const pend = s.variantes.filter(x => esPendiente(x.label) && x.formato === 2)
    return pend.length ? { v: pend[pend.length - 1], pendiente: true } : null
  })
  let origen: Origen = 'ninguno', secciones: LineaF2[][] | null = null, sinConvertir = 0
  if (act.length && elegidas.every(x => x && Array.isArray(x.v.lines))) {
    const todas = elegidas as { v: FilaVar; pendiente: boolean }[]
    if (todas.every(x => x.v.formato === 2)) { secciones = todas.map(x => x.v.lines as LineaF2[]); origen = todas.some(x => x.pendiente) ? 'pendiente' : 'formato2' }
    else if (tono && todas.every(x => x.v.formato === 1 || x.v.formato === 2)) {
      const conv = todas.map(x => (x.v.formato === 2 ? { resultado: x.v.lines as LineaF2[], noConvertidos: [] as string[] } : convertirVariante(x.v.lines, tono)))
      if (conv.every(c => c)) {
        sinConvertir = conv.reduce((n, c) => n + (c ? c.noConvertidos.length : 0), 0)
        if (!sinConvertir) { secciones = conv.map(c => (c as { resultado: LineaF2[] }).resultado); origen = 'formato1' }
      }
    }
  }
  const letraTexto = (e.song.letra ?? '').replace(/\r/g, '')
  let guardadas: Guardadas | null = null
  if (act.length && !(secciones && desdeSecciones(letraTexto, secciones))) {          // solo cuando el editor arrancaría de la letra sola
    const g = letraDeSecciones(act, elegidas), igual = (a: string) => a.toLowerCase().replace(/\s+/g, ' ').trim()
    if (g.letra && igual(g.letra) !== igual(letraTexto)) {
      const coincide = secciones && g.emitidas === act.length && estructura(g.letra).secciones.length === act.length && desdeSecciones(g.letra, secciones)
      guardadas = { ids: g.ids, letra: g.letra, secciones: coincide ? secciones : null, nSecciones: g.emitidas, sinConvertir }
    }
  }
  const resumen = JSON.stringify([e.song.letra ?? '', tono, act.map((s, i) => [s.code, s.name, elegidas[i] ? [elegidas[i]!.v.id, elegidas[i]!.v.lines] : null])])
  return { tono: tonoVisto(tono), letra: (e.song.letra ?? '').replace(/\r/g, ''), origen, secciones, sinConvertir, huella: createHash('sha256').update(resumen).digest('hex').slice(0, 32), guardadas, formatoAntiguo: elegidas.some(x => !!x && x.v.formato === 1), arregloPropio: tieneArregloPropio(e.song.default_arrangement), estructuraGuardada: estructuraGuardada(e), ordenHuella: huellaDelOrden(e), actual: { secciones: act.map(x => ({ id: x.id, codigo: x.code, nombre: x.name })), arreglo: idsDelArreglo(e.song.default_arrangement) } }
}

/** Las secciones que el arreglo de la canción usa y este guardado desactivaría o cambiaría de tipo (vacío = se puede guardar sin pedir nada). Mira solo las secciones ACTIVAS y el arreglo guardado. */
export function seccionesDelArregloAfectadas(e: Estado, d: Pick<DatosGuardado, 'secciones' | 'quitadas' | 'importar'>): Afectada[] {
  const secciones = activas(e).map(x => ({ id: x.id, codigo: x.code, nombre: x.name })), ids = idsDe(e, d), { codigos } = filasDe(e, d, ids)      // el código que la sección tendrá de verdad (una sección ya guardada conserva el suyo)
  return afectadasEnArreglo({ secciones, arreglo: idsDelArreglo(e.song.default_arrangement) }, codigos.map((codigo, i) => ({ codigo, id: ids[i] })))
}

/** ¿Se puede IMPORTAR esta letra aquí? Solo sobre una canción sin letra ni partes. Excepción: lo que ya hay es de este mismo guardado, que quedó a medias o cuya respuesta se perdió (misma letra y mismas líneas): reintentarlo no pisa nada. */
export function sePuedeImportar(e: Estado, d: { letra: string; secciones: { lineas: LineaF2[] }[] }): boolean {
  const letra = (e.song.letra ?? '').replace(/\r/g, '')
  if (letra.trim() && letra !== d.letra) return false
  return activas(e).every((s, i) => { const v = elegirVariante(s.variantes); return !v ? s.variantes.every(x => esPendiente(x.label)) : i < d.secciones.length && mismasLineas(v.lines, d.secciones[i].lineas) })
}

/* ───────── plan y ejecución ───────── */
export type Operacion =
  | { paso: 0 | 1 | 2; tipo: 'insert'; tabla: 'song_text_backups' | 'song_sections' | 'song_section_variants'; valores: Record<string, unknown> }
  | { paso: 3 | 4 | 5; tipo: 'update'; tabla: 'song_sections' | 'song_section_variants' | 'songs'; id: string; valores: Record<string, unknown> }
  | { paso: 6; tipo: 'arreglo'; tabla: 'songs'; id: string; previo: unknown; exige?: true; valores: { default_arrangement: EntradaGuardada[] | null } }

/** Interruptor del punto 6 (commit aparte, fácil de descartar): con `false` el guardado vuelve a reemplazar y respaldar TODAS las secciones, como antes. */
export const SOLO_LO_QUE_CAMBIO = true

export { mismasLineas }

/** «Reemplazar letra» ya quedó así (el guardado llegó y su respuesta se perdió): repetirlo no hace falta. */
export function yaReemplazada(e: Estado, d: DatosGuardado): boolean {
  const act = activas(e), ids = act.map(s => s.id)
  return (e.song.letra ?? '').replace(/\r/g, '') === d.letra && (e.song.tono_original ?? '') === d.tono && act.length === d.secciones.length
    && act.every((s, i) => { const v = elegirVariante(s.variantes), x = d.secciones[i]; return s.name === x.nombre && !!v && !esPendiente(v.label) && v.formato === 2 && mismasLineas(v.lines, x.lineas) })
    && ordenNuevo(e, d, ids, act.map(s => s.code)) === undefined
}
/** La FOTO de una versión: con qué volver a ella. Qué partes estaban activas, en su orden, con su código, su nombre y la variante que se leía (el contenido de una variante nunca cambia: solo su etiqueta), el orden propio de la canción y quién hizo el
 *  cambio que la dejó atrás. Viaja en `song_text_backups.motivo` (texto libre) detrás del nombre del guardado: sin migración. La lee lib/admin/versiones.ts. */
export type Motivo = 'editor-acordes' | 'reemplazar-letra' | 'datos-cancion' | 'volver-version'
export type ParteFoto = { s: string; v: string | null; c: string; n: string; e?: string }
export type Foto = { intento: string; partes: ParteFoto[]; orden: unknown; por?: string }
export const fotoDe = (e: Estado, intento: string, por?: string | null): Foto => ({ intento, partes: activas(e).map(s => { const v = elegirVariante(s.variantes); return { s: s.id, v: v?.id ?? null, c: s.code, n: s.name, ...(v?.label && v.label !== ETIQUETA_VIVA ? { e: v.label } : {}) } }), orden: e.song.default_arrangement ?? null, ...(por ? { por } : {}) })
export const respaldoDe = (e: Estado, motivo: Motivo, intento: string, nuevoId: () => string, por?: string | null): Operacion =>
  ({ paso: 0, tipo: 'insert', tabla: 'song_text_backups', valores: { id: nuevoId(), song_id: e.song.id, organization_id: e.song.organization_id, letra: e.song.letra, tono_original: e.song.tono_original, motivo: `${motivo} ${JSON.stringify(fotoDe(e, intento, por))}` } })

export type Pareja = { ok: true; ids: (string | null)[] } | { ok: false; motivo: 'desconocida' | 'falta' | 'desfasada' }
/**
 * Qué fila guardada es cada sección del cuerpo (null = parte nueva). Las filas activas que nadie reclama se dan de baja (con respaldo). Solo lectura.
 *  · CON identidad (`quitadas` presente): se cree lo que dice el editor, después de comprobarlo. Un id que no es de una sección ACTIVA de ESTA canción → 'desconocida'. Una sección activa que el cuerpo ni trae ni dice que la persona quitó → 'falta'.
 *  · SIN identidad (una pestaña con el código anterior a la etapa 5): se busca por contenido y nombre. Si la letra guardada no corresponde a las secciones guardadas, esa pantalla nunca mostró lo que hay en ellas y adivinar es lo que dañó una canción en
 *    noviembre de 2026 → 'desfasada': se rechaza y, al recargar, el editor nuevo ya manda la identidad.
 *  · Importar: solo llega sobre una canción sin partes, o para terminar este mismo guardado a medias (`sePuedeImportar`), con las filas en el mismo orden en que él mismo las creó.
 */
export function emparejar(e: Estado, d: Pick<DatosGuardado, 'secciones' | 'quitadas' | 'importar' | 'reemplazar'>): Pareja {
  if (d.reemplazar) return { ok: true, ids: d.secciones.map(() => null) }      // ninguna parte guardada sigue: todas son nuevas y las de antes quedan en respaldo. Por eso sirve aunque la letra y las partes guardadas no se correspondan
  const act = activas(e)
  if (d.quitadas) {
    const quedan = new Set(act.map(s => s.id))
    for (const id of d.secciones.map(s => s.id).concat(d.quitadas)) if (id !== undefined && !quedan.delete(id)) return { ok: false, motivo: 'desconocida' }
    return quedan.size ? { ok: false, motivo: 'falta' } : { ok: true, ids: d.secciones.map(s => s.id ?? null) }
  }
  if (d.importar) return { ok: true, ids: d.secciones.map((_, i) => act[i]?.id ?? null) }
  if (!act.length) return { ok: true, ids: d.secciones.map(() => null) }
  const c = construirCarga(e), hayContenido = act.some(s => s.variantes.some(v => !esRespaldo(v.label)))      // unas secciones vacías no esconden nada
  if (hayContenido && !(c.secciones && desdeSecciones(c.letra, c.secciones))) return { ok: false, motivo: 'desfasada' }
  return { ok: true, ids: emparejarPorContenido(act.map((s, i) => ({ id: s.id, nombre: s.name, lineas: c.secciones ? c.secciones[i] : null })), d.secciones) }
}
const idsDe = (e: Estado, d: Pick<DatosGuardado, 'secciones' | 'quitadas' | 'importar' | 'reemplazar'>): (string | null)[] => { const p = emparejar(e, d); if (!p.ok) throw new Error(`partes: ${p.motivo}`); return p.ids }
/** La fila de cada sección del cuerpo, y el código que llevará de verdad. */
const filasDe = (e: Estado, d: { secciones: { codigo: string; nombre?: string }[] }, ids: (string | null)[]) => {
  const act = activas(e), filas = ids.map(id => act.find(s => s.id === id) ?? null)
  return { filas, codigos: conservarCodigos(filas.map(f => f && { codigo: f.code, nombre: f.name }), d.secciones.map(x => ({ codigo: x.codigo, nombre: x.nombre ?? '' }))) }
}

export type EntradaGuardada = { sectionId: string; label: string; repeat: number }

/** El orden que manda una pantalla que lo enseña entero (`baseOrden`): undefined si el músico vería lo mismo que ahora (no se escribe nada); null si es el de siempre (la canción queda sin orden propio).
 *  Cada lugar conserva la etiqueta que tenía. Dos lugares seguidos de la misma parte se guardan como «×2», salvo que esa parte ya los tuviera por separado: entonces siguen separados, y el músico los ve igual que antes. */
function ordenNuevo(e: Estado, d: DatosGuardado, secIds: string[], codigos: string[]): EntradaGuardada[] | null | undefined {
  const lugares: number[] = []; (d.estructura ?? []).forEach(x => { for (let k = 0; k < x.repeat; k++) lugares.push(x.indice) })
  const previo = e.song.default_arrangement, act = activas(e).map(s => s.id), viejas = (Array.isArray(previo) ? previo : []).filter((x: any) => act.indexOf(x?.sectionId) >= 0) as EntradaGuardada[]
  const antes: string[] = []; viejas.forEach(x => { for (let k = repeticionEntre(x.repeat); k > 0; k--) antes.push(x.sectionId) })
  const ahora = lugares.map(i => secIds[i]), defecto = lugares.length === secIds.length && lugares.every((x, i) => x === i)
  if (mismasLineas(viejas.length ? antes : act, ahora)) return undefined
  if (defecto) return tieneArregloPropio(previo) ? null : undefined
  const sueltas = new Set(viejas.filter((x, i) => i > 0 && viejas[i - 1].sectionId === x.sectionId).map(x => x.sectionId)), etiquetas = new Map<string, string[]>()
  viejas.forEach(x => { if (typeof x.label === 'string') etiquetas.set(x.sectionId, (etiquetas.get(x.sectionId) ?? []).concat(Array(repeticionEntre(x.repeat)).fill(x.label))) })
  const out: EntradaGuardada[] = []
  lugares.forEach(i => {
    const id = secIds[i], ls = etiquetas.get(id), label = ls?.length ? (ls.length > 1 ? ls.shift()! : ls[0]) : codigos[i], u = out[out.length - 1]
    if (u && u.sectionId === id && u.label === label && u.repeat < REPETICION_MAX && !sueltas.has(id)) u.repeat++; else out.push({ sectionId: id, label, repeat: 1 })
  })
  return out
}

/** El arreglo que este guardado escribiría, con lo que se leyó (`previo`) para escribirlo sin pisar a nadie; null si no hay nada que escribir. Dos casos:
 *  · SIN arreglo (`default_arrangement` null): si llega `estructura` (estructura S2) MANDA: se escribe tal cual (compactada: entradas seguidas a la misma sección se funden en una con `repeat`, hasta 9), salvo que sea la de por defecto (cada sección una vez y en orden: con eso la
 *    canción queda sin arreglo propio). Sin `estructura`, la regla de D: solo si alguna sección se repite. Una entrada por sección, en orden y con TODAS las secciones: la lectura muestra solo lo que está en el arreglo.
 *  · CON arreglo propio (paso D2): NUNCA se tocan ni se reordenan sus entradas ni se mira `d.arreglo` (las repeticiones del cuerpo se ignoran). Solo se AGREGAN AL FINAL, con repeat 1, las secciones CREADAS en este mismo guardado (filas nuevas):
 *    una sección que ya existía y no estaba en el arreglo se omitió a propósito y NO se agrega. Se necesita un arreglo con entradas que apunten a secciones de la canción (una lista vacía o rara, o que no apunte a ninguna, no se toca: la lectura usaría
 *    todas las secciones y agregar cambiaría lo que se ve). El `label` es el código de la sección, como los arreglos de siempre. */
export function armarArreglo(e: Estado, d: DatosGuardado, secIds: string[], codigos: string[], esNueva: boolean[]): { previo: unknown; nuevo: EntradaGuardada[] | null } | null {
  const previo = e.song.default_arrangement
  if (d.baseOrden) { const nuevo = ordenNuevo(e, d, secIds, codigos); return nuevo === undefined ? null : { previo: previo ?? null, nuevo } }
  if (!tieneArregloPropio(previo)) {
    if (d.estructura) {
      const entradas = compactar(d.estructura)
      if (!entradas.length || entradasPorDefecto(entradas, d.secciones.length)) return null
      return { previo: null, nuevo: entradas.map(x => ({ sectionId: secIds[x.indice], label: codigos[x.indice], repeat: x.repeat })) }
    }
    if (!d.arreglo) return null
    const repeticion = new Map(d.arreglo.map(x => [x.indice, x.repeat]))
    if (!Array.from(repeticion.values()).some(n => n > 1)) return null
    return { previo: null, nuevo: d.secciones.map((_, i) => ({ sectionId: secIds[i], label: codigos[i], repeat: repeticion.get(i) ?? 1 })) }
  }
  if (!Array.isArray(previo) || !previo.length) return null
  const creadas = d.secciones.map((_, i) => i).filter(i => esNueva[i])      // las filas nuevas de este guardado (las demás ya existían)
  const enArreglo = new Set(idsDelArreglo(previo))
  if (!creadas.length || !secIds.some(id => enArreglo.has(id))) return null
  return { previo, nuevo: [...(previo as EntradaGuardada[]), ...creadas.map(i => ({ sectionId: secIds[i], label: codigos[i], repeat: 1 }))] }
}

/** El plan de escrituras, en orden y sin tocar nada. `nuevoId` y `ahora` se inyectan para poder probarlo; los ids de lo nuevo se fijan aquí (no los inventa la base) para poder publicarlos al final. */
export function planificar(e: Estado, d: DatosGuardado, ahora: Date, nuevoId: () => string, por?: string | null): Operacion[] {
  const act = activas(e), fecha = ahora.toISOString().slice(0, 10), intento = nuevoId().slice(0, 8)
  const ops: Operacion[] = []
  const secIds: string[] = []
  const { filas, codigos } = filasDe(e, d, idsDe(e, d))      // cada sección con SU fila
  d.secciones.forEach((sec, i) => {
    const fila = filas[i]
    if (fila) secIds.push(fila.id)
    else { const id = nuevoId(); secIds.push(id); ops.push({ paso: 1, tipo: 'insert', tabla: 'song_sections', valores: { id, song_id: e.song.id, code: sec.codigo, name: sec.nombre, sort_order: i } }) }
  })
  // Una sección cuya variante viva YA está en formato 2 y trae exactamente las mismas líneas no se toca: ni variante nueva, ni respaldo, ni publicación (solo, si hace falta, su código, nombre y orden). Cualquier duda (formato 1, otro orden de llaves que no
  // cambie el contenido cuenta como igual; cualquier diferencia real, no) se resuelve reemplazando, como antes.
  const sinCambio = d.secciones.map((sec, i) => { const fila = filas[i], viva = fila && SOLO_LO_QUE_CAMBIO ? elegirVariante(fila.variantes) : null; return !!viva && viva.formato === 2 && mismasLineas(viva.lines, sec.lineas) })
  const nuevas = d.secciones.map((sec, i) => (sinCambio[i] ? null : { id: nuevoId(), sec }))
  nuevas.forEach((n, i) => { if (n) ops.push({ paso: 2, tipo: 'insert', tabla: 'song_section_variants', valores: { id: n.id, section_id: secIds[i], label: `${PREFIJO_PENDIENTE}${intento}`, lines: n.sec.lineas, is_default: false, formato: 2 } }) })
  act.forEach(s => {
    const viva = elegirVariante(s.variantes), i = filas.indexOf(s)
    if (viva && !(i >= 0 && sinCambio[i])) ops.push({ paso: 3, tipo: 'update', tabla: 'song_section_variants', id: viva.id, valores: { label: `${PREFIJO_RESPALDO}${fecha} · ${intento}`, is_default: false } })
    if (i >= 0) {
      const sec = d.secciones[i], cambios: Record<string, unknown> = {}
      if (s.code !== codigos[i]) cambios.code = codigos[i]
      if (s.name !== sec.nombre) cambios.name = sec.nombre
      if ((s.sort_order ?? 0) !== i) cambios.sort_order = i
      if (Object.keys(cambios).length) ops.push({ paso: 3, tipo: 'update', tabla: 'song_sections', id: s.id, valores: cambios })
    } else ops.push({ paso: 3, tipo: 'update', tabla: 'song_sections', id: s.id, valores: { code: `${PREFIJO_INACTIVA}${s.code}` } })    // dada de baja: no se borra
  })
  // Una canción en borrador (publicada = false) creada por el flujo «Nueva canción» del TELÉFONO se publica sola en el primer guardado que trae letra (el teléfono no manda `conservarBorrador`, así que sigue igual).
  // El editor de ESCRITORIO manda `conservarBorrador: true`: guardar NUNCA publica; el borrador solo pasa a publicada con «Publicar» (update de `publicada` aparte, desde la ficha). Una ya publicada, o sin la columna, no lleva `publicada` en el update.
  const publicar = e.song.publicada === false && !!d.letra.trim() && d.conservarBorrador !== true
  ops.push({ paso: 4, tipo: 'update', tabla: 'songs', id: e.song.id, valores: { letra: d.letra || null, tono_original: d.tono || null, ...(publicar ? { publicada: true } : {}) } })
  nuevas.forEach(n => { if (n) ops.push({ paso: 5, tipo: 'update', tabla: 'song_section_variants', id: n.id, valores: { label: ETIQUETA_VIVA, is_default: true } }) })
  // 6 — el arreglo, al final y solo si sigue vacío (ver `ejecutar`): con las secciones ya guardadas, sus ids son los definitivos.
  const arreglo = armarArreglo(e, d, secIds, codigos, filas.map(f => !f))
  if (arreglo) ops.push({ paso: 6, tipo: 'arreglo', tabla: 'songs', id: e.song.id, previo: arreglo.previo, ...(d.baseOrden ? { exige: true as const } : {}), valores: { default_arrangement: arreglo.nuevo } })
  // 0 — respaldo de la versión que este guardado deja atrás: letra, tono y la foto de sus partes y su orden. VA PRIMERO: si no se puede escribir (por ejemplo, la tabla aún no existe), el guardado se detiene aquí y no se toca nada más.
  // Solo si hay algo que perder y algo cambia: la letra, el tono, los acordes, las partes o SOLO el orden.
  const letraAntes = e.song.letra ?? '', tonoAntes = e.song.tono_original ?? ''
  const cambia = !!d.reemplazar || letraAntes !== (d.letra || '') || tonoAntes !== (d.tono || '') || ops.some(o => o.paso !== 4)
  if ((letraAntes.trim() || act.length || tonoAntes) && cambia) ops.unshift(respaldoDe(e, d.reemplazar ? 'reemplazar-letra' : 'editor-acordes', intento, nuevoId, por))
  return ops
}

export type Ejecucion = { ok: true; hechas: number } | { ok: false; hechas: number; fallo: number; paso: number }      // paso 0 = el respaldo: si falla, no se escribió NADA

/** Lo que se leyó, tal como lo compara la función de la base (migración 069): si algo de esto ya no es igual, otra persona guardó antes. `fila` = otras columnas de la canción que también se leyeron. */
export const previoDe = (e: Estado, fila: Record<string, unknown> = {}) => {
  const porId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  return { song: { ...fila, ...e.song }, secciones: e.secciones.map(({ id, code, name, sort_order }) => ({ id, code, name, sort_order })).sort(porId), variantes: e.secciones.reduce<FilaVar[]>((a, s) => a.concat(s.variantes), []).map(({ id, section_id, label, lines, is_default, formato }) => ({ id, section_id, label, lines, is_default, formato })).sort(porId) }
}
export type Escritura = { ok: true } | { ok: false; motivo: 'cambio' | 'nada' } | { ok: false; motivo: 'aMedias'; fallo: number; paso: number; hechas: number }
/**
 * Escribe el plan. Con la función `guardar_cancion` (migración 069) es TODO O NADA: una sola transacción que bloquea la canción, comprueba que nadie la cambió desde la lectura y escribe, o no escribe nada.
 * Mientras la función no exista en la base, se escribe paso a paso como siempre (`ejecutar`), después de volver a leer: si otra persona guardó mientras tanto, 'cambio'. Ahí queda un margen de una fracción de segundo que solo cierra la función.
 */
export async function escribir(admin: any, e: Estado, ops: Operacion[], fila?: Record<string, unknown>): Promise<Escritura> {
  if (!ops.length) return { ok: true }
  if (typeof admin.rpc === 'function') {
    let r: { data?: { ok?: unknown; motivo?: unknown } | null; error?: { code?: string } | null }
    try { r = await admin.rpc('guardar_cancion', { p_song: e.song.id, p_previo: previoDe(e, fila), p_ops: ops }) } catch { r = { error: { code: '' } } }
    if (!r.error) return r.data?.ok === true ? { ok: true } : { ok: false, motivo: r.data?.motivo === 'cambio' ? 'cambio' : 'nada' }
    if (!r.error.code) {      // se cortó la conexión: no se sabe si alcanzó a guardar. Se mira: o está todo lo nuevo, o no está nada
      const a = await leerEstado(admin, e.song.id).catch(() => null), hay = new Set(a ? a.secciones.reduce<string[]>((x, s) => x.concat(s.id, s.variantes.map(v => v.id)), []) : []), nuevas = ops.filter(o => o.tipo === 'insert' && o.tabla !== 'song_text_backups').map(o => String((o.valores as { id: unknown }).id))
      return nuevas.length && nuevas.every(id => hay.has(id)) ? { ok: true } : { ok: false, motivo: a && !mismasLineas([previoDe(e)], [previoDe(a)]) ? 'cambio' : 'nada' }
    }
    if (r.error.code !== 'PGRST202' && r.error.code !== '42883') return { ok: false, motivo: 'nada' }      // solo «no existe la función» sigue por el camino de siempre
  }
  let ahora: Estado | null; try { ahora = await leerEstado(admin, e.song.id) } catch { return { ok: false, motivo: 'nada' } }
  if (!ahora || !mismasLineas([previoDe(e)], [previoDe(ahora)])) return { ok: false, motivo: 'cambio' }
  const x = await ejecutar(admin, ops)
  return x.ok ? { ok: true } : x.hechas === 0 && x.paso === 0 ? { ok: false, motivo: 'nada' } : { ok: false, motivo: 'aMedias', fallo: x.fallo, paso: x.paso, hechas: x.hechas }
}

/** Ejecuta el plan UNA operación por vez y se detiene en la primera que falle (o que no toque exactamente una fila). */
export async function ejecutar(admin: any, ops: Operacion[]): Promise<Ejecucion> {
  let hechas = 0
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]
    let ok = false
    try {
      if (op.tipo === 'insert') { const r = await admin.from(op.tabla).insert(op.valores); ok = !r.error }
      // El arreglo se escribe SOLO si en este mismo momento sigue como se LEYÓ al empezar el guardado: sin arreglo (null) → `is null`; con arreglo (solo se le agregan secciones al final) → igual al valor leído. La comprobación va DENTRO del propio update:
      // si otro guardado (u otra persona) cambió el arreglo entre la lectura y ahora, el update no toca ninguna fila, nada se pisa y el guardado sigue como completo. Un error sí detiene. Con `exige` (la pantalla mostró el orden y prometió guardarlo) tampoco se pisa, pero se avisa que no quedó.
      else if (op.tipo === 'arreglo') { const q = admin.from(op.tabla).update(op.valores).eq('id', op.id); const r = await (op.previo === null ? q.is('default_arrangement', null) : q.eq('default_arrangement', JSON.stringify(op.previo))).select('id'); ok = !r.error && Array.isArray(r.data) && (op.exige ? r.data.length === 1 : r.data.length <= 1) }
      else { const r = await admin.from(op.tabla).update(op.valores).eq('id', op.id).select('id'); ok = !r.error && Array.isArray(r.data) && r.data.length === 1 }
    } catch { ok = false }
    if (!ok) return { ok: false, hechas, fallo: i, paso: op.paso }
    hechas++
  }
  return { ok: true, hechas }
}

