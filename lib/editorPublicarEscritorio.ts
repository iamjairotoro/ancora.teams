// Editor de canciones de ESCRITORIO, paso 3 (revisar y publicar): lógica pura, sin red ni pantalla.
//  · La vista previa «Ver como músico» usa la MISMA función que arma la hoja del músico (lib/portal/acordesCancion.ts → armarHojaAcordes) con lo que hay en pantalla ahora, aunque no esté guardado: así el orden, las repeticiones del arreglo y las secciones son los de la lectura. Si hay un arreglo guardado, las secciones se unen a él por su código.
//  · El checklist dice qué falta antes de publicar. Publicar es una acción aparte y explícita: lo único que cambia en la base es songs.publicada (el mismo cambio del botón «Publicar» de la ficha); este módulo no escribe nada.
import type { HojaAcordesDatos } from '@/lib/lecturaAcordes'
import { armarHojaAcordes } from '@/lib/portal/acordesCancion'
import { normalizarTono } from '@/lib/acordes'
import { seccionesParaGuardar, type CodigosPropios } from '@/lib/editorEscritorio'
import { ETIQUETA_VIVA } from '@/lib/variantesAcordes'
import type { Documento } from '@/lib/editorAcordes'
import { vistaDeAcordes } from '@/lib/editorAcordesEscritorio'

export type ActualGuardado = { secciones: { id: string; codigo: string; nombre: string }[]; arreglo: unknown } | null | undefined

/** La hoja que vería el músico con lo que hay en pantalla. null si no hay tono o no hay ninguna sección con letra. */
export function hojaDeVistaPrevia(doc: Documento, propios: CodigosPropios, tono: string, actual: ActualGuardado): HojaAcordesDatos | null {
  if (!normalizarTono(tono) || !doc.texto.trim()) return null
  const secs = seccionesParaGuardar(doc, propios)
  if (!secs.some(s => s.lineas.length > 0)) return null
  const ids = secs.map((s, i) => actual?.secciones.find(a => a.codigo === s.codigo)?.id ?? `nueva-${i}`)
  return armarHojaAcordes({
    tono, arreglo: actual?.arreglo ?? null,
    secciones: secs.map((s, i) => ({ id: ids[i], code: s.codigo, name: s.nombre, sort_order: i })),
    variantes: secs.map((s, i) => ({ section_id: ids[i], label: ETIQUETA_VIVA, lines: s.lineas, is_default: true, formato: 2 })),
  })
}

export type ClaveItem = 'titulo' | 'tono' | 'letra' | 'acordes' | 'guardado'
export type ItemChecklist = { clave: ClaveItem; ok: boolean; requerido: boolean }
/** A dónde lleva «Arreglar» cada punto. */
export const DESTINO: Record<ClaveItem, 'titulo' | 'tono' | 'letra' | 'acordes' | 'guardar'> = { titulo: 'titulo', tono: 'tono', letra: 'letra', acordes: 'acordes', guardado: 'guardar' }

/** Lo que se revisa antes de publicar. Los requeridos bloquean «Publicar»; «acordes» solo avisa (una canción solo de letra se puede publicar). */
export function checklistDePublicacion(o: { titulo: string; tono: string; doc: Documento; sinGuardar: boolean }): ItemChecklist[] {
  const conLetra = vistaDeAcordes(o.doc).conLetra      // al menos una línea de letra (un encabezado o «(instrumental)» solos no cuentan)
  return [
    { clave: 'titulo', ok: o.titulo.trim() !== '', requerido: true },
    { clave: 'tono', ok: !!normalizarTono(o.tono), requerido: true },
    { clave: 'letra', ok: conLetra, requerido: true },
    { clave: 'acordes', ok: o.doc.anclas.length > 0, requerido: false },
    { clave: 'guardado', ok: !o.sinGuardar, requerido: true },
  ]
}
/** ¿Se puede publicar? Solo un borrador, y solo si todo lo requerido está en orden. */
export const puedePublicar = (items: ItemChecklist[], borrador: boolean): boolean => borrador && items.every(i => i.ok || !i.requerido)
