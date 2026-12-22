'use client'
// El checklist por posición del LÍDER (y el admin) en teléfono (mockup Checklist-Lider-A): una tarjeta por posición de la nómina de este servicio (quién la tiene, «Sin persona este domingo», «Pendiente de confirmar»), con sus secciones (grupos)
// editables, ítems y «General» (lo que no es de ninguna posición: solo lo ve el líder). TODO pasa por /api/admin/checklist (el servidor decide y autoriza; aquí no se escribe nada directo en la base). Cada acción responde con la vista fresca.
// NO hay actualización en vivo: se pide al abrir, al volver a la app y con «Actualizar». Solo teléfono: el escritorio sigue con ChecklistTool.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import MenuFlotante from '@/components/MenuFlotante'
import Presente from '@/components/Presente'
import EsqueletoLista from './EsqueletoLista'
import PuntoActualizando from './PuntoActualizando'
import { pedirChecklist, recursoChecklist } from '@/lib/cache/checklistMovil'
import { generacionActual, guardarCache, leerCache } from '@/lib/cache/datosMovil'
import { useClaveDeMemoria } from '@/lib/cache/memoriaMovil'
import PlantillasChecklist from './PlantillasChecklist'
import HojaItemChecklist from './HojaItemChecklist'
import HojaBloqueChecklist from './HojaBloqueChecklist'
import HojaMoverChecklist from './HojaMoverChecklist'
import { aplicarOrdenVisible, moverA } from '@/lib/checklist/orden'
import { avisoDelLote, elegiblesComunes } from '@/lib/checklist/encargado'
import { colocar, type Destino, type GrupoIds } from '@/lib/checklist/arrastre'
import { bloquesConArrastre, filasDeGrupo } from '@/lib/checklist/filas'
import { useArrastreChecklist } from './useArrastreChecklist'
import { confirmar } from '@/lib/ventanas/ventanas'
import { crearEliminacionDiferida, type EliminacionDiferida } from '@/lib/checklist/eliminacionDiferida'
import { TEXTOS_CHECKLIST as T, añadeA, confirmarEliminarMarcado, confirmarEliminarSeccion, confirmarEliminarLote, faltan, itemsEliminados, encargadoLinea, asignarItemsA, movidoALaPosicion, listosDe, moverItemsA, marcadoPorBanner, nuevoBloqueEn, seleccionados, loMarcasteTu, pasaraA } from '@/lib/textos/checklist'
import { TEXTOS_SERVICIO as TS } from '@/lib/textos/servicio'
import ui from './checklist-lider.module.css'

interface Marca { yo: boolean; nombre: string | null; hora: string }
interface Persona { id: string; nombre: string }
interface ItemV { id: string; texto: string; checked: boolean; marca: Marca | null; encargado?: (Persona & { yo: boolean }) | null }
interface GrupoV { id: string | null; titulo: string | null; items: ItemV[] }
interface PosV { positionId: string | null; nombre: string; estado: 'confirmada' | 'pendiente' | 'sin-persona' | 'general'; confirmadas: string[]; pendientes: string[]; elegibles?: (Persona & { pendiente: boolean })[]; listos: number; total: number; grupos: GrupoV[] }
interface Vista { checklistId: string | null; sinChecklist: boolean; posiciones: PosV[]; listos: number; total: number }

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Santiago' })
const llave = (p: PosV) => p.positionId ?? 'general'
const primeraAbierta = (v: Vista) => new Set(v.posiciones.filter(p => p.total > 0).slice(0, 1).map(llave))
/** La línea pequeña bajo el texto de un ítem: «Encargado: X» (si tiene) y «Marcado por X · hora» (si está marcado), en una sola línea; nada si no hay ninguno de los dos. */
const subLinea = (i: ItemV): string | null => {
  const partes = [i.encargado ? encargadoLinea(i.encargado.nombre, i.encargado.yo) : null, i.checked && i.marca ? (i.marca.yo ? loMarcasteTu(hora(i.marca.hora)) : marcadoPorBanner(i.marca.nombre || '—', hora(i.marca.hora))) : null].filter(Boolean)
  return partes.length ? partes.join(' · ') : null
}
const PLAZO_DESHACER = 6000      // ms para deshacer una eliminación

export default function ChecklistLider({ servicioId, herramientaId, nombre, onQuitarHerramienta }: { servicioId: string; herramientaId: string; nombre: string; onQuitarHerramienta?: () => void }) {
  // Lo último visto en esta sesión se muestra de inmediato (en memoria, por persona, organización y rol) y se actualiza por detrás, con un punto junto al título.
  const clave = useClaveDeMemoria()(recursoChecklist(servicioId, herramientaId))
  const [vista, setVista] = useState<Vista | null>(() => leerCache<Vista>(clave))
  const [estado, setEstado] = useState<'cargando' | 'ok' | 'error'>(vista ? 'ok' : 'cargando')
  const [actualizando, setActualizando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [abiertas, setAbiertas] = useState<Set<string> | null>(() => (vista ? primeraAbierta(vista) : null))
  const [agregando, setAgregando] = useState<{ clave: string; tipo: 'item' | 'seccion'; grupoId?: string | null } | null>(null)
  const [hojaBloque, setHojaBloque] = useState<string | null>(null)       // el bloque de la hoja «Opciones del bloque»
  const [moverHoja, setMoverHoja] = useState<{ ids: string[]; desde: { grupoId: string | null; positionId: string | null } | null } | null>(null)       // la hoja «Mover a…»: los ítems y de dónde salen (un solo ítem)
  const [asignarHoja, setAsignarHoja] = useState(false)       // la hoja «Asignar a…» del lote
  const [seleccion, setSeleccion] = useState<string[] | null>(null)       // «Seleccionar varios»: los ids elegidos (null = fuera de ese modo)
  const [hojaItem, setHojaItem] = useState<string | null>(null)       // el ítem de la hoja «Editar ítem»
  const [texto, setTexto] = useState('')
  const [menu, setMenu] = useState<string | null>(null)       // «item:<id>» · «grupo:<id>» · «mover:<id>» · «herramienta»
  const [ocupado, setOcupado] = useState(false)
  const [plantillas, setPlantillas] = useState(false)          // la ventana «Plantillas»
  const [informe, setInforme] = useState<string | null>(null)   // lo que pasó al aplicar o guardar una plantilla (no es un error)
  const version = useRef(0)
  const conflicto = useRef(false)                                       // la última acción terminó en 409 (la vista ya se actualizó)
  const [ocultos, setOcultos] = useState<string[]>([])                  // ítems «eliminados» que aún se pueden deshacer: se esconden y el servidor los borra al pasar el plazo
  const [deshacer, setDeshacer] = useState<string | null>(null)
  const borrar = useRef<(ids: string[]) => Promise<void>>(async () => {})
  const diferida = useRef<EliminacionDiferida | null>(null)
  if (!diferida.current) diferida.current = crearEliminacionDiferida(PLAZO_DESHACER, ids => borrar.current(ids), ids => { setOcultos(ids); if (ids.length === 0) setDeshacer(null) })

  // Arrastrar (mantener apretado): lo que el gesto necesita saber de la pantalla se lee SIEMPRE al momento (por eso las funciones miran `vista` ya actual)
  const raizRef = useRef<HTMLDivElement>(null)
  const [anuncio, setAnuncio] = useState('')
  const gruposDe = (clave: string): GrupoIds[] => (posicionesAhora.current.find(p => llave(p) === clave)?.grupos ?? []).map(g => ({ grupoId: g.id, ids: g.items.map(i => i.id) }))
  const posicionesAhora = useRef<PosV[]>([])
  const arrastre = useArrastreChecklist({
    raiz: raizRef, habilitado: seleccion === null && !ocupado && !hojaItem && !hojaBloque && !moverHoja && !plantillas && !agregando,
    grupos: gruposDe, nombrados: clave => (posicionesAhora.current.find(p => llave(p) === clave)?.grupos ?? []).filter(g => g.id).map(g => g.id as string),
    alSoltarItem: (clave, id, d) => void soltarItem(clave, id, d), alSoltarBloque: (clave, id, k) => void soltarBloque(clave, id, k),
    decir: t => setAnuncio(a => (a === t ? `${t} ` : t)), textos: { elegido: T.arrastreElegido, cancelado: T.arrastreCancelado, posicion: movidoALaPosicion },
  })

  const arr = arrastre.arr, arrB = arr && arr.tipo === 'bloque' ? arr : null
  const aplicar = (v: Vista) => { setVista(v); setEstado('ok'); setAbiertas(a => a ?? primeraAbierta(v)) }
  // Si la actualización llega con un ítem en el aire, no se le mueve la lista bajo el dedo: se aplica al soltar (si soltarlo guardó algo, manda la respuesta de ese guardado).
  const enElAire = useRef(false); enElAire.current = !!arr
  const alSoltar = useRef<{ v: Vista; version: number } | null>(null)
  useEffect(() => { const x = alSoltar.current; if (!arr && x) { alSoltar.current = null; if (x.version === version.current) aplicar(x.v) } }, [arr])

  const cargar = useCallback(async () => {
    const mia = ++version.current
    setActualizando(true); setAviso(null)
    const r = await pedirChecklist<Vista>(clave, servicioId, herramientaId)
    if (mia !== version.current) return
    setActualizando(false)
    if (r.vista) { if (enElAire.current) alSoltar.current = { v: r.vista, version: mia }; else aplicar(r.vista); return }
    setAviso(T.noSePudoActualizar)
    if (r.permiso) { setVista(null); setEstado('error') } else setEstado(e => (e === 'cargando' ? 'error' : e))      // 401 o 403: tampoco queda a la vista lo recordado
  }, [servicioId, herramientaId, clave])

  useEffect(() => {
    void cargar()
    const alVolver = () => { if (document.visibilityState === 'visible') void cargar() }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [cargar])

  async function accion(cuerpo: Record<string, unknown>): Promise<boolean> {
    const mia = ++version.current; conflicto.current = false
    setOcupado(true); setAviso(null); setInforme(null)
    try {
      const r = await fetch('/api/admin/checklist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
      if (r.status === 409) {          // la lista cambió mientras la ordenabas: el servidor no guardó nada y manda la vista fresca
        const b = await r.json().catch(() => null); conflicto.current = true
        if (b?.vista) { guardarCache(clave, b.vista, generacionActual()); if (mia === version.current) aplicar(b.vista) }
        setAviso(T.cambioElBloque); return false
      }
      if (!r.ok) throw new Error('x')
      const v = await r.json(); if (mia === version.current) { guardarCache(clave, v, generacionActual()); aplicar(v) } return true      // la escritura ya vació lo recordado; esto es lo que quedó en la base
    } catch { setAviso(T.noSePudoGuardar); return false }
    finally { setOcupado(false); setActualizando(false) }      // esta acción dejó sin efecto cualquier actualización que venía en camino
  }

  useEffect(() => () => { diferida.current?.alSalir() }, [])      // si se cierra la pantalla antes del plazo, el ítem NO se borra

  const cerrarEdicion = () => { setAgregando(null); setTexto('') }
  const alternar = (clave: string) => setAbiertas(a => { const n = new Set(a ?? []); if (n.has(clave)) n.delete(clave); else n.add(clave); return n })

  if (estado === 'cargando') return <EsqueletoLista filas={2} />
  if (estado === 'error' || !vista) return (
    <div className={ui.tarjeta}>
      <p className={ui.vacio} role="alert">{aviso ?? T.noSePudoActualizar}</p>
      <div className={ui.centro}><button type="button" className={ui.actualizar} onClick={() => void cargar()}>{T.actualizar}</button></div>
    </div>
  )

  const cabecera = (
    <div className={ui.cab}>
      <div><h2 className={ui.titulo}>{nombre}{actualizando && <PuntoActualizando />}</h2><p className={ui.intro}>{T.liderIntro}</p></div>
      <div className={ui.acciones}>
        {vista.checklistId && <button type="button" className={ui.plantillasBtn} onClick={() => setPlantillas(true)}>{T.plantillas}</button>}
      {(onQuitarHerramienta || vista.checklistId) && (
        <div className={ui.ancla}>
          <button type="button" className="anc-rowMore" style={{ opacity: 1 }} aria-label={T.accionesDelChecklist} aria-haspopup="menu" onClick={() => setMenu(m => (m === 'herramienta' ? null : 'herramienta'))}><MoreHorizontal size={16} /></button>
          {menu === 'herramienta' && (
            <MenuFlotante titulo={T.accionesDelChecklist} onCerrar={() => setMenu(null)}>
              {vista.checklistId && <button disabled={vista.total === 0} onClick={() => { setMenu(null); cerrarEdicion(); setSeleccion([]) }}>{T.seleccionarVarios}</button>}
              {vista.checklistId && onQuitarHerramienta && <div className="anc-rowMenuSep" />}
              {onQuitarHerramienta && <button className="anc-rowMenuDanger" onClick={() => { setMenu(null); onQuitarHerramienta() }}><Trash2 size={13} /> {TS.quitarHerramienta}</button>}
            </MenuFlotante>
          )}
        </div>
      )}
      </div>
    </div>
  )

  if (vista.sinChecklist) return (
    <div className={ui.raiz}>
      {cabecera}
      <div className={ui.tarjeta}>
        <p className={ui.vacio}>{T.sinChecklistLider}</p>
        <div className={ui.centro}>
          <button type="button" className={ui.crear} disabled={ocupado} onClick={() => void accion({ accion: 'crear-checklist', servicio: servicioId, herramienta: herramientaId })}><Plus size={16} aria-hidden="true" /> {T.crearChecklist}</button>
          <button type="button" className={ui.actualizar} disabled={ocupado} onClick={() => void accion({ accion: 'crear-checklist', servicio: servicioId, herramienta: herramientaId }).then(ok => { if (ok) setPlantillas(true) })}>{T.empezarConPlantilla}</button>
        </div>
      </div>
      {aviso && <p role="alert" className={ui.aviso}>{aviso}</p>}
    </div>
  )

  // Todos los destinos posibles para «Mover a otro grupo»: cada sección de cada posición, «Sin sección» de cada posición y «General».
  const destinos = vista.posiciones.flatMap(p => [
    ...p.grupos.filter(g => g.id).map(g => ({ clave: `g:${g.id}`, nombre: g.titulo ?? T.sinSeccion, etiqueta: p.positionId ? `${p.nombre} · ${g.titulo ?? T.sinSeccion}` : `${T.general} · ${g.titulo ?? T.sinSeccion}`, grupoId: g.id, positionId: p.positionId, posNombre: p.nombre })),
    { clave: `p:${p.positionId ?? 'general'}`, nombre: p.positionId ? T.sinSeccion : T.general, etiqueta: p.positionId ? `${p.nombre} · ${T.sinSeccion}` : T.general, grupoId: null as string | null, positionId: p.positionId, posNombre: p.nombre },
  ])
  const itemDeHoja = hojaItem ? vista.posiciones.flatMap(p => p.grupos.flatMap(g => g.items)).find(x => x.id === hojaItem) ?? null : null
  const oc = new Set(ocultos)          // lo «eliminado» (con plazo para deshacer) no se ve ni cuenta
  const posiciones = oc.size === 0 ? vista.posiciones : vista.posiciones.map(p => { const grupos = p.grupos.filter(g => !(g.id && oc.has(`g:${g.id}`))).map(g => ({ ...g, items: g.items.filter(i => !oc.has(`i:${i.id}`)) })), todos = grupos.flatMap(g => g.items); return { ...p, grupos, total: todos.length, listos: todos.filter(i => i.checked).length } })
  posicionesAhora.current = posiciones
  const sitioBloque = hojaBloque ? posiciones.flatMap(p => p.grupos.filter(x => x.id).map(g => ({ p, g }))).find(x => x.g.id === hojaBloque) ?? null : null
  const total = posiciones.reduce((n, p) => n + p.total, 0), listos = posiciones.reduce((n, p) => n + p.listos, 0)
  const pct = total > 0 ? Math.round((listos / total) * 100) : 0

  const marcar = async (i: ItemV) => {
    setVista(v => v && ({ ...v, posiciones: v.posiciones.map(p => ({ ...p, grupos: p.grupos.map(g => ({ ...g, items: g.items.map(x => (x.id === i.id ? { ...x, checked: !x.checked, marca: !x.checked ? { yo: true, nombre: null, hora: new Date().toISOString() } : null } : x)) })) })) }))
    if (!(await accion({ accion: 'marcar', itemId: i.id, checked: !i.checked }))) void cargar()      // no se guardó: se vuelve a lo que dice el servidor
  }
  // «Eliminar» esconde el ítem y da PLAZO_DESHACER ms para «Deshacer»; pasado el plazo el servidor lo borra (lib/checklist/eliminacionDiferida.ts). Si se cierra la pantalla antes, el ítem queda.
  borrar.current = async claves => {
    const itemIds = claves.filter(k => k.startsWith('i:')).map(k => k.slice(2))
    if (itemIds.length === 1) await accion({ accion: 'eliminar-item', itemId: itemIds[0] }); else if (itemIds.length > 1) await accion({ accion: 'eliminar-items', itemIds })      // varios ítems: UNA sola petición
    for (const k of claves.filter(x => x.startsWith('g:'))) await accion({ accion: 'eliminar-grupo', grupoId: k.slice(2), conItems: true })
  }      // «i:<id>» = un ítem; «g:<id>» = un bloque con sus ítems
  const eliminarItem = async (i: ItemV) => {
    if (i.checked && !(await confirmar(confirmarEliminarMarcado, { accion: T.eliminar, peligro: true }))) return false
    await diferida.current!.programar([`i:${i.id}`]); setDeshacer(T.itemEliminado); return true
  }
  const deshacerEliminar = () => { diferida.current!.deshacer(); setDeshacer(null) }
  // Subir / Bajar: se manda el orden COMPLETO del bloque; si cambió mientras tanto, el servidor responde 409 con la vista fresca.
  // El orden COMPLETO del bloque (con lo escondido esperando el plazo de «Deshacer» en su lugar): se ve al instante y se manda al servidor; si falló se vuelve a lo que dice el servidor, y un 409 ya trae la vista fresca.
  const reordenar = async (p: PosV, g: GrupoV, visiblesNuevo: string[]) => {
    const completo = vista.posiciones.find(q => q.positionId === p.positionId)?.grupos.find(h => h.id === g.id)?.items.map(x => x.id) ?? visiblesNuevo
    const ids = aplicarOrdenVisible(completo, visiblesNuevo)
    setVista(v => v && ({ ...v, posiciones: v.posiciones.map(q => (q.positionId !== p.positionId ? q : { ...q, grupos: q.grupos.map(h => (h.id !== g.id ? h : { ...h, items: ids.map(id => h.items.find(x => x.id === id) as ItemV) })) })) }))
    if (!(await accion({ accion: 'ordenar-items', checklistId: vista.checklistId, positionId: p.positionId, grupoId: g.id, ids })) && !conflicto.current) { await cargar(); setAviso(T.noSePudoGuardar) }
  }
  // «Eliminar bloque» se lleva sus ítems: avisa cuántos y, como el ítem, da PLAZO_DESHACER ms para «Deshacer» antes de que el servidor lo borre.
  const eliminarGrupo = async (g: GrupoV) => {
    if (g.items.length > 0 && !(await confirmar(confirmarEliminarSeccion(g.titulo ?? '', g.items.length), { accion: T.eliminarSeccion, peligro: true }))) return false
    await diferida.current!.programar([`g:${g.id}`]); setDeshacer(T.bloqueEliminado); return true
  }
  // Subir / Bajar un bloque dentro de su posición: orden completo de los bloques (con el escondido en su lugar); 409 si cambió.
  const moverGrupoA = async (p: PosV, g: GrupoV, n: number) => {
    const visibles = p.grupos.filter(x => x.id).map(x => x.id as string), k = visibles.indexOf(g.id as string); if (k < 0 || n < 0 || n >= visibles.length || n === k) return
    const completo = vista.posiciones.find(q => q.positionId === p.positionId)?.grupos.filter(x => x.id).map(x => x.id as string) ?? visibles
    const ids = aplicarOrdenVisible(completo, moverA(visibles, g.id as string, n))
    setVista(v => v && ({ ...v, posiciones: v.posiciones.map(q => (q.positionId !== p.positionId ? q : { ...q, grupos: [...q.grupos.filter(h => !h.id), ...ids.map(id => q.grupos.find(h => h.id === id) as GrupoV)] })) }))
    if (!(await accion({ accion: 'ordenar-grupos', checklistId: vista.checklistId, positionId: p.positionId, ids })) && !conflicto.current) { await cargar(); setAviso(T.noSePudoGuardar) }
  }
  // Soltar un ítem arrastrado: en su bloque = «ordenar-items»; en OTRO bloque de la misma posición = «mover-item» (cae al final) y luego «ordenar-items» del destino con el lugar elegido. Se ve al instante; si algo falla, vuelve a donde estaba y se avisa.
  const soltarItem = async (clave: string, id: string, d: Destino) => {
    const p = posiciones.find(q => llave(q) === clave); if (!p) return
    const origen = p.grupos.find(g => g.items.some(i => i.id === id)), destino = p.grupos.find(g => g.id === d.grupoId); if (!origen || !destino) return
    if (origen.id === destino.id) {
      const visibles = origen.items.map(x => x.id); await reordenar(p, origen, moverA(visibles, id, Math.min(d.indice, visibles.length - 1))); return
    }
    const completoDestino = vista.posiciones.find(q => q.positionId === p.positionId)?.grupos.find(h => h.id === destino.id)?.items.map(x => x.id) ?? destino.items.map(x => x.id)
    const visiblesNuevo = colocar([{ grupoId: destino.id, ids: destino.items.map(x => x.id) }, { grupoId: '__fuera', ids: [id] }], id, d)[0].ids
    const ordenDestino = aplicarOrdenVisible([...completoDestino, id], visiblesNuevo)
    const item = origen.items.find(x => x.id === id) as ItemV
    setVista(v => v && ({ ...v, posiciones: v.posiciones.map(q => (q.positionId !== p.positionId ? q : { ...q, grupos: q.grupos.map(h => (h.id === origen.id ? { ...h, items: h.items.filter(x => x.id !== id) } : h.id === destino.id ? { ...h, items: ordenDestino.map(i2 => (i2 === id ? item : h.items.find(x => x.id === i2))).filter(Boolean) as ItemV[] } : h)) })) }))
    const fallo = async () => { if (!conflicto.current) { await cargar(); setAviso(T.noSePudoGuardar) } }
    if (!(await accion({ accion: 'mover-item', itemId: id, grupoId: destino.id, positionId: destino.id ? undefined : p.positionId }))) { await fallo(); return }
    if (ordenDestino.length > 1 && !(await accion({ accion: 'ordenar-items', checklistId: vista.checklistId, positionId: p.positionId, grupoId: destino.id, ids: ordenDestino }))) await fallo()
  }
  const soltarBloque = async (clave: string, id: string, k: number) => {
    const p = posiciones.find(q => llave(q) === clave), g = p?.grupos.find(x => x.id === id); if (!p || !g) return
    await moverGrupoA(p, g, k)
  }
  const todosLosItems = posiciones.flatMap(p => p.grupos.flatMap(g => g.items))
  const elegidos = todosLosItems.filter(i => seleccion?.includes(i.id))      // en el orden de la pantalla
  const alternarSel = (id: string) => setSeleccion(s => (s ? (s.includes(id) ? s.filter(x => x !== id) : [...s, id]) : s))
  const salirSeleccion = () => { setSeleccion(null); setMenu(null) }
  const marcarSel = async () => { if (elegidos.length === 0) return; if (await accion({ accion: 'marcar-items', itemIds: elegidos.map(i => i.id), checked: !elegidos.every(i => i.checked) })) salirSeleccion() }
  const moverSel = async (d: { grupoId: string | null; positionId: string | null }) => { if (elegidos.length === 0) return false; if (await accion({ accion: 'mover-items', itemIds: elegidos.map(i => i.id), grupoId: d.grupoId, positionId: d.grupoId ? undefined : d.positionId })) { salirSeleccion(); return true } return false }
  const eliminarSel = async () => {
    if (elegidos.length === 0 || !(await confirmar(confirmarEliminarLote(elegidos.length, elegidos.filter(i => i.checked).length), { accion: T.eliminar, peligro: true }))) return
    await diferida.current!.programar(elegidos.map(i => `i:${i.id}`)); setDeshacer(itemsEliminados(elegidos.length)); salirSeleccion()
  }
  const marcarBloque = (g: GrupoV) => accion({ accion: 'marcar-grupo', grupoId: g.id, checked: !g.items.every(i => i.checked) })
  const guardarEdicion = async () => {
    if (!texto.trim()) return
    const ok = agregando
      ? await accion(agregando.tipo === 'item'
        ? { accion: 'crear-item', checklistId: vista.checklistId, ...destinoDeAlta(agregando.clave, agregando.grupoId ?? null), texto }
        : { accion: 'crear-grupo', checklistId: vista.checklistId, positionId: positionDe(agregando.clave), titulo: texto })
      : false
    if (ok) cerrarEdicion()
  }
  const positionDe = (clave: string) => (clave === 'general' ? null : clave)
  // «Añadir ítem» va al bloque donde se toca (cada bloque tiene su botón): al final de ESE bloque. Sin bloque (ítems sueltos o posición vacía) queda suelto en la posición.
  const destinoDeAlta = (clave: string, grupoId: string | null) => (grupoId ? { grupoId } : { grupoId: null, positionId: positionDe(clave) })
  const formulario = (placeholder: string, nota?: string) => (
    <form className={ui.form} onSubmit={e => { e.preventDefault(); void guardarEdicion() }}>
      <input className={ui.entrada} value={texto} onChange={e => setTexto(e.target.value)} placeholder={placeholder} aria-label={placeholder} maxLength={200} autoFocus />
      {nota && <p className={ui.notaForm}>{nota}</p>}
      <div className={ui.formBtns}><button type="submit" className={ui.guardar} disabled={ocupado || !texto.trim()}>{T.guardar}</button><button type="button" className={ui.cancelar} onClick={cerrarEdicion}>{T.cancelar}</button></div>
    </form>
  )

  return (
    <div ref={raizRef} className={`${ui.raiz}${seleccion !== null ? ` ${ui.conBarra}` : ''}`}>
      {cabecera}
      <p id="ayuda-arrastre" className={ui.sr}>{T.arrastreAyuda}</p>
      <p role="status" aria-live="assertive" className={ui.sr}>{anuncio}</p>
      {informe && <p role="status" className={ui.informe}>{informe}</p>}
      <section className={ui.progreso} aria-live="polite">
        <div className={ui.progresoFila}><b>{listosDe(listos, total)}</b><span>{faltan(total - listos)}</span></div>
        <div className={ui.barra} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={listos} aria-label={listosDe(listos, total)}><span style={{ width: `${pct}%` }} /></div>
      </section>

      {posiciones.map(p => {
        const clave = llave(p), abierta = !!abiertas?.has(clave), ambar = p.estado === 'sin-persona' || p.estado === 'pendiente'
        const quien = p.confirmadas.join(' · ')
        return (
          <section key={clave} data-pos={clave} className={ui.posicion}>
            <button type="button" className={ui.posCab} aria-expanded={abierta} onClick={() => alternar(clave)}>
              <span className={ui.posTextos}>
                <span className={ui.posNombre}>{p.nombre}</span>
                {p.estado === 'sin-persona' ? <span className={ui.ambar}>{T.sinPersona}</span>
                  : p.estado === 'pendiente' ? <span className={ui.ambar}>{T.pendiente}{p.pendientes.length > 0 ? ` · ${p.pendientes.join(' · ')}` : ''}</span>
                  : p.estado === 'general' ? <span className={ui.sub}>{T.soloLoVesTu}</span>
                  : <span className={ui.sub}>{quien}</span>}
              </span>
              <span className={ui.cuenta}>{p.listos} de {p.total}</span>
              {abierta ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
            </button>
            {abierta && (
              <div className={ui.cuerpo}>
                {bloquesConArrastre(p.grupos, arrB && arrB.posClave === clave ? { id: arrB.id, origen: arrB.origen, dest: arrB.dest, modo: arrB.modo } : null).map((e, gi) => { if ('hueco' in e) return <div key="hueco-bloque" data-hueco aria-hidden="true" className={`${ui.huecoBloque}${e.fuera ? ` ${ui.huecoFuera}` : ''}`} style={{ height: arrB?.alto }} />
                  const g = e.g, arrI = arr && arr.tipo === 'item' && arr.posClave === clave ? arr : null, itemArr = arrI ? p.grupos.flatMap(x => x.items).find(x => x.id === arrI.id) ?? null : null
                  return (
                  <div key={g.id ?? `s${gi}`} data-bloque={g.id ?? '_'} className={`${ui.grupo}${e.levantado ? ` ${ui.levantado}` : ''}`}>
                    {g.id && (
                      <div className={ui.grupoCab} {...arrastre.propsBloque(clave, g.id, g.titulo ?? T.sinSeccion)}>
                        <>
                          <h3 className={ui.grupoTitulo} data-foco tabIndex={0} aria-describedby="ayuda-arrastre" onKeyDown={arrastre.tecladoBloque(clave, g.id, g.titulo ?? T.sinSeccion)}>{g.titulo ?? T.sinSeccion}<span className={ui.cuentaG}> · {g.items.filter(i => i.checked).length} de {g.items.length}</span></h3>
                          <button type="button" data-sin-arrastre className="anc-rowMore" style={{ opacity: 1 }} aria-label={`${T.accionesDeSeccion}: ${g.titulo ?? ''}`} aria-haspopup="dialog" onClick={() => { setMenu(null); setHojaBloque(g.id) }}><MoreHorizontal size={16} /></button>
                        </>
                      </div>
                    )}
                    <div className={ui.caja}>
                    <ul className={ui.items}>
                      {filasDeGrupo(g.items, g.id, itemArr ? { id: itemArr.id, origen: arrI!.origen as Destino, dest: arrI!.dest as Destino | null, modo: arrI!.modo } : null, itemArr).map(fila => {
                        if ('hueco' in fila) return <li key="hueco" data-hueco aria-hidden="true" className={`${ui.hueco}${fila.fuera ? ` ${ui.huecoFuera}` : ''}`} style={{ height: arrI?.alto }} />
                        const i = fila.item, ii = g.items.indexOf(i)
                        return (
                        seleccion !== null ? (() => { const sel = seleccion.includes(i.id); return (
                          <li key={i.id} className={`${ui.item} ${ui.enSel}${sel ? ` ${ui.seleccionado}` : ''}`}>
                            <button type="button" role="checkbox" aria-checked={sel} aria-label={i.texto} className={`${ui.marca}${sel ? ` ${ui.hecho}` : ''}`} onClick={() => alternarSel(i.id)}><span className={ui.circulo} aria-hidden="true">{sel && <Check size={16} strokeWidth={3} />}</span></button>
                            <button type="button" className={`${ui.itemTexto} ${ui.itemTextoBtn}${i.checked ? ` ${ui.tachado}` : ''}`} onClick={() => alternarSel(i.id)}><span>{i.texto}</span>
                              {subLinea(i) && <small>{subLinea(i)}</small>}</button>
                          </li>) })() :
                        <li key={i.id} data-item={i.id} className={`${ui.item}${fila.levantado ? ` ${ui.levantado}` : ''}`} {...arrastre.propsItem(clave, i.id, i.texto, i.checked)}>
                          {(
                            <>
                              <button type="button" data-sin-arrastre role="checkbox" aria-checked={i.checked} aria-label={i.texto} className={`${ui.marca}${i.checked ? ` ${ui.hecho}` : ''}`} onClick={() => void marcar(i)}>
                                <span className={ui.circulo} aria-hidden="true">{i.checked && <Check size={16} strokeWidth={3} />}</span>
                              </button>
                              <button type="button" className={`${ui.itemTexto} ${ui.itemTextoBtn}${i.checked ? ` ${ui.tachado}` : ''}`} onClick={() => setHojaItem(i.id)} data-foco aria-describedby="ayuda-arrastre" onKeyDown={arrastre.tecladoItem(clave, i.id, i.texto, i.checked)} aria-label={`${T.editarItem}: ${i.texto}`}><span>{i.texto}</span>
                                {subLinea(i) && <small>{subLinea(i)}</small>}</button>
                              <div className={ui.ancla} data-sin-arrastre>
                                <button type="button" className="anc-rowMore" style={{ opacity: 1 }} aria-label={`${T.accionesDeItem}: ${i.texto}`} aria-haspopup="menu" onClick={() => setMenu(m => (m === `item:${i.id}` ? null : `item:${i.id}`))}><MoreHorizontal size={16} /></button>
                                {menu === `item:${i.id}` && (
                                  <MenuFlotante titulo={T.accionesDeItem} onCerrar={() => setMenu(null)}>
                                    <button onClick={() => { setMenu(null); setHojaItem(i.id) }}>{T.editarTexto}</button>
                                    <button onClick={() => { setMenu(null); void accion({ accion: 'duplicar-item', itemId: i.id }) }}>{T.duplicar}</button>
                                    <button onClick={() => { setMenu(null); setMoverHoja({ ids: [i.id], desde: { grupoId: g.id, positionId: p.positionId } }) }}>{T.moverAOtroGrupo}</button>
                                    <div className="anc-rowMenuSep" />
                                    <button className="anc-rowMenuDanger" onClick={() => { setMenu(null); void eliminarItem(i) }}><Trash2 size={13} /> {T.eliminar}</button>
                                  </MenuFlotante>
                                )}
                              </div>
                            </>
                          )}
                        </li>
                        )
                      })}
                    </ul>
                    {agregando?.clave === clave && agregando.tipo === 'item' && (agregando.grupoId ?? null) === g.id ? <div className={ui.cajaForm}>{formulario(T.escribeItem, g.id ? añadeA(g.titulo ?? T.sinSeccion) : undefined)}</div> : (
                      <button type="button" className={ui.anadir} onClick={() => { cerrarEdicion(); setAgregando({ clave, tipo: 'item', grupoId: g.id }) }}><Plus size={20} strokeWidth={2} aria-hidden="true" />{T.anadirItem}</button>
                    )}
                    </div>
                  </div>
                )})}
                {p.total === 0 && p.grupos.length === 0 && <p className={ui.vacio}>{T.sinItems}</p>}
                {p.grupos.length === 0 && (
                  <div className={ui.caja}>
                    {agregando?.clave === clave && agregando.tipo === 'item' ? <div className={ui.cajaForm}>{formulario(T.escribeItem)}</div>
                      : <button type="button" className={ui.anadir} onClick={() => { cerrarEdicion(); setAgregando({ clave, tipo: 'item', grupoId: null }) }}><Plus size={20} strokeWidth={2} aria-hidden="true" />{T.anadirItem}</button>}
                  </div>
                )}
                {agregando?.clave === clave && agregando.tipo === 'seccion' ? formulario(T.tituloSeccion)
                  : <button type="button" className={ui.nuevoBloque} onClick={() => { cerrarEdicion(); setAgregando({ clave, tipo: 'seccion' }) }}><Plus size={20} strokeWidth={2} aria-hidden="true" />{nuevoBloqueEn(p.nombre)}</button>}
              </div>
            )}
          </section>
        )
      })}
      {aviso && <p role="alert" className={ui.aviso}>{aviso}</p>}
      {seleccion !== null && !moverHoja && !asignarHoja && (
        <div className={ui.barraSel} role="region" aria-label={T.seleccionarVarios}>
          <div className={ui.barraFila}><b aria-live="polite">{seleccionados(elegidos.length)}</b><button type="button" className={ui.barraCancelar} onClick={salirSeleccion}>{T.cancelar}</button></div>
          <div className={ui.barraBtns}>
            <button type="button" className={`${ui.barraBtn} ${ui.barraPrim}`} disabled={ocupado || elegidos.length === 0} aria-haspopup="dialog" onClick={() => setMoverHoja({ ids: elegidos.map(i => i.id), desde: null })}>{T.moverA}</button>
            <button type="button" className={ui.barraBtn} disabled={ocupado || elegidos.length === 0} aria-haspopup="dialog" onClick={() => setAsignarHoja(true)}>{T.asignarA}</button>
            <button type="button" className={ui.barraBtn} disabled={ocupado || elegidos.length === 0} onClick={() => void marcarSel()}>{elegidos.length > 0 && elegidos.every(i => i.checked) ? T.desmarcar : T.marcarSel}</button>
            <button type="button" className={ui.barraBtn} disabled={ocupado || elegidos.length === 0} onClick={() => void eliminarSel()}>{T.eliminar}</button>
          </div>
        </div>
      )}
      {deshacer && <div className={ui.deshacer} role="status"><span>{deshacer}</span><button type="button" onClick={deshacerEliminar}>{T.deshacer}</button></div>}
      <p className={ui.nota}>{T.nominaNota}</p>
      <div className={ui.centro}>
        <p className={ui.nota}>{T.actualizaNota}</p>
        <button type="button" className={ui.actualizar} onClick={() => void cargar()} disabled={actualizando}>{actualizando ? T.actualizando : T.actualizar}</button>
      </div>
      <Presente abierta={!!itemDeHoja} valor={itemDeHoja}>{it => {
        const sitio = hojaItem ? posiciones.flatMap(p => p.grupos.map(g => ({ p, g, k: g.items.findIndex(x => x.id === hojaItem) }))).find(x => x.k >= 0) : undefined
        const clave = sitio ? (sitio.g.id ? `g:${sitio.g.id}` : `p:${sitio.p.positionId ?? 'general'}`) : ''
        return <HojaItemChecklist key={it!.id} texto={it!.texto} marca={it!.checked && it!.marca ? { quien: it!.marca.nombre, yo: it!.marca.yo, hora: hora(it!.marca.hora) } : null}
          bloques={destinos.map(d => ({ clave: d.clave, etiqueta: d.etiqueta, activo: d.clave === clave }))}
          onMoverA={async c => { const d = destinos.find(x => x.clave === c); return !!d && accion({ accion: 'mover-item', itemId: it!.id, grupoId: d.grupoId, positionId: d.grupoId ? undefined : d.positionId }) }}
          encargado={sitio && sitio.p.positionId ? { actual: it!.encargado?.id ?? null, opciones: sitio.p.elegibles ?? [] } : null} onAsignar={id => accion({ accion: 'asignar-item', itemId: it!.id, memberId: id })}
          onDuplicar={() => accion({ accion: 'duplicar-item', itemId: it!.id })} onEliminar={() => (sitio ? eliminarItem(sitio.g.items[sitio.k]) : Promise.resolve(false))}
          onGuardar={t => accion({ accion: 'editar-item', itemId: it!.id, texto: t })} onDesmarcar={() => accion({ accion: 'marcar', itemId: it!.id, checked: false })} onCerrar={() => setHojaItem(null)} />
      }}</Presente>
      <Presente abierta={!!sitioBloque} valor={sitioBloque}>{sb => {
        return <HojaBloqueChecklist key={sb!.g.id} titulo={sb!.g.titulo ?? ''} nItems={sb!.g.items.length} todoMarcado={sb!.g.items.length > 0 && sb!.g.items.every(i => i.checked)}
          onMarcarTodo={() => marcarBloque(sb!.g)} onEliminar={() => eliminarGrupo(sb!.g)}
          onGuardar={t => accion({ accion: 'renombrar-grupo', grupoId: sb!.g.id, titulo: t })} onCerrar={() => setHojaBloque(null)} />
      }}</Presente>
      <Presente abierta={asignarHoja && elegidos.length > 0} valor={asignarHoja}>{() => {
        // «Asignar a…»: quien sirve para TODAS las posiciones de los ítems elegidos (con uno de «General», nadie) y «Sin asignar»; todo o nada en el servidor.
        const pos = elegidos.map(i => posiciones.find(p => p.grupos.some(g => g.items.some(x => x.id === i.id)))), aviso = avisoDelLote(pos.map(p => p?.positionId ?? null))
        const personas = elegiblesComunes(pos.map(p => (p && p.positionId ? p.elegibles ?? [] : null)))
        return <HojaMoverChecklist titulo={asignarItemsA(elegidos.length)} aviso={aviso === 'general' ? T.avisoLoteGeneral : aviso === 'varias' ? T.avisoLoteVarias : null}
          destinos={[{ clave: '', nombre: T.sinAsignar, sub: '' }, ...personas.map(p => ({ clave: p.id, nombre: p.nombre, sub: p.pendiente ? T.pendienteCorto : '' }))]}
          onElegir={async c => { if (await accion({ accion: 'asignar-items', itemIds: elegidos.map(i => i.id), memberId: c || null })) { salirSeleccion(); setAsignarHoja(false); return true } return false }}
          onCerrar={() => setAsignarHoja(false)} />
      }}</Presente>
      <Presente abierta={!!moverHoja} valor={moverHoja}>{mh => {
        const aqui = (d: typeof destinos[number]) => !!mh!.desde && d.grupoId === mh!.desde.grupoId && d.positionId === mh!.desde.positionId && (d.grupoId !== null || mh!.desde.grupoId === null)
        const lista = destinos.filter(d => !aqui(d))
        return <HojaMoverChecklist titulo={moverItemsA(mh!.ids.length)} destinos={lista.map(d => ({ clave: d.clave, nombre: d.nombre, sub: mh!.desde && d.positionId !== mh!.desde.positionId ? pasaraA(d.posNombre) : d.posNombre }))}
          onElegir={async c => { const d = destinos.find(x => x.clave === c); if (!d) return false
            if (mh!.ids.length === 1 && mh!.desde) return accion({ accion: 'mover-item', itemId: mh!.ids[0], grupoId: d.grupoId, positionId: d.grupoId ? undefined : d.positionId })
            return moverSel({ grupoId: d.grupoId, positionId: d.positionId }) }}
          onCerrar={() => setMoverHoja(null)} />
      }}</Presente>
      <Presente abierta={!!(plantillas && vista.checklistId)} valor={vista.checklistId}>{checklistId => <PlantillasChecklist checklistId={checklistId!} equipo={nombre} onCerrar={() => setPlantillas(false)} onVista={v => aplicar(v)} onInforme={setInforme} />}</Presente>
    </div>
  )
}
