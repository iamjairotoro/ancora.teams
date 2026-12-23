'use client'
// Editor de acordes en teléfono (etapa C2): pantalla completa con los modos Letra y Acordes. Todo vive en memoria: NADA se guarda hasta pulsar Guardar (una sola petición a /api/admin/canciones/acordes).
// El documento, su historial (Deshacer/Rehacer) y la regla de posición de los acordes están en lib/editorAcordes.ts; aquí solo la pantalla.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import { agregarParte, aSecciones, conPartes, nombreDeTipo, deshacer, desdeSecciones, docVacio, nuevoHistorial, puedeDeshacer, puedeRehacer, registrar, rehacer, TIPOS_SECCION, type Documento, type Historial, type TipoSeccion } from '@/lib/editorAcordes'
import { elegirLugar, type Rastro, type Sel } from '@/lib/editorAcordesMovil'
import { porRevisar, registrarLinea, siguientePorRevisar } from '@/lib/editorLetraMovil'
import { TONOS } from '@/lib/tonos'
import { conIdentidad } from '@/lib/identidadPartes'
import { resumenDeCambios, type ActualGuardado, type Afectada, type Resumen } from '@/lib/resumenGuardado'
import { TEXTOS_EDITOR as T, mensajeDeGuardado } from '@/lib/textos/editorAcordes'
import { TEXTOS_NUEVA, subtituloEditor } from '@/lib/nuevaCancion'
import { parteDe } from '@/lib/partesCancion'
import { estructura, parteAlcanzada, partesDeDocumento } from '@/lib/editorAcordes'
import { etiquetaDeParte, HojaAgregarParte, HojaRenombrarParte, TarjetaEmpieza, type ParteReusable } from './nueva/SelectorParte'
import MenuParte from './nueva/MenuParte'
import { agregarReferencia, clavesDeLasPartes, desdeEntradas, esPorDefecto, estructuraParaGuardar, estructuraPorDefecto, eliminarSeccion, MAX_PASOS, moverReferencia, normalizar, parteDeReferencia, pasoActivo, puedeQuitar, quitarReferencia, renombrarSeccion, repetidas, repetirAqui, type Estructura } from '@/lib/estructuraCancion'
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

type Cargado = { arregloPropio?: boolean; estructuraGuardada?: { indice: number; repeat: number }[] | null; tono: string; letra: string; origen: 'formato2' | 'pendiente' | 'formato1' | 'ninguno'; secciones: any[][] | null; sinConvertir: number; huella: string; guardadas?: { ids?: string[]; letra: string; secciones: any[][] | null; nSecciones: number; sinConvertir: number } | null; actual?: ActualGuardado }
// `nueva` (opcional): el editor de una canción NUEVA (paso B de «Nueva canción»): cabecera «‹ Datos» con «Tono · bpm · Editar datos», tarjeta «Empieza por una parte» mientras no hay texto y hoja «Agregar parte». Sin ella, el editor es el de siempre.
type Props = { songId: string; titulo: string; onCerrar: () => void; onGuardado: () => void; nueva?: { bpm: number | null; tono?: string | null; onDatos: () => void }
  /** La canción todavía es un borrador (o aún no existe): al guardar se elige «Publicar» o «Guardar borrador». */
  borrador?: boolean
  /** Revisar una importación (PDF): el editor no lee ni escribe en el servidor; recibe lo leído, avisa cada cambio y guarda con `onGuardar` (null = guardada; si no, el mensaje de error). El tono se cambia en «Datos». */
  importado?: { inicial: Revision; onCambio: (c: Contenido) => void; onGuardar: (c: Contenido, publicar: boolean) => Promise<string | null> } }
type Contenido = Pick<Revision, 'doc' | 'propia' | 'revisadas'>

const firma = (a: Afectada[]) => a.map(x => `${x.codigo}:${x.motivo}`).join('|')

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
  const [dialogo, setDialogo] = useState<null | { tipo: 'salir' } | { tipo: 'eliminar'; k: number; nombre: string; n: number } | { tipo: 'tono'; a: string } | { tipo: 'guardar'; resumen: Resumen } | { tipo: 'revisar'; n: number; conArreglo: boolean } | { tipo: 'salida'; n: number; conArreglo: boolean }>(null)
  const [arregloOk, setArregloOk] = useState<string | null>(null)          // las secciones del arreglo cuyo cambio ya se confirmó (su firma)
  const [quitados, setQuitados] = useState<string | null>(null)
  const [guardadasCargadas, setGuardadasCargadas] = useState(false)
  const [renombrando, setRenombrando] = useState<number | null>(null)   // la hoja «Renombrar parte» (solo canción nueva): el índice de la PARTE en el texto
  const [agregando, setAgregando] = useState(false)           // la hoja «Agregar a la estructura» (solo canción nueva)
  const [menuPaso, setMenuPaso] = useState<number | null>(null)   // el menú del círculo (solo canción nueva): el lugar (paso) de la estructura
  const [propia, setPropia] = useState<Estructura | null>(null)    // la estructura propia (solo canción nueva): null = la de por defecto (cada parte una vez, en el orden del texto); vive aquí hasta Guardar
  const [pasoSel, setPasoSel] = useState(0)                         // el último círculo de la tira que se tocó (una parte repetida tiene varios círculos)
  const [activaSec, setActivaSec] = useState(0)                // la parte activa de la tira (solo canción nueva): donde está el cursor o lo último que se tocó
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
  // Los cambios de texto que también cambian la estructura (eliminar o renombrar una sección): Deshacer y Rehacer del texto restauran también la estructura de ese momento.
  const cambiosEst = useRef<{ antes: Documento; despues: Documento; propiaAntes: Estructura | null; propiaDespues: Estructura | null }[]>([])
  const docPrevio = useRef(doc)
  useLayoutEffect(() => {
    const previo = docPrevio.current; docPrevio.current = doc
    if (previo === doc) return
    for (const c of cambiosEst.current) {
      if (previo === c.despues && doc === c.antes) { setPropia(c.propiaAntes); return }
      if (previo === c.antes && doc === c.despues) { setPropia(c.propiaDespues); return }
    }
  }, [doc])
  useTecladoPantalla(raizRef)      // con el teclado abierto, la pantalla entera ocupa justo la zona visible (también si Safari desplazó la vista): la fila de encabezados y «Acordes» quedan pegadas sobre el teclado

  // Revisar una importación: lo leído del PDF ya viene hecho, sin pedir nada al servidor.
  const imp = useRef(importado); imp.current = importado
  const [revisadas, setRevisadas] = useState<string[]>(importado?.inicial.revisadas ?? [])
  const cargar = useCallback(async () => {
    const i = imp.current?.inicial
    if (i) { setCarga({ tono: i.tono, letra: '', origen: 'ninguno', secciones: null, sinConvertir: 0, huella: '' }); setHist(nuevoHistorial(i.doc)); setTono(i.tono); setPropia(i.propia); setInicial({ doc: i.doc, tono: i.tono }); setEstado('listo'); return }
    flushRef.current?.()      // lo escrito hasta ahora queda en el borrador ANTES de releer del servidor (p. ej. «Reintentar» tras un conflicto): si la canción cambió, la persona elige y no pierde nada
    setEstado('cargando'); setError(null); setConflicto(false); setRecuperado(false); setBorradorAjeno(null)
    try {
      const r = await fetch(`/api/admin/canciones/acordes?id=${encodeURIComponent(songId)}`, { cache: 'no-store' })
      const j = r.ok ? await r.json() : null
      if (!j?.cancion) { setEstado('error'); return }
      const c = j.cancion as Cargado
      const d = c.secciones ? desdeSecciones(c.letra, c.secciones) : null
      const doc0 = d ? conPartes(d, (c.actual?.secciones ?? []).map(s => s.id)) : { ...docVacio(c.letra), partes: [] }      // cada parte con la identidad de su fila; si la letra no corresponde a lo guardado, ninguna
      setCarga(c); setHist(nuevoHistorial(doc0)); setTono(c.tono); setInicial({ doc: doc0, tono: c.tono }); setModo(c.letra.trim() ? 'acordes' : 'texto'); setQuitados(null); setGuardadasCargadas(false); setConfirmado(false); setArregloOk(null); setPropia(null); setPasoSel(0); cambiosEst.current = []; setRenombrando(null)
      const b = leerBorrador(almacenLocal(), uid.current, songId), dec = decidirBorrador(b, { doc: doc0, tono: c.tono, huella: c.huella ?? null })
      if (dec === 'ninguno') borrarBorrador(almacenLocal(), uid.current, songId)
      else if (dec === 'restaurar' && b) { setHist(registrar(nuevoHistorial(doc0), b.doc)); setTono(b.tono); setPropia(b.propia); setModo(b.doc.texto.trim() ? 'acordes' : 'texto'); setRecuperado(true) }      // Deshacer vuelve a lo guardado
      else if (dec === 'conflicto') setBorradorAjeno(b)
      setAviso(c.sinConvertir > 0 ? T.avisoSinConvertir : c.secciones && !d ? T.avisoAcordesAntiguos : c.origen === 'pendiente' && d ? T.avisoPendiente : null)
      setEstado('listo')
    } catch { setEstado('error') }
  }, [songId])
  useEffect(() => { void cargar() }, [cargar])

  const sucio = useMemo(() => !!inicial && hayCambios({ ...inicial, propia: null }, { doc, tono, propia: propia as string[] | null }), [inicial, doc, tono, propia])
  // Borrador automático (lib/borradorCancion.ts): con un pequeño retraso al escribir y al ocultarse la página. Nunca toca el servidor.
  const vivo = useRef({ sucio, doc, tono, propia, revisadas, huella: carga?.huella ?? null, pausa: !!borradorAjeno })
  vivo.current = { sucio, doc, tono, propia, revisadas, huella: carga?.huella ?? null, pausa: !!borradorAjeno }
  const flush = useCallback(() => {
    const v = vivo.current
    if (cerrado.current) return
    if (imp.current) { if (v.huella !== null) imp.current.onCambio({ doc: v.doc, propia: v.propia as string[] | null, revisadas: v.revisadas }); return }
    if (v.pausa || !v.sucio) return
    guardarBorrador(almacenLocal(), uid.current, { v: 1, songId, doc: v.doc, tono: v.tono, propia: v.propia as string[] | null, en: Date.now(), base: v.huella })
  }, [songId])
  flushRef.current = flush
  useEffect(() => {
    if (estado !== 'listo' || borradorAjeno || cerrado.current) return
    if (imp.current) { const t = setTimeout(flush, RETRASO_BORRADOR_MS); return () => clearTimeout(t) }
    if (!sucio) { borrarBorrador(almacenLocal(), uid.current, songId); return }
    const t = setTimeout(flush, RETRASO_BORRADOR_MS); return () => clearTimeout(t)
  }, [doc, tono, propia, revisadas, sucio, estado, borradorAjeno, flush, songId])
  useEffect(() => {
    const oculta = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', oculta); window.addEventListener('pagehide', flush)
    return () => { document.removeEventListener('visibilitychange', oculta); window.removeEventListener('pagehide', flush); flush() }      // y al desmontarse sin haber guardado ni descartado
  }, [flush])
  const descartarBorrador = () => { borrarBorrador(almacenLocal(), uid.current, songId); setRecuperado(false); if (inicial) { setHist(nuevoHistorial(inicial.doc)); setTono(inicial.tono); setPropia(null) } }
  const usarBorrador = () => { const b = borradorAjeno; if (!b) return; setHist(registrar(nuevoHistorial(inicial?.doc ?? docVacio()), b.doc)); setTono(b.tono); setPropia(b.propia); setBorradorAjeno(null); setRecuperado(true) }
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
    setHist(h => registrar(h, conPartes(d ?? docVacio(g.letra), g.ids ?? []))); setGuardadasCargadas(true); setQuitados(null); setError(null); setModo('acordes')
  }
  const avisarQuitados = (q: { acordes: number; interludios: number }) =>
    setQuitados([q.acordes ? T.quitados(q.acordes) : '', q.interludios ? T.quitadosInterludios(q.interludios) : ''].filter(Boolean).join(' · ') || null)

  // El nombre de una parte, desde la barra del modo Letra: en la línea abierta (con numeración automática) o al final. El teclado no se cierra: los botones no le quitan el foco al campo.
  const insertarSeccion = (tipo: TipoSeccion) => { setQuitados(null); setError(letra.parte(tipo) ? null : TEXTOS_NUEVA.limiteSecciones) }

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
  // Agrega la parte al final del documento y pasa al texto, con el cursor listo para escribir su letra.
  // «Volver a usar»: una referencia más, al final de la estructura, a una parte que ya existe (sin crear sección ni letra); la nueva aparición queda activa y el cuerpo va a su parte.
  const reusarParte = (clave: string) => {
    setAgregando(false)
    const r = agregarReferencia(pasos, clave, nombresPartes)
    if (!r) { setError(TEXTOS_NUEVA.limiteEstructura); return }
    guardarPasos(r); setError(null); setPasoSel(r.length - 1); irASeccion(Math.max(0, parteDeReferencia(r, nombresPartes, r.length - 1)))
  }
  const elegirParte = (tipo: TipoSeccion) => {
    const r = agregarParte(doc, tipo)
    setAgregando(false)
    if (!r) { setError(TEXTOS_NUEVA.limiteSecciones); return }
    setHist(h => registrar(h, r.doc)); setQuitados(null); setError(null); setModo('texto'); setActivaSec(Math.max(0, partesDeDocumento(r.doc.texto).length - 1)); letra.empezar(r.doc, r.caret, tipo)
  }

  // La tira es la ESTRUCTURA de la canción (canción nueva): un círculo por aparición, en orden. Una parte puede aparecer varias veces (borde punteado desde la segunda); su letra se escribe una sola vez. Por defecto: cada parte una vez, en el orden del texto.
  // Con arreglo propio guardado la estructura es la guardada y solo se lee. Tocar un círculo lleva a su parte; el «+» abre «Agregar parte».
  const nombresPartes = useMemo(() => (nueva ? partesDeDocumento(doc.texto).map(p => p.nombre) : []), [nueva, doc.texto])
  // En una canción ya guardada, cuántas veces usa el arreglo cada parte (por su nombre: sigue valiendo si se agregan o quitan otras).
  const usosGuardados = useMemo(() => {
    if (nueva || !carga?.estructuraGuardada || !inicial) return []
    const antes = clavesDeLasPartes(partesDeDocumento(inicial.doc.texto).map(p => p.nombre)), n = new Map<string, number>()
    carga.estructuraGuardada.forEach(x => { const k = antes[x.indice]; if (k !== undefined) n.set(k, (n.get(k) ?? 0) + x.repeat) })
    return clavesDeLasPartes(partesDeDocumento(doc.texto).map(p => p.nombre)).map(k => n.get(k) ?? 1)
  }, [nueva, carga, inicial, doc.texto])
  const pasos: Estructura = useMemo(() => {
    if (!nueva) return []
    if (carga?.arregloPropio) { const g = carga.estructuraGuardada, d = g?.length ? desdeEntradas(g, nombresPartes) : []; return d.length ? normalizar(d, nombresPartes) : estructuraPorDefecto(nombresPartes) }
    return propia ? normalizar(propia, nombresPartes) : estructuraPorDefecto(nombresPartes)
  }, [nueva, carga, propia, nombresPartes])
  const propiaDe = (e: Estructura, nombres: string[]): Estructura | null => (esPorDefecto(e, nombres) ? null : e)
  const guardarPasos = (e: Estructura) => setPropia(propiaDe(e, nombresPartes))       // la estructura de por defecto no se guarda como propia: sigue al texto
  const usosPorParte = useMemo(() => nombresPartes.map((_, i) => pasos.filter((_, k) => parteDeReferencia(pasos, nombresPartes, k) === i).length), [pasos, nombresPartes])
  const reusables: ParteReusable[] = useMemo(() => { const claves = clavesDeLasPartes(nombresPartes); return nombresPartes.map((nombre, i) => { const x = parteDe('', nombre); return { clave: claves[i], abrev: x.abrev || '·', color: x.clave, etiqueta: nombre ? etiquetaDeParte(nombre) : TEXTOS_NUEVA.parteSinNombre } }) }, [nombresPartes])
  const hayRepetidas = useMemo(() => repetidas(pasos).some(Boolean), [pasos])
  const partesTira: ParteTira[] = useMemo(() => {
    const rep = repetidas(pasos)
    return pasos.map((_, k) => { const i = parteDeReferencia(pasos, nombresPartes, k), nombre = nombresPartes[i], x = parteDe('', nombre), n = nombre || TEXTOS_NUEVA.parteSinNombre; return { abrev: x.abrev || '·', clave: x.clave, nombre: n, repeat: 1, repetida: rep[k], etiqueta: TEXTOS_NUEVA.lugarEnEstructura(n, k + 1, pasos.length) } })
  }, [pasos, nombresPartes])
  const cuerpoEl = () => raizRef.current?.querySelector<HTMLElement>('[class*="_cuerpo__"]') ?? null
  const toqueSec = useRef<number | null>(null)      // la última parte tocada en la tira: al FINAL del desplazamiento manda ella (una parte del final no puede llegar arriba y, sin esto, dejaría de ser la activa y su segundo toque no abriría el menú); al alejarse del final vuelve la regla normal
  const irAPaso = (k: number) => { setPasoSel(k); irASeccion(Math.max(0, parteDeReferencia(pasos, nombresPartes, k))) }
  // Las acciones del menú del círculo sobre la estructura (nunca tocan el texto). «Repetir aquí» y «Quitar» cierran el menú (el círculo nuevo queda activo); «Mover» lo deja abierto para poder moverlo varios lugares.
  const alRepetirAqui = (k: number) => { const r = repetirAqui(pasos, k); setMenuPaso(null); if (!r) { setError(TEXTOS_NUEVA.limiteEstructura); return } guardarPasos(r); setError(null); setPasoSel(k + 1) }
  const alMover = (k: number, d: -1 | 1) => { const r = moverReferencia(pasos, k, d); if (!r) return; guardarPasos(r); setPasoSel(k + d); setMenuPaso(k + d) }
  const alQuitar = (k: number) => { const r = quitarReferencia(pasos, k); setMenuPaso(null); if (!r) return; guardarPasos(r); setPasoSel(Math.min(k, r.length - 1)) }
  // «Eliminar sección»: pide confirmar; al confirmar borra el texto de la sección (letra y acordes) y todas sus referencias en la estructura, y deja las demás en su lugar (aunque cambie el número de las partes que se llaman igual). Se puede deshacer antes de guardar.
  const pedirEliminar = (k: number) => { const i = parteDeReferencia(pasos, nombresPartes, k); setMenuPaso(null); if (i < 0) return; setDialogo({ tipo: 'eliminar', k: i, nombre: partesTira[k]?.nombre ?? '', n: usosPorParte[i] ?? 1 }) }
  const confirmarEliminar = (i: number) => {
    setDialogo(null)
    const r = eliminarSeccion(doc, pasos, i); if (!r) return
    const propiaDespues = propiaDe(r.estructura, r.nombres)
    cambiosEst.current.push({ antes: doc, despues: r.doc, propiaAntes: propia, propiaDespues })
    setHist(h => registrar(h, r.doc)); avisarQuitados(r.quitados); setError(null); setPropia(propiaDespues); setPasoSel(p => Math.min(p, Math.max(0, r.estructura.length - 1))); setActivaSec(a => Math.min(a, Math.max(0, r.nombres.length - 1)))
  }
  // «Renombrar»: la hoja de tipos; elegir uno cambia el encabezado de esa sección (numeración de siempre) y remapea la estructura para que cada referencia conserve su lugar. Se puede deshacer, como eliminar.
  const pedirRenombrar = (k: number) => { const i = parteDeReferencia(pasos, nombresPartes, k); setMenuPaso(null); if (i >= 0) setRenombrando(i) }
  const confirmarRenombrar = (i: number, tipo: TipoSeccion) => {
    setRenombrando(null)
    const r = renombrarSeccion(doc, pasos, i, tipo); if (!r) return
    const propiaDespues = propiaDe(r.estructura, r.nombres)
    cambiosEst.current.push({ antes: doc, despues: r.doc, propiaAntes: propia, propiaDespues })
    setHist(h => registrar(h, r.doc)); setQuitados(null); setError(null); setPropia(propiaDespues)
  }
  const alMenu = (k: number) => { setPasoSel(k); setActivaSec(Math.max(0, parteDeReferencia(pasos, nombresPartes, k))); setMenuPaso(k) }
  const irASeccion = (i: number) => {
    setActivaSec(i); toqueSec.current = i
    const reducido = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    letra.cerrar(); if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur()      // la parte tocada manda: el cursor de otra línea no la devuelve
    cuerpoEl()?.querySelectorAll('section[class*="_sec__"]')[i]?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' })
  }
  // La parte activa sigue a la línea donde está el cursor (modo Letra) o a lo que se está viendo (la última parte cuyo borde de arriba ya llegó a la zona de arriba del cuerpo).
  useEffect(() => {
    if (!nueva || estado !== 'listo' || vacioNueva) return
    const c = cuerpoEl(); if (!c) return
    let raf = 0
    toqueSec.current = null
    const calcular = () => {
      raf = 0
      const alFinal = c.scrollTop >= c.scrollHeight - c.clientHeight - 2
      if (!alFinal) toqueSec.current = null
      const secs = Array.from(c.querySelectorAll('section[class*="_sec__"]')), conCursor = secs.findIndex(x => document.activeElement instanceof HTMLTextAreaElement && x.contains(document.activeElement))
      if (conCursor >= 0) { setActivaSec(conCursor); return }
      const arriba = c.getBoundingClientRect().top, calculada = parteAlcanzada(secs.map(x => x.getBoundingClientRect().top), arriba + 24)
      setActivaSec(alFinal && toqueSec.current !== null ? toqueSec.current : calculada)
    }
    const alDesplazar = () => { if (!raf) raf = requestAnimationFrame(calcular) }
    alDesplazar()      // al entrar al modo Acordes la activa se recalcula con lo que se ve, sin esperar a que haya desplazamiento
    c.addEventListener('scroll', alDesplazar, { passive: true }); c.addEventListener('focusin', alDesplazar); return () => { c.removeEventListener('scroll', alDesplazar); c.removeEventListener('focusin', alDesplazar); if (raf) cancelAnimationFrame(raf) }
  }, [nueva, estado, modo, vacioNueva])

  // Al revisar una importación: la línea del PDF que va con cada línea, y las partes ya aprobadas («Está bien» quita todas las dudas de la parte en un solo paso; se puede deshacer).
  const pdf = useMemo(() => {
    if (!importado) return undefined
    const e = estructura(doc.texto), indices = e.secciones.reduce<number[]>((a, x) => a.concat(x.lineas), []), o = alinearOriginales(importado.inicial.originales, indices.map(i => e.lineas[i].txt)), linea: (typeof o)[number][] = []
    indices.forEach((i, n) => { linea[i] = o[n] })
    const claves = clavesDeLasPartes(e.secciones.map(x => x.nombre))
    return { linea, aprobadas: claves.map(c => revisadas.indexOf(c) >= 0), onAprobar: (k: number) => {
      const ls = e.secciones[k].lineas.map(i => e.lineas[i]), dentro = (at: number) => ls.some(l => at >= l.ini && at <= l.fin)
      if (doc.anclas.some(a => a.rev && dentro(a.at))) setHist(h => registrar(h, { ...doc, anclas: doc.anclas.map(a => (a.rev && dentro(a.at) ? { at: a.at, acorde: a.acorde } : a)) }))
      setRevisadas(v => (v.indexOf(claves[k]) >= 0 ? v : [...v, claves[k]]))
    } }
  }, [importado?.inicial.originales, doc, revisadas])      // eslint-disable-line react-hooks/exhaustive-deps

  // Las secciones con su identidad y las que la persona quitó: es lo que viaja y lo que cuenta el resumen.
  const partes = () => (carga?.actual ? conIdentidad(doc, aSecciones(doc), carga.actual.secciones, carga.secciones) : { secciones: aSecciones(doc) })
  // Con letra o secciones ya guardadas se muestra, antes de escribir nada, qué va a cambiar; se confirma una vez por apertura del editor.
  const pedirGuardar = () => {
    if (!carga || guardando) return
    if (importado) { preguntar(false); return }
    if (!sucio && carga.origen !== 'pendiente') { cerrado.current = true; onCerrar(); return }      // nada cambió: se cierra sin enviar nada. Un guardado anterior a medias ('pendiente') sí se envía: es lo que lo termina
    if (!tono) { setError(T.faltaTono); selectRef.current?.focus(); return }
    const r = carga.actual ? resumenDeCambios({ ...carga.actual, letra: carga.letra }, { letra: doc.texto, secciones: partes().secciones }) : null
    const sinConfirmarArreglo = !!r && r.afectadas.length > 0 && firma(r.afectadas) !== arregloOk       // si el cambio afecta al arreglo, se pide aunque ya se haya confirmado otro resumen
    if (r && ((r.hayContenido && !confirmado) || sinConfirmarArreglo)) { setDialogo({ tipo: 'guardar', resumen: r }); return }
    preguntar(!!r && r.afectadas.length > 0)
  }
  // Lo último antes de guardar: en un borrador, cómo sale (con el aviso de lo que falta revisar); en una publicada, solo ese aviso, si falta algo.
  const preguntar = (conArreglo: boolean, avisado = false) => {
    const n = porRevisar(doc)
    if (borrador) setDialogo({ tipo: 'salida', n, conArreglo }); else if (n && !avisado) setDialogo({ tipo: 'revisar', n, conArreglo }); else void guardar(conArreglo)
  }
  const enCurso = useRef(false)      // dos toques en el mismo instante: `guardando` todavía no cambió; esto sí
  const guardar = async (confirmarArreglo = false, publicar = true) => {
    if (!carga || guardando || enCurso.current) return
    if (!tono) { setError(T.faltaTono); selectRef.current?.focus(); return }
    enCurso.current = true; setGuardando(true); setError(null); setConflicto(false)
    if (importado) { const e = await importado.onGuardar({ doc, propia: propia as string[] | null, revisadas }, publicar); if (e) { setError(e); setGuardando(false); enCurso.current = false } else cerrado.current = true; return }
    const entradas = nueva && !carga.arregloPropio ? estructuraParaGuardar(pasos, nombresPartes) : undefined      // la estructura solo viaja en el editor de una canción nueva y sin arreglo propio (y solo si no es la de por defecto); el servidor decide si la escribe
    try {
      const r = await fetch('/api/admin/canciones/acordes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ songId, tono, letra: doc.texto, ...partes(), base: carga.huella, ...(confirmarArreglo ? { confirmarArreglo: true } : {}), ...(borrador && !publicar ? { conservarBorrador: true } : {}), ...(entradas ? { estructura: entradas } : {}) }) })
      const j = await r.json().catch(() => null)
      if (r.ok) { cerrado.current = true; borrarBorrador(almacenLocal(), uid.current, songId); onGuardado(); return }
      if (r.status === 409 && j?.campo === 'arreglo' && Array.isArray(j.afectadas)) {          // el servidor se adelantó a la pantalla: el mismo resumen, con lo que él encontró
        const afectadas = (j.afectadas as Afectada[]).filter(x => x && typeof x.codigo === 'string' && typeof x.nombre === 'string' && Number.isFinite(x.entradas) && (x.motivo === 'baja' || x.motivo === 'cambia'))
        const base = carga.actual ? resumenDeCambios({ ...carga.actual, letra: carga.letra }, { letra: doc.texto, secciones: partes().secciones }) : null
        if (base && afectadas.length) { setDialogo({ tipo: 'guardar', resumen: { ...base, afectadas } }); setGuardando(false); enCurso.current = false; return }
      }
      const m = mensajeDeGuardado(r.status, j)
      if (m.conflicto) setConflicto(true)
      setError(m.texto)
    } catch { setError(mensajeDeGuardado(0, null).texto) }
    setGuardando(false); enCurso.current = false
  }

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
      {nueva && estado !== 'listo' && <div className={`${ui.tiraEditor} ${ui.tiraEspera}`} data-esqueleto="editor" aria-hidden="true"><span className={ui.estructuraCab} /><span className={ui.filaEspera}><span className={ui.circuloEspera} /></span></div>}      {/* el sitio de la cabecera y la tira mientras llega la canción: el cuerpo no baja cuando aparecen */}
      {nueva && estado === 'listo' && (
        <div className={`${coloresUi.colores} ${ui.tiraEditor}`}>
          <div className={ui.estructuraCab}>{partesTira.length > 0 && <><span className={ui.estructuraTitulo}>{TEXTOS_NUEVA.estructuraTitulo(partesTira.length)}</span>{hayRepetidas && <span>{TEXTOS_NUEVA.estructuraBorde}</span>}</>}</div>
          <TiraPartes partes={partesTira} activa={Math.min(pasoActivo(pasos, nombresPartes, activaSec, pasoSel), Math.max(0, partesTira.length - 1))} onIr={irAPaso} onMenu={alMenu} agregar={{ etiqueta: TEXTOS_NUEVA.agregarParteBoton, onClick: () => setAgregando(true) }} />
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
              {TONOS.map(t => <option key={t} value={t}>{t}</option>)}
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
              <ModoLetra doc={doc} letra={letra} tono={tono} notacion={notacion} usos={nueva ? usosPorParte : usosGuardados} resaltada={resaltada} onCambio={(d, x) => { setHist(h => registrar(h, d)); setQuitados(x ?? null); setError(null) }} onDeshacer={alDeshacer} onRehacer={alRehacer} />
            )}
            {modo === 'acordes' && (tono
              ? <ModoAcordes doc={doc} tono={tono} notacion={notacion} usos={nueva ? usosPorParte : usosGuardados} pedido={pedido} onSel={alElegir} rastro={rastro} pdf={pdf} onCambio={(d, aviso) => { setHist(h => registrar(h, d)); setQuitados(aviso ?? null); setError(null) }} />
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
            {TIPOS_SECCION.map(tp => <button key={tp} type="button" onMouseDown={e => e.preventDefault()} onClick={() => insertarSeccion(tp)}>{T.secciones[tp]}</button>)}
          </div>
          <div className={ui.pieTexto}>
            <button type="button" className={ui.volver} onMouseDown={e => e.preventDefault()} onClick={() => cambiarModo('acordes')}>{T.volverAcordes}</button>
            <span>{T.ayudaTexto}</span>
          </div>
        </div>
      )}
      {menuPaso !== null && nueva && partesTira[menuPaso] && <MenuParte parte={partesTira[menuPaso]} lugar={menuPaso + 1} total={partesTira.length} apariciones={usosPorParte[parteDeReferencia(pasos, nombresPartes, menuPaso)] ?? 1} puedeRepetir={pasos.length < MAX_PASOS} puedeQuitar={puedeQuitar(pasos, menuPaso)} puedeRenombrar={!!nombresPartes[parteDeReferencia(pasos, nombresPartes, menuPaso)]} puedeIzquierda={moverReferencia(pasos, menuPaso, -1) !== null} puedeDerecha={moverReferencia(pasos, menuPaso, 1) !== null} bloqueado={!!carga?.arregloPropio} onRepetirAqui={() => alRepetirAqui(menuPaso)} onMover={d => alMover(menuPaso, d)} onQuitar={() => alQuitar(menuPaso)} onRenombrar={() => pedirRenombrar(menuPaso)} onEliminar={() => pedirEliminar(menuPaso)} onCerrar={() => setMenuPaso(null)} />}
      {renombrando !== null && nueva && <HojaRenombrarParte doc={doc} nombreDe={tipo => nombreDeTipo(doc, tipo, renombrando)} onElegir={tipo => confirmarRenombrar(renombrando, tipo)} onCerrar={() => setRenombrando(null)} />}
      {agregando && nueva && <HojaAgregarParte doc={doc} reusables={reusables} bloqueado={!!carga?.arregloPropio} onReusar={reusarParte} onElegir={elegirParte} onCerrar={() => setAgregando(false)} />}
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
                  {dialogo.resumen.entradasArreglo > 0 && <li>{T.resumenArreglo(dialogo.resumen.entradasArreglo)}</li>}
                </ul>
                {dialogo.resumen.afectadas.length > 0 && (
                  <div role="group" aria-label={T.arregloTitulo}>
                    <h3>{T.arregloTitulo}</h3>
                    <ul>{dialogo.resumen.afectadas.map(x => <li key={x.codigo + x.motivo}>{T.arregloItem(x.nombre || x.codigo, x.entradas, x.motivo)}</li>)}</ul>
                  </div>
                )}
                <p>{T.resumenRespaldo}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{T.seguirEditando}</button>
                  <button type="button" className={ui.principal} onClick={() => { const r = dialogo.resumen, conArreglo = r.afectadas.length > 0; setDialogo(null); setConfirmado(true); if (conArreglo) setArregloOk(firma(r.afectadas)); preguntar(conArreglo, true) }}>{dialogo.resumen.afectadas.length ? T.arregloConfirmar : T.resumenGuardar}</button>
                </div>
              </>
            ) : dialogo.tipo === 'revisar' ? (
              <>
                <h3 id="ed-dlg-t">{T.revisarTitulo(dialogo.n)}</h3>
                <p>{T.revisarCuerpo}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => { setDialogo(null); irADudoso() }}>{T.revisarAhora}</button>
                  <button type="button" className={ui.principal} onClick={() => { const { conArreglo } = dialogo; setDialogo(null); void guardar(conArreglo) }}>{T.guardarAsi}</button>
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
                  <button type="button" onClick={() => { const { conArreglo } = dialogo; setDialogo(null); void guardar(conArreglo, false) }}>{T.guardarBorrador}</button>
                  <button type="button" className={ui.principal} onClick={() => { const { conArreglo } = dialogo; setDialogo(null); void guardar(conArreglo, true) }}>{T.publicar}</button>
                </div>
              </>
            ) : dialogo.tipo === 'eliminar' ? (
              <>
                <h3 id="ed-dlg-t">{TEXTOS_NUEVA.eliminarTitulo(dialogo.nombre)}</h3>
                <p>{TEXTOS_NUEVA.eliminarCuerpo(dialogo.n)} {TEXTOS_NUEVA.eliminarDeshacer}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{TEXTOS_NUEVA.eliminarCancelar}</button>
                  <button type="button" className={`${ui.principal} ${ui.eliminar}`} onClick={() => confirmarEliminar(dialogo.k)}>{TEXTOS_NUEVA.eliminarBoton}</button>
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
                <p>{T.cambiarTonoCuerpo(tono, dialogo.a)}</p>
                <div className={ui.botones}>
                  <button type="button" onClick={() => setDialogo(null)}>{T.cancelar}</button>
                  <button type="button" className={ui.principal} onClick={() => { setTono(dialogo.a); setDialogo(null); setError(null) }}>{T.cambiarTonoSi}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
