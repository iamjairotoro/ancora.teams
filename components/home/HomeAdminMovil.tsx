'use client'
// El Home del admin (y del líder) en TELÉFONO (mockup Home-Admin-A). De arriba hacia abajo: organización y «Home»; la tira de días (prototipo docs/mockups/index.html) con el servicio de cada día y, en su tarjeta, quién bloqueó esa fecha (el líder, solo su equipo); la ficha grande del próximo servicio con
// su estado, la cobertura por equipo (2/5, con el número escrito) y la «›» de que toda la tarjeta abre el servicio; tres cifras (Equipos, Voluntarios citados, Con la app), solo para el líder; una tarjeta por equipo; «Después» (los siguientes, como filas de la lista de Servicios) y, si hay
// alguno esa semana, una fila discreta de cumpleaños. Un líder ve todo recortado a sus equipos (citados, cobertura, tarjetas, puntos). Solo conteos: ningún porcentaje de una persona. La lógica es lib/home/* (puras, con pruebas).
import { Fragment } from 'react'
import { ChevronRight, Music } from 'lucide-react'
import Fundido from '@/components/movil/Fundido'
import type { ServicioResumen } from '@/lib/admin/resumenServicios'
import { cifrasAdmin, coberturaDe, despues, proximoServicio, segmentosDe, tarjetasDeEquipo } from '@/lib/home/cifrasAdmin'
import { semanaDe } from '@/lib/home/calendario'
import { accionesDelDia, puntoDelDia, type QuienBloqueo } from '@/lib/home/tira'
import { filasHistorial, filasProximas, type FilaServicio } from '@/lib/admin/listaServicios'
import { cumpleanosDeLaSemana, type Cumple } from '@/lib/portal/cumpleanos'
import { bloqueFecha } from '@/lib/portal/inicio'
import { diasHasta } from '@/lib/portal/fechas'
import { enDiasTexto, abrirFila } from '@/lib/textos/servicio'
import { TEXTOS_HOME_NUEVO as T, TEXTO_SEGMENTO, conLaAppDe, confirmadosN, proximoCubiertos } from '@/lib/textos/homeNuevo'
import { TEXTOS_TIRA as TT } from '@/lib/textos/tiraDias'
import type { Viewer } from '@/lib/teamBlocks'
import ErrorDeCarga from '../ErrorDeCarga'
import EsqueletoLista from '../servicio-movil/EsqueletoLista'
import PuntoActualizando from '../servicio-movil/PuntoActualizando'
import { teamColorProps } from '../TeamColor'
import { Fila } from '../servicio-movil/ListaServicios'
import FichaServicio, { Chips, FilaInformativa } from '../servicio-movil/FichaServicio'
import TiraDias from './TiraDias'
import PanelDia, { type EventoDia } from './PanelDia'
import ui from './home-admin-movil.module.css'

const COLOR_SEGMENTO = { confirmados: ui.segConfirmados, sinConfirmar: ui.segSinNotificar, porResponder: ui.segPorResponder, sinNotificar: ui.segSinNotificar, noVienen: ui.segNoVienen, vacios: ui.segVacios } as const

export interface HomeAdminMovilProps {
  /** La franja de «Activa los avisos» (o nada): debajo de la tira de días, antes del servicio de la semana. */
  avisos?: React.ReactNode
  /** El bloque «Comunidad»: sin definir = la fila de cumpleaños de siempre; null = aún no se sabe (no se dibuja ninguna); si viene, la reemplaza. */
  comunidad?: React.ReactNode
  orgName: string
  hoy: string
  /** Solo para pruebas: el día que arranca elegido en la tira (en la app, ninguno). */
  diaInicial?: string
  servicios: ServicioResumen[] | null
  cargando: boolean
  actualizando?: boolean
  error: string | null
  onReintentar: () => void
  viewer: Viewer
  equipos: { id: string; name: string; color: string | null }[]
  personasPorEquipo: Record<string, number>
  personas: { instaladaApp: boolean }[]
  cumples: Cumple[]
  /** Quién bloqueó esa fecha, ya recortado a lo que quien mira puede ver (un líder, solo su equipo; lib/home/tira.ts → quienBloqueo). */
  quienBloqueo: (fecha: string) => QuienBloqueo[]
  /** Las fechas en las que alguien bloqueó, tal como las ve quien mira (el punto ámbar). */
  fechasConBloqueo: ReadonlySet<string>
  /** Los destinos son de /admin: un líder no los tiene (lib/home/cifrasAdmin.ts → puedeAbrirAdministracion). Sin destino, el componente no dibuja el botón, la flecha ni el enlace: la ficha, la fila o la tarjeta quedan solo informativas. */
  onAbrirServicio?: (servicioId: string, teamId?: string | null) => void
  onVerServicios?: () => void
  onVerPersonas?: () => void
  onAbrirEquipo?: (teamId: string) => void
  /** «Canciones»: solo el líder de un equipo con biblioteca (lo dice el servidor). El administrador entra por su menú. */
  onCanciones?: () => void
}

export default function HomeAdminMovil(p: HomeAdminMovilProps) {
  const sv = p.servicios ?? []
  const proximo = proximoServicio(sv, p.viewer)
  const fila = proximo ? filasProximas(sv, p.viewer).find(f => f.servicioId === proximo.id) ?? null : null
  const cobertura = proximo ? coberturaDe(proximo, p.viewer) : []
  const cifras = cifrasAdmin({ proximo, v: p.viewer, equipos: p.equipos.filter(e => p.viewer.kind === 'admin' || p.viewer.teamIds.has(e.id)).length, personas: p.personas })
  const tarjetas = tarjetasDeEquipo({ equipos: p.equipos, personasPorEquipo: p.personasPorEquipo, proximo, v: p.viewer })
  const siguientes = despues(sv, p.viewer, proximo)
  const semana = semanaDe(p.hoy).map(d => d.fecha), cumples = cumpleanosDeLaSemana(p.cumples, semana)
  const filasDelDia = new Map<string, FilaServicio[]>()
  for (const f of [...filasProximas(sv, p.viewer), ...filasHistorial(sv, p.viewer, sv.length)]) filasDelDia.set(f.fecha, [...(filasDelDia.get(f.fecha) ?? []), f])
  const eventoDe = (f: FilaServicio): EventoDia => ({ servicioId: f.servicioId, equipoId: f.equipos[0]?.teamId ?? null, nombre: f.nombre, estado: f.estado, estadoAmbar: false, extras: f.ambar, detalle: [f.horario, f.equipos.length > 0 ? TT.equipos(f.equipos.map(e => e.nombre).join(', ')) : ''].filter(Boolean).join(' · ') })
  const carga = p.error ? <div className={ui.vacio}><ErrorDeCarga compacto titulo="No se pudo cargar el resumen" cuerpo={p.error} onReintentar={p.onReintentar} /></div> : p.cargando || !p.servicios ? <EsqueletoLista filas={2} /> : null
  return (
    <div className={ui.pantalla} data-bloques="">
      <TiraDias hoy={p.hoy} diaInicial={p.diaInicial} titulo={TT.tituloAdmin} ayuda={TT.ayudaAdmin}
        cabecera={controles => (
          <div className={ui.cab}>
            <p className={ui.org}>{p.orgName}</p>
            <div className={ui.filaTitulo}><h1 className={ui.titulo}>{T.tituloAdmin}{p.actualizando && <PuntoActualizando />}</h1>{controles}</div>
          </div>
        )}
        punto={f => puntoDelDia({ servicio: filasDelDia.has(f), bloqueado: p.fechasConBloqueo.has(f), prioridad: 'servicio' })}
        clavePanel={f => `${filasDelDia.get(f)?.length ?? 0}|${p.quienBloqueo(f).length}`}
        panel={f => {
          const eventos = (filasDelDia.get(f) ?? []).map(eventoDe)
          return <PanelDia fecha={f} esHoy={f === p.hoy} pasado={f < p.hoy} eventos={eventos} quienes={p.quienBloqueo(f)} acciones={accionesDelDia({ hayServicio: eventos.length > 0, pasado: f < p.hoy, bloqueado: false, esPropio: false, hayDestino: !!p.onAbrirServicio })} onAbrir={e => p.onAbrirServicio?.(e.servicioId, e.equipoId)} />
        }} />

      {p.avisos}

      <Fundido>{carga ?? (
        <>
          {proximo && fila ? (
            <ul className={ui.lista}>
              <FichaServicio grande flecha fecha={fila} nombre={fila.nombre} horario={fila.horario} color={fila.equipos[0]?.color ?? null} enDias={enDiasTexto(diasHasta(fila.fecha, p.hoy))}
                ariaLabel={abrirFila(fila.nombre, fila.cuando)} onAbrir={p.onAbrirServicio ? () => p.onAbrirServicio!(proximo.id) : undefined}
                chips={<Chips chips={[{ texto: fila.estado }, ...fila.ambar.map(a => ({ texto: a, ambar: true }))]} />}
                cuadritos={cobertura.length > 0 ? (
                  <ul className={ui.cobertura}>
                    {cobertura.map(c => { const segmentos = segmentosDe(c); return (
                      <li key={c.teamId} className={ui.cob} {...teamColorProps(c.color)}>
                        <span className={ui.mono} aria-hidden="true">{c.inicial}</span><span className={ui.cobNombre}>{c.nombre}</span>
                        <span className={ui.pista} aria-hidden="true">{segmentos.map(s => <span key={s.clave} className={`${ui.seg} ${COLOR_SEGMENTO[s.clave]}`} style={{ flexGrow: s.n }} />)}</span>
                        <span className={ui.cobN}>{c.cubiertos}/{c.cupos}</span>
                        <span className={ui.cobTexto}>{segmentos.map((s, i) => <Fragment key={s.clave}>{i > 0 && ' '}<span>{TEXTO_SEGMENTO[s.clave](s.n)}{i < segmentos.length - 1 && ' ·'}</span></Fragment>)}</span>
                      </li>
                    ) })}
                  </ul>
                ) : undefined} />
            </ul>
          ) : <p className={ui.vacio}>{T.sinProximoServicio} {T.sinProximoServicioAyuda}</p>}

          {p.comunidad}

          {/* Las tres cifras son solo del líder: al administrador no le sirven y se quitaron de su Inicio. */}
          {p.viewer.kind === 'leader' && (
            <ul className={ui.cifras}>
              <li className={ui.cifra}><span className={ui.cifraN}>{cifras.equipos}</span><span className={ui.cifraT}>{T.equipos}</span></li>
              <li className={ui.cifra}><span className={ui.cifraN}>{cifras.citados}</span><span className={ui.cifraT}>{T.voluntariosCitados}</span></li>
              <li className={ui.cifra}><span className={ui.cifraN}>{cifras.conApp}</span><span className={ui.cifraT}>{T.conLaApp} {conLaAppDe(cifras.deTotal)}</span></li>
            </ul>
          )}

          {p.onCanciones && (
            <button type="button" className={ui.canciones} onClick={p.onCanciones}>
              <Music size={20} aria-hidden="true" /><span className={ui.cancionesTexto}><b>{T.canciones}</b><span>{T.cancionesAyuda}</span></span><ChevronRight size={18} aria-hidden="true" />
            </button>
          )}

          {tarjetas.length > 0 && (
            <>
              <div className={ui.seccionFila}><h2 className={ui.seccion}>{T.equipos}</h2>{p.onVerPersonas && <button type="button" className={ui.enlace} onClick={p.onVerPersonas}>{T.verPersonas}</button>}</div>
              <ul className={ui.equipos}>
                {tarjetas.map(t => (
                  <li key={t.teamId}>
                    {(() => { const dentro = (
                      <>
                        <span className={ui.tarjetaCab}><span className={ui.mono} aria-hidden="true">{t.inicial}</span><span className={ui.tarjetaNombre}>{t.nombre}</span></span>
                        <span className={ui.personas}>{t.personas}<small>{t.personas === 1 ? 'persona' : 'personas'}</small></span>
                        <span className={ui.tarjetaT}>{proximoCubiertos(t.cubiertos, t.cupos)}</span>
                        {t.confirmados !== null && <span className={ui.tarjetaT}>{confirmadosN(t.confirmados)}</span>}
                      </>
                    ); return p.onAbrirEquipo
                      ? <button type="button" className={ui.tarjeta} onClick={() => p.onAbrirEquipo!(t.teamId)} {...teamColorProps(t.color)}>{dentro}</button>
                      : <div className={`${ui.tarjeta} ${ui.estatica}`} {...teamColorProps(t.color)}>{dentro}</div> })()}
                  </li>
                ))}
              </ul>
            </>
          )}

          {siguientes.length > 0 && (
            <>
              <div className={ui.seccionFila}><h2 className={ui.seccion}>{T.despues}</h2>{p.onVerServicios && <button type="button" className={ui.enlace} onClick={p.onVerServicios}>{T.verTodos}</button>}</div>
              <ul className={ui.lista}>{siguientes.map(f => <Fila key={f.servicioId} f={f} onAbrir={p.onAbrirServicio ? id => p.onAbrirServicio!(id) : undefined} />)}</ul>
            </>
          )}

          {p.comunidad === undefined && cumples.length > 0 && (
            <>
              <h2 className={ui.seccion}>{T.cumpleanos}</h2>
              <ul className={ui.lista}>
                {cumples.map(c => { const f = semana.find(x => +x.slice(5, 7) === c.mes && +x.slice(8, 10) === c.dia) ?? '', b = bloqueFecha(f); return b ? <FilaInformativa key={c.id} fecha={{ diaSemana: b.dow, dia: String(b.dia), mes: b.mes }} titulo={c.nombre} detalle={T.cumpleanosEtiqueta} /> : null })}
              </ul>
            </>
          )}
        </>
      )}</Fundido>
    </div>
  )
}
