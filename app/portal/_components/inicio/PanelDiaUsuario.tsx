'use client'
// La tarjeta del día del Home de usuario (tira de días): SU servicio de ese día (solo convocatorias enviadas y en pie, con el estado de siempre) y SUS bloqueos. Bloquear y quitar usan lo que ya existe, /api/portal/bloqueos
// (set_date_blocks_v2): «Seleccionar equipo» (en qué equipos sirve) o «Bloquear fecha» (con motivo) para UN día; los rangos siguen en Disponibilidad. Las filas viven en PortalApp, así
// Servicios y Disponibilidad ven lo mismo sin volver a pedirlas. Si los bloqueos no cargaron, no se ofrece bloquear ni quitar (no se sabe si el día está libre) y se dice, con «Reintentar».
import { useState } from 'react'
import PanelDia, { AvisoReintentar, RevisandoBloqueos, type EventoDia } from '@/components/home/PanelDia'
import HojaFecha, { TarjetaFecha, VentanaMotivo } from '@/components/home/HojaFecha'
import { estadoDeFecha, type EstadoFecha } from '@/lib/portal/fechaFlujo'
import { TEXTOS_FECHA as TF } from '@/lib/textos/bloqueoFecha'
import { accionesDelDia, cuerpoDeBloqueo, cuerpoDeQuitar, reemplazarFecha } from '@/lib/home/tira'
import { filasDeServicios, type FilaPortal } from '@/lib/portal/listaServicios'
import { portalFetch } from '@/lib/portal/portalFetch'
import type { EstadoBloqueos } from '@/lib/portal/bloqueosCarga'
import { avisar } from '@/lib/ventanas/ventanas'
import { TEXTOS_TIRA as T } from '@/lib/textos/tiraDias'
import type { EntradaInicioPortal } from './Inicio'

export interface BloqueosDelPortal { filas: any[]; equipos: { id: string; name: string; color: string | null }[]; estado: EstadoBloqueos }

const aEvento = (f: FilaPortal): EventoDia => ({
  servicioId: f.servicioId, equipoId: f.equipoId, nombre: f.nombre, estado: f.estado, estadoAmbar: f.ambar, extras: [],
  detalle: [f.horario, f.equipos.length > 0 ? T.tuEquipo(f.equipos.map(e => e.nombre).join(', ')) : ''].filter(Boolean).join(' · '),
})

export default function PanelDiaUsuario({ fecha, hoy, entradas, token, bloqueos, onFilas, onRecargar, onAbrirServicio }: {
  fecha: string
  hoy: string
  /** Sus convocatorias y ensayos de ese día (ya filtradas a las vigentes). */
  entradas: EntradaInicioPortal[]
  token: string | null
  bloqueos: BloqueosDelPortal
  onFilas: (f: (prev: any[]) => any[]) => void
  onRecargar: () => Promise<unknown> | void
  onAbrirServicio: (servicioId: string, equipoId?: string | null) => void
}) {
  // Flujo de fecha «Seleccionar equipo» / «Bloquear fecha». Guarda de verdad por /api/portal/bloqueos (set_date_blocks_v2): lo que se ve sale de las filas del portal, no de memoria.
  const [hojaF, setHojaF] = useState(false), [motivoF, setMotivoF] = useState(false), [editar, setEditar] = useState(false)
  const [ocupadoF, setOcupadoF] = useState(false), [errorF, setErrorF] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false), [reintentando, setReintentando] = useState(false)
  const pasado = fecha < hoy, cargados = bloqueos.estado === 'ok'
  const eventos = (filasDeServicios(entradas) as FilaPortal[]).map(aEvento)
  const estadoF: EstadoFecha = cargados ? estadoDeFecha(bloqueos.filas, fecha) : { tipo: 'libre' }
  const acciones0 = accionesDelDia({ hayServicio: eventos.length > 0, pasado, bloqueado: estadoF.tipo === 'bloqueada', esPropio: cargados, hayDestino: true })
  // La tarjeta de abajo dice cómo quedó la fecha y trae «Quitar»: el panel solo ofrece bloquear cuando la fecha está libre.
  const acciones = { ...acciones0, bloquear: acciones0.bloquear && estadoF.tipo === 'libre', quitar: false }

  const aplicar = (rows: any[] | null) => { if (rows) onFilas(prev => reemplazarFecha(prev, fecha, rows)); else onRecargar() }
  const quitar = async () => {
    if (ocupado) return
    setOcupado(true)
    const res = await portalFetch(token, '/api/portal/bloqueos', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpoDeQuitar(fecha)) }).catch(() => null)
    if (res?.ok) onFilas(prev => reemplazarFecha(prev, fecha, []))
    else await avisar(T.noSePudoQuitar)
    setOcupado(false)
  }

  /** POST de la fecha. Devuelve el mensaje de error (null = guardado) y deja en el portal las filas que quedaron en la base. */
  const guardarF = async (cuerpo: Record<string, unknown>): Promise<boolean> => {
    if (ocupadoF) return false
    setOcupadoF(true); setErrorF(null)
    const res = await portalFetch(token, '/api/portal/bloqueos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }).catch(() => null)
    const datos = res ? await res.json().catch(() => null) : null
    setOcupadoF(false)
    if (!res?.ok) { console.error('[bloqueos]', res?.status ?? 'sin respuesta', datos); setErrorF(res?.status === 400 && typeof datos?.error === 'string' ? datos.error : TF.noSePudoGuardar); return false }
    aplicar(Array.isArray(datos?.blocks) ? datos.blocks : null); return true
  }
  const abrirHoja = () => { setErrorF(null); setHojaF(true) }
  const abrirMotivo = (editando: boolean) => { setErrorF(null); setEditar(editando); setMotivoF(true) }

  return (
    <>
      <PanelDia fecha={fecha} esHoy={fecha === hoy} pasado={pasado} eventos={eventos} acciones={acciones} ocupado={ocupado} variosEquipos={bloqueos.equipos.length >= 2}
        onAbrir={e => onAbrirServicio(e.servicioId, e.equipoId)} onBloquear={abrirHoja} onQuitar={quitar} />
      {bloqueos.estado === 'cargando' && <RevisandoBloqueos />}
      <TarjetaFecha estado={estadoF} equipos={bloqueos.equipos} onQuitar={quitar} onCambiar={() => estadoF.tipo === 'bloqueada' ? abrirMotivo(true) : abrirHoja()} />
      {bloqueos.estado === 'error' && <AvisoReintentar reintentando={reintentando} onReintentar={async () => { setReintentando(true); await onRecargar(); setReintentando(false) }} />}
      <HojaFecha abierta={hojaF} fecha={fecha} equipos={bloqueos.equipos} asignados={(filasDeServicios(entradas) as FilaPortal[]).flatMap(f => f.equipos.map(e => e.nombre))}
        marcadosIniciales={estadoF.tipo === 'sirve' ? estadoF.equipoIds : undefined} ocupado={ocupadoF} error={hojaF ? errorF : null}
          onSirve={async ids => { if (await guardarF({ date: fecha, servingTeamIds: ids })) setHojaF(false) }} onBloquear={() => { setHojaF(false); abrirMotivo(false) }} onCerrar={() => setHojaF(false)} />
      <VentanaMotivo abierta={motivoF} fecha={fecha} equipos={bloqueos.equipos} editando={editar && estadoF.tipo === 'bloqueada'} inicial={editar && estadoF.tipo === 'bloqueada' ? estadoF.motivo : ''}
        ocupado={ocupadoF} error={motivoF ? errorF : null}
        onGuardar={async m => { if (await guardarF(cuerpoDeBloqueo(fecha, m, editar && estadoF.tipo === 'bloqueada' ? estadoF.equipoIds ?? null : null))) setMotivoF(false) }} onVolver={() => setMotivoF(false)} />
    </>
  )
}
