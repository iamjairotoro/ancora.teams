// Guardar los DATOS de una canción desde la hoja «Datos» del teléfono (tono, bpm, compás, artista…), lado servidor. Nunca toca la letra ni `publicada`. Sin sesión ni permisos: eso lo hace la ruta (app/api/admin/canciones/datos/route.ts).
// · Solo se escriben los campos que cambiaron. `antes` trae lo que la persona veía: si algún dato ya no es ese, otra persona guardó antes y no se escribe nada.
// · El tono: los acordes se guardan como GRADOS, así que cambiar solo el tono los transporta. «Corregir» el tono escrito vuelve a medir cada acorde contra el tono nuevo (regradarLinea), para que suene igual; reemplaza las variantes como el editor (con respaldo; nada se borra).
// · Si «corregir» falla a mitad, `revertir` deshace lo escrito. «Todo o nada» de verdad exigiría una función en la base.
import { normalizarTono, type LineaF2 } from '@/lib/acordes'
import { cambiaDeModo } from '@/lib/tonos'
import { mismaTonica, regradarLinea } from '@/lib/regrado'
import { esTonoValido } from '@/lib/tonos'
import { elegirVariante, esViva } from '@/lib/variantesAcordes'
import { activas, planificar, respaldoDe, type Estado, type Operacion } from './guardarAcordes'

export const CAMPOS_DATOS = ['nombre', 'artista', 'autor', 'traductor', 'tono_original', 'bpm', 'compas', 'caratula_url', 'link_spotify', 'link_letras', 'link_recursos', 'notas', 'duracion_min', 'original_title', 'ccli', 'copyright'] as const
export type CampoDato = (typeof CAMPOS_DATOS)[number]
export type FilaDatos = Partial<Record<CampoDato, string | number | null>>
export type ModoTono = 'transportar' | 'corregir'
export type CuerpoDatos = { songId: string; antes: FilaDatos; cambios: FilaDatos; acordes?: ModoTono }

const NUMEROS: readonly string[] = ['bpm', 'duracion_min']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const esFila = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => (CAMPOS_DATOS as readonly string[]).includes(k))
const valorValido = (k: string, v: unknown): boolean => {
  if (v === null) return k !== 'nombre'
  if (NUMEROS.includes(k)) return typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 100_000
  if (typeof v !== 'string' || v.length > 4000 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v)) return false
  return k === 'nombre' ? !!v.trim() : k === 'tono_original' ? v !== '' && esTonoValido(v) : true
}
/** Los datos de una canción nueva: los mismos campos y las mismas reglas que al editarlos, con el título obligatorio. */
export function validarNuevaFila(o: unknown): { ok: true; fila: FilaDatos } | { ok: false; campo: string } {
  if (!esFila(o)) return { ok: false, campo: 'datos' }
  for (const [k, v] of Object.entries(o)) if (!valorValido(k, v)) return { ok: false, campo: k }
  return typeof o.nombre === 'string' ? { ok: true, fila: o as FilaDatos } : { ok: false, campo: 'nombre' }
}
/** Valida el cuerpo del POST: llaves de más, tipos o valores raros → { ok:false, campo }. */
export function validarDatos(b: any): { ok: true; datos: CuerpoDatos } | { ok: false; campo: string } {
  if (!b || typeof b !== 'object' || Array.isArray(b) || !Object.keys(b).every(k => ['songId', 'antes', 'cambios', 'acordes'].includes(k))) return { ok: false, campo: 'cuerpo' }
  if (typeof b.songId !== 'string' || !UUID.test(b.songId)) return { ok: false, campo: 'songId' }
  if (!esFila(b.antes) || !CAMPOS_DATOS.every(k => k in b.antes)) return { ok: false, campo: 'antes' }
  if (!esFila(b.cambios)) return { ok: false, campo: 'cambios' }
  for (const [k, v] of Object.entries(b.cambios)) if (!valorValido(k, v)) return { ok: false, campo: k }
  if (b.acordes !== undefined && b.acordes !== 'transportar' && b.acordes !== 'corregir') return { ok: false, campo: 'acordes' }
  return { ok: true, datos: b as CuerpoDatos }
}

const igualar = (k: string, v: unknown): string => (v === null || v === undefined || v === '' ? '' : NUMEROS.includes(k) ? String(Number(v)) : String(v))
/** ¿La canción sigue como la persona la veía? Vacío y null son lo mismo. */
export const siguenIguales = (fila: FilaDatos, antes: FilaDatos): boolean => CAMPOS_DATOS.every(k => igualar(k, fila[k]) === igualar(k, antes[k]))

/** ¿Este mismo guardado ya se había aplicado (se perdió la respuesta y la persona reintenta)? Entonces no es un conflicto ni hay nada que repetir. */
export const yaGuardado = (fila: FilaDatos, d: CuerpoDatos): boolean => siguenIguales(fila, { ...d.antes, ...d.cambios })

const conAcorde = (lines: unknown): boolean => Array.isArray(lines) && lines.some((l: any) => l?.kind === 'bars' ? (Array.isArray(l.items) ? l.items.some((i: any) => i?.acorde) : !!l.bars) : Array.isArray(l?.segments) && l.segments.some((s: any) => s?.acorde || s?.chord))
/** ¿La canción tiene algún acorde puesto (variantes de sus secciones activas)? */
export const tieneAcordes = (e: Estado): boolean => activas(e).some(s => s.variantes.some(v => conAcorde(v.lines)))

export type PlanDatos = { ok: true; ops: Operacion[] } | { ok: false; motivo: 'faltaTono' | 'elegir' | 'modo' | 'noLegibles' }
/** El plan de escrituras. `elegir` = hay que preguntar qué hacer con los acordes; `modo` = se pidió transportar entre mayor y menor, que no es una transposición; `noLegibles` = hay acordes que no se pueden traducir con seguridad (formato antiguo, varias versiones o un guardado a medias). */
export function planificarDatos(e: Estado, d: CuerpoDatos, ahora: Date, nuevoId: () => string, por?: string | null): PlanDatos {
  const cambios: FilaDatos = { ...d.cambios }
  if (!Object.keys(cambios).length) return { ok: true, ops: [] }
  const guardar: Operacion = { paso: 4, tipo: 'update', tabla: 'songs', id: e.song.id, valores: cambios }
  if (!('tono_original' in cambios)) return { ok: true, ops: [guardar] }
  const nuevo = normalizarTono(cambios.tono_original), antes = normalizarTono(e.song.tono_original), acordes = tieneAcordes(e)
  if (acordes && !nuevo) return { ok: false, motivo: 'faltaTono' }
  const respaldo: Operacion[] = e.song.tono_original ? [respaldoDe(e, 'datos-cancion', nuevoId().slice(0, 8), nuevoId, por)] : []
  if (!acordes || !nuevo || !antes || mismaTonica(antes, nuevo)) return { ok: true, ops: [...respaldo, guardar] }
  if (!d.acordes) return { ok: false, motivo: 'elegir' }
  if (d.acordes === 'transportar' && cambiaDeModo(antes, nuevo)) return { ok: false, motivo: 'modo' }
  const act = activas(e), vivas = act.map(s => elegirVariante(s.variantes))
  if (!vivas.every((v, i) => !!v && v.formato === 2 && Array.isArray(v.lines) && act[i].variantes.filter(x => esViva(x.label)).length === 1)) return { ok: false, motivo: 'noLegibles' }
  if (d.acordes === 'transportar') return { ok: true, ops: [...respaldo, guardar] }
  const lineas = vivas.map(v => (v!.lines as LineaF2[]).map(l => regradarLinea(l, antes, nuevo)))
  if (lineas.some(ls => ls.some(l => !l))) return { ok: false, motivo: 'noLegibles' }
  const ops = planificar(e, { songId: e.song.id, tono: nuevo, letra: e.song.letra ?? '', base: '', conservarBorrador: true, quitadas: [], secciones: act.map((s, i) => ({ id: s.id, nombre: s.name, codigo: s.code, lineas: lineas[i] as LineaF2[] })) }, ahora, nuevoId, por)
  return { ok: true, ops: ops.filter(o => o.tabla !== 'song_sections').map(o => (o.paso === 4 ? guardar : o)) }
}

/** Deshace, de atrás hacia adelante, lo que un guardado cortado en la operación `fallo` alcanzó a escribir: cada fila vuelve a lo que se leyó. Lo insertado queda como «Nuevo · …» o respaldo (el lector lo ignora; nada se borra). true si todo volvió. */
export async function revertir(admin: any, e: Estado, fila: FilaDatos, ops: Operacion[], fallo: number): Promise<boolean> {
  const originales = new Map(e.secciones.flatMap(s => s.variantes.map(v => [v.id, v] as const)))
  let todo = true
  for (let i = Math.min(fallo, ops.length - 1); i >= 0; i--) {
    const op = ops[i]
    if (op.tipo !== 'update') continue
    const v = originales.get(op.id), creada = ops.find(o => o.tipo === 'insert' && o.valores.id === op.id)
    const valores = op.tabla === 'songs' ? Object.fromEntries(Object.keys(op.valores).map(k => [k, fila[k as CampoDato] ?? null])) : v ? { label: v.label, is_default: v.is_default } : { label: (creada?.valores as Record<string, unknown> | undefined)?.label, is_default: false }
    try { const r = await admin.from(op.tabla).update(valores).eq('id', op.id).select('id'); if (r.error || r.data?.length !== 1) todo = false } catch { todo = false }
  }
  return todo
}
