'use client'
// «Servicios» del LÍDER en teléfono: las MISMAS pantallas del administrador (lista con el servicio más cercano destacado, ficha de la fecha con la rejilla de equipos y pantalla de equipo: servicio-movil/FichaServicio, PantallaServicio,
// VistaEquipo) con los permisos del líder: en SU equipo abre y cambia herramientas, posiciones y voluntarios; en los demás ve la información, con el candado, y no cambia nada. Sin «Notificar», sin lápiz del
// horario ni «⋯»: eso es de quien administra. «Orden del servicio» solo lo ve quien lidera un equipo con biblioteca (Alabanza), y ahí cambia solo las canciones (SetlistLider).
// Los datos vienen de /api/lider/servicios y /api/lider/servicio, que recortan en el servidor. Un equipo ajeno se dibuja con EquipoAjeno, que no recibe ni importa nada que escriba; el único bloque que escribe es EquipoPropio,
// y cada escritura la vuelve a autorizar el servidor.
import Deslizar from '@/components/movil/Deslizar'
import Fundido from '@/components/movil/Fundido'
import { herramientaActiva } from '@/lib/portal/herramientas'
import ErrorDeCarga from '../ErrorDeCarga'
import ChecklistLider from '../servicio-movil/ChecklistLider'
import BarraSuperior from '../servicio-movil/BarraSuperior'
import EsqueletoLista from '../servicio-movil/EsqueletoLista'
import EsqueletoServicio from '../servicio-movil/EsqueletoServicio'
import FichaServicio from '../servicio-movil/FichaServicio'
import { HeroServicio, RejillaEquipos } from '../servicio-movil/PantallaServicio'
import lista from '../servicio-movil/lista.module.css'
import pantallas from '../servicio-movil/pantallas.module.css'
import EquipoAjeno from './EquipoAjeno'
import EquipoPropio, { type Vista } from './EquipoPropio'
import GestionarEquipoLider from './GestionarEquipoLider'
import { quitarHerramientaLider } from './quitarHerramienta'
import { avisar } from '@/lib/ventanas/ventanas'
import { ListMusic } from 'lucide-react'
import SetlistLider from './SetlistLider'
import PantallaHorario from './PantallaHorario'
import PantallaNotas from './PantallaNotas'
import { cuentasDelServicio, tarjetaDe } from './datosVista'
import SoloLectura from '@/components/SoloLectura'
import { useCarga, type Carga } from './useCarga'
import { fechaLarga } from '@/lib/home/hoy'
import { fechaDeFicha } from '@/lib/admin/listaServicios'
import { fechaMedia } from '@/lib/admin/servicioMovil'
import { diasHasta } from '@/lib/portal/fechas'
import type { EquipoLider, ServicioDeLista } from '@/lib/lider/servicioLider'
import { TEXTOS_SERVICIO as TA, abrirFila, enDiasTexto } from '@/lib/textos/servicio'
import { TEXTOS_LIDER as T, TEXTOS_LIDER_EDICION as TE } from '@/lib/textos/servicioLider'
import ui from './lider-movil.module.css'

export interface DestinoLider { servicio?: string | null; equipo?: string | null; vista?: Vista | null; ref?: string | null }

function Falla({ c, onReintentar }: { c: Carga<unknown>; onReintentar: () => void }) {
  if (c.estado === 'prohibido') return <p className={lista.vacioA}>{T.sinAcceso}</p>
  return <ErrorDeCarga compacto titulo={T.noSePudoCargar} cuerpo={T.noSePudoCargarCuerpo} onReintentar={onReintentar} />
}

function ListaServicios({ irA }: { irA: (d: DestinoLider) => void }) {
  const [c, recargar, deGuardado] = useCarga<{ servicios: ServicioDeLista[]; colorEquipo?: string | null }>('/api/lider/servicios', 'liderServicios')
  return (
    <SoloLectura activo={deGuardado} atenuar>
    <div className={lista.raiz}>
      <div className={lista.cab}><h1 className={lista.titulo}>{TA.titulo}</h1></div>
      <Fundido>{c.estado === 'cargando' ? <EsqueletoLista seccion />
        : c.estado !== 'ok' ? <div className={lista.vacio}><Falla c={c} onReintentar={recargar} /></div>
        : c.datos.servicios.length === 0 ? <div className={lista.vacio}><p className={lista.vacioT}>{T.sinServicios}</p></div>
        : (
          <>
            <h2 className={lista.seccion}>{TA.proximos}</h2>
            <ul className={lista.lista}>
              {c.datos.servicios.map((s, i) => {
                const f = fechaDeFicha(s.fecha)
                return <FichaServicio key={s.id} grande={i === 0} fecha={f} nombre={s.titulo} horario={s.horas} enDias={i === 0 ? enDiasTexto(diasHasta(s.fecha)) : null} color={i === 0 ? c.datos.colorEquipo ?? null : null} ariaLabel={abrirFila(s.titulo, f.cuando)} onAbrir={() => irA({ servicio: s.id })} />
              })}
            </ul>
          </>
        )}</Fundido>
    </div>
    </SoloLectura>
  )
}

const TIPO_DE_VISTA: Record<Exclude<Vista, 'equipo'>, string> = { checklist: 'checklist', horario: 'schedule', notas: 'notes', orden: 'setlist' }

function DetalleServicio({ id, equipoId, vista: vistaPedida, refId, irA }: { id: string; equipoId: string | null; vista: Vista | null; refId: string | null; irA: (d: DestinoLider) => void }) {
  // El enlace a una herramienta apagada en este entorno se ignora (cae en el equipo o el servicio; lib/portal/herramientas.ts).
  const vista = vistaPedida && vistaPedida !== 'equipo' && !herramientaActiva(TIPO_DE_VISTA[vistaPedida]) ? null : vistaPedida
  const [c, recargar] = useCarga<{ servicio: ServicioDeLista; cerrado: boolean; setlist?: boolean; equipos: EquipoLider[] }>(`/api/lider/servicio?id=${encodeURIComponent(id)}`)
  if (c.estado === 'cargando') return <EsqueletoServicio />
  if (c.estado !== 'ok') return <div className={pantallas.raiz}><BarraSuperior atras={{ etiqueta: T.volverAServicios, onClick: () => irA({}) }} /><Falla c={c} onReintentar={recargar} /></div>
  const { servicio, equipos, cerrado, setlist } = c.datos
  const subtitulo = `${fechaLarga(servicio.fecha)} · ${servicio.horas}`
  const equipo = equipoId ? equipos.find(e => e.id === equipoId) ?? null : null
  const propio = equipo?.tuEquipo ? equipo : null
  const alServicio = () => irA({ servicio: id })

  if (vista === 'orden') {      // el setlist: solo quien lidera un equipo con biblioteca (Alabanza); el servidor lo vuelve a comprobar
    return (
      <div className={pantallas.raiz}>
        <BarraSuperior atras={{ texto: fechaMedia(servicio.fecha), etiqueta: TA.volverAlServicio, onClick: alServicio }} />
        {setlist ? <SetlistLider servicioId={id} /> : <p className={ui.mensaje}>{T.sinAcceso}</p>}
      </div>
    )
  }
  if (vista) {
    // Una herramienta de SU equipo (checklist, horario, notas) o «Gestionar equipo»: vuelve a la pantalla de ese equipo.
    const propios = equipos.filter((e): e is Extract<EquipoLider, { tuEquipo: true }> => e.tuEquipo)
    const herramienta = propios.flatMap(e => e.herramientas).find(h => h.id === refId)
    const gestionado = propios.find(e => e.id === refId)
    const dueno = vista === 'equipo' ? gestionado : propios.find(e => e.herramientas.some(h => h.id === refId))
    const quitar = herramienta && dueno ? async () => { const r = await quitarHerramientaLider(dueno.id, herramienta.tipo); if (r === 'cancelado') return; if (r) { await avisar(r); return } recargar(); irA({ servicio: id, equipo: dueno.id }) } : undefined
    return (
      <div className={pantallas.raiz}>
        <BarraSuperior atras={{ texto: dueno?.nombre ?? fechaMedia(servicio.fecha), etiqueta: TA.volverAlServicio, onClick: () => irA({ servicio: id, equipo: dueno?.id ?? null }) }} />
        {vista === 'checklist' && herramienta?.tipo === 'checklist' ? <Fundido><ChecklistLider servicioId={id} herramientaId={herramienta.id} nombre={herramienta.nombre} onQuitarHerramienta={quitar} /></Fundido>
          : vista === 'horario' && herramienta?.tipo === 'schedule' ? <PantallaHorario servicioId={id} herramientaId={herramienta.id} onQuitarHerramienta={quitar} />
          : vista === 'notas' && herramienta?.tipo === 'notes' ? <PantallaNotas servicioId={id} herramientaId={herramienta.id} onQuitarHerramienta={quitar} />
          : vista === 'equipo' && gestionado ? <GestionarEquipoLider equipoId={gestionado.id} nombre={gestionado.nombre} color={gestionado.color ?? null} onCambio={recargar} />
          : <p className={ui.mensaje}>{T.sinAcceso}</p>}
      </div>
    )
  }
  if (equipoId) {
    return (
      <div className={pantallas.raiz}>
        <BarraSuperior atras={{ texto: fechaMedia(servicio.fecha), etiqueta: TA.volverAlServicio, onClick: alServicio }} />
        {propio ? <EquipoPropio equipo={propio} servicioId={id} fecha={servicio.fecha} subtitulo={subtitulo} cerrado={cerrado} onCambio={recargar} irA={(v, ref) => irA({ servicio: id, equipo: propio.id, vista: v, ref })} />
          : equipo && !equipo.tuEquipo ? <EquipoAjeno equipo={equipo} subtitulo={subtitulo} />
          : <div className={pantallas.vacio}><p className={pantallas.vacioT}>{TA.equipoNoEncontrado}</p><button type="button" className={pantallas.enlace} onClick={alServicio}>{TA.volverAlServicio}</button></div>}
      </div>
    )
  }
  const r = cuentasDelServicio(equipos)
  return (
    <div className={pantallas.raiz}>
      <BarraSuperior atras={{ etiqueta: T.volverAServicios, onClick: () => irA({}) }} />
      <HeroServicio fecha={servicio.fecha} horas={servicio.horas} confirmados={r.confirmados} asignados={r.asignados} vacantes={r.vacantes} porcentaje={r.porcentaje} estado={null}>
        <p className={ui.notaEquipo} style={{ marginTop: '0.875rem' }}>{TE.convocaServicio}</p>
        {setlist && <div className={pantallas.botones}><button type="button" className={`${pantallas.boton} anc-bt`} onClick={() => irA({ servicio: id, vista: 'orden' })}><ListMusic className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">{TA.ordenDelServicio}</span></button></div>}
      </HeroServicio>
      <h2 className={pantallas.seccion}>{TA.equipos}</h2>
      {equipos.length === 0 ? <div className={pantallas.vacio}><p className={pantallas.vacioT}>{TA.sinEquipos}</p></div> : (
        <>
          <p className={pantallas.ayuda}>{T.equiposAyuda}</p>
          <RejillaEquipos equipos={equipos.map(tarjetaDe)} onAbrir={teamId => irA({ servicio: id, equipo: teamId })} />
        </>
      )}
    </div>
  )
}

export default function ServiciosLider({ servicioId, equipoId, vista, refId, irA }: { servicioId: string | null; equipoId: string | null; vista: Vista | null; refId: string | null; irA: (d: DestinoLider) => void }) {
  // Lista → servicio → equipo → herramienta: entran desde la derecha y «‹» las saca hacia la derecha (Deslizar); el atrás del sistema, sin animación nuestra.
  const nivel = !servicioId ? 0 : vista === 'orden' ? 2 : vista ? 3 : equipoId ? 2 : 1
  return <Deslizar clave={[servicioId, equipoId, vista, refId].map(x => x ?? '').join('/')} nivel={nivel}>{servicioId ? <Fundido key={servicioId}><DetalleServicio id={servicioId} equipoId={equipoId} vista={vista} refId={refId} irA={irA} /></Fundido> : <ListaServicios irA={irA} />}</Deslizar>
}
