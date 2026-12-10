'use client'
// Personas › Equipos en teléfono (variante B del prototipo docs/mockups/equipos-y-personas.html): tarjetas de dos columnas con la franja y la insignia del color del equipo, el «···» de cada tarjeta, la hoja «Ordenar equipos»,
// el menú «···» (Editar equipo / Archivar equipo) y la hoja «Nuevo equipo». Solo dibuja y pregunta: los datos y las acciones son de TeamsAdminPanel (mover, archivar con su confirmación, crear), que lo monta SOLO en teléfono.
// Escritorio no pasa por aquí. «Editar equipo» abre el equipo (ahí ya están el nombre y el color). Sin «Líderes (opcional)» al crear: los líderes se asignan dentro del equipo.
import { useEffect, useId, useState } from 'react'
import { Check, ChevronDown, ChevronUp, Archive, ArrowUpDown, MoreHorizontal, Pencil, Plus } from 'lucide-react'
import HojaBase from '../admin-movil/HojaBase'
import Presente from '../Presente'
import { teamColorProps, teamInitial } from '../TeamColor'
import { TEAM_COLOR_NAME, TEAM_COLOR_ORDER, type TeamColorKey } from '@/lib/teamColors'
import { enOrden } from '@/lib/admin/ordenEquipos'
import { TEXTOS_EQUIPOS as T } from '@/lib/textos/equipos'
import hojaCss from '@/app/portal/_components/disponibilidad/hoja.module.css'
import ui from './equipos.module.css'

export interface EquipoVista { id: string; name: string; color?: string | null; sort_order: number }
export interface Conteo { integrantes: number; posiciones: number; lideres: number }

interface Props {
  equipos: EquipoVista[]
  conteo: (equipoId: string) => Conteo
  /** El color que hoy asigna nextFreeColor: el que viene marcado en «Nuevo equipo». */
  colorPorDefecto: TeamColorKey
  aviso?: { msg?: string; err?: string }
  onAbrir: (equipoId: string) => void
  /** Cambia el orden (mismo intercambio de siempre). Devuelve null si salió bien o el texto del error. */
  onMover: (equipoId: string, direccion: 'up' | 'down') => Promise<string | null>
  /** Archiva con la confirmación que ya existe (la pregunta quien la implementa, por encima de las hojas). */
  onArchivar: (equipoId: string) => void
  /** Crea el equipo. Devuelve null si salió bien o el texto del error. */
  onCrear: (nombre: string, color: TeamColorKey) => Promise<string | null>
  /** «+ → Equipo» desde Personas: pide abrir «Nuevo equipo» en cuanto la lista esté lista. */
  pedirNuevo?: boolean
  onPedidoAtendido?: () => void
}

export function Insignia({ nombre, color, grande }: { nombre: string; color?: string | null; grande?: boolean }) {
  return <span className={grande ? `${ui.insignia} ${ui.insigniaG}` : ui.insignia} aria-hidden="true" {...teamColorProps(color)}>{teamInitial(nombre)}</span>
}

export default function EquiposTelefono({ equipos, conteo, colorPorDefecto, aviso, onAbrir, onMover, onArchivar, onCrear, pedirNuevo, onPedidoAtendido }: Props) {
  const [ordenando, setOrdenando] = useState(false), [nuevo, setNuevo] = useState(false), [menuDe, setMenuDe] = useState<EquipoVista | null>(null), [menuAbierto, setMenuAbierto] = useState(false)
  useEffect(() => { if (pedirNuevo) { setNuevo(true); onPedidoAtendido?.() } }, [pedirNuevo]) // eslint-disable-line react-hooks/exhaustive-deps
  const lista = enOrden(equipos)

  return (
    <div className={ui.raiz}>
      <div className={ui.cabeza}>
        <h2 className={ui.titulo}>{T.titulo}</h2>
        <button type="button" className={ui.mas} onClick={() => setNuevo(true)} aria-label={T.nuevo} aria-haspopup="dialog"><Plus size={22} aria-hidden="true" /></button>
      </div>
      <p className={ui.ayuda}>{T.ayuda}</p>
      {aviso?.err && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{aviso.err}</p>}
      {aviso?.msg && !aviso.err && <p className={ui.aviso} role="status">{aviso.msg}</p>}
      <div className={ui.herramientas}>
        <span className={ui.cuenta}>{T.cuenta(lista.length)}</span>
        <button type="button" className={ui.ordenar} onClick={() => setOrdenando(true)} aria-haspopup="dialog"><ArrowUpDown size={15} strokeWidth={1.7} aria-hidden="true" /><span>{T.ordenar}</span></button>
      </div>

      <ul className={ui.cuadricula}>
        {lista.map(e => {
          const c = conteo(e.id), vacio = c.integrantes === 0 && c.posiciones === 0
          return (
            <li key={e.id} className={ui.tarjeta} {...teamColorProps(e.color)}>
              <span className={ui.franja} aria-hidden="true" />
              <button type="button" className={ui.cuerpo} onClick={() => onAbrir(e.id)} aria-label={T.abrirEquipo(e.name)}>
                <Insignia nombre={e.name} color={e.color} />
                <span className={ui.nombre}>{e.name}</span>
                {vacio
                  ? <span className={ui.vacio}>{T.sinNada}</span>
                  : <><span className={ui.numero}>{c.integrantes}<small>{T.integrantes(c.integrantes)}</small></span><span className={ui.detalle}>{T.detalle(c.posiciones, c.lideres)}</span></>}
              </button>
              <button type="button" className={ui.puntos} onClick={() => { setMenuDe(e); setMenuAbierto(true) }} aria-label={T.opciones(e.name)} aria-haspopup="dialog"><MoreHorizontal size={20} aria-hidden="true" /></button>
            </li>
          )
        })}
        <li className={ui.celdaNueva}><button type="button" className={ui.tarjetaNueva} onClick={() => setNuevo(true)} aria-haspopup="dialog"><Plus size={18} strokeWidth={1.8} aria-hidden="true" />{T.nuevo}</button></li>
      </ul>

      <Presente abierta={ordenando}>{() => <HojaOrdenar equipos={lista} onMover={onMover} onCerrar={() => setOrdenando(false)} />}</Presente>
      <Presente abierta={menuAbierto} valor={menuDe}>{e => e && (
        <HojaMenu equipo={e} conteo={conteo(e.id)} onCerrar={() => setMenuAbierto(false)} onEditar={() => onAbrir(e.id)} onArchivar={() => onArchivar(e.id)} />
      )}</Presente>
      <Presente abierta={nuevo}>{() => <HojaNuevo colorInicial={colorPorDefecto} onCrear={onCrear} onCerrar={() => setNuevo(false)} />}</Presente>
    </div>
  )
}

function HojaOrdenar({ equipos, onMover, onCerrar }: { equipos: EquipoVista[]; onMover: Props['onMover']; onCerrar: () => void }) {
  const id = useId(), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  async function mover(equipoId: string, dir: 'up' | 'down') {
    if (ocupado) return
    setOcupado(true); setError('')
    const fallo = await onMover(equipoId, dir)
    setOcupado(false)
    if (fallo) setError(fallo)
  }
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} columna cabeza={<h2 className={hojaCss.titulo} id={id}>{T.ordenarTitulo}</h2>}>
      {cerrar => (
        <>
          <div className={ui.hojaCuerpo}>
            <p className={ui.hojaAyuda}>{T.ordenarAyuda}</p>
            {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
            <ul className={ui.ordenLista}>
              {equipos.map((e, i) => {
                const primero = i === 0, ultimo = i === equipos.length - 1
                return (
                  <li key={e.id} className={ui.ordenFila} {...teamColorProps(e.color)}>
                    <Insignia nombre={e.name} color={e.color} />
                    <span className={ui.ordenNombre}>{e.name}</span>
                    <button type="button" className={ui.flecha} aria-disabled={primero || ocupado} aria-label={T.subir(e.name)} onClick={() => { if (!primero) mover(e.id, 'up') }}><ChevronUp size={20} aria-hidden="true" /></button>
                    <button type="button" className={ui.flecha} aria-disabled={ultimo || ocupado} aria-label={T.bajar(e.name)} onClick={() => { if (!ultimo) mover(e.id, 'down') }}><ChevronDown size={20} aria-hidden="true" /></button>
                  </li>
                )
              })}
            </ul>
          </div>
          <div className={ui.hojaPie}>
            <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={() => cerrar()}>{T.listo}</button>
          </div>
        </>
      )}
    </HojaBase>
  )
}

export function HojaMenu({ equipo, conteo, onCerrar, onEditar, onArchivar }: { equipo: EquipoVista; conteo: Conteo; onCerrar: () => void; onEditar: () => void; onArchivar?: () => void }) {
  const id = useId()
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} columna cabeza={
      <div className={ui.menuCabeza} {...teamColorProps(equipo.color)}>
        <Insignia nombre={equipo.name} color={equipo.color} grande />
        <div className={ui.menuTextos}><h2 className={ui.menuNombre} id={id}>{equipo.name}</h2><p className={ui.menuResumen}>{T.resumen(conteo.integrantes, conteo.posiciones, conteo.lideres)}</p></div>
      </div>}>
      {cerrar => (
        <>
          <div className={ui.hojaCuerpo}>
            <button type="button" className={ui.opcion} onClick={() => cerrar(onEditar)}><Pencil size={20} strokeWidth={1.7} aria-hidden="true" /><span className={ui.opcionTextos}><span className={ui.opcionTitulo}>{T.editar}</span><span className={ui.opcionAyuda}>{T.editarAyuda}</span></span></button>
            {onArchivar && <button type="button" className={ui.opcion} onClick={() => cerrar(onArchivar)}><Archive size={20} strokeWidth={1.7} aria-hidden="true" /><span className={ui.opcionTextos}><span className={ui.opcionTitulo}>{T.archivar}</span><span className={ui.opcionAyuda}>{T.archivarAyuda}</span></span></button>}
          </div>
          <div className={ui.hojaPie}>
            <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={() => cerrar()}>{T.cerrar}</button>
          </div>
        </>
      )}
    </HojaBase>
  )
}

function HojaNuevo({ colorInicial, onCrear, onCerrar }: { colorInicial: TeamColorKey; onCrear: Props['onCrear']; onCerrar: () => void }) {
  const id = useId(), idNombre = useId(), idColor = useId()
  const [nombre, setNombre] = useState(''), [color, setColor] = useState<TeamColorKey>(colorInicial), [creando, setCreando] = useState(false), [error, setError] = useState('')
  const listo = nombre.trim().length > 0
  async function crear(cerrar: () => void) {
    if (!listo || creando) return
    setCreando(true); setError('')
    const fallo = await onCrear(nombre.trim(), color)
    setCreando(false)
    if (fallo) { setError(fallo || T.noSePudoCrear); return }
    cerrar()
  }
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} columna cabeza={<h2 className={hojaCss.titulo} id={id}>{T.nuevo}</h2>}>
      {cerrar => (
        <>
          <div className={ui.hojaCuerpo}>
            <label className={ui.etiqueta} htmlFor={idNombre}>{T.nombre}</label>
            <input id={idNombre} className={ui.campo} type="text" value={nombre} placeholder={T.nombreAyuda} autoComplete="off" autoCapitalize="words" enterKeyHint="done"
              onChange={e => { setNombre(e.target.value); if (error) setError('') }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); crear(cerrar) } }} />
            <p className={ui.etiqueta} id={idColor}>{T.color}</p>
            <div className={ui.colores} role="radiogroup" aria-labelledby={idColor}>
              {TEAM_COLOR_ORDER.map(c => (
                <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={T.colorEtiqueta(TEAM_COLOR_NAME[c], color === c)} className={ui.color} data-team={c} onClick={() => setColor(c)}>
                  {color === c && <Check size={20} strokeWidth={2.4} aria-hidden="true" />}
                </button>
              ))}
            </div>
            <div className={ui.vista} data-team={color}>
              <span className={`${ui.insignia} ${ui.insigniaG}`} aria-hidden="true">{teamInitial(nombre || '?')}</span>
              <span>{T.vistaPrevia}</span>
            </div>
          </div>
          <div className={ui.hojaPie}>
            {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
            <div className={ui.fila2}>
              <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={() => cerrar()} disabled={creando}>{T.cancelar}</button>
              <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={() => crear(cerrar)} disabled={!listo || creando} aria-busy={creando || undefined}>{creando ? T.creando : T.crear}</button>
            </div>
          </div>
        </>
      )}
    </HojaBase>
  )
}
