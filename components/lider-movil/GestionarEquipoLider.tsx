'use client'
// «Gestionar equipo» del LÍDER (teléfono): la MISMA pantalla del administrador (equipos/DetalleEquipoTelefono, en modoLider) sobre SU equipo, alimentada solo por /api/lider/*. Lo que el líder no puede (hacer o quitar líder, archivar el equipo,
// el acceso a la biblioteca) NO se dibuja; el servidor además lo rechazaría. Agrega personas que ya existen (búsqueda en el servidor, sin correos) o crea una nueva; quita (con los topes del servidor), cambia posiciones de una persona,
// crea, renombra, ordena y archiva posiciones, y cambia nombre y color del equipo. Cada escritura la vuelve a autorizar el servidor; aquí solo se muestran sus respuestas.
import { useMemo, useState } from 'react'
import ErrorDeCarga from '../ErrorDeCarga'
import Presente from '../Presente'
import DetalleEquipoTelefono, { type PosicionVista, type Resultado, type ResultadoNueva, type ResultadoPosiciones } from '../equipos/DetalleEquipoTelefono'
import { confirmar } from '@/lib/ventanas/ventanas'
import { enviar } from '@/lib/lider/cliente'
import { filtroValido, type FilaIntegrante } from '@/lib/admin/detalleEquipo'
import type { TeamColorKey } from '@/lib/teamColors'
import { TEXTOS_AGREGAR as TA, TEXTOS_DETALLE as TD } from '@/lib/textos/equipos'
import { TEXTOS_LIDER as T, TEXTOS_PERSONAS_LIDER as TP } from '@/lib/textos/servicioLider'
import HojaAgregarPersona from './HojaAgregarPersona'
import HojaCrearPersona from './HojaCrearPersona'
import { useCarga } from './useCarga'
import ui from './lider-movil.module.css'

interface Datos { posiciones: { id: string; nombre: string }[]; integrantes: { id: string; nombre: string; apellido: string; esLider: boolean; posiciones: string[] }[] }

export default function GestionarEquipoLider({ equipoId, nombre, color, onCambio }: { equipoId: string; nombre: string; color: string | null; onCambio?: () => void }) {
  const [c, recargar] = useCarga<Datos>(`/api/lider/equipo?equipo=${encodeURIComponent(equipoId)}`)
  const [filtro, setFiltro] = useState('all'), [aviso, setAviso] = useState<{ msg?: string; err?: string }>({}), [agregar, setAgregar] = useState(false), [crear, setCrear] = useState(false)
  const [nombreActual, setNombreActual] = useState(nombre), [colorActual, setColorActual] = useState<string | null>(color)
  const datos = c.estado === 'ok' ? c.datos : null
  const posiciones = useMemo<PosicionVista[]>(() => (datos ? datos.posiciones.map(p => ({ id: p.id, name: p.nombre, integrantes: datos.integrantes.filter(i => i.posiciones.includes(p.id)).length })) : []), [datos])
  const filas = useMemo<FilaIntegrante[]>(() => (datos ? datos.integrantes.map(i => ({ id: i.id, memberId: i.id, nombre: `${i.nombre} ${i.apellido}`.trim(), email: '', esLider: i.esLider,
    posiciones: datos.posiciones.filter(p => i.posiciones.includes(p.id)).map(p => ({ id: p.id, name: p.nombre })) })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) : []), [datos])
  if (c.estado === 'cargando') return <p className={ui.mensaje} role="status">{T.cargando}</p>
  if (c.estado === 'prohibido') return <p className={ui.mensaje}>{T.sinAcceso}</p>
  if (c.estado === 'error') return <ErrorDeCarga compacto titulo={T.noSePudoCargar} cuerpo={T.noSePudoCargarCuerpo} onReintentar={recargar} />

  const decir = (a: { msg?: string; err?: string }) => setAviso(a)
  const nombreDe = (id: string) => posiciones.find(p => p.id === id)?.name ?? ''
  const escribir = async (ruta: 'equipo' | 'posiciones' | 'equipo-ajustes', cuerpo: Record<string, unknown>) => { const r = await enviar(ruta, cuerpo); recargar(); return r }

  async function quitar(fila: FilaIntegrante): Promise<void> {
    if (!(await confirmar(TD.confirmarQuitar(fila.nombre, nombreActual), { accion: TD.quitarAccion, peligro: true }))) return
    decir({}); const r = await escribir('equipo', { accion: 'quitar', integrante: fila.id })
    decir(r.ok ? { msg: TD.quitado(fila.nombre) } : { err: r.error })
  }
  async function guardarPosiciones(fila: FilaIntegrante, ids: string[]): Promise<ResultadoPosiciones> {
    decir({}); const r = await escribir('equipo', { accion: 'posiciones', integrante: fila.id, posiciones: ids })
    if (!r.ok) return { aviso: r.error, seleccion: fila.posiciones.map(x => x.id) }
    decir({ msg: TD.posicionesGuardadas(fila.nombre) }); return { aviso: '', seleccion: ids }
  }
  async function mover(id: string, dir: 'up' | 'down'): Promise<string | null> { const r = await escribir('posiciones', { accion: 'ordenar', posicion: id, direccion: dir }); return r.ok ? null : r.error }
  async function crearPosicion(n: string): Promise<ResultadoNueva> {
    decir({}); const r = await escribir('posiciones', { accion: 'crear', equipo: equipoId, nombre: n })
    if (!r.ok) return { estado: 'error', mensaje: r.error }
    decir({ msg: TD.posicionCreada(n) }); return { estado: 'ok' }
  }
  async function renombrar(id: string, n: string): Promise<string | null> { const r = await escribir('posiciones', { accion: 'renombrar', posicion: id, nombre: n }); return r.ok ? null : r.error }
  async function archivar(id: string): Promise<void> {
    const n = nombreDe(id), cuantas = posiciones.find(p => p.id === id)?.integrantes ?? 0
    if (!(await confirmar(`¿Archivar "${n}"? Afecta a ${cuantas === 1 ? '1 integrante' : `${cuantas} integrantes`} con esta posición — deja de verse aquí y en el selector de Servicio, pero no se borra ningún historial.`, { accion: 'Archivar', peligro: true }))) return
    decir({}); const r = await escribir('posiciones', { accion: 'archivar', posicion: id })
    if (r.ok) { decir({ msg: TD.posicionArchivada(n) }); if (filtro === id) setFiltro('all') } else decir({ err: r.error })
  }
  async function guardarAjustes(n: string, col: TeamColorKey | null): Promise<string | null> {
    const cuerpo: Record<string, unknown> = { equipo: equipoId }
    if (n && n !== nombreActual) cuerpo.nombre = n
    if (col && col !== colorActual) cuerpo.color = col
    if (Object.keys(cuerpo).length === 1) return null
    const r = await enviar('equipo-ajustes', cuerpo)
    if (!r.ok) return r.error
    if (cuerpo.nombre) setNombreActual(n)
    if (cuerpo.color) setColorActual(col)
    onCambio?.(); return null
  }

  return (
    <>
      <DetalleEquipoTelefono modoLider equipo={{ id: equipoId, name: nombreActual, color: colorActual, sort_order: 0 }} filas={filas} posiciones={posiciones} filtro={filtroValido(filtro, posiciones)} onFiltro={setFiltro} aviso={aviso}
        puedeColor biblioteca={{ value: false, busy: false, error: null, onToggle: () => {} }} onVolver={() => {}} onAbrirPersona={() => {}} onAgregar={() => setAgregar(true)}
        onCambiarLider={async (): Promise<Resultado> => null} onQuitar={quitar} onGuardarPosiciones={guardarPosiciones} onMover={mover} onCrearPosicion={crearPosicion} onRenombrarPosicion={renombrar} onArchivarPosicion={archivar}
        onGuardarAjustes={guardarAjustes} onArchivarEquipo={() => {}} />
      <Presente abierta={agregar}>{() => <HojaAgregarPersona equipoId={equipoId} onCerrar={() => setAgregar(false)} onCrear={() => { setAgregar(false); setCrear(true) }}
        onElegir={async persona => { decir({}); const r = await escribir('equipo', { accion: 'agregar', equipo: equipoId, persona }); decir(r.ok ? { msg: TA.agregadas(1) } : { err: r.error }) }} />}</Presente>
      <Presente abierta={crear}>{() => <HojaCrearPersona onCerrar={() => setCrear(false)} onCrear={async datos => { decir({}); const r = await escribir('equipo', { accion: 'crear', equipo: equipoId, ...datos }); if (r.ok) decir({ msg: TP.personaCreada(datos.nombre.trim()) }); return r.ok ? null : r.error }} />}</Presente>
    </>
  )
}
