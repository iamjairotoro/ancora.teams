'use client'
// Hoja «Datos» de la ficha en teléfono: todos los campos de la canción menos la letra; primero tono, bpm, compás y artista. Guarda por la ruta /api/admin/canciones/datos (nunca directo a la base) y solo lo que cambió: sin cambios se cierra sin enviar nada.
// · Al cambiar el tono de una canción con acordes pregunta si se transportan o solo se corrige el tono escrito. · Si otra persona guardó antes, avisa y deja elegir. · Si falla, lo escrito sigue aquí. · Cerrar con cambios pregunta antes.
import { useRef, useState } from 'react'
import HojaBase from '@/components/admin-movil/HojaBase'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { subirCaratula as subirImagen } from '@/lib/bibliotecaCliente'
import type { Song } from '@/lib/types'
import OpcionesTono from '@/components/OpcionesTono'
import { cambiaDeModo } from '@/lib/tonos'
import { normalizarTono } from '@/lib/acordes'
import { mismaTonica } from '@/lib/regrado'
import { avisoDelEnlaceYoutube } from '@/lib/avisoYoutube'
import { datosDesdeCancion, payloadDatos, validarNueva, TEXTOS_NUEVA as N, type DatosNueva, type ErroresNueva } from '@/lib/nuevaCancion'
import { antesDe, cambiosDe, cargaTieneAcordes, type ModoTono } from '@/lib/datosCancionCliente'
import { cambioDeModo, TEXTOS_DATOS as T } from '@/lib/textos/datosCancion'
import form from './nueva-cancion-movil.module.css'
import ui from './ficha-hojas.module.css'

const COMPASES = ['4/4', '3/4', '6/8', '12/8', '2/4', '5/4', '7/8']

export default function FichaDatosHoja({ cancion, cargada, onCerrar, onGuardado }: { cancion: Song; cargada: unknown; onCerrar: () => void; onGuardado: () => void }) {
  const [base, setBase] = useState<Song>(cancion)                 // lo que la persona veía al abrir (o lo guardado ahora, tras un conflicto)
  const [inicial, setInicial] = useState<DatosNueva>(() => datosDesdeCancion(cancion)), [d, setD] = useState<DatosNueva>(inicial)
  const [modo, setModo] = useState<ModoTono | null>(null), [pideModo, setPideModo] = useState(false)
  const [errores, setErrores] = useState<ErroresNueva>({}), [error, setError] = useState<string | null>(null)
  const [conflicto, setConflicto] = useState<Song | null>(null), [yt, setYt] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false), [subiendo, setSubiendo] = useState(false), [salir, setSalir] = useState(false)
  const libre = useRef(false), enviando = useRef(false)
  const cambios = cambiosDe(payloadDatos(inicial), payloadDatos(d)), sucio = JSON.stringify(d) !== JSON.stringify(inicial)
  const de = normalizarTono(base.tono_original), a = normalizarTono(d.tono)
  const deModo = cambiaDeModo(de, a) && (pideModo || cargaTieneAcordes(cargada))      // de mayor a menor o al revés: no se transporta; los acordes siguen sonando igual y se explica
  const pregunta = !!de && !!a && !deModo && !cambiaDeModo(de, a) && !mismaTonica(de, a) && (pideModo || cargaTieneAcordes(cargada))
  const set = (k: keyof DatosNueva) => (v: string) => { setD(x => ({ ...x, [k]: v })); setErrores(e => ({ ...e, [k]: undefined })); setError(null); if (k === 'tono') setModo(null); if (k === 'link_spotify') setYt(null) }

  async function guardar(cerrar: (despues?: () => void) => void, o: { yt?: boolean; antes?: Song } = {}) {
    if (enviando.current || subiendo) return
    const antes = o.antes ?? base, e = validarNueva(d, 'solo')
    if (Object.values(e).some(Boolean)) { setErrores(e); return }
    if (!Object.keys(cambios).length) { libre.current = true; cerrar(); return }      // nada cambió: no se envía nada
    if (pregunta && !modo) { setError(T.elegirAcordes); return }
    enviando.current = true; setGuardando(true); setError(null); setSalir(false)
    try {
      if (!o.yt && cambios.link_spotify) { const aviso = await avisoDelEnlaceYoutube(String(cambios.link_spotify)); if (aviso) { setYt(aviso); return } }
      setYt(null)
      const r = await fetch('/api/admin/canciones/datos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ songId: cancion.id, antes: antesDe(antes), cambios, ...(cambiaDeModo(de, a) ? { acordes: 'corregir' } : pregunta && modo ? { acordes: modo } : {}) }) })
      const j = await r.json().catch(() => null)
      if (r.ok && j?.ok) { libre.current = true; cerrar(onGuardado); return }
      if (r.status === 409 && j?.campo === 'datos' && j.actual) { setConflicto({ ...cancion, ...j.actual }); return }
      if (r.status === 409 && j?.campo === 'acordes') setPideModo(true)
      setError(typeof j?.error === 'string' ? j.error : T.errorRed)
    } catch { setError(T.errorRed) } finally { enviando.current = false; setGuardando(false) }
  }
  const verGuardado = () => { if (!conflicto) return; const n = datosDesdeCancion(conflicto); setBase(conflicto); setInicial(n); setD(n); setModo(null); setConflicto(null) }

  async function subirCaratula(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0]; if (!f) return
    setSubiendo(true); setError(null)
    const r = await subirImagen(f)      // un nombre nuevo: la carátula de antes no se pisa si al final no se guarda
    setSubiendo(false)
    if (!r.ok) { setError(r.error); return }
    set('caratula_url')(r.url)
  }

  const err = (t?: string) => t && <p className={form.error} role="alert">{t}</p>
  const campo = (k: keyof DatosNueva, etiqueta: string, x: { ph?: string; tipo?: string; modo?: 'decimal' } = {}) => (
    <label className={form.campo}>{etiqueta}<input className={form.input} type={x.tipo ?? 'text'} inputMode={x.modo} placeholder={x.ph} value={d[k]} onChange={e => set(k)(e.target.value)} aria-invalid={!!(errores as Record<string, string | undefined>)[k]} /></label>
  )
  const lista = (k: 'tono' | 'compas', etiqueta: string, opciones: readonly string[]) => (
    <label className={form.campo}>{etiqueta}<select className={form.input} value={d[k]} onChange={e => set(k)(e.target.value)}>
      <option value="">—</option>{(d[k] && !opciones.includes(d[k]) ? [d[k], ...opciones] : opciones).map(o => <option key={o} value={o}>{o}</option>)}
    </select></label>
  )

  return (
    <HojaBase idTitulo="ficha-datos" columna onCerrar={onCerrar} puedeCerrar={() => { if (libre.current || !sucio) return true; if (!enviando.current) setSalir(true); return false }} cabeza={<h2 id="ficha-datos" className={hoja.titulo}>{T.titulo}</h2>}>
      {cerrar => (
        <>
          <div className={ui.cuerpo} data-ficha="datos">
            <div className={ui.trio}><label className={form.campo}>{T.tono}<select className={form.input} value={d.tono} onChange={e => set('tono')(e.target.value)}><option value="">—</option><OpcionesTono tonos={[d.tono, inicial.tono]} /></select></label>{campo('bpm', T.bpm, { modo: 'decimal' })}{lista('compas', T.compas, COMPASES)}</div>
            {err(errores.tono)}{err(errores.bpm)}
            {deModo && <p className={ui.aviso} role="status">{cambioDeModo(de!, a!)}</p>}
            {pregunta && (
              <fieldset className={ui.pregunta}>
                <legend>{T.tonoPregunta}</legend>
                {([['transportar', T.transportar, T.transportarAyuda(de!, a!)], ['corregir', T.corregir, T.corregirAyuda(de!)]] as const).map(([v, t, ayuda]) => (
                  <label key={v} className={ui.opcion}><input type="radio" name="modo-tono" checked={modo === v} onChange={() => { setModo(v); setError(null) }} /><span><b>{t}</b><small>{ayuda}</small></span></label>
                ))}
              </fieldset>
            )}
            {campo('artista', N.campoArtista, { ph: N.ayudaArtista })}
            <h3 className={ui.seccion}>{T.masDatos}</h3>
            {campo('nombre', N.campoNombre)}{err(errores.nombre)}
            {campo('duracion', N.campoDuracion, { ph: N.ayudaDuracion })}{err(errores.duracion)}
            {campo('original_title', N.campoOriginal)}{campo('autor', N.campoAutor)}{campo('traductor', N.campoTraductor)}
            <div className={form.par}>{campo('ccli', N.campoCcli)}{campo('copyright', N.campoCopyright)}</div>
            {!(d.ccli.trim() && d.copyright.trim()) && <p className={ui.aviso}>{T.faltanLegales(!!d.ccli.trim(), !!d.copyright.trim())}</p>}
            {campo('link_spotify', N.campoYoutube, { tipo: 'url' })}{campo('link_letras', N.campoLetras, { tipo: 'url' })}{campo('link_recursos', N.campoRecursos)}{campo('notas', N.campoNotas)}
            <div className={form.campo}>{N.campoCaratula}
              <div className={form.caratula}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <span className={form.mini} aria-hidden>{d.caratula_url ? <img src={d.caratula_url} alt="" /> : '🎵'}</span>
                <label className={form.archivo}>{subiendo ? N.subiendoCaratula : d.caratula_url ? N.cambiarCaratula : N.elegirCaratula}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={subirCaratula} disabled={subiendo} /></label>
              </div>
            </div>
          </div>
          <div className={ui.pie}>
            {conflicto ? (
              <div className={ui.aviso} role="alert"><p>{T.conflicto}</p><div className={ui.dos}>
                <button type="button" className={ui.boton} onClick={verGuardado}>{T.conflictoVer}</button>
                <button type="button" className={ui.boton} onClick={() => { const c = conflicto; setBase(c); setConflicto(null); void guardar(cerrar, { antes: c, yt: true }) }}>{T.conflictoMio}</button></div></div>
            ) : yt ? (
              <div className={ui.aviso} role="alert"><p>{yt}</p><div className={ui.dos}>
                <button type="button" className={ui.boton} onClick={() => setYt(null)}>{T.ytCorregir}</button>
                <button type="button" className={ui.boton} onClick={() => void guardar(cerrar, { yt: true })}>{T.ytIgual}</button></div></div>
            ) : salir ? (
              <div className={ui.aviso} role="alert"><p>{T.salir}</p><div className={ui.dos}>
                <button type="button" className={ui.boton} onClick={() => { libre.current = true; cerrar() }}>{T.descartar}</button>
                <button type="button" className={ui.boton} onClick={() => setSalir(false)}>{T.seguir}</button></div></div>
            ) : (<>{err(error ?? undefined)}<button type="button" className={form.principal} onClick={() => void guardar(cerrar)} disabled={guardando || subiendo}>{guardando ? T.guardando : T.guardar}</button></>)}
          </div>
        </>
      )}
    </HojaBase>
  )
}
