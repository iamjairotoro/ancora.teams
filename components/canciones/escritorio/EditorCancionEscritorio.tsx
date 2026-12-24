'use client'
// Editor de canciones de ESCRITORIO (opción B de docs/mockups/editor-canciones-b.html), paso 1: letra, secciones y datos. Todo vive en memoria hasta pulsar Guardar: la letra y los acordes viajan en UNA petición a /api/admin/canciones/acordes
// (la misma ruta del teléfono: respaldo antes de escribir, nada se borra, 409 si alguien más cambió la canción) y los datos van aparte, con el mismo update de «Datos de la canción» del teléfono (sin letra, sin tono, sin `publicada`).
// El documento, su historial y la regla de posición de los acordes son los de lib/editorAcordes.ts; la lógica propia de escritorio, la de lib/editorEscritorio.ts. Si el servidor rechaza el guardado por un 409, la letra de la persona se queda en
// pantalla, se puede copiar con un botón y NUNCA se reemplaza sin que ella lo pida (y aun así Deshacer la recupera).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, Paperclip, Redo2, Undo2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { Song } from '@/lib/types'
import type { Cargado } from '@/lib/admin/guardarAcordes'
import type { LineaF2 } from '@/lib/acordes'
import Segmentado from '@/app/portal/_components/segmentado/Segmentado'
import { cambiarTexto, conPartes, deshacer, desdeSecciones, docVacio, nuevoHistorial, puedeDeshacer, puedeRehacer, registrar, rehacer, type Documento, type Historial, type Quitados } from '@/lib/editorAcordes'
import { contarDocumento, cuerpoDeGuardado, documentoDeCarga, filasDeSecciones, hayErrorDeCodigos, limpiarCodigo, podarCodigos, renombrarSeccionTexto, conCodigoAlRenombrar, seccionesParaGuardar, textoParaCopiar, type CodigosPropios } from '@/lib/editorEscritorio'
import { conIdentidad } from '@/lib/identidadPartes'
import { resumenDeCambios, type Afectada, type Resumen } from '@/lib/resumenGuardado'
import OpcionesTono from '@/components/OpcionesTono'
import { cambiaDeModo, tonoVisto } from '@/lib/tonos'
import { historialAlCambiarTono } from '@/lib/regrado'
import { cambioDeModo } from '@/lib/textos/datosCancion'
import { datosDesdeCancion, payloadDatos, validarNueva, type DatosNueva, type ErroresNueva } from '@/lib/nuevaCancion'
import { esBorrador } from '@/lib/publicada'
import { TEXTOS_EDITOR as TE, mensajeDeGuardado } from '@/lib/textos/editorAcordes'
import { TEXTOS_EDITOR_ESCRITORIO as T } from '@/lib/textos/editorEscritorio'
import { TEXTOS_NUEVA as TN } from '@/lib/nuevaCancion'
import PasoAcordes from './PasoAcordes'
import PasoPublicar from './PasoPublicar'
import ui from './editor-escritorio.module.css'

const COMPASES = ['4/4', '3/4', '6/8', '12/8', '2/4', '5/4', '7/8']
const lineasDe = (c: Cargado) => c.secciones as LineaF2[][] | null
const firma = (a: Afectada[]) => a.map(x => `${x.codigo}:${x.motivo}`).join('|')
type Paso = 'letra' | 'acordes' | 'publicar'
type Dialogo = null | { tipo: 'publicar' } | { tipo: 'salir' } | { tipo: 'tono'; a: string } | { tipo: 'guardar'; resumen: Resumen }

export type PropsEditorEscritorio = {
  cancion: Song
  /** La canción acaba de crearse como borrador en esta sesión: si se sale sin escribir nada, se descarta (`onDescartarVacia`). */
  recienCreada?: boolean
  onGuardado: () => void
  onSalir: () => void
  onDescartarVacia?: (id: string) => Promise<void> | void
  /** Abre los adjuntos de la canción (audio, partituras): los gestiona la ficha de siempre. */
  onAdjuntos?: (c: Song) => void
  /** Publica la canción (cambia SOLO songs.publicada). Devuelve true si se publicó. Solo se llama desde el botón explícito del paso 3, tras confirmar. */
  onPublicar?: (id: string) => Promise<boolean>
}

export default function EditorCancionEscritorio({ cancion, recienCreada = false, onGuardado, onSalir, onDescartarVacia, onAdjuntos, onPublicar }: PropsEditorEscritorio) {
  const songId = cancion.id
  const [estado, setEstado] = useState<'cargando' | 'error' | 'listo'>('cargando')
  const [carga, setCarga] = useState<Cargado | null>(null)
  const [hist, setHist] = useState<Historial>(() => nuevoHistorial(docVacio()))
  const [tono, setTono] = useState('')
  const [d, setD] = useState<DatosNueva>(() => datosDesdeCancion(cancion))
  const [dInicial, setDInicial] = useState<DatosNueva>(() => datosDesdeCancion(cancion))
  const [errores, setErrores] = useState<ErroresNueva>({})
  const [inicial, setInicial] = useState<{ doc: Documento; tono: string } | null>(null)
  const [propios, setPropios] = useState<CodigosPropios>({})
  const [propiosIni, setPropiosIni] = useState<CodigosPropios>({})      // los códigos propios que ya están guardados (lo que no los distingue de «sin cambios»)
  const [paso, setPaso] = useState<Paso>('letra')
  const [publicando, setPublicando] = useState(false), [errPublicar, setErrPublicar] = useState<string | null>(null), [recienPublicada, setRecienPublicada] = useState(false)
  const [datosAbiertos, setDatosAbiertos] = useState(false)
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [quitados, setQuitados] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [guardadoOk, setGuardadoOk] = useState(false)
  const [confirmado, setConfirmado] = useState(false)
  const [arregloOk, setArregloOk] = useState<string | null>(null)
  const [guardadasCargadas, setGuardadasCargadas] = useState(false)
  const [conflicto, setConflicto] = useState<null | { fase: 'buscando' | 'listo' | 'sinLeer'; copiado: null | 'si' | 'no' }>(null)
  const [errNombre, setErrNombre] = useState<{ k: number; texto: string } | null>(null)
  const [subiendo, setSubiendo] = useState(false), [errCaratula, setErrCaratula] = useState<string | null>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null), tituloRef = useRef<HTMLInputElement>(null), tonoRef = useRef<HTMLSelectElement>(null), conflictoRef = useRef<HTMLDivElement>(null)
  const doc = hist.presente
  const draft = esBorrador(cancion)

  /* ───────── carga ───────── */
  const leer = useCallback(async (): Promise<Cargado | null> => {
    try {
      const r = await fetch(`/api/admin/canciones/acordes?id=${encodeURIComponent(songId)}`, { cache: 'no-store' })
      const j = r.ok ? await r.json() : null
      return j?.cancion ? (j.cancion as Cargado) : null
    } catch { return null }
  }, [songId])
  const cargar = useCallback(async () => {
    setEstado('cargando'); setError(null)
    const c = await leer()
    if (!c) { setEstado('error'); return }
    const { doc: doc0, encaja } = documentoDeCarga({ letra: c.letra, secciones: c.secciones as never, actual: c.actual })
    setCarga(c); setHist(nuevoHistorial(doc0)); setTono(c.tono || tonoVisto(cancion.tono_original)); setInicial({ doc: doc0, tono: c.tono || tonoVisto(cancion.tono_original) }); setQuitados(null); setGuardadasCargadas(false); setConfirmado(false); setArregloOk(null); setPropios({}); setPropiosIni({}); setConflicto(null)
    setAviso(c.sinConvertir > 0 ? TE.avisoSinConvertir : c.secciones && !encaja ? TE.avisoAcordesAntiguos : c.origen === 'pendiente' && encaja ? TE.avisoPendiente : null)
    setEstado('listo')
  }, [leer, cancion.tono_original])
  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => { if (estado === 'listo') (recienCreada && !cancion.nombre.trim() ? tituloRef : areaRef).current?.focus({ preventScroll: true }) }, [estado]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ───────── lo que cambió ───────── */
  const sucioLetra = !!inicial && (doc !== inicial.doc || tono !== inicial.tono || JSON.stringify(propios) !== JSON.stringify(propiosIni))
  const sucioDatos = JSON.stringify({ ...d, tono: '' }) !== JSON.stringify({ ...dInicial, tono: '' })
  const sucio = sucioLetra || sucioDatos
  useEffect(() => {
    if (!sucio) return
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f)
  }, [sucio])
  useEffect(() => { if (guardadoOk && sucio) setGuardadoOk(false) }, [sucio, guardadoOk])

  const filas = useMemo(() => filasDeSecciones(doc, propios, carga?.actual?.secciones ?? []), [doc, propios, carga])
  const conteo = useMemo(() => contarDocumento(doc), [doc])

  /* ───────── el texto ───────── */
  const avisarQuitados = (q: Quitados) => setQuitados([q.acordes ? TE.quitados(q.acordes) : '', q.interludios ? TE.quitadosInterludios(q.interludios) : ''].filter(Boolean).join(' · ') || null)
  const poner = (nuevo: Documento, clave: string | null = null) => { setHist(h => registrar(h, nuevo, clave)); setPropios(p => podarCodigos(p, nuevo)); setError(null); setGuardadoOk(false) }
  const alEscribir = (valor: string, caret: number) => {
    const r = cambiarTexto(doc, valor, caret)
    if (r.doc === doc) return
    poner(r.doc, 'l' + valor.slice(0, caret).split('\n').length); avisarQuitados(r.quitados)
  }
  const alPegar = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const txt = e.clipboardData.getData('text/plain')
    if (!txt) return
    e.preventDefault()        // se pega SOLO el texto: sin formato ni caracteres raros de otras páginas (espacios duros, caracteres invisibles)
    const limpio = txt.replace(/\r\n?/g, '\n').replace(/[   ]/g, ' ').replace(/[​-‍⁠﻿]/g, '').replace(/\t/g, '  ')
    const a = e.currentTarget, s = a.selectionStart, f = a.selectionEnd, nuevo = a.value.slice(0, s) + limpio + a.value.slice(f), caret = s + limpio.length
    alEscribir(nuevo, caret)
    requestAnimationFrame(() => { const x = areaRef.current; if (x) x.setSelectionRange(caret, caret) })
  }
  const hacerDeshacer = () => { if (!puedeDeshacer(hist)) return; const h = deshacer(hist); setHist(h); setPropios(p => podarCodigos(p, h.presente)); setQuitados(null); setError(null); areaRef.current?.focus() }
  const hacerRehacer = () => { if (!puedeRehacer(hist)) return; const h = rehacer(hist); setHist(h); setPropios(p => podarCodigos(p, h.presente)); setQuitados(null); setError(null); areaRef.current?.focus() }
  const alTeclear = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.metaKey || e.ctrlKey
    if (!mod) return
    const k = e.key.toLowerCase()
    if (k === 'z') { e.preventDefault(); if (e.shiftKey) hacerRehacer(); else hacerDeshacer() }
    else if (k === 'y') { e.preventDefault(); hacerRehacer() }
    else if (k === 's') { e.preventDefault(); pedirGuardar() }
  }

  /* ───────── paso 3: revisar y publicar ───────── */
  const irA = (destino: 'titulo' | 'tono' | 'letra' | 'acordes' | 'guardar') => {
    if (destino === 'guardar') { pedirGuardar(); return }
    if (destino === 'letra' || destino === 'acordes') { setPaso(destino); return }
    setTimeout(() => (destino === 'titulo' ? tituloRef : tonoRef).current?.focus(), 0)
  }
  const publicar = async () => {
    if (!onPublicar || publicando || !draft) return
    setDialogo(null); setPublicando(true); setErrPublicar(null)
    let ok = false
    try { ok = await onPublicar(songId) } catch { ok = false }
    setPublicando(false)
    if (ok) setRecienPublicada(true); else setErrPublicar(T.errorPublicar)
  }

  // En los pasos 2 y 3 no hay cuadro de letra: los atajos (deshacer, rehacer, guardar) valen en toda la pantalla, salvo dentro de un campo de texto (ahí Ctrl+Z sigue deshaciendo lo que se escribe en ese campo) o con un diálogo abierto.
  const atajosAcordes = useRef<(e: KeyboardEvent) => void>(() => {})
  atajosAcordes.current = e => {
    if (paso === 'letra' || dialogo || !(e.metaKey || e.ctrlKey) || e.altKey) return
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
    const k = e.key.toLowerCase()
    if (k === 'z') { e.preventDefault(); if (e.shiftKey) hacerRehacer(); else hacerDeshacer() }
    else if (k === 'y') { e.preventDefault(); hacerRehacer() }
    else if (k === 's') { e.preventDefault(); pedirGuardar() }
  }
  useEffect(() => { const f = (e: KeyboardEvent) => atajosAcordes.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])

  /* ───────── secciones ───────── */
  const renombrar = (k: number, nombre: string) => {
    const antes = filas[k]?.nombre ?? ''
    if (nombre.trim().replace(/:\s*$/, '') === antes) { setErrNombre(null); return }
    const r = renombrarSeccionTexto(doc, k, nombre)
    if ('error' in r) { setErrNombre({ k, texto: { vacio: T.errorNombreVacio, largo: T.errorNombreLargo, formato: T.errorNombreFormato, repetido: T.errorNombreRepetido, inexistente: T.errorNombreFormato, limite: T.errorNombreLimite }[r.error] }); return }
    setErrNombre(null)
    const nuevoNombre = nombre.trim().replace(/:\s*$/, '')
    setHist(h => registrar(h, r.doc)); avisarQuitados(r.quitados); setError(null); setGuardadoOk(false)
    setPropios(p => podarCodigos(conCodigoAlRenombrar(p, antes, nuevoNombre, filasDeSecciones(r.doc, {}).map(f => f.nombre)), r.doc))
  }
  const ponerCodigo = (nombre: string, valor: string) => {
    const v = limpiarCodigo(valor)
    setPropios(p => { const n = { ...p }; if (v) n[nombre] = v; else delete n[nombre]; return n }); setError(null); setGuardadoOk(false)
  }

  /* ───────── tono y datos ───────── */
  const pedirTono = (a: string) => {
    if (a === tono) return
    if (doc.anclas.length || doc.interludios.length) setDialogo({ tipo: 'tono', a }); else { setTono(a); setError(null); setGuardadoOk(false) }
  }
  const set = (k: keyof DatosNueva) => (v: string) => { setD(x => ({ ...x, [k]: v })); setErrores(e => ({ ...e, [k]: undefined })); setError(null); setGuardadoOk(false) }
  async function subirCaratula(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0]; if (!f) return
    if (f.size > 3 * 1024 * 1024) { setErrCaratula('La imagen debe ser menor a 3 MB.'); return }
    setSubiendo(true); setErrCaratula(null)
    const path = `${songId}-${Date.now()}.${f.name.split('.').pop()}`
    const { error: up } = await supabase.storage.from('song-covers').upload(path, f, { upsert: true, contentType: f.type })
    if (up) { setErrCaratula(TN.errorCaratula); setSubiendo(false); return }
    set('caratula_url')(supabase.storage.from('song-covers').getPublicUrl(path).data.publicUrl)
    setSubiendo(false)
  }

  /* ───────── guardar ───────── */
  const pedirGuardar = () => {
    if (!carga || guardando || estado !== 'listo') return
    const e = validarNueva({ ...d, tono: tono || d.tono }, 'escribir')
    if (!tono) { setErrores(x => ({ ...x, tono: TE.faltaTono })); setError(TE.faltaTono); tonoRef.current?.focus(); return }
    if (e.nombre || e.bpm || e.duracion) { setErrores(e); setDatosAbiertos(e.duracion ? true : datosAbiertos); setError(e.nombre ?? e.bpm ?? e.duracion ?? null); (e.nombre ? tituloRef : tonoRef).current?.focus(); return }
    if (hayErrorDeCodigos(filas)) { setError(T.errorCodigoFormato + ' ' + T.errorCodigoRepetido); return }
    if (!sucioLetra) { void guardar(false); return }
    const r = carga.actual ? resumenDeCambios({ ...carga.actual, letra: carga.letra }, { letra: doc.texto, secciones: conIdentidad(doc, seccionesParaGuardar(doc, propios), carga.actual.secciones, lineasDe(carga)).secciones }) : null
    const sinConfirmarArreglo = !!r && r.afectadas.length > 0 && firma(r.afectadas) !== arregloOk
    if (r && ((r.hayContenido && !confirmado) || sinConfirmarArreglo)) { setDialogo({ tipo: 'guardar', resumen: r }); return }
    void guardar(!!r && r.afectadas.length > 0)
  }
  const guardarDatos = async (): Promise<boolean> => {
    if (!sucioDatos) return true
    const { tono_original: _t, ...datos } = payloadDatos({ ...d, tono })      // el tono lo guarda el editor junto con la letra; los datos nunca lo tocan
    const { error: err } = await supabase.from('songs').update(datos).eq('id', songId)
    if (err) { setError(T.errorDatos); return false }
    setDInicial(d); return true
  }
  const guardar = async (confirmarArreglo = false) => {
    if (!carga || guardando) return
    setGuardando(true); setError(null); setGuardadoOk(false)
    try {
      if (sucioLetra) {
        const r = await fetch('/api/admin/canciones/acordes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpoDeGuardado({ songId, tono, doc, propios, base: carga.huella, guardadas: { secciones: carga.actual?.secciones ?? [], lineas: lineasDe(carga) }, confirmarArreglo })) })
        const j = await r.json().catch(() => null)
        if (!r.ok) {
          if (r.status === 409 && j?.campo === 'arreglo' && Array.isArray(j.afectadas)) {          // el servidor se adelantó a la pantalla: el mismo resumen, con lo que él encontró
            const afectadas = (j.afectadas as Afectada[]).filter(x => x && typeof x.codigo === 'string' && typeof x.nombre === 'string' && Number.isFinite(x.entradas) && (x.motivo === 'baja' || x.motivo === 'cambia'))
            const base = carga.actual ? resumenDeCambios({ ...carga.actual, letra: carga.letra }, { letra: doc.texto, secciones: conIdentidad(doc, seccionesParaGuardar(doc, propios), carga.actual.secciones, lineasDe(carga)).secciones }) : null
            if (base && afectadas.length) { setDialogo({ tipo: 'guardar', resumen: { ...base, afectadas } }); setGuardando(false); return }
          }
          const m = mensajeDeGuardado(r.status, j)
          if (m.conflicto) { setConflicto({ fase: 'buscando', copiado: null }); void alConflicto() }
          else setError(m.texto)
          setGuardando(false); return
        }
        if (typeof j?.huella === 'string') setCarga(c => (c ? { ...c, huella: j.huella } : c))
      }
      const datosOk = await guardarDatos()
      const fresco = await leer()                      // la base nueva (secciones y huella) para seguir editando sin recargar la pantalla
      if (fresco) setCarga(fresco)
      const guardado = fresco?.actual && fresco.letra === doc.texto ? conPartes(doc, fresco.actual.secciones.map(s => s.id)) : doc      // las partes recién creadas ya tienen su fila: el documento lo sabe desde ahora
      setHist(h => (h.presente === doc ? { ...h, presente: guardado } : h))
      setInicial({ doc: guardado, tono }); setPropiosIni(propios); setConfirmado(true); setConflicto(null)
      if (datosOk) setGuardadoOk(true)
      onGuardado()
    } catch { setError(mensajeDeGuardado(0, null).texto) }
    setGuardando(false)
  }

  /* ───────── conflicto (409): la letra de la persona NO se toca ───────── */
  const alConflicto = async () => {
    const c = await leer()
    if (!c) { setConflicto({ fase: 'sinLeer', copiado: null }); return }
    setCarga(c)           // solo la base (huella y secciones): el documento y el tono de la persona siguen como estaban; Guardar vuelve a pedir el resumen contra esta versión
    setConfirmado(false); setArregloOk(null); setConflicto(x => ({ fase: 'listo', copiado: x?.copiado ?? null }))
    requestAnimationFrame(() => conflictoRef.current?.focus())
  }
  const copiarMia = async () => {
    const texto = textoParaCopiar(doc)
    try { await navigator.clipboard.writeText(texto); setConflicto(x => (x ? { ...x, copiado: 'si' } : x)) }
    catch { setConflicto(x => (x ? { ...x, copiado: 'no' } : x)); areaRef.current?.focus(); areaRef.current?.select() }      // sin permiso del portapapeles: se deja la letra seleccionada para copiarla a mano
  }
  const usarGuardada = () => {
    const c = carga
    if (!c) return
    const { doc: d2 } = documentoDeCarga({ letra: c.letra, secciones: c.secciones as never, actual: c.actual })
    setHist(h => registrar(h, d2)); setPropios({}); setPropiosIni({}); setTono(c.tono || tono); setInicial({ doc: d2, tono: c.tono || tono }); setConflicto(null); setQuitados(null); setAviso(T.conflictoUsada)      // entra al historial: Deshacer vuelve al texto de la persona
  }
  const guardarMia = () => { setConflicto(null); pedirGuardar() }

  const cargarGuardadas = () => {
    const g = carga?.guardadas
    if (!g) return
    const d2 = g.secciones ? desdeSecciones(g.letra, g.secciones as never) : null
    poner(conPartes(d2 ?? docVacio(g.letra), g.ids ?? [])); setGuardadasCargadas(true); setQuitados(null)
  }

  /* ───────── salir ───────── */
  const salir = async () => {
    if (recienCreada && !sucio && !doc.texto.trim() && !(carga?.letra ?? '').trim() && onDescartarVacia) { try { await onDescartarVacia(songId) } catch { /* si no se pudo borrar, queda como borrador */ } }
    onSalir()
  }
  const pedirSalir = () => (sucio ? setDialogo({ tipo: 'salir' }) : void salir())

  const tituloVisible = d.nombre.trim() || cancion.nombre || T.tituloNueva
  const estadoTexto = guardando ? T.guardando : conflicto ? '' : sucio ? T.cambiosSinGuardar : guardadoOk ? T.guardado : ''

  return (
    <div className={ui.raiz} role="region" aria-label={T.datosRegion + ': ' + tituloVisible}>
      <div className={ui.barra}>
        <button type="button" className={ui.volver} onClick={pedirSalir} aria-label={T.volverEtiqueta}><ChevronLeft size={16} aria-hidden="true" /><span>{T.volver}</span></button>
        <h2 className={ui.titulo}>{tituloVisible}</h2>
        <span className={`${ui.chip}${draft ? ` ${ui.chipBorrador}` : ''}`} title={draft ? T.borradorAyuda : undefined}>{draft ? T.borrador : T.publicada}</span>
        <span className={ui.espacio} />
        <span className={ui.estado} role="status" aria-live="polite" data-sucio={sucio ? '' : undefined}>{estadoTexto}</span>
        <button type="button" className={ui.icono} onClick={hacerDeshacer} disabled={!puedeDeshacer(hist)} aria-label={T.deshacer} title={T.deshacer}><Undo2 size={16} aria-hidden="true" /></button>
        <button type="button" className={ui.icono} onClick={hacerRehacer} disabled={!puedeRehacer(hist)} aria-label={T.rehacer} title={T.rehacer}><Redo2 size={16} aria-hidden="true" /></button>
        <button type="button" className={`anc-btn anc-btn--accent ${ui.guardar}`} onClick={pedirGuardar} disabled={estado !== 'listo' || guardando || !sucio}>{guardando ? T.guardando : T.guardar}</button>
      </div>

      {estado === 'cargando' && <p className={ui.carga} role="status">{T.cargando}</p>}
      {estado === 'error' && <div className={ui.carga} role="alert">{T.errorCarga} <button type="button" className={ui.enlace} onClick={() => void cargar()}>{T.reintentar}</button></div>}

      {estado === 'listo' && (
        <>
          {(aviso || error || quitados || (carga?.guardadas && !guardadasCargadas)) && (
            <div className={ui.franja}>
              {aviso && <p className={ui.aviso} role="status">{aviso}</p>}
              {quitados && <p className={ui.aviso} role="status">{quitados}</p>}
              {carga?.guardadas && !guardadasCargadas && <p className={ui.aviso} role="status">{TE.avisoGuardadas(carga.guardadas.nSecciones, !!carga.guardadas.secciones)} <button type="button" className={ui.enlace} onClick={cargarGuardadas}>{TE.cargarGuardadas}</button></p>}
              {error && <p className={ui.error} role="alert">{error}</p>}
            </div>
          )}

          {conflicto && (
            <div ref={conflictoRef} className={ui.conflicto} role="alert" tabIndex={-1}>
              <h3>{T.conflictoTitulo}</h3>
              <p>{conflicto.fase === 'sinLeer' ? T.conflictoSinLeer : conflicto.fase === 'buscando' ? T.conflictoActualizando : T.conflictoCuerpo}</p>
              <div className={ui.acciones}>
                <button type="button" className={ui.secundario} onClick={() => void copiarMia()}>{T.conflictoCopiar}</button>
                {conflicto.fase === 'listo' && <button type="button" className={ui.secundario} onClick={usarGuardada}>{T.conflictoUsarGuardada}</button>}
                {conflicto.fase === 'listo' && <button type="button" className={ui.secundario} onClick={guardarMia}>{T.conflictoGuardarMio}</button>}
                {conflicto.fase === 'sinLeer' && <button type="button" className={ui.secundario} onClick={() => { setConflicto({ fase: 'buscando', copiado: conflicto.copiado }); void alConflicto() }}>{T.reintentar}</button>}
              </div>
              {conflicto.copiado && <p className={ui.nota} role="status">{conflicto.copiado === 'si' ? T.conflictoCopiada : T.conflictoNoCopiada}</p>}
            </div>
          )}

          <div className={ui.pasos}>
            <Segmentado className={ui.segmentado} etiqueta={T.pasos} valor={paso} onCambio={setPaso} opciones={[{ valor: 'letra', texto: T.paso1 }, { valor: 'acordes', texto: T.paso2 }, ...(onPublicar ? [{ valor: 'publicar' as const, texto: T.paso3 }] : [])]} />
          </div>

          <section className={ui.datos} aria-label={T.datosRegion}>
            <div className={ui.fila}>
              <label className={`${ui.campo}`}><span>{T.campoTitulo}</span>
                <input ref={tituloRef} className={`anc-input ${ui.input}`} value={d.nombre} onChange={e => set('nombre')(e.target.value)} aria-invalid={!!errores.nombre} aria-required="true" placeholder={T.tituloNueva} />
              </label>
              <label className={`${ui.campo}`}><span>{T.campoArtista}</span>
                <input className={`anc-input ${ui.input}`} value={d.artista} onChange={e => set('artista')(e.target.value)} placeholder={TN.ayudaArtista} />
              </label>
              <label className={`${ui.campo}`}><span>{T.campoTono}</span>
                <select ref={tonoRef} className={`anc-input ${ui.input}`} value={tono} onChange={e => { pedirTono(e.target.value); setErrores(x => ({ ...x, tono: undefined })) }} aria-invalid={!!errores.tono}>
                  <option value="">{T.sinTono}</option>
                  <OpcionesTono tonos={[tono, inicial?.tono]} />
                </select>
              </label>
              <label className={`${ui.campo}`}><span>{T.campoBpm}</span>
                <input className={`anc-input ${ui.input}`} inputMode="decimal" value={d.bpm} onChange={e => set('bpm')(e.target.value)} aria-invalid={!!errores.bpm} />
              </label>
              <label className={`${ui.campo}`}><span>{T.campoCompas}</span>
                <select className={`anc-input ${ui.input}`} value={d.compas} onChange={e => set('compas')(e.target.value)}>
                  <option value="">{T.sinTono}</option>
                  {COMPASES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <div className={`${ui.campo}`}><span>{T.audio}</span>
                <button type="button" className={ui.secundario} onClick={() => onAdjuntos?.(cancion)} disabled={!onAdjuntos} title={T.audioAyuda}><Paperclip size={15} aria-hidden="true" />{T.audioAyuda}</button>
              </div>
            </div>
            {(errores.nombre || errores.tono || errores.bpm || errores.duracion) && <p className={ui.error} role="alert">{errores.nombre ?? errores.tono ?? errores.bpm ?? errores.duracion}</p>}
            <button type="button" className={ui.mas} aria-expanded={datosAbiertos} onClick={() => setDatosAbiertos(a => !a)}><ChevronDown size={15} aria-hidden="true" data-abierto={datosAbiertos ? '' : undefined} />{datosAbiertos ? T.menosDatos : T.masDatos}<small>{datosAbiertos ? '' : T.masDatosAyuda}</small></button>
            {datosAbiertos && (
              <div className={ui.masGrid}>
                {([['original_title', TN.campoOriginal], ['autor', TN.campoAutor], ['traductor', TN.campoTraductor], ['ccli', TN.campoCcli], ['copyright', TN.campoCopyright], ['link_spotify', TN.campoYoutube], ['link_letras', TN.campoLetras], ['link_recursos', TN.campoRecursos], ['notas', TN.campoNotas]] as [keyof DatosNueva, string][]).map(([k, et]) => (
                  <label key={k} className={ui.campo}><span>{et}</span><input className={`anc-input ${ui.input}`} value={d[k]} onChange={e => set(k)(e.target.value)} /></label>
                ))}
                <label className={ui.campo}><span>{T.campoDuracion}</span><input className={`anc-input ${ui.input}`} value={d.duracion} onChange={e => set('duracion')(e.target.value)} placeholder={TN.ayudaDuracion} aria-invalid={!!errores.duracion} /></label>
                <div className={ui.campo}><span>{TN.campoCaratula}</span>
                  <div className={ui.caratula}>
                    <span className={ui.mini} aria-hidden="true">{d.caratula_url ? <img src={d.caratula_url} alt="" /> : '♪'}</span>
                    <label className={ui.archivo}>{subiendo ? TN.subiendoCaratula : d.caratula_url ? TN.cambiarCaratula : TN.elegirCaratula}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={subirCaratula} disabled={subiendo} /></label>
                  </div>
                  {errCaratula && <p className={ui.error} role="alert">{errCaratula}</p>}
                </div>
              </div>
            )}
          </section>

          {paso === 'letra' ? (
            <div className={ui.cuerpo}>
              <section className={ui.letra} aria-label={T.letraTitulo}>
                <div className={ui.letraCab}><b>{T.letraTitulo}</b><span>{T.contador(conteo.lineas, conteo.secciones)}{conteo.acordes ? ` · ${T.conAcordes(conteo.acordes)}` : ''}</span></div>
                <textarea ref={areaRef} className={ui.area} value={doc.texto} onChange={e => alEscribir(e.target.value, e.target.selectionStart)} onPaste={alPegar} onKeyDown={alTeclear}
                  aria-label={T.letraEtiqueta} aria-describedby="ee-ayuda-letra" placeholder={T.letraVacia} spellCheck={false} autoCapitalize="off" autoCorrect="off" />
                <p id="ee-ayuda-letra" className={ui.ayuda}>{T.letraAyuda}</p>
              </section>
              <aside className={ui.secciones} aria-label={T.seccionesRegion}>
                <div className={ui.letraCab}><b>{T.seccionesTitulo}</b><span>{filas.length}</span></div>
                {filas.length === 0 ? <p className={ui.vacio}>{T.seccionesVacio}</p> : (
                  <ul className={ui.lista}>
                    {filas.map(f => (
                      <li key={f.indice} className={ui.seccion}>
                        <div className={ui.seccionFila}>
                          <input className={`anc-input ${ui.codigo}`} value={propios[f.nombre] ?? ''} placeholder={f.propio ? '' : f.codigo || T.codigoPlaceholder} onChange={e => ponerCodigo(f.nombre, e.target.value)} disabled={f.nombreRepetido}
                            aria-label={T.codigoEtiqueta(f.indice + 1)} aria-describedby={`ee-cod-${f.indice}`} aria-invalid={!!f.errorCodigo} maxLength={6} spellCheck={false} />
                          <NombreSeccion key={f.indice + '|' + f.nombre} valor={f.nombre} etiqueta={T.nombreEtiqueta(f.indice + 1)} marcador={T.sinNombre} invalido={errNombre?.k === f.indice} onConfirmar={v => renombrar(f.indice, v)} />
                        </div>
                        <p className={ui.seccionMeta}>{T.lineasDe(f.lineas)}{f.acordes ? ` · ${T.acordesDe(f.acordes)}` : ''}</p>
                        <p id={`ee-cod-${f.indice}`} className={ui.seccionMeta} data-error={f.errorCodigo || errNombre?.k === f.indice ? '' : undefined} role={f.errorCodigo || errNombre?.k === f.indice ? 'alert' : undefined}>
                          {errNombre?.k === f.indice ? errNombre.texto : f.errorCodigo === 'formato' ? T.errorCodigoFormato : f.errorCodigo === 'repetido' ? T.errorCodigoRepetido : f.nombreRepetido ? T.nombreRepetidoAyuda : !f.nombre ? T.sinNombreAyuda : T.codigoAyuda}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <p className={ui.ayuda}>{T.seccionesAyuda}</p>
              </aside>
            </div>
          ) : paso === 'acordes' ? (
            <PasoAcordes doc={doc} tono={tono} filas={filas} onCambiar={d => poner(d)} onVolverALetra={() => setPaso('letra')} onElegirTono={() => tonoRef.current?.focus()} />
          ) : (
            <PasoPublicar nombre={d.nombre} tono={tono} doc={doc} propios={propios} actual={carga?.actual} sinGuardar={sucio} borrador={draft} publicando={publicando} error={errPublicar} recienPublicada={recienPublicada}
              onIr={irA} onPublicar={() => { setErrPublicar(null); setDialogo({ tipo: 'publicar' }) }} />
          )}
        </>
      )}

      {dialogo && (
        <Dialogo titulo={dialogo.tipo === 'publicar' ? T.publicarTitulo : dialogo.tipo === 'salir' ? T.salirTitulo : dialogo.tipo === 'tono' ? TE.cambiarTonoTitulo : TE.resumenTitulo} onCerrar={() => setDialogo(null)}
          botones={dialogo.tipo === 'publicar'
            ? [{ texto: TE.cancelar, onClick: () => setDialogo(null) }, { texto: T.publicarSi, principal: true, onClick: () => { void publicar() } }]
            : dialogo.tipo === 'salir'
            ? [{ texto: T.seguir, onClick: () => setDialogo(null) }, { texto: T.salirSi, principal: true, onClick: () => { setDialogo(null); void salir() } }]
            : dialogo.tipo === 'tono'
              ? [{ texto: TE.cancelar, onClick: () => setDialogo(null) }, { texto: cambiaDeModo(tono, dialogo.a) ? TE.cambiarModoSi : TE.cambiarTonoSi, principal: true, onClick: () => { setHist(h => historialAlCambiarTono(h, tono, dialogo.a)); setTono(dialogo.a); setDialogo(null); setError(null); setGuardadoOk(false) } }]
              : [{ texto: TE.cancelar, onClick: () => setDialogo(null) }, { texto: dialogo.resumen.afectadas.length ? TE.arregloConfirmar : TE.resumenGuardar, principal: true, onClick: () => { const r = dialogo.resumen, conArreglo = r.afectadas.length > 0; setDialogo(null); setConfirmado(true); if (conArreglo) setArregloOk(firma(r.afectadas)); void guardar(conArreglo) } }]}>
          {dialogo.tipo === 'publicar' && <p>{T.publicarCuerpo(d.nombre.trim() || cancion.nombre)}</p>}
          {dialogo.tipo === 'salir' && <p>{T.salirCuerpo}</p>}
          {dialogo.tipo === 'tono' && <p>{cambiaDeModo(tono, dialogo.a) ? cambioDeModo(tono, dialogo.a) : TE.cambiarTonoCuerpo(tono, dialogo.a)}</p>}
          {dialogo.tipo === 'guardar' && (
            <>
              <ul>
                <li>{dialogo.resumen.letraCambia ? TE.resumenLetra(dialogo.resumen.lineas[0], dialogo.resumen.lineas[1]) : TE.resumenLetraIgual}</li>
                <li>{TE.resumenSecciones(dialogo.resumen.secciones[0], dialogo.resumen.secciones[1])}</li>
                {dialogo.resumen.seDesactivan.length > 0 && <li>{TE.resumenDesactiva(dialogo.resumen.seDesactivan)}</li>}
                {dialogo.resumen.entradasArreglo > 0 && <li>{TE.resumenArreglo(dialogo.resumen.entradasArreglo)}</li>}
              </ul>
              {dialogo.resumen.afectadas.length > 0 && (
                <div role="group" aria-label={TE.arregloTitulo}><h4>{TE.arregloTitulo}</h4><ul>{dialogo.resumen.afectadas.map(x => <li key={x.codigo + x.motivo}>{TE.arregloItem(x.nombre || x.codigo, x.entradas, x.motivo)}</li>)}</ul></div>
              )}
              <p>{TE.resumenRespaldo}</p>
            </>
          )}
        </Dialogo>
      )}
    </div>
  )
}

/** El nombre de una sección: se escribe y se confirma al salir del campo o con Enter; Escape deja el que había. */
function NombreSeccion({ valor, etiqueta, marcador, invalido, onConfirmar }: { valor: string; etiqueta: string; marcador: string; invalido: boolean; onConfirmar: (v: string) => void }) {
  const [v, setV] = useState(valor)
  return <input className={`anc-input ${ui.nombre}`} value={v} placeholder={marcador} aria-label={etiqueta} aria-invalid={invalido} maxLength={48} spellCheck={false}
    onChange={e => setV(e.target.value)} onBlur={() => { if (v !== valor) onConfirmar(v) }}
    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.currentTarget as HTMLInputElement).blur() } else if (e.key === 'Escape') { setV(valor); (e.currentTarget as HTMLInputElement).blur() } }} />
}

/** La ventana de confirmación del escritorio: role="alertdialog", el foco entra al primer botón y no sale con Tab, y Escape la cierra (= cancelar). */
function Dialogo({ titulo, botones, onCerrar, children }: { titulo: string; botones: { texto: string; principal?: boolean; onClick: () => void }[]; onCerrar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('button')?.focus()
    return () => antes?.focus?.()
  }, [])
  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onCerrar(); return }
    if (e.key !== 'Tab') return
    const bs = Array.from(ref.current?.querySelectorAll<HTMLElement>('button') ?? [])
    if (!bs.length) return
    const i = bs.indexOf(document.activeElement as HTMLElement), n = e.shiftKey ? (i <= 0 ? bs.length - 1 : i - 1) : (i === bs.length - 1 ? 0 : i + 1)
    e.preventDefault(); bs[n].focus()
  }
  return (
    <div className={ui.velo} onKeyDown={alTeclear}>
      <div ref={ref} className={ui.dialogo} role="alertdialog" aria-modal="true" aria-label={titulo}>
        <h3>{titulo}</h3>
        <div className={ui.dialogoCuerpo}>{children}</div>
        <div className={ui.dialogoPie}>{botones.map(b => <button key={b.texto} type="button" className={b.principal ? 'anc-btn anc-btn--accent' : ui.secundario} onClick={b.onClick}>{b.texto}</button>)}</div>
      </div>
    </div>
  )
}

