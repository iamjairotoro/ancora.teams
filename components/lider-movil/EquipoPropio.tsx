'use client'
// SU equipo en el servicio, para el líder: la MISMA pantalla del administrador (servicio-movil/VistaEquipo) con los permisos del líder sobre su propio equipo: abrir sus herramientas, añadir las que falten, «Gestionar equipo» y tocar una
// posición para abrir su ventana (HojaPosicionLider: cupos, personas y asignar). Es el ÚNICO bloque que escribe (por lib/lider/cliente → /api/lider/*, que decide en el servidor si puede); la ventana solo le avisa. «Notificar» no
// también «Notificar a N nuevos» (misma posición que la del administrador: después de las posiciones y antes de las herramientas): llama a /api/send-invites con el equipo, y el servidor decide si puede (líder de ESTE equipo, equipo
// activo, convocatoria abierta). Antes de enviar pregunta en la misma hoja que el administrador (el correo no se puede retirar).
import { herramientaActiva } from '@/lib/portal/herramientas'
import { usePrecargaChecklist } from '@/lib/cache/memoriaMovil'
import { SlidersHorizontal, X } from 'lucide-react'
import { useId, useState } from 'react'
import HojaBase from '../admin-movil/HojaBase'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { enviar } from '@/lib/lider/cliente'
import { TIPOS_HERRAMIENTA, type EquipoPropio as Datos, type TipoHerramienta } from '@/lib/lider/servicioLider'
import { fechaCorta } from '@/lib/admin/servicioMovil'
import { TEXTOS_LIDER_EDICION as TE, TEXTOS_LIDER_SERVICIO as TS } from '@/lib/textos/servicioLider'
import { TEXTOS_SERVICIO as TSV, notificarNuevos, voluntariosN } from '@/lib/textos/servicio'
import pantallas from '../servicio-movil/pantallas.module.css'
import VistaEquipo from '../servicio-movil/VistaEquipo'
import { HojaConfirmarNotificar } from '../servicio-movil/HojasServicio'
import { TIPO_DE_HERRAMIENTA, cuentasDe, nombreDeTipo, posicionesVista, resumenDe } from './datosVista'
import HojaPosicionLider from './HojaPosicionLider'
import ui from './lider-movil.module.css'
import Presente from '@/components/Presente'
import { anotarCambioDePosicion } from '@/lib/posicion/avisarCambio'
import type { PosicionPropia } from '@/lib/lider/servicioLider'

export type Vista = 'checklist' | 'horario' | 'notas' | 'equipo' | 'orden'
const NOMBRE_TIPO: Record<TipoHerramienta, string> = { checklist: TE.tipoChecklist, schedule: TE.tipoHorario, notes: TE.tipoNotas }
const VISTA_DE: Record<TipoHerramienta, Vista> = { checklist: 'checklist', schedule: 'horario', notes: 'notas' }
const Titulo = ({ id, children }: { id: string; children: React.ReactNode }) => <h2 id={id} className={hoja.titulo}>{children}</h2>

function HojaHerramienta({ faltan, onElegir, onCerrar }: { faltan: TipoHerramienta[]; onElegir: (t: TipoHerramienta) => void; onCerrar: () => void }) {
  const id = useId()
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} cabeza={<Titulo id={id}>{TE.agregarHerramienta}</Titulo>}>
      {cerrar => (
        <>
          <ul className={pantallas.listaHoja}>{faltan.map(t => <li key={t}><button type="button" className={pantallas.filaHoja} onClick={() => cerrar(() => onElegir(t))}>{NOMBRE_TIPO[t]}</button></li>)}</ul>
          <button type="button" className={`anc-bt anc-bt--s ${ui.cancelarHoja}`} onClick={() => cerrar()}><X className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">Cancelar</span></button>
        </>
      )}
    </HojaBase>
  )
}

export default function EquipoPropio({ equipo, servicioId, fecha, subtitulo, cerrado, irA, onCambio }: { equipo: Datos; servicioId: string; fecha: string; subtitulo: string; cerrado: boolean; irA: (v: Vista, ref: string) => void; onCambio: () => void }) {
  const [abierta, setAbierta] = useState<string | null>(null)      // la posición cuya ventana está abierta (se vuelve a buscar en equipo.posiciones: siempre al día)
  const [hojaHerr, setHojaHerr] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [hojaNotif, setHojaNotif] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; problema: boolean } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const tiene = new Set(equipo.herramientas.map(h => h.tipo)), faltan = TIPOS_HERRAMIENTA.filter(t => herramientaActiva(t) && !tiene.has(t))
  usePrecargaChecklist(servicioId, herramientaActiva('checklist') ? equipo.herramientas.filter(h => h.tipo === 'checklist').map(h => h.id) : [])      // que al tocar «Checklist» ya esté
  const hacer = async (r: ReturnType<typeof enviar>) => { setOcupado(true); setError(null); const x = await r; setOcupado(false); if (x.ok) onCambio(); else { setError(x.error); onCambio() }; return x.ok }
  const asignar = async (pos: PosicionPropia, slot: number, persona: string | null) => { const antes = pos.slots.find(x => x.slot === slot)?.persona?.id; if (await hacer(enviar('asignar', { servicio: servicioId, posicion: pos.id, slot, persona }))) anotarCambioDePosicion(servicioId, [antes, persona]) }      // a quien ya confirmó se le avisa una sola vez, al terminar de ajustar
  const c = cuentasDe(equipo)
  // «Notificar a N nuevos»: solo a este equipo. Los errores del servidor se dicen en palabras (403 sin permiso, 409 convocatoria cerrada); nunca el texto técnico.
  const notificar = async () => {
    if (enviando) return
    setEnviando(true); setError(null); setAviso(null)
    try {
      const r = await fetch('/api/send-invites', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ serviceId: servicioId, teamId: equipo.id }) })
      const d = await r.json().catch(() => null)
      if (r.ok && d && typeof d.message === 'string' && d.resumen) setAviso({ texto: d.message, problema: d.resumen.fallaron > 0 || d.resumen.omitidos > 0 })
      else setError(r.status === 403 ? TE.noPuedesConvocar : r.status === 409 ? TE.convocatoriaCerrada : TE.noSeEnvio)
    } catch { setError(TE.noSeEnvio) }
    setEnviando(false); onCambio()
  }
  const posicion = abierta ? equipo.posiciones.find(p => p.id === abierta) ?? null : null
  const tipoDe = (id: string) => equipo.herramientas.find(h => h.id === id)?.tipo

  return (
    <>
      <VistaEquipo nombre={equipo.nombre} color={equipo.color} subtitulo={subtitulo} resumen={resumenDe(c)} vacantes={c.vacantes} tuEquipo
        herramientas={equipo.herramientas.map(h => ({ clave: h.id, tipo: TIPO_DE_HERRAMIENTA[h.tipo], nombre: nombreDeTipo(h.tipo) }))}
        onAbrirHerramienta={id => { const t = tipoDe(id); if (t) irA(VISTA_DE[t], id) }} onAnadirHerramienta={faltan.length > 0 ? () => setHojaHerr(true) : undefined}
        tituloVoluntarios={voluntariosN(c.asignados, c.cupos)} accionVoluntarios={<button type="button" className="anc-bt anc-bt--s" onClick={() => irA('equipo', equipo.id)}><SlidersHorizontal className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">{TS.gestionarEquipo}</span></button>}
        ayudaPosiciones={TS.ayudaPosiciones} sinPosiciones={TS.sinPosiciones} posiciones={posicionesVista(equipo)} onAbrirPosicion={setAbierta} pie={<p className={ui.notaEquipo}>{TE.convoca}</p>}>
        {cerrado && <p className={ui.avisoCerrado}>{TE.cerrado}{equipo.nuevos > 0 ? ` ${TE.cerradaConPendientes}` : ''}</p>}
        {error && <p className={ui.error} role="alert" style={{ padding: 0 }}>{error}</p>}
        {aviso && <p className={aviso.problema ? ui.error : ui.notaEquipo} role={aviso.problema ? 'alert' : 'status'} style={{ padding: 0 }}>{aviso.texto}</p>}
        {!cerrado && equipo.nuevos > 0 && (
          <div className={pantallas.pie}>
            <button type="button" className={pantallas.boton} disabled={enviando || ocupado} onClick={() => setHojaNotif(true)}>{enviando ? TSV.enviando : notificarNuevos(equipo.nuevos)}</button>
          </div>
        )}
        {!cerrado && equipo.nuevos === 0 && c.asignados > 0 && <p className={ui.notaEquipo}>{TE.nadieNuevo}</p>}
      </VistaEquipo>
      <Presente abierta={hojaNotif}>{() => <HojaConfirmarNotificar nuevos={equipo.nuevos} onCerrar={() => setHojaNotif(false)} onConfirmar={notificar} />}</Presente>
      <Presente abierta={!!posicion} valor={posicion}>{posicion => posicion && <HojaPosicionLider posicion={posicion} equipo={equipo.nombre} fecha={fechaCorta(fecha).split(' ').slice(1).join(' ') || fecha} integrantes={equipo.integrantes} cerrado={cerrado} ocupado={ocupado} onCerrar={() => setAbierta(null)}
        onCupos={n => hacer(enviar('cupos', { servicio: servicioId, posicion: posicion.id, cupos: n }))}
        onElegir={(slot, persona) => asignar(posicion, slot, persona)}
        onQuitar={slot => asignar(posicion, slot, null)} />}</Presente>
      <Presente abierta={hojaHerr}>{() => <HojaHerramienta faltan={faltan} onCerrar={() => setHojaHerr(false)} onElegir={tipo => hacer(enviar('herramientas', { accion: 'agregar', equipo: equipo.id, tipo }))} />}</Presente>
    </>
  )
}
