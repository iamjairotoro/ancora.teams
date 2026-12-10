'use client'
// El flujo de fecha del Home de usuario en teléfono (mockup docs/mockups/bloquear-fecha-flujo.html): una hoja con «Seleccionar equipo» y «Bloquear fecha», la lista de equipos (uno o más), la ventana del motivo
// obligatorio y la tarjeta con el estado guardado. Aquí no hay red: quien lo usa (PanelDiaUsuario) guarda por /api/portal/bloqueos y pasa `ocupado` / `error`. Solo teléfono (≤ 768 px) y detrás del interruptor de lib/portal/fechaFlujo.ts.
import { useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { tituloDelDia, MOTIVOS_RAPIDOS } from '@/lib/home/tira'
import { avisoConflicto, contadorMotivo, equiposElegidos, motivoCambio, MOTIVO_MAX, ofreceSeleccionar, puedeConfirmar, puedeGuardarMotivo, textoSirves, type EquipoFecha, type EstadoFecha } from '@/lib/portal/fechaFlujo'
import { TEXTOS_FECHA as T } from '@/lib/textos/bloqueoFecha'
import VentanaCentrada from '@/components/ventanas/VentanaCentrada'
import Presente from '@/components/Presente'
import HojaInferior from './HojaInferior'
import tira from './tira-dias.module.css'
import ui from './fecha-flujo.module.css'

export type { EstadoFecha }

const dia = (fecha: string) => tituloDelDia(fecha).toLowerCase()
const diaCorto = (fecha: string) => tituloDelDia(fecha).toLowerCase().split(' ').slice(0, 2).join(' ')

type Props = { fecha: string; equipos: EquipoFecha[]; asignados: string[]; /** Opcional: lo que se muestra entre el título y los botones de la primera etapa (Disponibilidad pone ahí el servicio del día). */ contexto?: ReactNode; marcadosIniciales?: string[]; ocupado?: boolean; error?: string | null; onSirve: (ids: string[]) => void; onBloquear: () => void; onCerrar: () => void }

export default function HojaFecha({ abierta, ...props }: Props & { abierta: boolean }) {
  return <HojaInferior abierta={abierta} etiqueta={dia(props.fecha)} onCerrar={props.onCerrar} columna><Contenido {...props} /></HojaInferior>
}

function Contenido({ fecha, equipos, asignados, contexto, marcadosIniciales, ocupado = false, error = null, onSirve, onBloquear, onCerrar }: Props) {
  const [etapa, setEtapa] = useState<'elegir' | 'equipos'>(marcadosIniciales ? 'equipos' : 'elegir')
  const [marcados, setMarcados] = useState<string[]>(marcadosIniciales ?? [])
  const alternar = (id: string) => setMarcados(m => m.includes(id) ? m.filter(x => x !== id) : [...m, id])
  const elegidos = equiposElegidos(equipos, marcados), nombres = elegidos.map(e => e.name)
  const conflicto = avisoConflicto(asignados.filter(a => !nombres.includes(a)))
  const confirmable = puedeConfirmar(equipos.length, marcados.length)

  if (etapa === 'equipos') return (
    <>
      <div className={tira.hojaCabeza}><h3 className={tira.hojaTitulo}>{T.equiposTitulo(diaCorto(fecha))}</h3></div>
      <div className={tira.hojaCuerpo}>
        <p className={ui.rotulo} id="fecha-equipos-rotulo">{T.tusEquipos}</p>
        <div role="group" aria-labelledby="fecha-equipos-rotulo" className={ui.lista}>
          {equipos.map(e => {
            const on = marcados.includes(e.id)
            return (
              <button key={e.id} type="button" role="checkbox" aria-checked={on} className={ui.fila} onClick={() => alternar(e.id)}>
                <span {...(e.color ? { 'data-team': e.color } : {})} className={ui.punto} aria-hidden="true" />
                <span className={ui.nombre}>{e.name}</span>
                <span className={ui.caja} aria-hidden="true">{on && <Check size="1rem" />}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className={tira.hojaPie}>
        <p className={tira.hojaAyuda} aria-live="polite">
          {marcados.length >= equipos.length ? T.todosAyuda : nombres.length ? <>{T.servirasEn(nombres)}</> : T.equiposAyuda}
        </p>
        {conflicto && <p className={ui.conflicto} role="status">{conflicto}</p>}
        {error && <p className={ui.conflicto} role="alert">{error}</p>}
        <div className={tira.fila2}>
          <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={() => marcadosIniciales ? onCerrar() : setEtapa('elegir')}>{marcadosIniciales ? T.cancelar : T.volver}</button>
          <button type="button" className="anc-bt anc-bt--p anc-bt--c" disabled={!confirmable || ocupado} aria-busy={ocupado || undefined} onClick={() => onSirve(marcados)}>{confirmable ? T.confirmarCon(nombres) : T.confirmar}</button>
        </div>
      </div>
    </>
  )

  const unoSolo = !ofreceSeleccionar(equipos)
  return (
    <>
      <div className={tira.hojaCabeza}>
        <h3 className={tira.hojaTitulo}>{unoSolo ? T.unEquipoTitulo(dia(fecha)) : dia(fecha)}</h3>
        <p className={tira.hojaAviso}>{unoSolo ? (equipos.length === 1 ? T.unEquipoTexto(equipos[0].name) : T.motivoTextoVarios) : T.pregunta}</p>
      </div>
      {contexto && <div className={tira.hojaCuerpo}>{contexto}</div>}
      <div className={tira.hojaPie}>
        {unoSolo ? (
          <div className={tira.fila2}>
            <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={onCerrar}>{T.cancelar}</button>
            <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={onBloquear}>{T.bloquear}</button>
          </div>
        ) : (
          <div className={ui.opciones}>
            <button type="button" className={ui.opcion} onClick={() => setEtapa('equipos')}><b>{T.seleccionar}</b><span>{T.seleccionarAyuda}</span></button>
            <button type="button" className={ui.opcion} onClick={onBloquear}><b>{T.bloquear}</b><span>{T.bloquearAyuda}</span></button>
            <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={onCerrar}>{T.cancelar}</button>
          </div>
        )}
      </div>
    </>
  )
}

/** La ventana del motivo obligatorio: «Bloquear fecha» queda apagado hasta que haya texto (los chips solo rellenan el campo). */
export function VentanaMotivo({ abierta, fecha, equipos, inicial = '', editando = false, ocupado = false, error = null, onGuardar, onVolver }: { abierta: boolean; fecha: string; equipos: EquipoFecha[]; inicial?: string; /** «Editar motivo»: abre con el motivo guardado y «Bloquear fecha» sigue apagado mientras no cambie. */ editando?: boolean; ocupado?: boolean; error?: string | null; onGuardar: (motivo: string) => void; onVolver: () => void }) {
  return <Presente abierta={abierta}>{() => <CuerpoMotivo fecha={fecha} equipos={equipos} inicial={inicial} editando={editando} ocupado={ocupado} error={error} onGuardar={onGuardar} onVolver={onVolver} />}</Presente>
}
function CuerpoMotivo({ fecha, equipos, inicial, editando, ocupado, error, onGuardar, onVolver }: { fecha: string; equipos: EquipoFecha[]; inicial: string; editando: boolean; ocupado: boolean; error: string | null; onGuardar: (m: string) => void; onVolver: () => void }) {
  const [texto, setTexto] = useState(inicial), ok = puedeGuardarMotivo(texto, editando ? inicial : null), cuenta = contadorMotivo(texto)
  return (
    <VentanaCentrada controlada sinIcono titulo={T.motivoTitulo(dia(fecha))} texto={equipos.length === 1 ? T.motivoApoyoUno : T.motivoApoyoVarios} compacta onCerrar={onVolver} ocupado={ocupado} error={error}
      botones={[{ texto: T.volver, onClick: onVolver }, { texto: T.bloquear, primario: true, desactivado: !ok, onClick: () => { if (ok) onGuardar(texto.trim()) } }]}>
      <label className={ui.etiquetaMotivo} htmlFor="fecha-motivo">{T.motivoEtiqueta}</label>
      <textarea id="fecha-motivo" className={ui.motivo} value={texto} maxLength={MOTIVO_MAX} rows={2} placeholder={T.motivoPlaceholder} onChange={e => setTexto(e.target.value)} />
      <div className={ui.pieCampo}>
        {!ok ? <p className={ui.ayudaMotivo}>{editando && puedeGuardarMotivo(texto, null) && !motivoCambio(inicial, texto) ? T.motivoSinCambios : T.motivoAyuda}</p> : <span />}
        {cuenta && <p className={`${ui.ayudaMotivo} ${ui.cuentaMotivo}`} aria-live="polite">{cuenta}</p>}
      </div>
      <div className={ui.chips} role="group" aria-label="Motivos rápidos">
        {MOTIVOS_RAPIDOS.map(m => <button key={m} type="button" className={ui.chipMotivo} onClick={() => setTexto(m)}>{m}</button>)}
      </div>
    </VentanaCentrada>
  )
}

/** La tarjeta con el estado guardado (simulado): «Sirves en …» o «Fecha bloqueada», con sus dos acciones. */
export function TarjetaFecha({ estado, equipos, onQuitar, onCambiar }: { estado: EstadoFecha; equipos: EquipoFecha[]; onQuitar: () => void; onCambiar: () => void }) {
  if (estado.tipo === 'libre') return null
  if (estado.tipo === 'sirve') {
    const sirve = equiposElegidos(equipos, estado.equipoIds).map(e => e.name), otros = equipos.filter(e => !estado.equipoIds.includes(e.id)).map(e => e.name)
    return (
      <section className={ui.tarjeta} aria-label={textoSirves(sirve)}>
        <h3 className={ui.tarjetaTitulo}>{textoSirves(sirve)}</h3>
        {otros.length > 0 && <p className={ui.tarjetaTexto}>{T.guardadoVen(otros, `Sirve en ${sirve.join(' y ')}`)}</p>}
        <div className={tira.fila2}>
          <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={onQuitar}>{T.quitar}</button>
          <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={onCambiar}>{T.cambiarEquipo}</button>
        </div>
      </section>
    )
  }
  return (
    <section className={ui.tarjeta} aria-label={T.bloqueada}>
      <h3 className={ui.tarjetaTitulo}>{T.bloqueada}</h3>
      <p className={ui.tarjetaTexto}>{estado.motivo ? T.motivoDe(estado.motivo) : T.sinMotivo}</p>
      <p className={ui.tarjetaTexto}>{T.lideresVen(equipos.map(e => e.name))}</p>
      <div className={tira.fila2}>
        <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={onQuitar}>{T.quitarBloqueo}</button>
        <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={onCambiar}>{T.editarMotivo}</button>
      </div>
    </section>
  )
}
