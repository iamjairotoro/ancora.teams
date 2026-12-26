'use client'
// Editor de acordes en teléfono (etapa C2): pantalla completa con los modos Letra y Acordes. Todo vive en memoria: NADA se guarda hasta pulsar Guardar (una sola petición a /api/admin/canciones/acordes).
// El documento, su historial (Deshacer/Rehacer) y la regla de posición de los acordes están en lib/editorAcordes.ts; aquí solo la pantalla.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import { aSecciones, conPartes, deshacer, desdeSecciones, docVacio, nuevoHistorial, puedeDeshacer, puedeRehacer, registrar, rehacer, renumerarVersos, tipoDeNombre, TIPOS_MOVIL, type Documento, type Historial, type TipoSeccion } from '@/lib/editorAcordes'
import { elegirLugar, type Rastro, type Sel } from '@/lib/editorAcordesMovil'
import { encabezadoSolo, porRevisar, registrarLinea, siguientePorRevisar } from '@/lib/editorLetraMovil'
import OpcionesTono from '@/components/OpcionesTono'
import { cambiaDeModo } from '@/lib/tonos'
import { cambioDeModo } from '@/lib/textos/datosCancion'
import { documentoAlCambiarTono, historialAlCambiarTono } from '@/lib/regrado'
import { conIdentidad } from '@/lib/identidadPartes'
import { resumenDeCambios, type ActualGuardado, type Resumen } from '@/lib/resumenGuardado'
import { TEXTOS_EDITOR as T, mensajeDeGuardado } from '@/lib/textos/editorAcordes'
import { TEXTOS_NUEVA, subtituloEditor } from '@/lib/nuevaCancion'
import { parteDe } from '@/lib/partesCancion'
import { estructura, parteDeCaret, partesDeDocumento } from '@/lib/editorAcordes'
import { aClaves, aEntradasDeLugares, agregar, conGuardado, desdeClaves, duplicar, heredarOrden, lugaresDe, mostrarParte, mover, nombrar, nombresDe, quitarLugar, quitarParte, repetir, sinVacias, type Movida } from '@/lib/ordenPartes'
import { claveDeParte } from '@/lib/arregloCancion'
import { MAX_PASOS } from '@/lib/estructuraCancion'
import { lineaActiva, toqueDeTira } from '@/lib/parteActiva'
import { TEXTOS_REEMPLAZAR as TR } from '@/lib/textos/importarCancion'
import { TEXTOS_PARTES as TP } from '@/lib/textos/partesCancion'
import HojaNombreParte from './nueva/HojaNombreParte'
import { etiquetaDeParte, HojaAgregarParte, TarjetaEmpieza, type ParteReusable } from './nueva/SelectorParte'
import MenuParte from './nueva/MenuParte'
import TiraPartes, { type ParteTira } from './lectura/TiraPartes'
import coloresUi from './lectura/partes.module.css'
import { useUsuarioId } from '@/lib/AuthGateContext'
import { almacenLocal, borrarBorrador, decidirBorrador, hayCambios, guardarBorrador, leerBorrador, RETRASO_BORRADOR_MS, type Borrador } from '@/lib/borradorCancion'
import { useTecladoPantalla } from '../useTecladoHoja'
import ModoAcordes from './ModoAcordes'
import { alinearOriginales } from '@/lib/importar/cancionPdf'
import type { Revision } from '@/lib/importar/borradorImportar'
import ModoLetra from './ModoLetra'
import { useEdicionLetra } from './useEdicionLetra'
import le from './modo-letra.module.css'
import ui from './editor-cancion-movil.module.css'

type Cargado = { arregloPropio?: boolean; estructuraGuardada?: { indice: number; repeat: number }[] | null; tono: string; letra: string; origen: 'formato2' | 'pendiente' | 'formato1' | 'ninguno'; secciones: any[][] | null; sinConvertir: number; huella: string; ordenHuella?: string; guardadas?: { ids?: string[]; letra: string; secciones: any[][] | null; nSecciones: number; sinConvertir: number } | null; actual?: ActualGuardado }
// `nueva` (opcional): el editor de una canción NUEVA (paso B de «Nueva canción»): cabecera «‹ Datos» con «Tono · bpm · Editar datos», tarjeta «Empieza por una parte» mientras no hay texto y hoja «Agregar parte». Sin ella, el editor es el de siempre.
type Props = { songId: string; titulo: string; onCerrar: () => void; onGuardado: () => void; nueva?: { bpm: number | null; tono?: string | null; onDatos: () => void }
  /** La canción todavía es un borrador (o aún no existe): al guardar se elige «Publicar» o «Guardar borrador». */
  borrador?: boolean
  /** Revisar una importación (PDF): el editor no lee ni escribe en el servidor; recibe lo leído, avisa cada cambio y guarda con `onGuardar` (null = guardada; si no, el mensaje de error). El tono se cambia en «Datos». */
  importado?: { inicial: Revision; reemplaza?: { partes: number; lineas: number; campos: string[] }; onCambio: (c: Contenido) => void; onGuardar: (c: Contenido, publicar: boolean) => Promise<string | null> } }
type Contenido = Pick<Revision, 'doc' | 'propia' | 'revisadas'>

/** Sobre qué se editó: la letra y los acordes guardados, y el orden. */
const baseDe = (c: Cargado): string => (c.ordenHuella ? `${c.huella}.${c.ordenHuella}` : c.huella)

export default function EditorCancionMovil({ songId, titulo, onCerrar, onGuardado, nueva, borrador = false, importado }: Props) {
  const uid = useRef<string | null>(null)      // el borrador es de ESTA persona (la clave lleva su id): sin sesión lista no hay borrador
  uid.current = useUsuarioId()
  const [estado, setEstado] = useState<'cargando' | 'error' | 'listo'>('cargando')
  const [carga, setCarga] = useState<Cargado | null>(null)
  const [hist, setHist] = useState<Historial>(() => nuevoHistorial(docVacio()))
  const [tono, setTono] = useState('')
  const [inicial, setInicial] = useState<{ doc: Documento; tono: string } | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [conflicto, setConflicto] = useState(false)
  const [modo, setModo] = useState<'texto' | 'acordes'>('acordes')            // un solo modo a la vez: Acordes (carril y panel) o Texto (teclado y encabezados)
  const [notacion, setNotacion] = useState<'american' | 'number'>('american')   // solo cómo se ven los acordes (ABC o 123); no se guarda
  const [dialogo, setDialogo] = useState<null | { tipo: 'salir' } | { tipo: 'eliminar'; k: number; nombre: string } | { tipo: 'repetida'; lugar: number; k: number; n: number } | { tipo: 'tono'; a: string } | { tipo: 'guardar'; resumen: Resumen } | { tipo: 'revisar'; n: number } | { tipo: 'salida'; n: number } | { tipo: 'reemplazar'; partes: number; lineas: number }>(null)
  const [quitados, setQuitados] = useState<string | null>(null)
  const [guardadasCargadas, setGuardadasCargadas] = useState(false)
  // Las partes (etapa 6): el orden vive en el documento (`doc.orden`), así que cada acción es UN paso de Deshacer con su letra, sus acordes y su lugar.
  const [lugar, setLugar] = useState(0)                              // el lugar activo de la tira: donde se está escribiendo, lo último que se tocó o lo que se está viendo
  const [menu, setMenu] = useState<number | null>(null)              // la hoja de un lugar
  const [nombrando, setNombrando] = useState<number | null>(null)    // la hoja «Nombre de la parte»: el índice de la parte en el texto
  const [agregando, setAgregando] = useState(false)                  // la hoja «Agregar a la estructura»
  const [tocado] = useState(() => toqueDeTira(() => cuerpoEl()?.scrollTop ?? 0)), irTras = useRef<number | null>(null), partePuesta = useRef<number | null>(null)
  const [recuperado, setRecuperado] = useState(false)               // se restauró un borrador al abrir: aviso «Recuperamos tu borrador. Descartar»
  const [borradorAjeno, setBorradorAjeno] = useState<Borrador | null>(null)   // hay un borrador, pero la canción cambió en el servidor desde entonces: la persona elige (mientras tanto no se guarda ningún borrador nuevo)
  const cerrado = useRef(false), flushRef = useRef<(() => void) | null>(null)
  const [confirmado, setConfirmado] = useState(false)          // el resumen se pide una vez por apertura del editor
  const raizRef = useRef<HTMLDivElement>(null), selectRef = useRef<HTMLSelectElement>(null), errorRef = useRef<HTMLDivElement>(null)
  const doc = hist.presente
  // ── modo Letra: la línea que se escribe (useEdicionLetra) y el lugar, que se conserva al cambiar de modo ──
  const letra = useEdicionLetra(doc, raizRef, (d, paso, info) => {
    setHist(h => (paso ? registrarLinea(h, d, paso.clave, paso.base) : registrar(h, d))); setError(null)
    if (info?.linea) setQuitados(T.lineaQuitada(info.q.acordes, info.q.interludios)); else if (info) avisarQuitados(info.q)
  })
  const rastro = useRef<Rastro>(new WeakMap()), selAcordes = useRef<{ sel: Sel; doc: Documento }>({ sel: null, doc }), anclaVista = useRef<{ linea: number; y: number } | null>(null)
  const [pedido, setPedido] = useState<{ sel: Sel; n: number } | null>(null), [resaltada, setResaltada] = useState<number | null>(null)
  const alElegir = useCallback((sel: Sel) => { selAcordes.current = { sel, doc: docVivo.current } }, []), docVivo = useRef(doc); docVivo.current = doc
  const cambiarModo = (a: 'texto' | 'acordes', at?: number) => {
    // El lugar es la línea donde se estaba… si se ve. Si la persona se desplazó a otro sitio, manda lo que está mirando: ni el cursor ni el acorde elegido la devuelven atrás.
    let aLaVista = (_linea: number) => true
    const c = cuerpoEl(), filas = Array.from(c?.querySelectorAll<HTMLElement>('[data-linea]') ?? []), caja = c?.getBoundingClientRect()
    if (modo !== a && caja) {
      const visto = (e: HTMLElement | null | undefined) => { const r = e?.getBoundingClientRect(); return !!r && r.bottom > caja.top + 4 && r.top < caja.bottom - 4 }
      const actual = (document.activeElement?.closest<HTMLElement>('[data-linea]') ?? c?.querySelector<HTMLElement>('[data-sel="1"]')?.closest<HTMLElement>('[data-linea]')) || null, fila = visto(actual) ? actual : filas.find(e => visto(e) && e.getBoundingClientRect().top >= caja.top - 4) ?? filas.find(visto)      // la primera que se ve entera
      aLaVista = n => visto(filas.find(f => Number(f.dataset.linea) === n))
      anclaVista.current = fila ? { linea: Number(fila.dataset.linea), y: fila.getBoundingClientRect().top - caja.top } : null
    }
    if (a === 'acordes') {
      const cursor = letra.abierta && aLaVista(letra.abierta.linea) ? letra.lugar() : null, lugar = at ?? cursor, previa = selAcordes.current.doc === doc ? selAcordes.current.sel : null
      const enPrevia = previa && doc.texto.slice(0, previa.tipo === 'letra' ? previa.at : previa.fin).split('\n').length - 1
      setPedido(p => ({ sel: lugar !== null ? elegirLugar(doc, lugar) : enPrevia !== null && aLaVista(enPrevia) ? previa : null, n: (p?.n ?? 0) + 1 })); letra.cerrar()
    } else { selAcordes.current.doc = doc; const x = selAcordes.current.sel, en = x ? (x.tipo === 'letra' ? x.at : x.fin) : -1; setResaltada(x ? estructura(doc.texto).lineas.findIndex(l => l.ini <= en && en <= l.fin) : null) }
    setModo(a)
  }
  useLayoutEffect(() => {
    const v = anclaVista.current, c = cuerpoEl(); anclaVista.current = null
    const e = v && c?.querySelector<HTMLElement>(`[data-linea="${v.linea}"]`)
    if (v && c && e) c.scrollTop += e.getBoundingClientRect().top - c.getBoundingClientRect().top - v.y
  }, [modo])
  const nRevisar = letra.abierta && letra.conFoco ? porRevisar(letra.abierta.base) : porRevisar(doc)      // mientras se escribe, la cuenta espera a que se termine la línea
  const irADudoso = () => {
    const x = modo === 'acordes' ? selAcordes.current.sel : null, desde = x?.tipo === 'letra' ? x.obj ?? x.at : letra.lugar() ?? -1, at = siguientePorRevisar(doc, desde)
    if (at === null) return
    if (modo === 'texto') cambiarModo('acordes', at); else setPedido(p => ({ sel: elegirLugar(doc, at), n: (p?.n ?? 0) + 1 }))
  }
  useTecladoPantalla(raizRef)      // con el teclado abierto, la pantalla entera ocupa justo la zona visible (también si Safari desplazó la vista): la fila de encabezados y «Acordes» quedan pegadas sobre el teclado

  // Revisar una importación: lo leído del PDF ya viene hecho, sin pedir nada al servidor.
  const imp = useRef(importado); imp.current = importado
  const [revisadas, setRevisadas] = useState<string[]>(importado?.inicial.revisadas ?? [])
  const cargar = useCallback(async () => {
    const i = imp.current?.inicial
    if (i) { setCarga({ tono: i.tono, letra: '', origen: 'ninguno', secciones: null, sinConvertir: 0, huella: '' }); const di = i.doc.orden ? i.doc : desdeClaves(i.doc, i.propia); setHist(nuevoHistorial(di)); setTono(i.tono); setInicial({ doc: di, tono: i.tono }); setEstado('listo'); return }
    flushRef.current?.()      // lo escrito hasta ahora queda en el borrador ANTES de releer del servidor (p. ej. «Reintentar» tras un conflicto): si la canción cambió, la persona elige y no pierde nada
    setEstado('cargando'); setError(null); setConflicto(false); setRecuperado(false); setBorradorAjeno(null)
    try {
      const r = await fetch(`/api/admin/canciones/acordes?id=${encodeURIComponent(songId)}`, { cache: 'no-store' })
      const j = r.ok ? await r.json() : null
      if (!j?.cancion) { setEstado('error'); return }
      const c = j.cancion as Cargado
      const d = c.secciones ? desdeSecciones(c.letra, c.secciones) : null
      const doc0 = d ? conGuardado(conPartes(d, (c.actual?.secciones ?? []).map(s => s.id)), c.estructuraGuardada) : { ...docVacio(c.letra), partes: [] }      // cada parte con la identidad de su fila; si la letra no corresponde a lo guardado, ninguna
      setCarga(c); setHist(nuevoHistorial(doc0)); setTono(c.tono); setInicial({ doc: doc0, tono: c.tono }); setModo(c.letra.trim() ? 'acordes' : 'texto'); setQuitados(null); setGuardadasCargadas(false); setConfirmado(false); setLugar(0); setMenu(null); setNombrando(null)
      const crudo = leerBorrador(almacenLocal(), uid.current, songId), b = crudo && !crudo.o ? { ...crudo, doc: crudo.propia ? desdeClaves(crudo.doc, crudo.propia) : heredarOrden(crudo.doc, doc0) } : crudo, dec = decidirBorrador(b, { doc: doc0, tono: c.tono, huella: crudo && !crudo.o ? c.huella ?? null : baseDe(c) })
      if (dec === 'ninguno') borrarBorrador(almacenLocal(), uid.current, songId)
      else if (dec === 'restaurar' && b) { setHist(registrar(nuevoHistorial(documentoAlCambiarTono(doc0, c.tono, b.tono)), b.doc)); setTono(b.tono); setModo(b.doc.texto.trim() ? 'acordes' : 'texto'); setRecuperado(true) }      // Deshacer vuelve a lo guardado
      else if (dec === 'conflicto') setBorradorAjeno(b)
      setAviso(c.sinConvertir > 0 ? T.avisoSinConvertir : c.secciones && !d ? T.avisoAcordesAntiguos : c.origen === 'pendiente' && d ? T.avisoPendiente : null)
      setEstado('listo')
    } catch { setEstado('error') }
  }, [songId])
  useEffect(() => { void cargar() }, [cargar])

  const sucio = useMemo(() => !!inicial && hayCambios({ ...inicial, propia: null }, { doc, tono, propia: null }), [inicial, doc, tono])
  // Borrador automático (lib/borradorCancion.ts): con un pequeño retraso al escribir y al ocultarse la página. Nunca toca el servidor.
  const vivo = useRef({ sucio, doc, tono, revisadas, huella: carga ? baseDe(carga) : null, pausa: !!borradorAjeno })
  vivo.current = { sucio, doc, tono, revisadas, huella: carga ? baseDe(carga) : null, pausa: !!borradorAjeno }
  const flush = useCallback(() => {
    const v = vivo.current
    if (cerrado.current) return
    if (imp.current) { if (v.huella !== null) imp.current.onCambio({ doc: v.doc, propia: aClaves(v.doc), revisadas: v.revisadas }); return }
    if (v.pausa || !v.sucio) return
    guardarBorrador(almacenLocal(), uid.current, { v: 1, songId, doc: v.doc, tono: v.tono, propia: null, en: Date.now(), base: v.huella })
  }, [songId])
  flushRef.current = flush
  useEffect(() => {
    if (estado !== 'listo' || borradorAjeno || cerrado.current) return
    if (imp.current) { const t = setTimeout(flush, RETRASO_BORRADOR_MS); return () => clearTimeout(t) }
    if (!sucio) { borrarBorrador(almacenLocal(), uid.current, songId); return }
    const t = setTimeout(flush, RETRASO_BORRADOR_MS); return () => clearTimeout(t)
  }, [doc, tono, revisadas, sucio, estado, borradorAjeno, flush, songId])
  useEffect(() => {
    const oculta = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', oculta); window.addEventListener('pagehide', flush)
    return () => { document.removeEventListener('visibilitychange', oculta); window.removeEventListener('pagehide', flush); flush() }      // y al desmontarse sin haber guardado ni descartado
  }, [flush])
  const descartarBorrador = () => { borrarBorrador(almacenLocal(), uid.current, songId); setRecuperado(false); if (inicial) { setHist(nuevoHistorial(inicial.doc)); setTono(inicial.tono) } }
  const usarBorrador = () => { const b = borradorAjeno; if (!b) return; setHist(registrar(nuevoHistorial(documentoAlCambiarTono(inicial?.doc ?? docVacio(), inicial?.tono ?? '', b.tono)), b.doc)); setTono(b.tono); setBorradorAjeno(null); setRecuperado(true) }
  const usarGuardado = () => { borrarBorrador(almacenLocal(), uid.current, songId); setBorradorAjeno(null) }
  useEffect(() => {
    if (!sucio || imp.current) return      // una importación ya está guardada en el teléfono
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f)
  }, [sucio])

  // «Cargar desde las secciones guardadas»: reemplaza el documento por el texto (y los acordes, si todo se pudo leer) de lo guardado en las secciones. Entra al historial: Deshacer vuelve a lo que había.
  const cargarGuardadas = () => {
    const g = carga?.guardadas
    if (!g) return
    const d = g.secciones ? desdeSecciones(g.letra, g.secciones) : null
    const entero = conPartes(d ?? docVacio(g.letra), g.ids ?? []); setHist(h => registrar(h, g.ids?.length === carga?.actual?.secciones.length ? conGuardado(entero, carga?.estructuraGuardada) : entero)); setGuardadasCargadas(true); setQuitados(null); setError(null); setModo('acordes')
  }
  const avisarQuitados = (q: { acordes: number; interludios: number }) =>
    setQuitados([q.acordes ? T.quitados(q.acordes) : '', q.interludios ? T.quitadosInterludios(q.interludios) : ''].filter(Boolean).join(' · ') || null)

  // El nombre de una parte, desde la barra del modo Letra: en la línea abierta (con numeración automática) o al final. El teclado no se cierra: los botones no le quitan el foco al campo.
  const insertarSeccion = (tipo: TipoSeccion) => {
    const a = letra.abierta
    if (!a || (a.virtual && encabezadoSolo(estructura(doc.texto), lugares[lugar]))) { elegirParte(tipo); return }      // sin una línea abierta, la parte nueva va justo después de la activa
    setQuitados(null); const caret = letra.parte(tipo); setError(caret !== null ? null : TEXTOS_NUEVA.limiteSecciones)
    if (tipo === 'interludio' || tipo === 'instrumental') partePuesta.current = caret }      // sin cursor que lo diga: la parte recién puesta es la activa, y la siguiente va detrás de ella

  const alDeshacer = () => { setHist(deshacer); setQuitados(null) }, alRehacer = () => { setHist(rehacer); setQuitados(null) }

  const pedirTono = (a: string) => {
    if (a === tono) return
    if (doc.anclas.length || doc.interludios.length) setDialogo({ tipo: 'tono', a }); else { setTono(a); setError(null) }
  }
  // El aviso rojo vive en una franja fija bajo la barra (no dentro del cuerpo que se desplaza): al aparecer recibe el foco, que lo trae a la vista y lo anuncia. Sin tono, el foco se queda en el selector.
  useEffect(() => { if (error && error !== T.faltaTono) errorRef.current?.focus() }, [error])
  const salirDe = nueva ? nueva.onDatos : onCerrar       // en una canción nueva, «‹ Datos» vuelve a la ventana de datos
  const salir = () => { cerrado.current = true; borrarBorrador(almacenLocal(), uid.current, songId); salirDe() }      // salir = descartar lo escrito (si había cambios, antes se pidió confirmar): el borrador se va con ello
  const volverADatos = () => { flush(); cerrado.current = true; salirDe() }      // en una importación no se pierde nada: lo revisado queda en el teléfono
  const cancelar = () => (sucio ? setDialogo({ tipo: 'salir' }) : salir())
  const vacioNueva = !!nueva && !doc.texto.trim()      // canción nueva sin nada escrito: tarjeta «Empieza por una parte»
  // ── las partes ── La tira es el orden que ve el músico: un círculo por lugar; una parte que se repite lleva borde punteado desde su segundo lugar.
  const lugares = useMemo(() => lugaresDe(doc), [doc]), nombres = useMemo(() => nombresDe(doc), [doc]), vecesDe = (k: number) => lugares.filter(x => x === k).length
  const nombreVisto = (k: number | undefined) => (k !== undefined && nombres[k] ? etiquetaDeParte(nombres[k]) : TP.sinNombre)
  const activo = Math.min(lugar, Math.max(0, lugares.length - 1))
  const partesTira: ParteTira[] = useMemo(() => lugares.map((k, i) => { const x = parteDe('', nombres[k]), n = nombreVisto(k); return { abrev: x.abrev || '·', clave: x.clave, nombre: n, repeat: 1, repetida: lugares.indexOf(k) < i, etiqueta: TEXTOS_NUEVA.lugarEnEstructura(n, i + 1, lugares.length) } }), [lugares, nombres])      // eslint-disable-line react-hooks/exhaustive-deps
  const reusables: ParteReusable[] = useMemo(() => nombres.map((n, k) => { const x = parteDe('', n); return { clave: claveDeParte(nombres, k), abrev: x.abrev || '·', color: x.clave, etiqueta: nombreVisto(k) } }), [nombres])      // eslint-disable-line react-hooks/exhaustive-deps
  const cuerpoEl = () => raizRef.current?.querySelector<HTMLElement>('[class*="_cuerpo__"]') ?? null
  /** Una acción sobre las partes: un solo paso de Deshacer; el lugar donde quedó pasa a ser el activo y se lleva a la vista. */
  const aplicar = (m: Movida | null, aviso: string | null = null) => {
    if (!m) return false
    letra.cerrar(); setHist(h => registrar(h, m.doc)); setQuitados(aviso); setError(null); setLugar(m.lugar); tocado.current = m.lugar; irTras.current = m.lugar
    return true
  }
  const irALugar = (i: number) => {
    setLugar(i); tocado.current = i
    const reducido = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    letra.cerrar(); if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur()      // la parte tocada manda: el cursor de otra línea no la devuelve
    cuerpoEl()?.querySelector(`[data-lugar="${i}"]`)?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' })
  }
  useLayoutEffect(() => {
    const p = partePuesta.current, i = p !== null ? lugares.indexOf(parteDeCaret(doc.texto, p)) : irTras.current
    irTras.current = null; partePuesta.current = null; if (i !== null && i >= 0) irALugar(i)
  }, [doc])      // eslint-disable-line react-hooks/exhaustive-deps
  // «Agregar»: una parte nueva o una que ya existe, justo después de la activa.
  const reusarParte = (clave: string) => { setAgregando(false); if (!aplicar(repetir(doc, lugares.length ? activo : -1, nombres.findIndex((_, k) => claveDeParte(nombres, k) === clave)))) setError(TEXTOS_NUEVA.limiteEstructura) }
  const elegirParte = (tipo: TipoSeccion) => {
    const m = agregar(doc, tipo, lugares.length ? activo : -1)
    setAgregando(false)
    if (!m) { setError(TEXTOS_NUEVA.limiteSecciones); return }
    aplicar(m); setModo('texto'); if (tipo !== 'interludio' && tipo !== 'instrumental') irTras.current = null; letra.empezar(m.doc, m.caret, tipo)
  }
  const pedirQuitar = (i: number) => {
    const k = lugares[i], n = vecesDe(k); setMenu(null)
    if (partesTira[i].repetida) aplicar(quitarLugar(doc, i), TP.repeticionQuitada(nombreVisto(k)))
    else setDialogo(n > 1 ? { tipo: 'repetida', lugar: i, k, n } : { tipo: 'eliminar', k, nombre: nombreVisto(k) })
  }
  const confirmarQuitar = (k: number) => { const n = nombreVisto(k), m = quitarParte(doc, k); setDialogo(null); if (m) aplicar(m, T.seccionBorrada(n, m.quitados.acordes, m.quitados.interludios)) }
  const confirmarNombre = (k: number, d: Documento | null) => { setNombrando(null); if (d && d !== doc) aplicar({ doc: d, lugar: activo }) }
  // El lugar activo sigue a la línea donde está el cursor o a lo que se está viendo. Tocar un círculo manda hasta que la persona se desplaza por su cuenta: las últimas partes no pueden subir hasta arriba.
  const vacio = !doc.texto.trim()
  useEffect(() => {
    if (estado !== 'listo' || vacio) return
    const c = cuerpoEl(); if (!c) return
    let raf = 0
    const calcular = () => {
      raf = 0
      const secs = Array.from(c.querySelectorAll<HTMLElement>('[data-lugar]')).sort((a, b) => Number(a.dataset.lugar) - Number(b.dataset.lugar)), foco = document.activeElement
      const conCursor = foco instanceof HTMLTextAreaElement ? secs.findIndex(x => x.contains(foco)) : -1
      if (conCursor >= 0) { setLugar(conCursor); return }
      if (tocado.current !== null) { setLugar(tocado.current); return }
      const caja = c.getBoundingClientRect(), barra = c.querySelector('[data-barra]')?.getBoundingClientRect().top ?? caja.bottom, recorrido = c.scrollHeight - c.clientHeight
      const tops = secs.map(x => x.getBoundingClientRect().top), linea = lineaActiva({ tops, arriba: caja.top + 24, abajo: Math.min(caja.bottom, barra), pos: c.scrollTop, recorrido }); let a = 0
      tops.forEach((t, i) => { if (t <= linea) a = i }); setLugar(a)
    }
    const pedirCalculo = () => { if (!raf) raf = requestAnimationFrame(calcular) }, suelta = () => { tocado.current = null }, alMover = () => { tocado.mover(); pedirCalculo() }
    pedirCalculo()
    c.addEventListener('scroll', alMover, { passive: true }); c.addEventListener('focusin', pedirCalculo); c.addEventListener('touchmove', suelta, { passive: true }); c.addEventListener('wheel', suelta, { passive: true })
    return () => { tocado.fin(); c.removeEventListener('scroll', alMover); c.removeEventListener('focusin', pedirCalculo); c.removeEventListener('touchmove', suelta); c.removeEventListener('wheel', suelta); if (raf) cancelAnimationFrame(raf) }
  }, [estado, modo, vacio])

  // Al revisar una importación: la línea del PDF que va con cada línea, y las partes ya aprobadas («Está bien» quita todas las dudas de la parte en un solo paso; se puede deshacer).
  const pdf = useMemo(() => {
    if (!importado) return undefined
    const e = estructura(doc.texto), indices = e.secciones.reduce<number[]>((a, x) => a.concat(x.lineas), []), o = alinearOriginales(importado.inicial.originales, indices.map(i => e.lineas[i].txt)), linea: (typeof o)[number][] = []
    indices.forEach((i, n) => { linea[i] = o[n] })
    const ns = e.secciones.map(x => x.nombre), claves = ns.map((_, i) => claveDeParte(ns, i))
    return { linea, aprobadas: claves.map(c => revisadas.indexOf(c) >= 0), onAprobar: (k: number) => {
      const ls = e.secciones[k].lineas.map(i => e.lineas[i]), dentro = (at: number) => ls.some(l => at >= l.ini && at <= l.fin)
      if (doc.anclas.some(a => a.rev && dentro(a.at))) setHist(h => registrar(h, { ...doc, anclas: doc.anclas.map(a => (a.rev && dentro(a.at) ? { at: a.at, acorde: a.acorde } : a)) }))
      setRevisadas(v => (v.indexOf(claves[k]) >= 0 ? v : [...v, claves[k]]))
    } }
  }, [importado?.inicial.originales, doc, revisadas])      // eslint-disable-line react-hooks/exhaustive-deps

  // Las secciones con su identidad y las que la persona quitó: es lo que viaja y lo que cuenta el resumen.
  const limpio = () => sinVacias(doc)      // un título que quedó sin nada debajo no se guarda
  const partes = (d = limpio()) => (carga?.actual ? conIdentidad(d, aSecciones(d), carga.actual.secciones, carga.secciones) : { secciones: aSecciones(d) })
  /** El orden que verá el músico, en corto, si cambió desde que se abrió. */
  const ordenNuevo = (): string | null => { const v = (d: Documento) => { const n = nombresDe(d); return lugaresDe(d).map(k => parteDe('', n[k]).abrev || '·').join(' · ') }, a = v(limpio()); return inicial && (a !== v(inicial.doc) || (carga?.arregloPropio && carga.secciones && !inicial.doc.partes?.length)) ? a : null }      // si la letra no corresponde a las partes guardadas, lo que se ve ya es un orden nuevo
  // Con letra o secciones ya guardadas se muestra, antes de escribir nada, qué va a cambiar; se confirma una vez por apertura del editor.
  const pedirGuardar = () => {
    if (!carga || guardando) return
    if (importado?.reemplaza) { const d = limpio(), partesNuevas = partesDeDocumento(d.texto).length; setDialogo({ tipo: 'reemplazar', partes: partesNuevas, lineas: d.texto.split('\n').filter(l => l.trim()).length - partesNuevas }); return }      // siempre se confirma, también al reintentar
    if (importado) { preguntar(); return }
    if (!sucio && carga.origen !== 'pendiente') { cerrado.current = true; onCerrar(); return }      // nada cambió: se cierra sin enviar nada. Un guardado anterior a medias ('pendiente') sí se envía: es lo que lo termina
    if (!tono) { setError(T.faltaTono); selectRef.current?.focus(); return }
    // El orden ya se ve entero en la pantalla: el resumen no lo trata como algo escondido que pueda romperse (`arreglo: []`), solo lo dice.
    const r = carga.actual ? resumenDeCambios({ ...carga.actual, arreglo: [], letra: carga.letra }, { letra: limpio().texto, secciones: partes().secciones }) : null
    if (r && r.hayContenido && !confirmado) { setDialogo({ tipo: 'guardar', resumen: r }); return }
    preguntar()
  }
  // Lo último antes de guardar: en un borrador, cómo sale (con el aviso de lo que falta revisar); en una publicada, solo ese aviso, si falta algo.
  const preguntar = (avisado = false) => {
    const n = porRevisar(doc)
    if (borrador) setDialogo({ tipo: 'salida', n }); else if (n && !avisado) setDialogo({ tipo: 'revisar', n }); else void guardar()
  }
  const enCurso = useRef(false)      // dos toques en el mismo instante: `guardando` todavía no cambió; esto sí
  const guardar = async (publicar = true) => {
    if (!carga || guardando || enCurso.current) return
    if (!tono) { setError(T.faltaTono); selectRef.current?.focus(); return }
    enCurso.current = true; setGuardando(true); setError(null); setConflicto(false)
    if (importado) { const e = await importado.onGuardar({ doc: limpio(), propia: aClaves(limpio()), revisadas }, publicar); if (e) { setError(e); setGuardando(false); enCurso.current = false } else cerrado.current = true; return }
    const d = limpio()
    try {
      const r = await fetch('/api/admin/canciones/acordes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ songId, tono, letra: d.texto, ...partes(d), base: carga.huella, ...(borrador && !publicar ? { conservarBorrador: true } : {}), ...(carga.ordenHuella ? { estructura: aEntradasDeLugares(d), baseOrden: carga.ordenHuella } : {}) }) })
      const j = await r.json().catch(() => null)
      if (r.ok) { cerrado.current = true; borrarBorrador(almacenLocal(), uid.current, songId); onGuardado(); return }
      const m = mensajeDeGuardado(r.status, j)
      if (m.conflicto) setConflicto(true)
      setError(m.texto)
    } catch { setError(mensajeDeGuardado(0, null).texto) }
    setGuardando(false); enCurso.current = false
  }

  const deParte = { onParte: (i: number) => { setLugar(i); tocado.current = i; setMenu(i) }, onIr: irALugar, onMostrar: (k: number) => { aplicar(mostrarParte(doc, k)) } }
  return (
    <div ref={raizRef} className={ui.raiz} data-sin-toque="" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className={ui.cab}>
        <button type="button" className={ui.texto} onClick={importado ? volverADatos : cancelar}>‹ {nueva ? TEXTOS_NUEVA.datos : T.cancelar}</button>
        {nueva ? (
          <div className={ui.titulos}><h2>{titulo}</h2><button type="button" className={ui.subtitulo} onClick={importado ? volverADatos : cancelar}>{subtituloEditor(estado === 'listo' ? tono : (nueva.tono ?? ''), nueva.bpm)}</button></div>
        ) : <h2>{titulo}</h2>}
        <button type="button" className={`${ui.texto} ${ui.guardar}`} onClick={pedirGuardar} disabled={estado !== 'listo' || guardando || vacioNueva}>{guardando ? T.guardando : T.guardar}</button>
      </div>
      {estado === 'listo' && (aviso || error || quitados || recuperado || borradorAjeno || (carga?.guardadas && !guardadasCargadas)) && (
        <div className={ui.franja}>
          {aviso && <p className={ui.aviso} role="status">{aviso}</p>}
          {quitados && <p className={ui.aviso} role="status">{quitados}{puedeDeshacer(hist) && <> <button type="button" className={ui.texto} onClick={alDeshacer}>{T.deshacer}</button></>}</p>}
          {recuperado && <p className={ui.aviso} role="status">{T.borradorRecuperado} <button type="button" className={ui.texto} onClick={descartarBorrador}>{T.borradorDescartar}</button></p>}
          {borradorAjeno && <p className={ui.aviso} role="status">{T.borradorAjeno} <button type="button" className={ui.texto} onClick={usarBorrador}>{T.borradorUsar}</button> <button type="button" className={ui.texto} onClick={usarGuardado}>{T.borradorUsarGuardado}</button></p>}
          {carga?.guardadas && !guardadasCargadas && (
            <p className={ui.aviso} role="status">{T.avisoGuardadas(carga.guardadas.nSecciones, !!carga.guardadas.secciones)} <button type="button" className={ui.texto} onClick={cargarGuardadas}>{T.cargarGuardadas}</button></p>
          )}
          {error && (
            <div ref={errorRef} className={ui.error} role="alert" tabIndex={-1}>{error}{conflicto && <> <button type="button" className={ui.texto} onClick={() => void cargar()}>{T.reintentar}</button></>}</div>
          )}
        </div>
      )}
      {estado !== 'listo' && <div className={`${ui.tiraEditor} ${ui.tiraEspera}`} data-esqueleto="editor" aria-hidden="true"><span className={ui.estructuraCab} /><span className={ui.filaEspera}><span className={ui.circuloEspera} /></span></div>}      {/* el sitio de la cabecera y la tira mientras llega la canción: el cuerpo no baja cuando aparecen */}
      {estado === 'listo' && (
        <div className={`${coloresUi.colores} ${ui.tiraEditor}`}>
          <div className={ui.estructuraCab}>{partesTira.length > 0 && <><span className={ui.estructuraTitulo}>{TEXTOS_NUEVA.estructuraTitulo(partesTira.length)}</span>{partesTira.some(p => p.repetida) && <span>{TEXTOS_NUEVA.estructuraBorde}</span>}</>}</div>
          <TiraPartes partes={partesTira} activa={activo} onIr={irALugar} onMenu={i => { setLugar(i); tocado.current = i; setMenu(i) }} agregar={{ etiqueta: TEXTOS_NUEVA.agregarParteBoton, onClick: () => setAgregando(true) }} />
        </div>
      )}
      {!vacioNueva && estado === 'listo' && (
        <div className={ui.herr}>
          <button type="button" className={ui.icono} aria-label={T.deshacer} disabled={!puedeDeshacer(hist)} onClick={alDeshacer}><Undo2 size={20} aria-hidden="true" /></button>
          <button type="button" className={ui.icono} aria-label={T.rehacer} disabled={!puedeRehacer(hist)} onClick={alRehacer}><Redo2 size={20} aria-hidden="true" /></button>
          <span className={le.sitio} role="status">{nRevisar > 0 && tono && <button type="button" className={le.pildora} aria-label={T.porRevisarNombre(nRevisar)} onClick={irADudoso}>{T.porRevisarCorto(nRevisar)}</button>}</span>
          <button type="button" className={ui.modoTexto} aria-pressed={modo === 'texto'} onClick={() => cambiarModo(modo === 'texto' ? 'acordes' : 'texto')}>{modo === 'texto' ? T.volverAcordes : T.modoTexto}</button>
          <span className={ui.salto} aria-hidden="true" />
          {!importado && <label className={`${ui.tono} ${!tono ? ui.sinTono : ''}`}>{T.tono}
            <select ref={selectRef} value={tono} onChange={e => pedirTono(e.target.value)} aria-label={T.tono}>
              <option value="">{T.sinTono}</option>
              <OpcionesTono tonos={[tono, inicial?.tono]} />
            </select>
          </label>}
          <div className={ui.notacion} role="group" aria-label={T.notacion}>
            <button type="button" aria-pressed={notacion === 'american'} onClick={() => setNotacion('american')}>{T.notacionLetras}</button>
            <button type="button" aria-pressed={notacion === 'number'} onClick={() => setNotacion('number')}>{T.notacionGrados}</button>
          </div>
        </div>
      )}
      <div className={ui.cuerpo} data-cuerpo="">
        {estado === 'cargando' && <p className={ui.estado} role="status">…</p>}
        {estado === 'error' && (
          <div role="alert" className={ui.estado}><p>{T.errorCarga}</p><button type="button" className={ui.texto} onClick={() => void cargar()}>{T.reintentar}</button></div>
        )}
        {estado === 'listo' && (
          <>
            {vacioNueva ? <TarjetaEmpieza doc={doc} onElegir={elegirParte} /> : <>
            {modo === 'texto' && (
              <ModoLetra doc={doc} letra={letra} tono={tono} notacion={notacion} resaltada={resaltada} {...deParte} onDeshacer={alDeshacer} onRehacer={alRehacer} />
            )}
            {modo === 'acordes' && (tono
              ? <ModoAcordes doc={doc} tono={tono} notacion={notacion} {...deParte} pedido={pedido} onSel={alElegir} rastro={rastro} pdf={pdf} onCambio={(d, aviso) => { setHist(h => registrar(h, d)); setQuitados(aviso ?? null); setError(null) }} />
              : <p className={ui.error} role="status">{T.faltaTono}</p>)}
            </>}
          </>
        )}
      </div>
      {!vacioNueva && estado === 'listo' && modo === 'texto' && (
        <div className={ui.barraTexto}>
          <div className={ui.encabezados} role="group" aria-label={letra.abierta ? T.accionesLinea : T.agregarSeccion}>
            {letra.abierta && <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => letra.quitar(letra.abierta!.linea)}>{T.quitarLinea}</button>}
            {letra.abierta && letra.puedeUnir(letra.abierta.linea) && <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => letra.unir(letra.abierta!.linea)}>{T.juntarLinea}</button>}
            {TIPOS_MOVIL.map(tp => <button key={tp} type="button" onMouseDown={e => e.preventDefault()} onClick={() => insertarSeccion(tp)}>{T.secciones[tp]}</button>)}
          </div>
          <div className={ui.pieTexto}>
            <button type="button" className={ui.volver} onMouseDown={e => e.preventDefault()} onClick={() => cambiarModo('acordes')}>{T.volverAcordes}</button>
            <span>{T.ayudaTexto}</span>
          </div>
        </div>
      )}
      {menu !== null && partesTira[menu] && <MenuParte parte={partesTira[menu]} lugar={menu + 1} total={lugares.length} veces={vecesDe(lugares[menu])} puedeAgregar={lugares.length < MAX_PASOS} puedeSubir={!!mover(doc, menu, -1)} puedeBajar={!!mover(doc, menu, 1)}
        onNombre={() => { setNombrando(lugares[menu]); setMenu(null) }} onMover={d => { const m = mover(doc, menu, d); if (aplicar(m)) setMenu(m!.lugar) }}
        onRepetir={() => { setMenu(null); aplicar(repetir(doc, menu)) }} onDuplicar={() => { const m = duplicar(doc, menu); setMenu(null); if (!aplicar(m, m && TP.duplicada(m.nombre ? etiquetaDeParte(m.nombre) : TP.sinNombre))) setError(TEXTOS_NUEVA.limiteSecciones) }} onQuitar={() => pedirQuitar(menu)} onCerrar={() => setMenu(null)} />}
      {nombrando !== null && <HojaNombreParte doc={doc} parte={nombrando} veces={vecesDe(nombrando)} onListo={n => confirmarNombre(nombrando, nombrar(doc, nombrando, n))} onRenumerar={nombres.filter(n => tipoDeNombre(n) === 'verso').length > 1 && tipoDeNombre(nombres[nombrando] ?? '') === 'verso' ? () => confirmarNombre(nombrando, renumerarVersos(doc)) : undefined} onCerrar={() => setNombrando(null)} />}
      {agregando && <HojaAgregarParte doc={doc} reusables={reusables} tras={lugares.length ? nombreVisto(lugares[activo]) : null} onReusar={reusarParte} onElegir={elegirParte} onCerrar={() => setAgregando(false)} />}
      {dialogo && (
        <div className={ui.velo} role="presentation">
          <div className={ui.dialogo} role="alertdialog" aria-modal="true" aria-labelledby="ed-dlg-t">
            {dialogo.tipo === 'guardar' ? (
              <>
                <h3 id="ed-dlg-t">{T.resumenTitulo}</h3>
                <ul>
                  <li>{dialogo.resumen.letraCambia ? T.resumenLetra(dialogo.resumen.lineas[0], dialogo.resumen.lineas[1]) : T.resumenLetraIgual}</li>
                  <li>{T.resumenSecciones(dialogo.resumen.secciones[0], dialogo.resumen.secciones[1])}</li>
                  {dialogo.resumen.seDesactivan.length > 0 && <li>{T.resumenDesactiva(dialogo.resumen.seDesactivan)}</li>}
                  {porRevisar(doc) > 0 && <li>{T.revisarTitulo(porRevisar(doc))}. {T.revisarCuerpo}</li>}
                  {ordenNuevo() && <li>{TP.ordenResumen(ordenNuevo()!)}</li>}
                </ul>
                <p>{T.resumenRespaldo}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{T.seguirEditando}</button>
                  <button type="button" className={ui.principal} onClick={() => { setDialogo(null); setConfirmado(true); preguntar(true) }}>{T.resumenGuardar}</button>
                </div>
              </>
            ) : dialogo.tipo === 'reemplazar' ? (
              <>
                <h3 id="ed-dlg-t">{TR.confirmarTitulo}</h3>
                <ul>
                  <li>{TR.confirmarSale(importado!.reemplaza!.partes, importado!.reemplaza!.lineas)}</li>
                  <li>{TR.confirmarEntra(dialogo.partes, dialogo.lineas)}</li>
                  {porRevisar(doc) > 0 && <li>{T.revisarTitulo(porRevisar(doc))}. {T.revisarCuerpo}</li>}
                  <li>{TR.confirmarDatos(importado!.reemplaza!.campos)}</li>
                </ul>
                <p>{TR.respaldo}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{TR.seguir}</button>
                  <button type="button" className={ui.principal} onClick={() => { setDialogo(null); preguntar(true) }}>{TR.confirmar}</button>
                </div>
              </>
            ) : dialogo.tipo === 'revisar' ? (
              <>
                <h3 id="ed-dlg-t">{T.revisarTitulo(dialogo.n)}</h3>
                <p>{T.revisarCuerpo}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => { setDialogo(null); irADudoso() }}>{T.revisarAhora}</button>
                  <button type="button" className={ui.principal} onClick={() => { setDialogo(null); void guardar() }}>{T.guardarAsi}</button>
                </div>
              </>
            ) : dialogo.tipo === 'salida' ? (
              <>
                <h3 id="ed-dlg-t">{T.publicarTitulo}</h3>
                <p>{T.publicarCuerpo}</p>
                {dialogo.n > 0 && <p><b>{T.revisarTitulo(dialogo.n)}.</b> {T.revisarCuerpo}</p>}
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{T.seguirEditando}</button>
                  {dialogo.n > 0 && <button type="button" onClick={() => { setDialogo(null); irADudoso() }}>{T.revisarAhora}</button>}
                  <button type="button" onClick={() => { setDialogo(null); void guardar(false) }}>{T.guardarBorrador}</button>
                  <button type="button" className={ui.principal} onClick={() => { setDialogo(null); void guardar(true) }}>{T.publicar}</button>
                </div>
              </>
            ) : dialogo.tipo === 'eliminar' ? (
              <>
                <h3 id="ed-dlg-t">{TEXTOS_NUEVA.eliminarTitulo(dialogo.nombre)}</h3>
                <p>{TEXTOS_NUEVA.eliminarCuerpo(1)} {TEXTOS_NUEVA.eliminarDeshacer}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{TEXTOS_NUEVA.eliminarCancelar}</button>
                  <button type="button" className={`${ui.principal} ${ui.eliminar}`} onClick={() => confirmarQuitar(dialogo.k)}>{TEXTOS_NUEVA.eliminarBoton}</button>
                </div>
              </>
            ) : dialogo.tipo === 'repetida' ? (
              <>
                <h3 id="ed-dlg-t">{TP.repetidaTitulo(nombreVisto(dialogo.k))}</h3>
                <p>{TP.repetidaCuerpo(dialogo.n - 1)} {TEXTOS_NUEVA.eliminarDeshacer}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => { const { lugar: i, k } = dialogo; setDialogo(null); aplicar(quitarLugar(doc, i), TP.repeticionQuitada(nombreVisto(k))) }}>{TP.soloEste}</button>
                  <button type="button" className={`${ui.principal} ${ui.eliminar}`} onClick={() => confirmarQuitar(dialogo.k)}>{TP.todas(dialogo.n)}</button>
                  <button type="button" onClick={() => setDialogo(null)}>{TP.cancelar}</button>
                </div>
              </>
            ) : dialogo.tipo === 'salir' ? (
              <>
                <h3 id="ed-dlg-t">{T.descartar}</h3>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{T.seguirEditando}</button>
                  <button type="button" className={ui.principal} onClick={salir}>{T.descartarSi}</button>
                </div>
              </>
            ) : (
              <>
                <h3 id="ed-dlg-t">{T.cambiarTonoTitulo}</h3>
                <p>{cambiaDeModo(tono, dialogo.a) ? cambioDeModo(tono, dialogo.a) : T.cambiarTonoCuerpo(tono, dialogo.a)}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{T.cancelar}</button>
                  <button type="button" className={ui.principal} onClick={() => { setHist(h => historialAlCambiarTono(h, tono, dialogo.a)); setTono(dialogo.a); setDialogo(null); setError(null) }}>{cambiaDeModo(tono, dialogo.a) ? T.cambiarModoSi : T.cambiarTonoSi}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
