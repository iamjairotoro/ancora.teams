// «Volver a la versión anterior»: leer las versiones que cada guardado dejó atrás (`song_text_backups` + la foto de su `motivo`, ver `fotoDe` en guardarAcordes.ts) y el plan para volver a una. Lado servidor, sin sesión ni permisos: eso lo hace la ruta.
// Vuelven JUNTOS letra, tono, acordes, partes y orden. NADA SE BORRA: lo que hay ahora queda en respaldo como una versión más, así que volver también se puede deshacer.
// Solo se ofrecen versiones COMPLETAS: las guardadas antes de diciembre de 2026 no traen la foto (solo letra y tono) y siguen en la base, pero no se pueden devolver enteras.
import type { LineaF2 } from '@/lib/acordes'
import { mismasLineas } from '@/lib/identidadPartes'
import { tonoVisto } from '@/lib/tonos'
import { ETIQUETA_VIVA, PREFIJO_INACTIVA, PREFIJO_RESPALDO, elegirVariante, esRespaldo, seccionActiva } from '@/lib/variantesAcordes'
import { DISTINTO, type Distinto, type ParteVersion, type Version } from '@/lib/versionCancion'
import { activas, fotoDe, respaldoDe, type Estado, type Foto, type Operacion, type ParteFoto } from './guardarAcordes'

export type FilaRespaldo = { id: string; letra: string | null; tono_original: string | null; motivo: string | null; created_at: string }
/** Cuántas versiones completas se muestran, de la más nueva a la más antigua. En la base se conservan todas. */
export const VERSIONES_VISIBLES = 20

/** Los respaldos de una canción. No se topan: los que se guardan son pocos por canción y se conservan todos. */
export async function leerRespaldos(admin: any, songId: string): Promise<FilaRespaldo[]> {
  const r = await admin.from('song_text_backups').select('id, letra, tono_original, motivo, created_at').eq('song_id', songId).order('created_at', { ascending: false })
  if (r.error) throw new Error('no se pudo leer song_text_backups')
  return (r.data || []) as FilaRespaldo[]
}

/** La foto que trae una fila, comprobada contra la canción: null si no trae, o si alguna parte o variante ya no existe o es de otra canción. */
export function leerFoto(e: Estado, motivo: string | null): Foto | null {
  const m = /^(?:editor-acordes|reemplazar-letra|datos-cancion|volver-version) (\{[\s\S]*\})$/.exec(motivo ?? ''); if (!m) return null
  let f: { intento?: unknown; partes?: unknown; orden?: unknown; por?: unknown }; try { f = JSON.parse(m[1]) } catch { return null }
  if (!f || !Array.isArray(f.partes) || !(f.orden === null || Array.isArray(f.orden))) return null
  const partes: ParteFoto[] = []
  for (const x of f.partes as unknown[]) {
    const p = (typeof x === 'string' ? { s: x } : x) as Partial<ParteFoto> | null, sec = e.secciones.find(s => s.id === p?.s); if (!p || !sec) return null
    if (typeof x === 'string') {      // la primera forma («reemplazar-letra» de diciembre de 2026): solo la parte; su variante es la que quedó con la marca de ese guardado
      const v = sec.variantes.find(y => esRespaldo(y.label) && String(y.label).endsWith(` ${f.intento}`)); if (!v) return null
      partes.push({ s: sec.id, v: v.id, c: seccionActiva(sec.code) ? sec.code : sec.code.slice(PREFIJO_INACTIVA.length), n: sec.name }); continue
    }
    if (typeof p.c !== 'string' || !seccionActiva(p.c) || typeof p.n !== 'string' || !(p.v === null || sec.variantes.some(v => v.id === p.v))) return null
    partes.push({ s: sec.id, v: p.v as string | null, c: p.c, n: p.n, ...(typeof p.e === 'string' && !esRespaldo(p.e) ? { e: p.e } : {}) })
  }
  return new Set(partes.map(p => p.s)).size === partes.length ? { intento: String(f.intento ?? ''), partes, orden: f.orden, ...(typeof f.por === 'string' ? { por: f.por } : {}) } : null
}

/** Quiénes hicieron los cambios, para buscar sus nombres. */
export const autoresDe = (filas: FilaRespaldo[]): string[] => Array.from(new Set(filas.map(x => /"por":"([0-9a-f-]{36})"/.exec(x.motivo ?? '')?.[1]).filter((x): x is string => !!x)))

const contenido = (letra: string | null, tono: string | null, f: Foto): string => JSON.stringify([(letra ?? '').replace(/\r/g, ''), tonoVisto(tono), f.partes.map(p => [p.s, p.v, p.n]), f.orden ?? null])
const lineasDe = (lines: unknown): string[] => (Array.isArray(lines) ? lines as (LineaF2 & { segments?: { text?: unknown }[] })[] : []).filter(l => l?.kind === 'lyric' && Array.isArray(l.segments)).map(l => (l.segments || []).map(x => (typeof x.text === 'string' ? x.text : '')).join('')).filter(t => t.trim())

/** Qué cambiaría al volver a `f`, comparado con lo que hay ahora. */
function distintoDe(e: Estado, letra: string | null, tono: string | null, f: Foto): Distinto[] {
  const hoy = fotoDe(e, ''), ids = (x: Foto) => x.partes.map(p => p.s), otra = (p: ParteFoto) => hoy.partes.find(y => y.s === p.s), lineas = (id: string | null) => { for (const s of e.secciones) for (const v of s.variantes) if (v.id === id) return v.lines; return null }
  const es: Record<Distinto, boolean> = {
    letra: (letra ?? '').replace(/\r/g, '').trim() !== (e.song.letra ?? '').replace(/\r/g, '').trim(), tono: tonoVisto(tono) !== tonoVisto(e.song.tono_original),
    acordes: f.partes.some(p => { const y = otra(p); return !!y && y.v !== p.v && !mismasLineas([lineas(y.v)], [lineas(p.v)]) }) || (!f.partes.length !== !hoy.partes.length),
    partes: ids(f).slice().sort().join() !== ids(hoy).sort().join() || f.partes.some(p => { const y = otra(p); return !!y && y.n !== p.n }),
    orden: !mismasLineas([f.orden ?? null], [hoy.orden ?? null]) || ids(f).filter(s => ids(hoy).includes(s)).join() !== ids(hoy).filter(s => ids(f).includes(s)).join(),
  }
  return DISTINTO.filter(k => es[k])
}

/** Las versiones a las que se puede volver, de la más nueva a la más antigua. No salen las vacías, ni la que es igual a lo que hay ahora, ni dos iguales seguidas (un guardado que se cortó y se repitió). */
export function versionesDe(e: Estado, filas: FilaRespaldo[], nombres: Map<string, string>): Version[] {
  const variantes = new Map(e.secciones.flatMap(s => s.variantes.map(v => [v.id, v] as const))), out: Version[] = []
  let previa = contenido(e.song.letra, e.song.tono_original, fotoDe(e, ''))
  for (const x of filas.slice().sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))) {
    const f = leerFoto(e, x.motivo); if (!f || !((x.letra ?? '').trim() || f.partes.length)) continue
    const c = contenido(x.letra, x.tono_original, f); if (c === previa) continue
    previa = c
    const parte = (p: ParteFoto): ParteVersion => ({ nombre: p.n, lineas: lineasDe(p.v ? variantes.get(p.v)?.lines : null) })
    const vistas = Array.isArray(f.orden) ? (f.orden as { sectionId?: unknown }[]).map(o => f.partes.find(p => p.s === o?.sectionId)).filter((p): p is ParteFoto => !!p) : []
    out.push({ id: x.id, fecha: x.created_at, por: (f.por && nombres.get(f.por)) || null, tono: tonoVisto(x.tono_original), letra: (x.letra ?? '').replace(/\r/g, ''), partes: (vistas.length ? vistas : f.partes).map(parte), distinto: distintoDe(e, x.letra, x.tono_original, f) })
  }
  return out
}

/** Las escrituras para volver a la versión de `fila`. null si no está completa. Una lista vacía = ya está así. */
export function planVolver(e: Estado, fila: FilaRespaldo, ahora: Date, nuevoId: () => string, por?: string | null): Operacion[] | null {
  const f = leerFoto(e, fila.motivo); if (!f || !((fila.letra ?? '').trim() || f.partes.length)) return null
  if (contenido(fila.letra, fila.tono_original, f) === contenido(e.song.letra, e.song.tono_original, fotoDe(e, ''))) return []
  const intento = nuevoId().slice(0, 8), fecha = ahora.toISOString().slice(0, 10), ops: Operacion[] = [respaldoDe(e, 'volver-version', intento, nuevoId, por)], publicar: Operacion[] = []
  for (const s of activas(e)) if (!f.partes.some(p => p.s === s.id)) {
    const viva = elegirVariante(s.variantes); if (viva) ops.push({ paso: 3, tipo: 'update', tabla: 'song_section_variants', id: viva.id, valores: { label: `${PREFIJO_RESPALDO}${fecha} · ${intento}`, is_default: false } })
    ops.push({ paso: 3, tipo: 'update', tabla: 'song_sections', id: s.id, valores: { code: `${PREFIJO_INACTIVA}${s.code}` } })
  }
  f.partes.forEach((p, i) => {
    const s = e.secciones.find(x => x.id === p.s)!, viva = elegirVariante(s.variantes), cambios: Record<string, unknown> = {}
    if (viva && viva.id !== p.v) ops.push({ paso: 3, tipo: 'update', tabla: 'song_section_variants', id: viva.id, valores: { label: `${PREFIJO_RESPALDO}${fecha} · ${intento}`, is_default: false } })
    if (s.code !== p.c) cambios.code = p.c
    if (s.name !== p.n) cambios.name = p.n
    if ((s.sort_order ?? 0) !== i) cambios.sort_order = i
    if (Object.keys(cambios).length) ops.push({ paso: 3, tipo: 'update', tabla: 'song_sections', id: s.id, valores: cambios })
    if (p.v && viva?.id !== p.v) publicar.push({ paso: 5, tipo: 'update', tabla: 'song_section_variants', id: p.v, valores: { label: p.e ?? ETIQUETA_VIVA, is_default: true } })
  })
  ops.push({ paso: 4, tipo: 'update', tabla: 'songs', id: e.song.id, valores: { letra: fila.letra, tono_original: fila.tono_original } }, ...publicar)
  if (!mismasLineas([e.song.default_arrangement ?? null], [f.orden ?? null])) ops.push({ paso: 6, tipo: 'arreglo', tabla: 'songs', id: e.song.id, previo: e.song.default_arrangement ?? null, exige: true, valores: { default_arrangement: f.orden as never } })
  return ops
}

/** Sin la función de la base (069), un corte a mitad se deshace aquí: cada fila tocada vuelve a lo que se leyó, de atrás hacia adelante. El respaldo queda (nada se borra). true si todo volvió. */
export async function deshacer(admin: any, e: Estado, ops: Operacion[], fallo: number): Promise<boolean> {
  const filas = new Map<string, Record<string, unknown>>([[e.song.id, e.song as unknown as Record<string, unknown>]]); e.secciones.forEach(s => { filas.set(s.id, s as unknown as Record<string, unknown>); s.variantes.forEach(v => filas.set(v.id, v as unknown as Record<string, unknown>)) })
  let todo = true
  for (let i = Math.min(fallo, ops.length - 1); i >= 0; i--) {
    const op = ops[i]; if (op.tipo === 'insert') continue
    const antes = filas.get(op.id), valores = Object.fromEntries(Object.keys(op.valores).map(k => [k, antes?.[k] ?? null]))
    try { const r = await admin.from(op.tabla).update(valores).eq('id', op.id).select('id'); if (r.error || r.data?.length !== 1) todo = false } catch { todo = false }
  }
  return todo
}
