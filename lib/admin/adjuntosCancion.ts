// Adjuntos de una canción por el SERVIDOR (teléfono: administrador y líder con biblioteca). La fila y el archivo se agregan o quitan juntos.
// El almacenamiento y la base no comparten transacción, así que hay una carpeta intermedia, «pendiente/», que ninguna pantalla lee:
// · Subir: el archivo llega a «pendiente/» con una URL firmada; al confirmar se revisa de verdad (tamaño, tipo y primeros bytes), se escribe la fila y el archivo pasa a su lugar. Si no puede pasar, la fila se borra.
// · Quitar: el archivo pasa a «pendiente/», se borra la fila y recién entonces se borra el archivo. Si la fila no se pudo borrar, el archivo vuelve a su lugar.
// · Lo que un corte deje a medias en «pendiente/» lo arregla `repasar` tres horas después: si su fila existe, vuelve a su lugar; si no, se borra. Corre al abrir la lista, al subir y al quitar.
// Repetir cualquiera de los pasos da el mismo resultado: no duplica filas ni archivos.
import { createHash } from 'node:crypto'
import type { createAdminSupabase } from '@/lib/supabase/admin'
import { BYTES_CABECERA, extensionDe, rutaAdjunto, rutaAudio, validarArchivo, AUDIO_POR_EXTENSION, IMAGEN_POR_EXTENSION, MAX_ADJUNTO_BYTES, MAX_AUDIO_BYTES, type DestinoSubida } from '@/lib/subidaArchivos'
import { bucketDe, TTL_FIRMA_AUDIO_SEG, TTL_FIRMA_PDF_SEG } from '@/lib/portal/adjuntos'
import { TEXTOS_ADJUNTOS as T } from '@/lib/textos/adjuntosServidor'

type Admin = ReturnType<typeof createAdminSupabase>
export type Lugar = { songId: string; orgId: string }
export type Salida = { estado: number; cuerpo: Record<string, unknown> }
type Fila = { id: string; song_id: string; kind: string | null; url: string; filename: string | null; bucket?: string | null }
export type Cabecera = { tamano: number; tipo: string; bytes: Uint8Array }

export const MS_REPASO = 3 * 60 * 60 * 1000      // la URL firmada de subida vale 2 horas
const CARPETA = 'pendiente', MARCA = /^\d{10,16}-[A-Za-z0-9_-]{1,70}\.[a-z0-9]{1,6}$/
const si = (cuerpo: Record<string, unknown> = {}): Salida => ({ estado: 200, cuerpo: { ok: true, ...cuerpo } })
const no = (estado: number, error: string, extra: Record<string, unknown> = {}): Salida => ({ estado, cuerpo: { error, ...extra } })

const partir = (ruta: string): [string, string] => { const i = ruta.lastIndexOf('/'); return [ruta.slice(0, i + 1), ruta.slice(i + 1)] }
export const aPendiente = (final: string): string => { const [c, n] = partir(final); return `${c}${CARPETA}/${n}` }
export const aFinal = (pendiente: string): string => { const [c, n] = partir(pendiente); return c.slice(0, -(CARPETA.length + 1)) + n }
const carpetas = (l: Lugar): [DestinoSubida, string][] => [['song-attachments', `${l.songId}/`], ['song-audio', `${l.orgId}/${l.songId}/`]]
/** De qué espacio es una ruta pendiente que manda el navegador; null si no es exactamente una de las que esta canción puede tener. */
export function espacioDe(l: Lugar, ruta: string): DestinoSubida | null {
  const [c, n] = partir(ruta), x = carpetas(l).find(([, base]) => c === `${base}${CARPETA}/`)
  return x && MARCA.test(n) && (x[0] === 'song-audio') === (extensionDe(n) in AUDIO_POR_EXTENSION) ? x[0] : null
}
/** El id de la fila sale de la ruta: confirmar dos veces choca con la misma fila en vez de duplicarla. */
export const idDeRuta = (final: string): string => { const h = createHash('sha256').update(final).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}` }

const noExiste = (e: { message?: string; statusCode?: string | number; status?: number } | null | undefined): boolean => !!e && (/not.?found|does not exist/i.test(e.message ?? '') || String(e.statusCode ?? e.status) === '404')
/** Tamaño, tipo y primeros bytes de lo que está guardado (no lo que dice el navegador). null si el archivo no existe; error si no se pudo saber. */
export async function leerCabecera(admin: Admin, bucket: string, ruta: string): Promise<Cabecera | null> {
  const f = await admin.storage.from(bucket).createSignedUrl(ruta, 60)
  if (f.error || !f.data?.signedUrl) { if (noExiste(f.error)) return null; throw new Error('firma') }
  const ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), 15000)
  try {
    const r = await fetch(f.data.signedUrl, { headers: { Range: `bytes=0-${BYTES_CABECERA - 1}` }, cache: 'no-store', signal: ctl.signal })
    if (r.status === 404 || r.status === 400) return null
    if (!r.ok || !r.body) throw new Error('lectura')
    const lector = r.body.getReader(), bytes = new Uint8Array(BYTES_CABECERA); let n = 0
    while (n < BYTES_CABECERA) { const { done, value } = await lector.read(); if (done || !value) break; const v = value.subarray(0, BYTES_CABECERA - n); bytes.set(v, n); n += v.length }
    void lector.cancel().catch(() => {})      // sin esperar: Next copia el cuerpo de cada fetch y esta promesa puede no terminar nunca
    const total = /\/(\d+)$/.exec(r.headers.get('content-range') ?? '')?.[1] ?? (r.status === 200 ? r.headers.get('content-length') : null)
    if (!total) throw new Error('tamaño')
    return { tamano: Number(total), tipo: (r.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase(), bytes: bytes.subarray(0, n) }
  } finally { clearTimeout(reloj); ctl.abort() }
}

const filaDe = async (admin: Admin, l: Lugar, campo: 'id' | 'url', valor: string): Promise<Fila | null> => {
  const r = await admin.from('song_attachments').select('*').eq(campo, valor).eq('song_id', l.songId).maybeSingle()
  if (r.error) throw new Error('fila')
  return (r.data as Fila | null) ?? null
}

/** Paso 1 de subir: una URL firmada para «pendiente/». Rechaza por nombre y tamaño antes de que viaje nada. */
export async function firmarSubida(admin: Admin, l: Lugar, nombre: string, tamano: number, ahora = Date.now()): Promise<Salida> {
  await repasar(admin, l, ahora)
  const ext = extensionDe(nombre), audio = ext in AUDIO_POR_EXTENSION
  if (!audio && ext !== 'pdf' && !(ext in IMAGEN_POR_EXTENSION)) return no(400, T.tipo)
  if (tamano > (audio ? MAX_AUDIO_BYTES : MAX_ADJUNTO_BYTES)) return no(413, T.tamano)
  const bucket: DestinoSubida = audio ? 'song-audio' : 'song-attachments', ruta = aPendiente(audio ? rutaAudio(l.orgId, l.songId, nombre, ahora) : rutaAdjunto(l.songId, nombre, ahora))
  const f = await admin.storage.from(bucket).createSignedUploadUrl(ruta)
  return f.error || !f.data?.signedUrl ? no(502, T.errorSubir) : si({ url: f.data.signedUrl, ruta })
}

/** Paso 2 de subir. 410 con `campo: 'archivo'` = el archivo ya no está: hay que subirlo otra vez. */
export async function confirmarSubida(admin: Admin, l: Lugar, ruta: string, nombre: string, quien: string | null): Promise<Salida> {
  const bucket = espacioDe(l, ruta); if (!bucket || extensionDe(nombre) !== extensionDe(ruta)) return no(400, T.noValido)
  const final = aFinal(ruta), espacio = admin.storage.from(bucket)
  const ya = await filaDe(admin, l, 'url', final), c = await leerCabecera(admin, bucket, ruta)
  const aSuLugar = async () => !(await espacio.move(ruta, final)).error || !!(await leerCabecera(admin, bucket, final))
  if (ya) return !c || await aSuLugar() ? si() : no(500, T.errorSubir)        // ya se había guardado y se perdió la respuesta
  if (!c) return no(410, T.falta, { campo: 'archivo' })
  const v = validarArchivo({ name: nombre, size: c.tamano }, c.bytes)
  if (!v.ok || v.contentType !== c.tipo) { await espacio.remove([ruta]); return no(400, v.ok ? T.tipo : v.mensaje) }
  const id = idDeRuta(final), ins = await admin.from('song_attachments').insert({ id, song_id: l.songId, kind: v.kind, url: final, filename: nombre, size: c.tamano, uploaded_by: quien, ...(bucket === 'song-audio' ? { bucket } : {}) })
  if (ins.error && !(await filaDe(admin, l, 'url', final))) return no(500, T.errorSubir)      // el archivo sigue en «pendiente/»: se puede reintentar
  if (await aSuLugar()) return si()
  await admin.from('song_attachments').delete().eq('id', id).eq('song_id', l.songId)          // sin archivo no puede quedar la fila
  return no(500, T.errorSubir)
}

/** La persona canceló: lo que haya llegado a «pendiente/» se borra. */
export async function descartarSubida(admin: Admin, l: Lugar, ruta: string): Promise<Salida> {
  const bucket = espacioDe(l, ruta); if (!bucket) return no(400, T.noValido)
  await admin.storage.from(bucket).remove([ruta]); return si()
}

export async function agregarEnlace(admin: Admin, l: Lugar, url: string, nombre: string, quien: string | null): Promise<Salida> {
  let u: URL; try { u = new URL(url) } catch { return no(400, T.enlaceNoValido) }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return no(400, T.enlaceNoValido)
  const r = await admin.from('song_attachments').insert({ song_id: l.songId, kind: 'link', url, filename: nombre, uploaded_by: quien })
  return r.error ? no(500, T.errorEnlace) : si()
}

export async function abrirAdjunto(admin: Admin, l: Lugar, id: string): Promise<Salida> {
  const fila = await filaDe(admin, l, 'id', id); if (!fila) return no(404, T.yaNoEsta)
  if (fila.kind === 'link') return si({ url: fila.url })
  const espacio = admin.storage.from(bucketDe(fila)), firmar = () => espacio.createSignedUrl(fila.url, fila.kind === 'audio' ? TTL_FIRMA_AUDIO_SEG : TTL_FIRMA_PDF_SEG)
  let f = await firmar()
  if (noExiste(f.error) && !(await espacio.move(aPendiente(fila.url), fila.url)).error) f = await firmar()      // un «Quitar» que se cortó a la mitad: la fila sigue, el archivo vuelve
  return f.error || !f.data?.signedUrl ? no(502, T.errorAbrir) : si({ url: f.data.signedUrl })
}

export async function quitarAdjunto(admin: Admin, l: Lugar, id: string, ahora = Date.now()): Promise<Salida> {
  const fila = await filaDe(admin, l, 'id', id); if (!fila) return si()       // ya no estaba
  const borrarFila = async () => !(await admin.from('song_attachments').delete().eq('id', id).eq('song_id', l.songId)).error
  const otras = fila.kind === 'link' ? null : await admin.from('song_attachments').select('id').eq('url', fila.url).neq('id', id).limit(1)
  if (otras?.error) return no(500, T.errorQuitar)
  if (fila.kind === 'link' || otras?.data?.length) return await borrarFila() ? si() : no(500, T.errorQuitar)      // un enlace, o un archivo que otra fila todavía usa
  const espacio = admin.storage.from(bucketDe(fila)), aparte = aPendiente(fila.url), m = await espacio.move(fila.url, aparte)
  if (m.error && await leerCabecera(admin, bucketDe(fila), fila.url)) return no(500, T.errorQuitar)      // el archivo sigue en su lugar: no se tocó nada
  if (!(await borrarFila()) && await filaDe(admin, l, 'id', id)) { if (!m.error) await espacio.move(aparte, fila.url); return no(500, T.errorQuitar) }
  await espacio.remove([aparte])
  await repasar(admin, l, ahora)
  return si()
}

/** Arregla lo que un corte dejó en «pendiente/» hace más de tres horas. Nunca toca otra carpeta y nunca impide lo que la persona pidió. */
export async function repasar(admin: Admin, l: Lugar, ahora = Date.now()): Promise<void> {
  await Promise.all(carpetas(l).map(async ([bucket, base]) => {
    try {
      const espacio = admin.storage.from(bucket), { data, error } = await espacio.list(`${base}${CARPETA}`, { limit: 100 })
      if (error) return
      const viejos = (data ?? []).filter(o => { const t = Date.parse(o.updated_at ?? o.created_at ?? ''); return t > 0 && ahora - t > MS_REPASO }).map(o => o.name)
      if (!viejos.length) return
      const filas = await admin.from('song_attachments').select('url').eq('song_id', l.songId)
      if (filas.error) return
      const con = (filas.data ?? []).map(f => f.url as string)
      for (const n of viejos) { const r = `${base}${CARPETA}/${n}`; if (con.indexOf(base + n) >= 0) await espacio.move(r, base + n); else await espacio.remove([r]) }
    } catch { /* se intenta la próxima vez */ }
  }))
}

/** La lista de la pantalla «Adjuntos». La ruta de un archivo no sale del servidor: solo la dirección de los enlaces. */
export async function listarAdjuntos(admin: Admin, l: Lugar, ahora = Date.now()): Promise<Salida> {
  await repasar(admin, l, ahora)
  const r = await admin.from('song_attachments').select('id,filename,url,size,kind,created_at,uploaded_by_member:members(nombre,apellido)').eq('song_id', l.songId).order('created_at')
  if (r.error) return no(500, T.errorLista)
  return si({ adjuntos: (r.data ?? []).map(f => ({ ...f, url: f.kind === 'link' ? f.url : '' })) })
}
