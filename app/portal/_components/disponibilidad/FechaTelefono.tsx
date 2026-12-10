'use client'
// La hoja del día de Disponibilidad EN TELÉFONO (≤ 768 px): el mismo flujo que la tira del Inicio (PanelDiaUsuario) con las mismas piezas y textos de components/home/HojaFecha.tsx.
//   · día libre y vigente → «Seleccionar equipo o bloquear» (2 o más equipos) o «Bloquear {día}» (1 o 0 equipos); el motivo es obligatorio SOLO al bloquear la fecha;
//   · día con «Sirves en …» (reason nulo y serving_team_ids) o ya bloqueado → la tarjeta de estado con «Quitar» y «Cambiar equipo» / «Editar motivo»; una fila antigua SIN motivo se ve como bloqueada y «Editar motivo» lo pide
//     (nunca un interruptor que mande el motivo vacío, que el servidor rechaza con 400);
//   · día pasado y libre → solo la información del día (no se bloquea hacia atrás, igual que en el Inicio).
// Guarda por /api/portal/bloqueos (set_date_blocks_v2), como el Inicio, y deja en el padre (PortalApp) las filas que quedaron en la base. El escritorio no usa este archivo: conserva sus interruptores. «Bloquear un rango» tampoco.
// (La lógica de guardar es la de PanelDiaUsuario; allí vive su copia, intacta.) Hooks propios: se monta solo en teléfono y solo con un día tocado, así que no afecta el orden de hooks de Disponibilidad.
import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import HojaFecha, { TarjetaFecha, VentanaMotivo } from '@/components/home/HojaFecha'
import HojaInferior from '@/components/home/HojaInferior'
import tira from '@/components/home/tira-dias.module.css'
import { estadoDeFecha, type EstadoFecha } from '@/lib/portal/fechaFlujo'
import { TEXTOS_FECHA as TF } from '@/lib/textos/bloqueoFecha'
import { TEXTOS_TIRA as T } from '@/lib/textos/tiraDias'
import { cuerpoDeBloqueo, cuerpoDeQuitar, reemplazarFecha, tituloDelDia } from '@/lib/home/tira'
import { portalFetch } from '@/lib/portal/portalFetch'
import { avisar } from '@/lib/ventanas/ventanas'
import ui from './fecha-telefono.module.css'

export type ServicioDelDia = { tipo?: string; titulo?: string; hora_inicio?: string; hora_fin?: string; lugar?: string } | null
type EquipoF = { id: string; name: string; color: string | null }

/** Cuánto esperar a que termine la animación de salida antes de avisar al padre que ya puede soltar el día. */
const SALIDA_MS = 450

/** El servicio o ensayo de ese día (o «Sin servicio ni ensayo este día.»): lo mismo que mostraba la hoja de antes. */
function TarjetaServicio({ servicio }: { servicio: ServicioDelDia }) {
  if (!servicio) return <div className={ui.servicio}><p className={ui.vacio}>{TF.sinServicio}</p></div>
  const hora = servicio.hora_inicio ? `${servicio.hora_inicio.slice(0, 5)} — ${(servicio.hora_fin || '').slice(0, 5)}` : ''
  return (
    <div className={ui.servicio}>
      <p className={ui.tipo}>{servicio.tipo === 'ensayo' ? 'Ensayo' : 'Servicio'}</p>
      <p className={ui.titulo}>{servicio.titulo}</p>
      {(hora || servicio.lugar) && <p className={ui.detalle}>{hora}{servicio.lugar && <><MapPin size="0.75rem" aria-hidden="true" /> {servicio.lugar}</>}</p>}
    </div>
  )
}

export default function FechaTelefono({ fecha, hoy, servicio, equipos, filas, token, onFilas, onRecargar, onFin }: {
  fecha: string
  hoy: string
  servicio: ServicioDelDia
  equipos: EquipoF[]
  /** Las filas de /api/portal/bloqueos (las del padre). */
  filas: any[]
  token: string | null
  onFilas: (f: (prev: any[]) => any[]) => void
  onRecargar: () => Promise<unknown> | void
  /** Ya se cerró todo y terminó la salida: el padre suelta el día. */
  onFin: () => void
}) {
  const pasado = fecha < hoy
  const estado: EstadoFecha = estadoDeFecha(filas, fecha)
  // Qué hoja abre al tocar el día: libre y vigente → elegir; libre y pasado → solo información; con estado → la tarjeta.
  const [hojaF, setHojaF] = useState(false), [motivoF, setMotivoF] = useState(false), [tarjeta, setTarjeta] = useState(false), [editar, setEditar] = useState(false)
  const [ocupadoF, setOcupadoF] = useState(false), [errorF, setErrorF] = useState<string | null>(null), [ocupado, setOcupado] = useState(false)
  const arranque = useRef(false), finRef = useRef(onFin); finRef.current = onFin
  // Se abre después de montar (así la hoja sube animada, no aparece de golpe).
  useEffect(() => { if (estado.tipo === 'libre' && !pasado) setHojaF(true); else setTarjeta(true); arranque.current = true }, [])      // eslint-disable-line react-hooks/exhaustive-deps
  // Todo cerrado tras haber abierto → esperar la salida y soltar el día.
  const abierta = hojaF || motivoF || tarjeta
  useEffect(() => { if (!arranque.current || abierta) return; const t = setTimeout(() => finRef.current(), SALIDA_MS); return () => clearTimeout(t) }, [abierta])

  const aplicar = (rows: any[] | null) => { if (rows) onFilas(prev => reemplazarFecha(prev, fecha, rows)); else onRecargar() }
  /** POST de la fecha. Devuelve true si se guardó y deja en el portal las filas que quedaron en la base. */
  const guardar = async (cuerpo: Record<string, unknown>): Promise<boolean> => {
    if (ocupadoF) return false
    setOcupadoF(true); setErrorF(null)
    const res = await portalFetch(token, '/api/portal/bloqueos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }).catch(() => null)
    const datos = res ? await res.json().catch(() => null) : null
    setOcupadoF(false)
    if (!res?.ok) { console.error('[bloqueos]', res?.status ?? 'sin respuesta', datos); setErrorF(res?.status === 400 && typeof datos?.error === 'string' ? datos.error : TF.noSePudoGuardar); return false }
    aplicar(Array.isArray(datos?.blocks) ? datos.blocks : null); return true
  }
  const quitar = async () => {
    if (ocupado) return
    setOcupado(true)
    const res = await portalFetch(token, '/api/portal/bloqueos', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpoDeQuitar(fecha)) }).catch(() => null)
    if (res?.ok) { onFilas(prev => reemplazarFecha(prev, fecha, [])); setTarjeta(false) }
    else await avisar(T.noSePudoQuitar)
    setOcupado(false)
  }
  const abrirMotivo = (editando: boolean) => { setErrorF(null); setEditar(editando); setMotivoF(true) }
  const dia = tituloDelDia(fecha).toLowerCase()
  const editando = editar && estado.tipo === 'bloqueada'

  return (
    <>
      <HojaFecha abierta={hojaF} fecha={fecha} equipos={equipos} asignados={[]} contexto={<TarjetaServicio servicio={servicio} />}
        marcadosIniciales={estado.tipo === 'sirve' ? estado.equipoIds : undefined} ocupado={ocupadoF} error={hojaF ? errorF : null}
        onSirve={async ids => { if (await guardar({ date: fecha, servingTeamIds: ids })) setHojaF(false) }} onBloquear={() => { setHojaF(false); abrirMotivo(false) }} onCerrar={() => setHojaF(false)} />
      <VentanaMotivo abierta={motivoF} fecha={fecha} equipos={equipos} editando={editando} inicial={editando && estado.tipo === 'bloqueada' ? estado.motivo : ''}
        ocupado={ocupadoF} error={motivoF ? errorF : null}
        onGuardar={async m => { if (await guardar(cuerpoDeBloqueo(fecha, m, editando && estado.tipo === 'bloqueada' ? estado.equipoIds ?? null : null))) setMotivoF(false) }} onVolver={() => setMotivoF(false)} />
      <HojaInferior abierta={tarjeta} etiqueta={dia} onCerrar={() => setTarjeta(false)}>
        <div className={tira.hojaCabeza}><h3 className={tira.hojaTitulo}>{dia}</h3></div>
        <TarjetaServicio servicio={servicio} />
        {estado.tipo === 'libre'
          ? <p className={ui.pasado}>{TF.diaPasado}</p>
          : <TarjetaFecha estado={estado} equipos={equipos} onQuitar={quitar}
              onCambiar={() => { setTarjeta(false); if (estado.tipo === 'bloqueada') abrirMotivo(true); else { setErrorF(null); setHojaF(true) } }} />}
      </HojaInferior>
    </>
  )
}
