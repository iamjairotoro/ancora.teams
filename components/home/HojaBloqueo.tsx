'use client'
// La hoja «Bloquear {día}» de la tira de días (prototipo docs/mockups/index.html): motivos rápidos (Trabajo, Familia, Viaje, Estudios) más un campo de texto, con el aviso «Tu motivo lo ven los líderes de tu equipo».
// Bloquea UN día: «Todos» sus equipos (sin teamIds: cubre también uno que se sume después) o «Elegir» (selector compartido, igual que Disponibilidad). Los rangos siguen en Disponibilidad. El motivo sigue siendo opcional y el escrito pesa más que el chip.
// Si guardar falla, la hoja sigue abierta con lo escrito y un aviso. Teléfono: columna (cabecera fija, cuerpo que se desplaza, pie fijo con la ayuda y los botones), así los botones no quedan tapados con varios equipos ni con el teclado.
import { useState } from 'react'
import { MOTIVOS_RAPIDOS, MOTIVO_MAXIMO, motivoFinal, tituloDelDia } from '@/lib/home/tira'
import { ayudaEquipos, equiposAGuardar, equiposListos } from '@/lib/portal/selectorEquipos'
import SelectorEquipos, { useEquiposBloqueo, type EquipoSel } from '@/app/portal/_components/selector-equipos/SelectorEquipos'
import { TEXTOS_TIRA as T } from '@/lib/textos/tiraDias'
import HojaInferior from './HojaInferior'
import ui from './tira-dias.module.css'

type Props = { fecha: string; equipos: EquipoSel[]; onGuardar: (motivo: string, teamIds: string[] | null) => Promise<boolean>; onCerrar: () => void }

// La hoja siempre está en el árbol con `abierta`; el formulario vive en ContenidoBloqueo, que nace de nuevo en cada apertura (motivo y aviso de error vacíos).
export default function HojaBloqueo({ abierta, ...props }: Props & { abierta: boolean }) {
  return <HojaInferior abierta={abierta} etiqueta={T.hojaBloqueoTitulo(tituloDelDia(props.fecha).toLowerCase())} onCerrar={props.onCerrar} columna><ContenidoBloqueo {...props} /></HojaInferior>
}

function ContenidoBloqueo({ fecha, equipos, onGuardar, onCerrar }: Props) {
  const [chip, setChip] = useState(''), [texto, setTexto] = useState(''), [guardando, setGuardando] = useState(false), [fallo, setFallo] = useState(false)
  const sel = useEquiposBloqueo(equipos), listos = equiposListos(equipos.length, sel.marcados.length)
  const guardar = async () => {
    if (guardando || !listos) return
    setGuardando(true); setFallo(false)
    const ok = await onGuardar(motivoFinal(chip, texto), equiposAGuardar(sel.todos, sel.marcados))
    setGuardando(false)
    if (!ok) setFallo(true)
  }
  const ayuda = ayudaEquipos(equipos.length, sel.marcados.length)
  return (
    <>
      <div className={ui.hojaCabeza}>
        <h3 className={ui.hojaTitulo}>{T.hojaBloqueoTitulo(tituloDelDia(fecha).toLowerCase())}</h3>
        <p className={ui.hojaAviso}>{equipos.length < 2 ? T.hojaBloqueoAviso : sel.modo === 'todos' ? T.hojaBloqueoAvisoTodos : T.hojaBloqueoAvisoElegidos}</p>
      </div>
      <div className={ui.hojaCuerpo}>
        <div className={ui.chips} role="group" aria-label={T.motivos}>
          {MOTIVOS_RAPIDOS.map(m => <button key={m} type="button" className={ui.chip} aria-pressed={chip === m} onClick={() => { setChip(m); setTexto('') }}>{m}</button>)}
        </div>
        <input className={ui.campo} type="text" value={texto} maxLength={MOTIVO_MAXIMO} placeholder={T.otroMotivo} aria-label={T.otroMotivo} autoComplete="off" onChange={e => { setTexto(e.target.value); if (e.target.value.trim()) setChip('') }} />
        <p className={ui.etiquetaEq} id="hoja-bloqueo-equipos-etiqueta">{T.equiposEtiqueta}</p>
        <SelectorEquipos equipos={equipos} modo={sel.modo} onModo={sel.cambiarModo} marcados={sel.marcados} onAlternar={sel.alternar} idEtiqueta="hoja-bloqueo-equipos-etiqueta" />
      </div>
      <div className={ui.hojaPie}>
        {fallo && <p className={ui.error} role="alert">{T.noSePudoBloquear}</p>}
        <p className={ui.hojaAyuda} aria-live="polite">{ayuda}</p>
        <div className={ui.fila2}>
          <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={onCerrar} disabled={guardando}>{T.cancelar}</button>
          <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={guardar} disabled={guardando || !listos} aria-busy={guardando || undefined}>{guardando ? T.guardando : T.bloquear}</button>
        </div>
      </div>
    </>
  )
}
