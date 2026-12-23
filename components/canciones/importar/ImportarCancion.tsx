'use client'
// «Nueva canción», «Agregar letra» y «Reemplazar letra» en teléfono (canciones, etapas 7A, 7B y 6B): empezar por un PDF, pegar o escribir. Pasos: elegir → lo que leímos (datos) → revisar (el editor de siempre, con la línea del PDF encima) → guardada.
// Nada toca el servidor hasta «Publicar», «Guardar borrador» o «Guardar». Mientras tanto la importación vive en el teléfono (lib/importar/borradorImportar.ts) y se recupera si la app se cierra. El PDF se lee aquí mismo y solo se sube si, al final, la persona lo pide.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ClipboardPaste, FileText, Pencil, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { crearCancion } from '@/lib/bibliotecaCliente'
import type { Song } from '@/lib/types'
import { opcionesDeTono, tonoVisto } from '@/lib/tonos'
import { regrado } from '@/lib/regrado'
import { useUsuarioId } from '@/lib/AuthGateContext'
import { almacenLocal } from '@/lib/borradorCancion'
import { antesDe } from '@/lib/datosCancionCliente'
import { DEFAULT_ORGANIZATION_ID } from '@/lib/constants'
import { datosDesdeCancion, datosVacios, validarNueva, type DatosNueva, type ErroresNueva } from '@/lib/nuevaCancion'
import { mensajeDeGuardado } from '@/lib/textos/editorAcordes'
import { ERROR_PDF, ERROR_PEGAR, ETIQUETA_CAMPO, TEXTOS_IMPORTAR as T, TEXTOS_PEGAR as TP, TEXTOS_REEMPLAZAR as TR, type MotivoPegado } from '@/lib/textos/importarCancion'
import type { Documento } from '@/lib/editorAcordes'
import { aDocumento, contarLeida, interpretar, soloTitulos, type CancionLeida, type Duda } from '@/lib/importar/cancionPdf'
import { fragmento, lineasDelPortapapeles } from '@/lib/importar/htmlPegado'
import { cabe, hayCancion, interpretarPegado, MAX_PEGADO } from '@/lib/importar/pegado'
import { borrarImportacion, guardarImportacion, leerImportacion, lugarDe, type Importacion, type Revision } from '@/lib/importar/borradorImportar'
import { CAMPOS_PDF, compararDatos, datosDelPdf, mezclarDatos, type CampoPdf } from '@/lib/importar/datosPdf'
import { datosElegidos, distintosDe, guardarReemplazo, vistoDe, type Visto } from '@/lib/importar/reemplazar'
import { guardarImportada, type Puertas, type Resultado } from '@/lib/importar/guardarImportada'
import EditorCancionMovil from '../EditorCancionMovil'
import { PanelSubida, useSubidaAdjuntos } from '../SubidaAdjuntos'
import nc from '../nueva-cancion-movil.module.css'
import ui from './importar-cancion.module.css'

const COMPASES = ['4/4', '3/4', '6/8', '12/8', '2/4', '5/4', '7/8']
type Paso = 'inicio' | 'pegar' | 'leyendo' | 'datos' | 'revisar' | 'lista'
// `sinAdjuntos`: quien no puede adjuntar archivos (el líder): al terminar no se ofrece adjuntar el PDF.
// `reemplazar`: la canción ya tiene letra o partes y lo que se lea ocupa su lugar (solo PDF o Pegar; escribir ya lo hace el editor).
type Props = { cancion: Song | null; reemplazar?: boolean; borrador: boolean; memberId: string | null; sinAdjuntos?: boolean; onCerrar: () => void; onEscribir: () => void; onGuardada: () => void }

/** Un id nuevo para la canción, decidido en el teléfono: reintentar o tocar dos veces guarda siempre la misma. */
function nuevoId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  const h = Array.from(b).map(x => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
/** Cambiar el tono de lo ya revisado: cada acorde se vuelve a medir para que siga sonando como en el PDF. */
function enOtroTono(d: Documento, de: string, a: string): Documento {
  return { ...d, anclas: d.anclas.map(x => ({ ...x, acorde: regrado(x.acorde, de, a) ?? x.acorde })), interludios: d.interludios.map(l => ({ ...l, items: l.items.map(i => ('acorde' in i ? { acorde: regrado(i.acorde, de, a) ?? i.acorde } : i)) })) }
}
const pedir: Puertas['pedir'] = async (ruta, cuerpo) => {
  try { const r = await fetch(ruta, cuerpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : { cache: 'no-store' }); return { status: r.status, cuerpo: await r.json().catch(() => null) } } catch { return { status: 0, cuerpo: null } }
}

export default function ImportarCancion({ cancion, reemplazar = false, borrador, memberId, sinAdjuntos = false, onCerrar, onEscribir, onGuardada }: Props) {
  const uid = useUsuarioId(), songId = cancion?.id ?? null
  const [paso, setPaso] = useState<Paso>('inicio')
  const [x, setX] = useState<Importacion | null>(null)
  const [pendiente, setPendiente] = useState<Importacion | null>(null), [descartando, setDescartando] = useState(false)
  const [fallo, setFallo] = useState<keyof typeof ERROR_PDF | null>(null), [malPegado, setMalPegado] = useState<MotivoPegado | null>(null)
  const [pegado, setPegado] = useState(''), htmls = useRef('')      // lo pegado; del HTML solo se mira dónde iba cada acorde, y nunca se muestra ni se guarda
  const [errores, setErrores] = useState<ErroresNueva>({}), [mas, setMas] = useState(false)
  const [publicada, setPublicada] = useState(false), [adjuntar, setAdjuntar] = useState<'pregunta' | 'subiendo' | 'hecho'>('pregunta')
  const [visto, setVisto] = useState<Visto | 'cargando' | 'error'>('cargando')      // «Reemplazar letra»: lo que la canción tiene ahora
  const archivo = useRef<File | null>(null), turno = useRef(0), vivo = useRef<Importacion | null>(null)
  const elegir = useRef<HTMLInputElement>(null), pegadoRef = useRef<HTMLTextAreaElement>(null), falloRef = useRef<HTMLDivElement>(null), tituloRef = useRef<HTMLHeadingElement>(null), nombreRef = useRef<HTMLInputElement>(null), tonoRef = useRef<HTMLSelectElement>(null), bpmRef = useRef<HTMLInputElement>(null)
  const subida = useSubidaAdjuntos({ songId: x?.id ?? '', memberId, organizationId: DEFAULT_ORGANIZATION_ID, cliente: supabase as any, headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! }, alTerminarUno: () => { setAdjuntar('hecho'); onGuardada() } })

  useEffect(() => { setPendiente(leerImportacion(almacenLocal(), uid, songId, reemplazar)) }, [uid, songId, reemplazar])
  const mirar = useCallback(async () => {
    if (!reemplazar || !songId) return
    setVisto('cargando'); const r = await pedir(`/api/admin/canciones/acordes?id=${encodeURIComponent(songId)}`); setVisto((r.status === 200 && vistoDe(r.cuerpo?.cancion)) || 'error')
  }, [reemplazar, songId])
  useEffect(() => { void mirar() }, [mirar])
  const listo = !reemplazar || typeof visto === 'object'
  useEffect(() => { if (paso !== 'revisar') (fallo || malPegado ? falloRef : paso === 'pegar' ? pegadoRef : tituloRef).current?.focus() }, [paso, fallo, malPegado])      // el lector de pantalla empieza por el aviso, si lo hay; si no, por el título del paso
  useEffect(() => () => { turno.current++ }, [])

  /** Un cambio en la importación: a la pantalla y al teléfono, en el mismo momento. */
  const poner = (n: Importacion) => { const y = { ...n, en: Date.now() }; vivo.current = y; setX(y); guardarImportacion(almacenLocal(), uid, y) }
  const cambiar = (c: Partial<Importacion>) => { if (vivo.current) poner({ ...vivo.current, ...c }) }
  /** En una canción que ya existe, sus datos de ahora con lo que se eligió del PDF. */
  const datosDe = (i: Importacion, usar = i.usar): DatosNueva => {
    if (!cancion || i.nueva) return i.datos
    if (i.visto) { const m = datosElegidos(datosDesdeCancion(cancion), i.leida, usar); if (!m.tono) m.tono = i.datos.tono || i.leida.tonoSugerido || ''; return m }
    const m = mezclarDatos(datosDesdeCancion(cancion), i.leida, usar); if (!cancion.tono_original && !i.leida.datos.tono) m.tono = i.datos.tono || m.tono
    return m
  }

  /** Con la canción ya leída (de un PDF o de un texto pegado) empieza una importación nueva. */
  const comenzar = (leida: CancionLeida, extra: Partial<Importacion> = {}) => {
    setPendiente(null); setErrores({})
    const base: Importacion = { v: 1, id: songId ?? nuevoId(), nueva: !cancion, creada: false, leida, datos: datosDelPdf(leida), usar: [], agregadas: [], sinRepetir: [], revision: null, intento: null, en: 0, ...(reemplazar && typeof visto === 'object' ? { visto } : {}), ...extra }
    poner({ ...base, datos: datosDe(base) }); setMas(!!(leida.datos.autor || leida.datos.traductor || leida.datos.original_title || leida.datos.ccli || leida.datos.copyright)); setPaso('datos')
  }
  const leerPegado = () => {
    const mal = (m: MotivoPegado) => { setMalPegado(m); falloRef.current?.focus() }
    if (!pegado.trim()) { mal('vacio'); return } if (pegado.length > MAX_PEGADO) { mal('largo'); return }
    const crudas = lineasDelPortapapeles(pegado, htmls.current), leida = interpretarPegado(crudas)
    if (!hayCancion(leida)) { mal('sinLetra'); return } if (!cabe(leida)) { mal('largo'); return }
    archivo.current = null; setMalPegado(null); comenzar(leida, { origen: 'texto', ...(leida.dudas ? { crudas, elegidas: {} } : {}) })
  }
  /** «La», «Sol», «A»: la persona dice si es letra o acorde, y se vuelve a leer con eso. Lo que ya cambió en los datos se respeta. */
  const decidir = (t: string, como: Duda['como']) => {
    const i = vivo.current; if (!i?.crudas) return
    const elegidas = { ...i.elegidas, [t]: como }, leida = interpretarPegado(i.crudas, elegidas), n = { ...i, elegidas, leida, sinRepetir: leida.partes.length === i.leida.partes.length ? i.sinRepetir : [], agregadas: i.agregadas.filter(y => leida.sueltas.indexOf(y) >= 0) }
    poner({ ...n, datos: i.datos.tono === (i.leida.tonoSugerido ?? '') && !i.leida.datos.tono ? { ...i.datos, tono: leida.tonoSugerido ?? i.datos.tono } : i.datos })
  }

  const leer = async (f: File | undefined) => {
    if (!f) return
    const yo = ++turno.current; setFallo(null); setPaso('leyendo')
    try {
      const { leerArchivo } = await import('@/lib/importar/cargarLector').catch(() => { throw { motivo: 'lector' } })
      const leida = interpretar(await leerArchivo(f)); if (turno.current !== yo) return
      if (!leida.partes.some(p => p.lineas.length)) { setFallo('sinLetra'); setPaso('inicio'); return }
      archivo.current = f; comenzar(leida)
    } catch (e: any) { if (turno.current === yo) { setFallo(e?.motivo in ERROR_PDF ? e.motivo : 'danado'); setPaso('inicio') } }
  }
  const continuar = () => {
    if (!pendiente) return
    const datos = datosDe(pendiente), igual = JSON.stringify(datos) === JSON.stringify(pendiente.datos)
    archivo.current = null; poner({ ...pendiente, datos }); setPendiente(null); setPaso(pendiente.revision && igual ? 'revisar' : 'datos')
  }
  const descartar = () => { if (pendiente) borrarImportacion(almacenLocal(), uid, lugarDe(pendiente)); setPendiente(null); setDescartando(false) }

  const seguir = () => {
    const i = vivo.current; if (!i) return
    const e = validarNueva(i.datos, 'escribir'); setErrores(e)
    if (Object.keys(e).length) { setTimeout(() => (e.nombre ? nombreRef : e.tono ? tonoRef : bpmRef).current?.focus(), 0); return }
    const { tono } = i.datos, r = i.revision
    if (!r) { const { doc, propia, originales } = aDocumento(i.leida, tono, i); poner({ ...i, crudas: undefined, revision: { doc, tono, propia, originales, revisadas: [] } }) } else if (r.tono !== tono) poner({ ...i, revision: { ...r, tono, doc: enOtroTono(r.doc, r.tono, tono) } })
    setPaso('revisar')
  }

  const guardar = async (c: Pick<Revision, 'doc' | 'propia' | 'revisadas'>, publicar: boolean): Promise<string | null> => {
    const i = vivo.current; if (!i?.revision) return T.errorCrear
    const revision = { ...i.revision, ...c }; cambiar({ revision })
    if (i.visto && cancion) {
      const r = await guardarReemplazo({ ...i, revision }, revision, publicar, antesDe(cancion), { pedir, anotar: cambiar })
      if (r.ok) return terminar(i, publicar)
      if (r.paso === 'acordes' && r.status === 409 && r.cuerpo?.campo === 'base') return TR.huboCambios
      return falloDe(r)
    }
    const r = await guardarImportada({ ...i, revision }, revision, publicar, cancion ? antesDe(cancion) : null, {
      pedir, anotar: cambiar,
      insertar: async (id, datos) => { const q = await crearCancion(datos, { id }); return q.ok ? 'ok' : q.existe ? 'existe' : 'error' },
      actualizar: async (id, datos) => (await crearCancion(datos, { id, reintento: true })).ok,
    })
    return r.ok ? terminar(i, publicar) : falloDe(r)
  }
  const terminar = (i: Importacion, publicar: boolean) => { vivo.current = null; borrarImportacion(almacenLocal(), uid, lugarDe(i)); setPublicada(publicar); setPaso('lista'); onGuardada(); return null }
  const falloDe = (r: Exclude<Resultado, { ok: true }>): string => {
    if (r.paso === 'crear') return T.errorCrear
    if (r.paso === 'datos') return r.status === 409 && r.cuerpo?.campo === 'datos' ? T.datosCambiaron : r.status === 0 ? mensajeDeGuardado(0, null).texto : T.errorDatos
    return mensajeDeGuardado(r.status, r.cuerpo).texto
  }

  if (paso === 'revisar' && x?.revision) return (
    <EditorCancionMovil songId={x.id} titulo={x.datos.nombre} borrador={borrador} onCerrar={() => setPaso('datos')} onGuardado={() => {}}
      nueva={{ bpm: Number(x.datos.bpm) || null, tono: x.datos.tono, onDatos: () => setPaso('datos') }}
      importado={{ inicial: x.revision, reemplaza: x.visto && cancion ? { ...x.visto, campos: x.usar.filter(k => !!x.leida.datos[k as CampoPdf]).map(k => ETIQUETA_CAMPO[k as CampoPdf]) } : undefined, onCambio: c => { const i = vivo.current; if (i?.revision) cambiar({ revision: { ...i.revision, ...c } }) }, onGuardar: guardar }} />
  )

  const d = x?.datos ?? datosVacios(), P = x?.origen === 'texto' ? { ...T, ...TP } : T, titulo = paso === 'datos' ? T.tituloDatos : paso === 'pegar' ? TP.titulo : reemplazar ? TR.titulo : cancion ? T.tituloLetra : T.tituloNueva
  const set = (k: keyof DatosNueva) => (v: string) => { cambiar({ datos: { ...d, [k]: v } }); setErrores(e => ({ ...e, [k]: undefined })) }
  const campo = (k: CampoPdf, extra: { ref?: React.Ref<HTMLInputElement>; modo?: 'decimal' } = {}) => (
    <label className={nc.campo}>{ETIQUETA_CAMPO[k]}<input ref={extra.ref} className={nc.input} inputMode={extra.modo} value={d[k]} onChange={e => set(k)(e.target.value)} aria-invalid={!!(errores as Record<string, string | undefined>)[k]} /></label>
  )
  const selTono = (
    <label className={nc.campo}>{ETIQUETA_CAMPO.tono}
      <select ref={tonoRef} className={nc.input} value={tonoVisto(d.tono)} onChange={e => set('tono')(e.target.value)} aria-invalid={!!errores.tono}><option value="">Elegir</option>{opcionesDeTono(d.tono, x?.leida.datos.tono, cancion?.tono_original).map(t => <option key={t} value={t}>{t}</option>)}</select>
    </label>
  )
  const avisoTono = x && !x.leida.datos.tono && <p className={ui.nota}>{x.leida.tonoSugerido ? P.tonoSugerido(x.leida.tonoSugerido) : P.tonoFalta}</p>

  const cuerpoDatos = () => {
    if (!x) return null
    const n = contarLeida(x.leida), solos = soloTitulos(x.leida), actual = cancion && !x.nueva ? datosDesdeCancion(cancion) : null, comp0 = actual ? compararDatos(actual, x.leida) : null, comp = comp0 && x.visto ? { completa: [], distinto: distintosDe(comp0.completa, comp0.distinto) } : comp0
    return (
      <>
        <p className={ui.resumen}>{T.resumen(n.partes, n.lineas, n.acordes, n.dudosos)}</p>
        {!actual || !comp ? (
          <>
            {campo('nombre', { ref: nombreRef })}
            {errores.nombre && <p className={nc.error} role="alert">{errores.nombre}</p>}
            {campo('artista')}
            <div className={nc.par}>{selTono}{campo('bpm', { modo: 'decimal', ref: bpmRef })}</div>
            {avisoTono}
            {errores.tono && <p className={nc.error} role="alert">{errores.tono}</p>}{errores.bpm && <p className={nc.error} role="alert">{errores.bpm}</p>}
            <label className={nc.campo}>{ETIQUETA_CAMPO.compas}
              <select className={nc.input} value={d.compas} onChange={e => set('compas')(e.target.value)}><option value="">Elegir</option>{(d.compas && COMPASES.indexOf(d.compas) < 0 ? [d.compas, ...COMPASES] : COMPASES).map(c => <option key={c} value={c}>{c}</option>)}</select>
            </label>
            {mas ? <>{campo('original_title')}{campo('autor')}{campo('traductor')}{campo('ccli')}{campo('copyright')}</> : <button type="button" className={nc.mas} onClick={() => setMas(true)}><span><b>Más datos</b><small>{T.masDatos}</small></span></button>}
          </>
        ) : (
          <>
            {comp.distinto.length > 0 && (
              <div className={ui.caja} data-caja="distinto"><h3>{P.distintoTitulo}</h3><p>{T.distintoAyuda}</p>
                {comp.distinto.map(k => {
                  const usa = x.usar.indexOf(k) >= 0, poner1 = (si: boolean) => { const usar = x.usar.filter(y => y !== k).concat(si ? [k] : []); cambiar({ usar, datos: datosDe(x, usar) }) }
                  return (
                    <fieldset key={k} className={ui.elige}><legend>{ETIQUETA_CAMPO[k]}</legend>
                      <label><input type="radio" name={`pdf-${k}`} checked={!usa} onChange={() => poner1(false)} /><span>{actual[k].trim() ? T.dejar(actual[k]) : TR.dejarVacio}</span></label>
                      <label><input type="radio" name={`pdf-${k}`} checked={usa} onChange={() => poner1(true)} /><span>{P.usar(x.leida.datos[k]!)}</span></label>
                      {k === 'tono' && n.acordes > 0 && <p className={ui.nota}>{P.tonoCambia}</p>}
                    </fieldset>
                  )
                })}
              </div>
            )}
            {comp.completa.length > 0 ? <div className={ui.caja} data-caja="completa"><p>{P.completados}</p><ul className={ui.lista}>{comp.completa.map(k => <li key={k}><span><b>{ETIQUETA_CAMPO[k]}</b>: {x.leida.datos[k]}</span></li>)}</ul></div> : !comp.distinto.length && <p className={ui.nota}>{P.nadaNuevo}</p>}
            {!actual.tono && !x.leida.datos.tono && <>{selTono}{avisoTono}</>}
            {errores.tono && <p className={nc.error} role="alert">{errores.tono}</p>}
          </>
        )}
        {!x.revision && x.crudas && !!x.leida.dudas?.length && (
          <div className={ui.caja} data-caja="dudas"><h3>{TP.dudasTitulo}</h3><p>{TP.dudasAyuda}</p>
            <ul className={ui.lista}>{x.leida.dudas.map(q => (
              <li key={q.texto} style={{ flexWrap: 'wrap' }}><span><b>{TP.dudaVeces(q.texto, q.veces)}</b></span><span className={ui.acciones} role="group" aria-label={`${TP.dudasTitulo} ${q.texto}`}>
                <button type="button" className={ui.boton} aria-pressed={q.como === 'letra'} onClick={() => decidir(q.texto, 'letra')}>{TP.esLetra}</button>
                <button type="button" className={ui.boton} aria-pressed={q.como === 'acorde'} onClick={() => decidir(q.texto, 'acorde')}>{TP.esAcorde}</button></span></li>
            ))}</ul>
          </div>
        )}
        {!x.revision && solos.length > 0 && (
          <div className={ui.caja} data-caja="repetir"><h3>{T.repetirTitulo}</h3>
            <ul className={ui.lista}>{solos.map(s => {
              const no = x.sinRepetir.indexOf(s.i) >= 0, dice = s.hayIgual ? T.repetirAyuda(s.nombre, s.i + 1) : T.sinIgual(s.nombre)
              return <li key={s.i} style={{ flexWrap: 'wrap' }}><span>{dice}</span>{s.hayIgual && <span className={ui.acciones} role="group" aria-label={dice}>
                <button type="button" className={ui.boton} aria-pressed={!no} onClick={() => cambiar({ sinRepetir: x.sinRepetir.filter(i => i !== s.i) })}>{T.repetirAqui}</button>
                <button type="button" className={ui.boton} aria-pressed={no} onClick={() => cambiar({ sinRepetir: x.sinRepetir.filter(i => i !== s.i).concat([s.i]) })}>{T.noRepetir}</button></span>}</li>
            })}</ul>
          </div>
        )}
        {!x.revision && x.leida.sueltas.length > 0 && (
          <div className={ui.caja} data-caja="sueltas"><h3>{P.sueltasTitulo(x.leida.sueltas.length)}</h3><p>{P.sueltasAyuda}</p>
            <ul className={ui.lista}>{x.leida.sueltas.map(t => { const si = x.agregadas.indexOf(t) >= 0; return <li key={t}><span>{t}</span><button type="button" className={ui.boton} aria-pressed={si} aria-label={`${si ? T.lineaAgregada : T.agregarLinea}: ${t}`} onClick={() => cambiar({ agregadas: x.leida.sueltas.filter(y => (y === t ? !si : x.agregadas.indexOf(y) >= 0)) })}>{si ? T.lineaAgregada : T.agregarLinea}</button></li> })}</ul>
          </div>
        )}
      </>
    )
  }

  return (
    <div className={nc.velo} data-sin-toque="" role="dialog" aria-modal="true" aria-label={titulo} data-importar={paso}>
      <div className={nc.hoja}>
        <div className={nc.cab}>
          {paso === 'datos' || paso === 'pegar' ? <button type="button" className={nc.icono} onClick={() => { if (paso === 'datos') setPendiente(vivo.current); setMalPegado(null); setPaso('inicio') }} aria-label={T.volver}><ChevronLeft size={22} aria-hidden /></button> : <button type="button" className={nc.icono} onClick={onCerrar} aria-label={T.cerrar}><X size={20} aria-hidden /></button>}
          <h2 ref={tituloRef} tabIndex={-1} style={{ outline: 'none' }}>{titulo}</h2><span className={nc.icono} aria-hidden />
        </div>
        <div className={nc.cuerpo}>
          {paso === 'inicio' && (
            <>
              {fallo && <div ref={falloRef} tabIndex={-1} className={`${ui.caja} ${ui.mal}`} role="alert" data-fallo={fallo}><h3>{ERROR_PDF[fallo].titulo}</h3><p>{ERROR_PDF[fallo].cuerpo}</p></div>}
              {pendiente && (
                <div className={ui.caja} data-caja="pendiente">
                  <h3>{descartando ? T.descartarTitulo : T.pendienteTitulo}</h3><p>{descartando ? (pendiente.origen === 'texto' ? TP : T).descartarCuerpo : T.pendienteDe(pendiente.datos.nombre)}</p>
                  <div className={ui.acciones}>{descartando
                    ? <><button type="button" className={ui.boton} onClick={() => setDescartando(false)}>{T.cancelar}</button><button type="button" className={`${ui.boton} ${ui.fuerte}`} onClick={descartar}>{T.descartar}</button></>
                    : <><button type="button" className={`${ui.boton} ${ui.fuerte}`} onClick={continuar}>{T.continuar}</button><button type="button" className={ui.boton} onClick={() => setDescartando(true)}>{T.descartar}</button></>}</div>
                </div>
              )}
              {reemplazar && <div className={ui.caja} data-caja="reemplaza">{typeof visto === 'object'
                ? <><p>{TR.explica(visto.partes, visto.lineas)}</p><p>{TR.noCambia}</p><p>{TR.respaldo} {TR.nadaAun}</p></>
                : visto === 'error' ? <><p role="alert">{T.errorAbrir}</p><div className={ui.acciones}><button type="button" className={ui.boton} onClick={() => void mirar()}>{T.reintentar}</button></div></> : <p role="status">{TR.cargando}</p>}</div>}
              <p className={ui.pregunta}>{reemplazar ? TR.pregunta : T.pregunta}</p>
              <button type="button" className={ui.opcion} disabled={!!pendiente || !listo} onClick={() => elegir.current?.click()}><FileText size={26} aria-hidden /><span><b>{T.elegirPdf}</b><small>{T.elegirPdfAyuda}</small></span></button>
              <input ref={elegir} className={ui.oculto} type="file" accept="application/pdf,.pdf" tabIndex={-1} aria-hidden="true" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; void leer(f) }} />
              <button type="button" className={ui.opcion} disabled={!!pendiente || !listo} onClick={() => { setFallo(null); setPaso('pegar') }}><ClipboardPaste size={26} aria-hidden /><span><b>{T.pegar}</b><small>{T.pegarAyuda}</small></span></button>
              {!reemplazar && <button type="button" className={ui.opcion} onClick={onEscribir}><Pencil size={26} aria-hidden /><span><b>{T.escribir}</b><small>{T.escribirAyuda}</small></span></button>}
              <p className={ui.nota}>{T.notaPdf}</p>
            </>
          )}
          {paso === 'pegar' && (
            <>
              {malPegado && <div ref={falloRef} tabIndex={-1} className={`${ui.caja} ${ui.mal}`} role="alert" data-fallo={malPegado}><h3>{ERROR_PEGAR[malPegado].titulo}</h3><p>{ERROR_PEGAR[malPegado].cuerpo}</p></div>}
              <label className={nc.campo}>{TP.campo}<textarea ref={pegadoRef} className={`${nc.input} ${ui.pegado}`} value={pegado} aria-describedby="pegar-ayuda" aria-invalid={!!malPegado} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                onChange={e => { setPegado(e.target.value); setMalPegado(null); if (!e.target.value) htmls.current = '' }} onPaste={e => { const h = e.clipboardData.getData('text/html'); if (h && htmls.current.length + h.length < 2_000_000) htmls.current += `\n${fragmento(h)}` }} /></label>
              <p id="pegar-ayuda" className={ui.nota}>{TP.campoAyuda}</p>
            </>
          )}
          {paso === 'leyendo' && <div className={ui.centro} role="status"><span className={ui.punto} aria-hidden="true" />{T.leyendo}</div>}
          {paso === 'datos' && cuerpoDatos()}
          {paso === 'lista' && (
            <div className={ui.centro}>
              <h3 role="status">{reemplazar ? TR.listo : T.listoTitulo}</h3><p>{publicada ? T.listoPublicada : T.listoBorrador}{reemplazar ? ` ${TR.listoRespaldo}` : ''}</p>
              {archivo.current && !sinAdjuntos && <p>{adjuntar === 'hecho' ? T.adjuntoListo : T.adjuntoPregunta}</p>}
              {adjuntar === 'subiendo' && <PanelSubida items={subida.items} onCancelar={id => { subida.cancelar(id); setAdjuntar('pregunta') }} onReintentar={subida.reintentar} onDescartar={id => { subida.descartar(id); setAdjuntar('pregunta') }} />}
            </div>
          )}
        </div>
        {paso === 'pegar' && <div className={nc.pie}><button type="button" className={nc.principal} onClick={leerPegado}>{TP.leer}</button></div>}
        {paso === 'datos' && x && <div className={nc.pie}><button type="button" className={nc.principal} onClick={seguir}>{x.revision ? T.seguirRevisando : contarLeida(x.leida).acordes ? T.revisar : T.revisarLetra}</button></div>}
        {paso === 'lista' && <div className={nc.pie}>{archivo.current && !sinAdjuntos && adjuntar !== 'hecho'
          ? <><button type="button" className={nc.principal} disabled={adjuntar === 'subiendo'} onClick={() => { setAdjuntar('subiendo'); subida.agregar([archivo.current!]) }}>{T.adjuntoSi}</button><button type="button" className={nc.secundario} disabled={subida.ocupado} onClick={onCerrar}>{T.adjuntoNo}</button></>
          : <button type="button" className={nc.principal} onClick={onCerrar}>{T.listo}</button>}</div>}
      </div>
    </div>
  )
}
