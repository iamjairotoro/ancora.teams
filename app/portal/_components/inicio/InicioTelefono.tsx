'use client'
// El Inicio del portal en TELÉFONO (mockup Home-Usuario-C). De arriba hacia abajo: la fecha sola (el botón «Modo Admin» / «Modo Líder» vive en la barra superior del portal, PortalBarraSuperior) y «Hola, {nombre}» con «Hoy» y el selector de mes a la derecha (como en el Home admin: el mes queda pegado a la tira); la tira de días (prototipo docs/mockups/index.html: un punto bajo el número marca
// servicio o fecha bloqueada; al tocar un día aparece su tarjeta con SU servicio y SUS bloqueos; solo SUS convocatorias y ensayos y los días que bloqueó en cualquiera de sus equipos); las fichas de sus equipos (las mismas de «Mis equipos» del Perfil); «Próximos» con la ficha grande
// del más cercano y filas para los siguientes (FichaPortal, la misma de Servicios); «Favoritos» como fichas que se deslizan (solo con acceso a la biblioteca); y, al final y solo si hay alguno esa semana, una fila discreta de cumpleaños (día y mes, nunca el año).
// La lógica sale de lib/home/* y lib/portal/* (puras, con pruebas). El escritorio sigue con Inicio.tsx de siempre.
import Fundido, { useSeFunde } from '@/components/movil/Fundido'
import { Heart } from 'lucide-react'
import TiraDias from '@/components/home/TiraDias'
import { FilaInformativa } from '@/components/servicio-movil/FichaServicio'
import { semanaDe } from '@/lib/home/calendario'
import { diasConBloqueo, entradasVigentesPorDia, puntoDelDia, tituloDelDia } from '@/lib/home/tira'
import type { FichaFavorita } from '@/lib/home/favoritos'
import { proximosServicios, bloqueFecha } from '@/lib/portal/inicio'
import { filasDeServicios, type FilaPortal } from '@/lib/portal/listaServicios'
import { cumpleanosDeLaSemana, type Cumple } from '@/lib/portal/cumpleanos'
import { hoyEnSantiago } from '@/lib/portal/fechas'
import { TEXTOS_HOME_NUEVO as T } from '@/lib/textos/homeNuevo'
import { TEXTOS_TIRA as TT } from '@/lib/textos/tiraDias'
import FichaPortal from '../servicios/FichaPortal'
import MisEquipos from '../perfil/MisEquipos'
import type { EntradaInicioPortal } from './Inicio'
import { useAhora } from './useAhora'
import PanelDiaUsuario, { type BloqueosDelPortal } from './PanelDiaUsuario'
import sk from '@/components/servicio-movil/esqueleto.module.css'
import ui from './inicio-telefono.module.css'

const NB = '\u00a0'

export interface EquipoDeLaPersona { id: string; name: string; color: string | null }

function EsqueletoFavoritas() {
  const ref = useSeFunde<HTMLUListElement>()
  return (
    <ul ref={ref} className={`${ui.favoritas} ${sk.enFila}`} aria-busy="true" aria-label={T.cargandoFavoritos}>
      {[0, 1, 2].map(i => <li key={i} aria-hidden="true"><div className={ui.fav}><span className={sk.forma}>{NB}</span><span className={`${sk.forma} ${sk.corta}`}>{NB}</span></div></li>)}
    </ul>
  )
}

export default function InicioTelefono({ nombre, entradas, cumpleanos, equipos, favoritas, favoritasCargando = false, bloqueos, token, onFilasBloqueos, onRecargarBloqueos, onAbrirServicio, onIrServicios, onAbrirCancion, onVerFavoritas, avisos, comunidad }: {
  /** La franja de «Activa los avisos» (o nada): justo debajo de la tira de días; el espaciado lo pone el «gap» de la pantalla, igual que entre las demás tarjetas. */
  avisos?: React.ReactNode
  /** El bloque «Comunidad»: sin definir = la fila de cumpleaños de siempre; null = aún no se sabe (no se dibuja ninguna); si viene, la reemplaza. */
  comunidad?: React.ReactNode
  nombre: string
  entradas: EntradaInicioPortal[]
  cumpleanos: Cumple[]
  /** Los equipos activos de la persona (chips arriba a la derecha). */
  equipos: EquipoDeLaPersona[]
  /** Las fichas de favoritas; null = sin acceso a la biblioteca (no hay sección). */
  favoritas: FichaFavorita[] | null
  /** Vienen en camino: se muestra su lugar, nunca «aún no tienes». */
  favoritasCargando?: boolean
  /** Sus bloqueos de fecha (las filas de /api/portal/bloqueos, que viven en PortalApp) y cómo guardarlas. */
  bloqueos: BloqueosDelPortal
  token: string | null
  onFilasBloqueos: (f: (prev: any[]) => any[]) => void
  onRecargarBloqueos: () => Promise<unknown> | void
  onAbrirServicio: (servicioId: string, equipoId?: string | null) => void
  onIrServicios: () => void
  onAbrirCancion: (id: string) => void
  onVerFavoritas: () => void
}) {
  const ahora = useAhora(), hoy = hoyEnSantiago(ahora)
  const { destacado, siguientes } = proximosServicios(entradas, ahora)
  const ids = new Set([destacado, ...siguientes].filter(Boolean).map(g => g!.service.id))
  const filas = filasDeServicios(entradas.filter(e => ids.has(e.service.id))) as FilaPortal[]
  const porDia = entradasVigentesPorDia(entradas), bloqueados = bloqueos.estado === 'ok' ? diasConBloqueo(bloqueos.filas) : new Set<string>()      // sin bloqueos cargados no se marca ninguno
  const revisando = bloqueos.estado === 'cargando'      // aún no se sabe qué días están bloqueados: la tira no marca NINGÚN día (ni con servicio) y la tarjeta dice que se está revisando
  const semana = semanaDe(hoy).map(d => d.fecha)
  const cumples = cumpleanosDeLaSemana(cumpleanos, semana)
  return (
    <div className={ui.pantalla} data-bloques="">
      <h1 className={ui.soloLector}>{T.tituloUsuario}</h1>      {/* «Inicio» ya no se ve; el título de la pantalla es el saludo. Queda para lectores de pantalla. */}
      <TiraDias hoy={hoy} titulo={TT.tituloUsuario} ayuda={TT.ayudaUsuario}
        cabecera={controles => (
          <div className={ui.cab}>
            <p className={ui.fecha}>{tituloDelDia(hoy)}</p>
            <p className={ui.saludo}>{T.hola(nombre)}</p>
            {controles}
          </div>
        )}
        punto={f => revisando ? null : puntoDelDia({ servicio: porDia.has(f), bloqueado: bloqueados.has(f), prioridad: 'bloqueo' })}
        clavePanel={f => (revisando ? 'revisando' : bloqueados.has(f) ? 'bloqueado' : 'libre')}
        panel={f => <PanelDiaUsuario fecha={f} hoy={hoy} entradas={porDia.get(f) ?? []} token={token} bloqueos={bloqueos} onFilas={onFilasBloqueos} onRecargar={onRecargarBloqueos} onAbrirServicio={onAbrirServicio} />} />

      {avisos}

      {equipos.length > 0 && <MisEquipos equipos={equipos.map(e => ({ ...e, posiciones: [] }))} sinTitulo etiqueta={T.tusEquipos} />}

      <div className={ui.seccionFila}><h2 className={ui.seccion}>{T.proximos}</h2><button type="button" className={ui.enlace} onClick={onIrServicios}>{T.verTodos}</button></div>
      {filas.length === 0 ? <p className={ui.vacio}>{T.sinProximos}</p> : (
        <ul className={ui.lista}>{filas.map((f, i) => <FichaPortal key={f.servicioId} f={f} grande={i === 0} onAbrir={x => onAbrirServicio(x.servicioId, x.equipoId)} />)}</ul>
      )}

      {comunidad}

      {favoritas && (
        <>
          <div className={ui.seccionFila}><h2 className={ui.seccion}>{T.favoritos}</h2><button type="button" className={ui.enlace} onClick={onVerFavoritas}>{T.verTodas}</button></div>
          <Fundido>{favoritasCargando ? (
            <EsqueletoFavoritas />
          ) : favoritas.length === 0 ? <p className={ui.vacio}>{T.sinFavoritos}</p> : (
            <ul className={ui.favoritas}>
              {favoritas.map(c => (
                <li key={c.id}>
                  <button type="button" className={ui.fav} onClick={() => onAbrirCancion(c.id)} aria-label={`${c.nombre}${c.detalle ? `, ${c.detalle}` : ''}`}>
                    <span className={ui.favTop}><span className={ui.favNombre}>{c.nombre}</span><Heart size="1rem" className={ui.corazon} fill="currentColor" aria-hidden="true" /></span>
                    {c.detalle && <span className={ui.favDetalle}>{c.detalle}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}</Fundido>
        </>
      )}

      {comunidad === undefined && cumples.length > 0 && (
        <>
          <h2 className={ui.seccion}>{T.cumpleanos}</h2>
          <ul className={ui.lista}>
            {cumples.map(c => {
              const f = semana.find(x => +x.slice(5, 7) === c.mes && +x.slice(8, 10) === c.dia) ?? '', b = bloqueFecha(f)
              return b ? <FilaInformativa key={c.id} fecha={{ diaSemana: b.dow, dia: String(b.dia), mes: b.mes }} titulo={c.nombre} detalle={T.cumpleanosEtiqueta} /> : null
            })}
          </ul>
        </>
      )}
    </div>
  )
}
