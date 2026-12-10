'use client'
// Detalle de un equipo en teléfono (Personas › Equipos › un equipo; prototipo docs/mockups/detalle-equipo.html). Una sola navegación («‹ Equipos»), cabecera con la franja y la insignia del color, pestañas Integrantes / Ajustes,
// fichas para filtrar, UNA lista de filas (sin tarjeta dentro de tarjeta) y el botón fijo «+ Agregar integrante». Las acciones de una persona y de las posiciones viven en hojas (HojaBase, la misma de siempre).
// Solo dibuja y pregunta: los datos y las escrituras son de TeamsAdminPanel, que lo monta SOLO en teléfono. Escritorio no pasa por aquí.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Archive, Check, ChevronDown, ChevronLeft, ChevronUp, ListOrdered, MoreHorizontal, Pencil, Plus, UserMinus, Crown, Layers } from 'lucide-react'
import HojaBase from '../admin-movil/HojaBase'
import Presente from '../Presente'
import LibraryAccessSwitch from '../LibraryAccessSwitch'
import { teamColorProps } from '../TeamColor'
import { HojaMenu, Insignia, type EquipoVista } from './EquiposTelefono'
import { TEAM_COLOR_NAME, TEAM_COLOR_ORDER, isTeamColor, type TeamColorKey } from '@/lib/teamColors'
import { filtrarFilas, filtroValido, mismoConjunto, type FilaIntegrante } from '@/lib/admin/detalleEquipo'
import { TEXTOS_DETALLE as T, TEXTOS_EQUIPOS as TE } from '@/lib/textos/equipos'
import hojaCss from '@/app/portal/_components/disponibilidad/hoja.module.css'
import ui from './equipos.module.css'

export interface PosicionVista { id: string; name: string; integrantes: number }
/** null = salió bien · texto = el error · undefined = la persona canceló la confirmación */
export type Resultado = string | null | undefined
export interface ResultadoPosiciones { aviso: string; seleccion: string[] }
export type ResultadoNueva = { estado: 'ok' } | { estado: 'choque'; codigo: string } | { estado: 'error'; mensaje: string }

interface Props {
  equipo: EquipoVista
  filas: FilaIntegrante[]
  posiciones: PosicionVista[]
  filtro: string
  onFiltro: (f: string) => void
  aviso?: { msg?: string; err?: string }
  puedeColor: boolean
  biblioteca: { value: boolean; busy: boolean; error: string | null; onToggle: (next: boolean) => void }
  onVolver: () => void
  onAbrirPersona: (memberId: string) => void
  onAgregar: () => void
  onCambiarLider: (fila: FilaIntegrante) => Promise<Resultado>
  /** Pregunta con la confirmación de siempre y escribe; si falla lo dice en el aviso de arriba (la hoja ya se cerró: una confirmación sobre una hoja la cerraría al descartarse, porque las dos usan el gesto «atrás»). */
  onQuitar: (fila: FilaIntegrante) => Promise<void>
  onGuardarPosiciones: (fila: FilaIntegrante, ids: string[]) => Promise<ResultadoPosiciones>
  onMover: (posicionId: string, dir: 'up' | 'down') => Promise<string | null>
  onCrearPosicion: (nombre: string, codigo?: string) => Promise<ResultadoNueva>
  onRenombrarPosicion: (id: string, nombre: string) => Promise<string | null>
  onArchivarPosicion: (id: string) => Promise<void>   // igual que onQuitar: la hoja se cierra primero
  onGuardarAjustes: (nombre: string, color: TeamColorKey | null) => Promise<string | null>
  onArchivarEquipo: () => void
  /** El líder usa esta misma pantalla sobre SU equipo: sin «‹ Equipos» (la barra de arriba ya vuelve), sin hacer ni quitar líder, sin archivar el equipo y sin el acceso a la biblioteca (eso es de quien administra). El resto es igual. */
  modoLider?: boolean
}

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toLocaleUpperCase('es') || '?'

export default function DetalleEquipoTelefono(p: Props) {
  const { equipo, filas, posiciones } = p
  const [pestana, setPestana] = useState<'members' | 'settings'>('members')
  const [menu, setMenu] = useState(false), [posiciones_, setPosicionesAbierta] = useState(false)
  const [persona, setPersona] = useState<FilaIntegrante | null>(null), [personaAbierta, setPersonaAbierta] = useState(false)
  const [cambiar, setCambiar] = useState<FilaIntegrante | null>(null), [cambiarAbierta, setCambiarAbierta] = useState(false)
  const filtro = filtroValido(p.filtro, posiciones)
  const visibles = useMemo(() => filtrarFilas(filas, filtro), [filas, filtro])
  const lideres = filas.filter(f => f.esLider).length
  const conteo = { integrantes: filas.length, posiciones: posiciones.length, lideres }
  const posActiva = posiciones.find(x => x.id === filtro)
  const idTab = useId()

  // la ficha elegida se muestra entera (también cuando viene de ?filter= o se cambia con el teclado)
  const fichaRef = useRef<HTMLButtonElement | null>(null)
  useEffect(() => { fichaRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [filtro, pestana])
  // si la persona de la hoja ya no está (se quitó, se recargó), la hoja sigue con la última copia hasta que sale
  const fresca = (f: FilaIntegrante | null) => (f ? filas.find(x => x.id === f.id) ?? f : f)

  return (
    <div className={ui.dcRaiz} {...teamColorProps(equipo.color)}>
      <span className={ui.dcFranja} aria-hidden="true" />
      {!p.modoLider && <div className={ui.dcNav}>
        <button type="button" className={ui.dcVolver} onClick={p.onVolver}><ChevronLeft size={20} strokeWidth={1.9} aria-hidden="true" /><span>{T.volver}</span></button>
      </div>}
      <div className={ui.dcCabeza}>
        <Insignia nombre={equipo.name} color={equipo.color} grande />
        <h2 className={ui.dcNombre}>{equipo.name}</h2>
        <button type="button" className={ui.puntos2} onClick={() => setMenu(true)} aria-label={TE.opciones(equipo.name)} aria-haspopup="dialog"><MoreHorizontal size={20} aria-hidden="true" /></button>
      </div>
      <p className={ui.dcResumen}>{TE.resumen(conteo.integrantes, conteo.posiciones, conteo.lideres)}</p>
      {p.aviso?.err && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{p.aviso.err}</p>}
      {p.aviso?.msg && !p.aviso.err && <p className={ui.aviso} role="status">{p.aviso.msg}</p>}

      <div className={ui.dcPestanas} role="tablist" aria-label={equipo.name}>
        {(['members', 'settings'] as const).map(t => (
          <button key={t} type="button" role="tab" id={`${idTab}-${t}`} aria-selected={pestana === t} className={ui.dcPestana} onClick={() => setPestana(t)}>{t === 'members' ? T.integrantes : T.ajustes}</button>
        ))}
      </div>

      {pestana === 'members' ? (
        <div role="tabpanel" aria-labelledby={`${idTab}-members`}>
          <div className={ui.dcFichasCaja}>
            <div className={ui.dcFichas} role="group" aria-label={T.integrantes}>
              <Ficha activa={filtro === 'all'} refActiva={fichaRef} onClick={() => p.onFiltro('all')}>{T.fichaTodos} <b>{filas.length}</b></Ficha>
              <Ficha activa={filtro === 'leaders'} refActiva={fichaRef} onClick={() => p.onFiltro('leaders')}>{T.fichaLideres} <b>{lideres}</b></Ficha>
              {posiciones.map(x => <Ficha key={x.id} activa={filtro === x.id} refActiva={fichaRef} onClick={() => p.onFiltro(x.id)}>{x.name} <b>{x.integrantes}</b></Ficha>)}
            </div>
          </div>
          <div className={ui.herramientas}>
            <span className={ui.cuenta} aria-live="polite">{T.cuenta(visibles.length, filtro === 'all' ? 'all' : filtro === 'leaders' ? 'leaders' : 'pos', posActiva?.name)}</span>
            <button type="button" className={ui.ordenar} onClick={() => setPosicionesAbierta(true)} aria-haspopup="dialog"><ListOrdered size={15} strokeWidth={1.7} aria-hidden="true" /><span>{T.posiciones}</span></button>
          </div>
          {visibles.length === 0 ? (
            <p className={ui.dcVacio}>{filas.length === 0 ? T.vacio : filtro === 'leaders' ? T.vacioLideres : T.vacioPosicion}</p>
          ) : (
            <ul className={ui.dcLista}>
              {visibles.map(f => (
                <li key={f.id} className={ui.dcFila}>
                  <button type="button" className={ui.dcFilaCuerpo} onClick={() => { if (p.modoLider) { setPersona(f); setPersonaAbierta(true) } else p.onAbrirPersona(f.memberId) }} aria-label={p.modoLider ? T.opciones(f.nombre) : T.abrirFicha(f.nombre)}>
                    <span className={ui.dcIniciales} aria-hidden="true">{iniciales(f.nombre)}</span>
                    <span className={ui.dcTextos}>
                      <span className={ui.dcLinea}><span className={ui.dcPersona}>{f.nombre}</span>{f.esLider && <span className={ui.dcLider}>{T.lider}</span>}</span>
                      <span className={ui.dcPosiciones}>{f.posiciones.length ? f.posiciones.map(x => x.name).join(' · ') : T.sinPosiciones}</span>
                    </span>
                  </button>
                  <button type="button" className={ui.dcPuntos} onClick={() => { setPersona(f); setPersonaAbierta(true) }} aria-label={T.opciones(f.nombre)} aria-haspopup="dialog"><MoreHorizontal size={20} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className={ui.dcCta}>
            <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={p.onAgregar} aria-haspopup="dialog"><Plus size={18} strokeWidth={2} aria-hidden="true" />{T.agregar}</button>
          </div>
        </div>
      ) : (
        <div role="tabpanel" aria-labelledby={`${idTab}-settings`}>
          <Ajustes key={equipo.id} {...p} />
        </div>
      )}

      <Presente abierta={menu}>{() => (
        <HojaMenu equipo={equipo} conteo={conteo} onCerrar={() => setMenu(false)} onEditar={() => setPestana('settings')} onArchivar={p.modoLider ? undefined : p.onArchivarEquipo} />
      )}</Presente>
      <Presente abierta={personaAbierta} valor={persona}>{f => f && (
        <HojaPersona fila={fresca(f)!} equipo={equipo.name} onCerrar={() => setPersonaAbierta(false)} onLider={p.modoLider ? undefined : p.onCambiarLider} onQuitar={p.onQuitar}
          onCambiar={() => { setCambiar(f); setCambiarAbierta(true) }} />
      )}</Presente>
      <Presente abierta={cambiarAbierta} valor={cambiar}>{f => f && (
        <HojaCambiarPosiciones fila={fresca(f)!} posiciones={posiciones} onGuardar={p.onGuardarPosiciones} onCerrar={() => setCambiarAbierta(false)} />
      )}</Presente>
      <Presente abierta={posiciones_}>{() => (
        <HojaPosiciones equipo={equipo.name} posiciones={posiciones} onMover={p.onMover} onCrear={p.onCrearPosicion} onRenombrar={p.onRenombrarPosicion} onArchivar={p.onArchivarPosicion} onCerrar={() => setPosicionesAbierta(false)} />
      )}</Presente>
    </div>
  )
}

function Ficha({ activa, refActiva, onClick, children }: { activa: boolean; refActiva: React.MutableRefObject<HTMLButtonElement | null>; onClick: () => void; children: ReactNode }) {
  return <button type="button" className={ui.dcFicha} aria-pressed={activa} ref={activa ? refActiva : undefined} onClick={onClick}>{children}</button>
}

// ── Ajustes: nombre, color (solo administración de la organización, como hoy), biblioteca y archivar ──────────────────────────────────────────────────
function Ajustes(p: Props) {
  const { equipo } = p
  const idNombre = useId(), idColor = useId()
  const colorActual: TeamColorKey | null = isTeamColor(equipo.color) ? equipo.color : null
  const [nombre, setNombre] = useState(equipo.name), [color, setColor] = useState<TeamColorKey | null>(colorActual), [guardando, setGuardando] = useState(false), [error, setError] = useState(''), [ok, setOk] = useState(false)
  const cambio = nombre.trim() !== equipo.name || (p.puedeColor && color !== colorActual)
  const listo = nombre.trim().length > 0 && cambio
  async function guardar() {
    if (!listo || guardando) return
    setGuardando(true); setError(''); setOk(false)
    const fallo = await p.onGuardarAjustes(nombre.trim(), p.puedeColor && color !== colorActual ? color : null)
    setGuardando(false)
    if (fallo) { setError(fallo); return }
    setOk(true)
  }
  return (
    <div className={ui.dcAjustes}>
      <label className={ui.etiqueta} htmlFor={idNombre}>{T.nombreEquipo}</label>
      <input id={idNombre} className={ui.campo} type="text" value={nombre} autoComplete="off" autoCapitalize="words" enterKeyHint="done"
        onChange={e => { setNombre(e.target.value); setOk(false); if (error) setError('') }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void guardar() } }} />
      {p.puedeColor && (
        <>
          <p className={ui.etiqueta} id={idColor}>{T.colorEquipo}</p>
          <div className={ui.colores} role="radiogroup" aria-labelledby={idColor}>
            {TEAM_COLOR_ORDER.map(c => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={TE.colorEtiqueta(TEAM_COLOR_NAME[c], color === c)} className={ui.color} data-team={c} onClick={() => { setColor(c); setOk(false) }}>
                {color === c && <Check size={20} strokeWidth={2.4} aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className={ui.vista} {...(color ? { 'data-team': color } : {})}><Insignia nombre={nombre || equipo.name} color={color} /><span>{nombre.trim() || equipo.name}</span></div>
        </>
      )}
      {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
      {ok && !error && <p className={ui.aviso} role="status">{T.cambiosGuardados}</p>}
      <button type="button" className={`anc-bt anc-bt--p anc-bt--c ${ui.dcGuardar}`} disabled={!listo || guardando} onClick={guardar}>{guardando ? T.guardando : T.guardarCambios}</button>
      {p.puedeColor && !p.modoLider && (
        <div className={ui.dcBiblioteca}>
          <LibraryAccessSwitch value={p.biblioteca.value} busy={p.biblioteca.busy} error={p.biblioteca.error} onToggle={p.biblioteca.onToggle} />
        </div>
      )}
      {!p.modoLider && <div className={ui.dcZona}>
        <button type="button" className={ui.dcArchivar} onClick={p.onArchivarEquipo}><Archive size={20} strokeWidth={1.7} aria-hidden="true" /><span>{T.zonaArchivar}</span></button>
        <p className={ui.opcionAyuda}>{TE.archivarAyuda}</p>
      </div>}
    </div>
  )
}

// ── Hoja de una persona (desde el «···» de su fila) ─────────────────────────────────────────────────────────────────────────────────────────────────
function HojaPersona({ fila, equipo, onCerrar, onLider, onQuitar, onCambiar }: { fila: FilaIntegrante; equipo: string; onCerrar: () => void; onLider?: Props['onCambiarLider']; onQuitar: Props['onQuitar']; onCambiar: () => void }) {
  const id = useId(), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  async function correr(accion: () => Promise<Resultado>, cerrar: () => void) {
    if (ocupado) return
    setOcupado(true); setError('')
    const r = await accion()
    setOcupado(false)
    if (r === undefined) return              // canceló la confirmación: la hoja sigue como estaba
    if (r) { setError(r); return }
    cerrar()
  }
  void equipo
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} columna cabeza={
      <div className={ui.menuCabeza}>
        <span className={ui.dcIniciales} aria-hidden="true">{iniciales(fila.nombre)}</span>
        <div className={ui.menuTextos}>
          <h2 className={ui.menuNombre} id={id}>{fila.nombre}{fila.esLider && <span className={`${ui.dcLider} ${ui.dcLiderJunto}`}>{T.lider}</span>}</h2>
          {fila.email && <p className={ui.dcCorreo}>{fila.email}</p>}
          <p className={ui.menuResumen}>{fila.posiciones.length ? fila.posiciones.map(x => x.name).join(' · ') : T.sinPosiciones}</p>
        </div>
      </div>}>
      {cerrar => (
        <>
          <div className={ui.hojaCuerpo}>
            {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
            <button type="button" className={ui.opcion} onClick={() => cerrar(onCambiar)}><Layers size={20} strokeWidth={1.7} aria-hidden="true" /><span className={ui.opcionTextos}><span className={ui.opcionTitulo}>{T.cambiarPosiciones}</span><span className={ui.opcionAyuda}>{T.cambiarPosicionesAyuda}</span></span></button>
            {onLider && <button type="button" className={ui.opcion} disabled={ocupado} onClick={() => correr(() => onLider(fila), cerrar)}><Crown size={20} strokeWidth={1.7} aria-hidden="true" /><span className={ui.opcionTextos}><span className={ui.opcionTitulo}>{fila.esLider ? T.quitarLider : T.hacerLider}</span><span className={ui.opcionAyuda}>{fila.esLider ? T.quitarLiderAyuda : T.hacerLiderAyuda}</span></span></button>}
            <button type="button" className={`${ui.opcion} ${ui.opcionPeligro}`} onClick={() => cerrar(() => { void onQuitar(fila) })}><UserMinus size={20} strokeWidth={1.7} aria-hidden="true" /><span className={ui.opcionTextos}><span className={ui.opcionTitulo}>{T.quitarDelEquipo}</span><span className={ui.opcionAyuda}>{T.quitarDelEquipoAyuda}</span></span></button>
          </div>
          <div className={ui.hojaPie}>
            <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={() => cerrar()}>{T.cerrar}</button>
          </div>
        </>
      )}
    </HojaBase>
  )
}

// ── «Cambiar posiciones» de una persona ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
function HojaCambiarPosiciones({ fila, posiciones, onGuardar, onCerrar }: { fila: FilaIntegrante; posiciones: PosicionVista[]; onGuardar: Props['onGuardarPosiciones']; onCerrar: () => void }) {
  const id = useId(), original = fila.posiciones.map(x => x.id)
  const [elegidas, setElegidas] = useState<string[]>(original), [base, setBase] = useState<string[]>(original), [guardando, setGuardando] = useState(false), [error, setError] = useState('')
  const hayCambio = !mismoConjunto(elegidas, base)
  const alternar = (pid: string) => { if (!guardando) { setElegidas(e => e.includes(pid) ? e.filter(x => x !== pid) : [...e, pid]); setError('') } }
  async function guardar(cerrar: () => void) {
    if (!hayCambio || guardando) return
    setGuardando(true); setError('')
    const r = await onGuardar(fila, elegidas)
    setGuardando(false)
    if (r.aviso) { setElegidas(r.seleccion); setBase(r.seleccion); setError(r.aviso); return }   // quedó a medias: se ve lo que quedó de verdad
    cerrar()
  }
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} columna cabeza={<div className={ui.menuTextos}><h2 className={hojaCss.titulo} id={id}>{T.cambiarPosiciones}</h2><p className={ui.menuResumen}>{fila.nombre}</p></div>}>
      {cerrar => (
        <>
          <div className={ui.hojaCuerpo}>
            {posiciones.length === 0 ? <p className={ui.agVacio}>{T.sinPosicionesEquipo}</p> : (
              <ul className={ui.agLista}>
                {posiciones.map(x => {
                  const marcado = elegidas.includes(x.id)
                  return (
                    <li key={x.id}>
                      <button type="button" role="checkbox" aria-checked={marcado} className={ui.agFila} onClick={() => alternar(x.id)}>
                        <span className={ui.agTextos}><span className={ui.agNombre}>{x.name}</span></span>
                        <span className={ui.agCaja} data-marcado={marcado || undefined} aria-hidden="true">{marcado && <Check size={15} strokeWidth={2.6} />}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className={ui.hojaPie}>
            {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
            <div className={ui.fila2}>
              <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={() => cerrar()}>{T.cancelar}</button>
              <button type="button" className="anc-bt anc-bt--p anc-bt--c" disabled={!hayCambio || guardando} onClick={() => guardar(cerrar)}>{guardando ? T.guardando : T.guardar}</button>
            </div>
          </div>
        </>
      )}
    </HojaBase>
  )
}

// ── «Posiciones de [equipo]»: lista con orden, y dos vistas dentro de la misma hoja (nueva / editar) ─────────────────────────────────────────────────
type Vista = { v: 'lista' } | { v: 'nueva' } | { v: 'editar'; id: string }
function HojaPosiciones({ equipo, posiciones, onMover, onCrear, onRenombrar, onArchivar, onCerrar }: { equipo: string; posiciones: PosicionVista[]; onMover: Props['onMover']; onCrear: Props['onCrearPosicion']; onRenombrar: Props['onRenombrarPosicion']; onArchivar: Props['onArchivarPosicion']; onCerrar: () => void }) {
  const id = useId(), [vista, setVista] = useState<Vista>({ v: 'lista' }), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  const editando = vista.v === 'editar' ? posiciones.find(x => x.id === vista.id) : undefined
  // la posición que se está editando desapareció (se archivó): de vuelta a la lista
  useEffect(() => { if (vista.v === 'editar' && !editando) setVista({ v: 'lista' }) }, [vista, editando])
  const titulo = vista.v === 'lista' ? T.posicionesDe(equipo) : vista.v === 'nueva' ? T.nuevaPosicion : T.editarPosicion
  async function mover(pid: string, dir: 'up' | 'down') {
    if (ocupado) return
    setOcupado(true); setError('')
    const fallo = await onMover(pid, dir)
    setOcupado(false)
    if (fallo) setError(fallo)
  }
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} columna cabeza={
      <div className={ui.dcCabezaPos}>
        {vista.v !== 'lista' && <button type="button" className={ui.dcAtras} onClick={() => { setVista({ v: 'lista' }); setError('') }}><ChevronLeft size={20} strokeWidth={1.9} aria-hidden="true" /><span>{T.volverPosiciones}</span></button>}
        <h2 className={hojaCss.titulo} id={id}>{titulo}</h2>
      </div>}>
      {cerrar => vista.v === 'lista' ? (
        <>
          <div className={ui.hojaCuerpo}>
            <p className={ui.hojaAyuda}>{T.ordenAyuda}</p>
            {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
            {posiciones.length === 0 && <p className={ui.agVacio}>{T.sinPosiciones2}</p>}
            <ul className={ui.ordenLista}>
              {posiciones.map((x, i) => {
                const primero = i === 0, ultimo = i === posiciones.length - 1
                return (
                  <li key={x.id} className={`${ui.ordenFila} ${ui.dcPosFila}`}>
                    <button type="button" className={ui.dcPosNombre} onClick={() => { setVista({ v: 'editar', id: x.id }); setError('') }} aria-label={T.editarPosicionDe(x.name)}>
                      <span className={ui.ordenNombre}>{x.name}</span><span className={ui.dcPosCuenta}>{T.integrantesN(x.integrantes)}</span>
                    </button>
                    <button type="button" className={ui.flecha} aria-disabled={primero || ocupado} aria-label={T.subirPosicion(x.name)} onClick={() => { if (!primero) void mover(x.id, 'up') }}><ChevronUp size={20} aria-hidden="true" /></button>
                    <button type="button" className={ui.flecha} aria-disabled={ultimo || ocupado} aria-label={T.bajarPosicion(x.name)} onClick={() => { if (!ultimo) void mover(x.id, 'down') }}><ChevronDown size={20} aria-hidden="true" /></button>
                  </li>
                )
              })}
              <li className={ui.ordenFila}>
                <button type="button" className={ui.dcNuevaPos} onClick={() => { setVista({ v: 'nueva' }); setError('') }}><Plus size={18} strokeWidth={1.9} aria-hidden="true" /><span>{T.nuevaPosicionFila}</span></button>
              </li>
            </ul>
          </div>
          <div className={ui.hojaPie}><button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={() => cerrar()}>{T.listo}</button></div>
        </>
      ) : vista.v === 'nueva' ? (
        <VistaNueva onCrear={onCrear} onListo={() => setVista({ v: 'lista' })} />
      ) : (
        editando ? <VistaEditar key={editando.id} pos={editando} onRenombrar={onRenombrar} onArchivar={id => cerrar(() => { void onArchivar(id) })} onListo={() => setVista({ v: 'lista' })} /> : null
      )}
    </HojaBase>
  )
}

function VistaNueva({ onCrear, onListo }: { onCrear: Props['onCrearPosicion']; onListo: () => void }) {
  const idNombre = useId(), idCodigo = useId()
  const [nombre, setNombre] = useState(''), [codigo, setCodigo] = useState(''), [verCodigo, setVerCodigo] = useState(false), [creando, setCreando] = useState(false), [error, setError] = useState('')
  const listo = nombre.trim().length > 0
  async function crear() {
    if (!listo || creando) return
    setCreando(true); setError('')
    const r = await onCrear(nombre.trim(), verCodigo ? codigo.trim() : undefined)
    setCreando(false)
    if (r.estado === 'ok') { onListo(); return }
    if (r.estado === 'choque') { setVerCodigo(true); setCodigo(r.codigo); setError(T.codigoChoque(r.codigo)); return }
    setError(r.mensaje)
  }
  return (
    <>
      <div className={ui.hojaCuerpo}>
        <label className={ui.etiqueta} htmlFor={idNombre}>{T.nombrePosicion}</label>
        <input id={idNombre} className={ui.campo} type="text" value={nombre} autoComplete="off" autoCapitalize="words" enterKeyHint="done"
          onChange={e => { setNombre(e.target.value); if (error && !verCodigo) setError('') }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void crear() } }} />
        {verCodigo && (
          <>
            <label className={ui.etiqueta} htmlFor={idCodigo}>{T.codigo}</label>
            <input id={idCodigo} className={ui.campo} type="text" value={codigo} autoComplete="off" autoCapitalize="characters" onChange={e => setCodigo(e.target.value)} />
          </>
        )}
      </div>
      <div className={ui.hojaPie}>
        {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
        <button type="button" className="anc-bt anc-bt--p anc-bt--c" disabled={!listo || creando} onClick={crear}>{creando ? T.creando : T.crearPosicion}</button>
      </div>
    </>
  )
}

function VistaEditar({ pos, onRenombrar, onArchivar, onListo }: { pos: PosicionVista; onRenombrar: Props['onRenombrarPosicion']; onArchivar: (id: string) => void; onListo: () => void }) {
  const idNombre = useId(), [nombre, setNombre] = useState(pos.name), [ocupado, setOcupado] = useState(false), [error, setError] = useState('')
  const listo = nombre.trim().length > 0 && nombre.trim() !== pos.name
  async function guardar() {
    if (!listo || ocupado) return
    setOcupado(true); setError('')
    const fallo = await onRenombrar(pos.id, nombre.trim())
    setOcupado(false)
    if (fallo) { setError(fallo); return }
    onListo()
  }
  const archivar = () => { if (!ocupado) onArchivar(pos.id) }
  return (
    <>
      <div className={ui.hojaCuerpo}>
        <label className={ui.etiqueta} htmlFor={idNombre}>{T.nombrePosicion}</label>
        <input id={idNombre} className={ui.campo} type="text" value={nombre} autoComplete="off" autoCapitalize="words" enterKeyHint="done"
          onChange={e => { setNombre(e.target.value); if (error) setError('') }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void guardar() } }} />
        <div className={ui.dcZona}>
          <button type="button" className={ui.dcArchivar} disabled={ocupado} onClick={archivar}><Archive size={20} strokeWidth={1.7} aria-hidden="true" /><span>{T.archivarPosicion}</span></button>
          <p className={ui.opcionAyuda}>{T.archivarPosicionAyuda}</p>
        </div>
      </div>
      <div className={ui.hojaPie}>
        {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
        <button type="button" className="anc-bt anc-bt--p anc-bt--c" disabled={!listo || ocupado} onClick={guardar}>{T.guardarNombre}</button>
      </div>
    </>
  )
}
