'use client'
// El selector de equipos «Todos / Elegir» de las hojas de bloqueo del teléfono (opción B, docs/mockups/bloqueo-y-carga.html). Lo usan la hoja del Inicio («Bloquear domingo 6 de diciembre»), la de Disponibilidad («Bloquear fecha») y la del rango.
// Sin estado propio: quien lo usa guarda `modo` y `marcados` (useEquiposBloqueo los trae ya armados). «Todos» = fila resumen con puntos de color y nombres; «Elegir» = fichas de 36 px; con un solo equipo no hay selector: su equipo y «tu equipo».
// La etiqueta que lo nombra (`idEtiqueta`) la pone quien lo usa. Estilos solo de teléfono en selector-equipos.module.css.
import { useState } from 'react'
import { SlidersHorizontal, Users } from 'lucide-react'
import Segmentado from '../segmentado/Segmentado'
import { hayQueElegir, listaNombres, type ModoEquipos } from '@/lib/portal/selectorEquipos'
import ui from './selector-equipos.module.css'

export type EquipoSel = { id: string; name: string; color: string | null }

/** Modo y equipos marcados de una hoja que nace con «Todos» y todos marcados. */
export function useEquiposBloqueo(equipos: EquipoSel[]) {
  const todos = equipos.map(e => e.id)
  const [modo, setModo] = useState<ModoEquipos>('todos'), [marcados, setMarcados] = useState<string[]>(todos)
  return {
    modo, marcados, todos,
    cambiarModo: (m: ModoEquipos) => { setModo(m); if (m === 'todos') setMarcados(todos) },
    alternar: (id: string) => setMarcados(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id])),
  }
}

export default function SelectorEquipos({ equipos, modo, onModo, marcados, onAlternar, idEtiqueta }: {
  equipos: EquipoSel[]
  modo: ModoEquipos
  onModo: (m: ModoEquipos) => void
  marcados: string[]
  onAlternar: (id: string) => void
  idEtiqueta: string
}) {
  if (!hayQueElegir(equipos.length)) {
    const e = equipos[0]
    return e ? (
      <div className={ui.solo}>
        <span {...(e.color ? { 'data-team': e.color } : {})} className={ui.punto} aria-hidden="true" />
        <span className={ui.nombre}>{e.name}</span><em>tu equipo</em>
      </div>
    ) : null
  }
  return (
    <>
      <Segmentado idEtiqueta={idEtiqueta} valor={modo} onCambio={onModo}
        opciones={[{ valor: 'todos', texto: 'Todos', icono: Users }, { valor: 'elegir', texto: 'Elegir', icono: SlidersHorizontal }]} className={ui.selector} />
      {modo === 'todos' ? (
        <div className={ui.resumen}>
          <span className={ui.puntos} aria-hidden="true">{equipos.slice(0, 4).map(t => <i key={t.id} {...(t.color ? { 'data-team': t.color } : {})} />)}</span>
          <span className={ui.nombres}>{listaNombres(equipos.map(t => t.name))}</span>
        </div>
      ) : (
        <div className={ui.fichas}>
          {equipos.map(t => (
            <button key={t.id} type="button" className={ui.ficha} aria-pressed={marcados.includes(t.id)} onClick={() => onAlternar(t.id)}>
              <span {...(t.color ? { 'data-team': t.color } : {})} className={ui.punto} aria-hidden="true" /><span className={ui.nombre}>{t.name}</span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
