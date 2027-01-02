'use client'
// SU equipo en Personas: las personas con sus posiciones (iniciales, nunca foto), la ficha de cada una y «Agregar persona». NO escribe por su cuenta: usa useEscrituraEquipo, el mismo que «Gestionar equipo» (que vuelve a
// autorizar y a validar en el servidor). Agregar: solo personas que YA existen (búsqueda por nombre); no se crean personas. No cambia líderes, roles ni correos; el nombre, sí (HojaNombrePersona, /api/lider/persona).
import { useState } from 'react'
import { Plus, SlidersHorizontal } from 'lucide-react'
import PersonaCelda, { claseFilaPersona } from '../personas/PersonaCelda'
import { TeamMono } from '../TeamColor'
import type { EquipoPersonasPropio as Datos } from '@/lib/lider/personasLider'
import { TEXTOS_LIDER as T, TEXTOS_PERSONAS_LIDER as TP, TEXTOS_LIDER_SERVICIO as TS, aVerPersona, personasN } from '@/lib/textos/servicioLider'
import HojaAgregarPersona from './HojaAgregarPersona'
import HojaNombrePersona from './HojaNombrePersona'
import HojaPersona from './HojaPersona'
import { useEscrituraEquipo } from './useEscrituraEquipo'
import ui from './lider-movil.module.css'
import Presente from '@/components/Presente'

const iniciales = (n: string, a: string) => `${n[0] ?? ''}${a[0] ?? ''}`.toLocaleUpperCase('es')

export default function PersonasEquipoPropio({ equipo, personasVisibles, onCambio, onGestionar }: { equipo: Datos; personasVisibles: Datos['personas']; onCambio: () => void; onGestionar: () => void }) {
  const [abierta, setAbierta] = useState<string | null>(null), [agregar, setAgregar] = useState(false), [editando, setEditando] = useState<string | null>(null)
  const persona = abierta ? equipo.personas.find(p => p.integrante === abierta) ?? null : null
  const { ocupado, error, agregar: agregarPersona, posiciones, quitar } = useEscrituraEquipo({ equipoId: equipo.id, nombreEquipo: equipo.nombre, alCambiar: onCambio })
  return (
    <section className={ui.tarjeta} aria-label={`${equipo.nombre}. ${T.tuEquipo}`}>
      <div className={ui.cab}><TeamMono name={equipo.nombre} color={equipo.color} /><span className={ui.cabNombre}>{equipo.nombre}</span><span className={ui.etiqueta}>{T.tuEquipo}</span><span className={ui.cuenta}>{personasN(equipo.personas.length)}</span></div>
      <div className={ui.acciones}>
        <button type="button" className="anc-bt anc-bt--s" onClick={onGestionar}><SlidersHorizontal className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">{TS.gestionarEquipo}</span></button>
      </div>
      {personasVisibles.length === 0 ? <p className={ui.vacioEquipo}>{equipo.personas.length === 0 ? TP.sinPersonas : TP.sinResultados}</p> : (
        <ul className={ui.personas}>
          {personasVisibles.map(p => { const nombre = `${p.nombre} ${p.apellido}`.trim(); return (
            <li key={p.integrante}>
              <button type="button" className={`${claseFilaPersona} ${ui.filaBoton}`} aria-label={aVerPersona(nombre)} onClick={() => setAbierta(p.integrante)}>
                <PersonaCelda iniciales={iniciales(p.nombre, p.apellido)} nombre={nombre} etiqueta={p.esLider ? TP.lider : p.esYo ? TP.tu : null} secundaria={p.posiciones.length ? p.posiciones.map(x => x.nombre).join(' · ') : TP.sinPosiciones} />
              </button>
            </li>
          ) })}
        </ul>
      )}
      {error && <p className={ui.error} role="alert">{error}</p>}
      <div className={ui.acciones}>
        <button type="button" className="anc-bt anc-bt--p" disabled={ocupado} onClick={() => setAgregar(true)}><Plus className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">{TP.agregar}</span></button>
      </div>
      <Presente abierta={!!persona} valor={persona}>{persona => persona && <HojaPersona equipo={equipo} persona={persona} ocupado={ocupado} onCerrar={() => setAbierta(null)}
        onEditarNombre={() => setEditando(persona.integrante)} onPosiciones={ids => posiciones(persona.integrante, ids)} onQuitar={() => quitar(persona.integrante, `${persona.nombre} ${persona.apellido}`.trim())} />}</Presente>
      <Presente abierta={!!editando} valor={editando}>{i => i && <HojaNombrePersona integrante={i} onGuardado={onCambio} onCerrar={() => setEditando(null)} />}</Presente>
      <Presente abierta={agregar}>{() => <HojaAgregarPersona equipoId={equipo.id} onCerrar={() => setAgregar(false)} onElegir={p => agregarPersona(p)} />}</Presente>
    </section>
  )
}
