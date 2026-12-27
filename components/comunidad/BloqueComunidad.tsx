'use client'
// El bloque «Comunidad» de los Inicios de teléfono (diseno-comunidad): una tarjeta por cada persona que cumple HOY, con «Saludar» en la misma fila (abre PantallaCumple), y debajo los cumpleaños de los próximos días.
// Sin cumpleaños no dibuja nada.
import { useState } from 'react'
import PersonAvatar from '@/components/PersonAvatar'
import { teamColorProps } from '@/components/TeamColor'
import { FilaInformativa } from '@/components/servicio-movil/FichaServicio'
import PantallaCumple from './PantallaCumple'
import { bloqueFecha } from '@/lib/portal/inicio'
import type { Comunidad } from '@/lib/comunidad/tipos'
import { TEXTOS_COMUNIDAD as T } from '@/lib/textos/comunidad'
import ui from './comunidad.module.css'

const masDias = (hoy: string, n: number) => new Date(Date.parse(hoy + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10)

export default function BloqueComunidad({ datos, hoy, onCambio }: { datos: Comunidad; hoy: string; onCambio: () => Promise<void> }) {
  const [abierto, setAbierto] = useState<string | null>(null)
  if (!datos.hoy.length && !datos.proximos.length) return null
  const persona = datos.hoy.find(c => c.id === abierto)

  return (
    <section className={ui.bloque} aria-labelledby="comunidad-titulo">
      <h2 className={ui.titulo} id="comunidad-titulo">{T.titulo}</h2>
      {datos.hoy.map(c => (
        <article key={c.id} className={ui.tarjeta}>
          <PersonAvatar className={`${ui.av}${c.color ? '' : ` ${ui.avNeutro}`}`} url={c.foto} initials={c.iniciales} {...teamColorProps(c.color)} />
          <p className={ui.quien}><b>{c.soyYo ? T.tuDia(c.nombre) : T.cumple(c.nombre)}</b><span>{T.detalle(c.equipo, c.cuantos ?? c.saludos.length)}</span></p>
          <button type="button" className={ui.pildora} onClick={() => setAbierto(c.id)} aria-label={c.soyYo ? T.verTuyos : T.saludarA(c.nombre)}>{c.soyYo ? T.ver : T.saludar}</button>
        </article>
      ))}
      {datos.proximos.length > 0 && (
        <ul className={ui.lista}>
          {datos.proximos.map(c => { const b = bloqueFecha(masDias(hoy, c.enDias)); return b ? <FilaInformativa key={c.id} fecha={{ diaSemana: b.dow, dia: String(b.dia), mes: b.mes }} titulo={c.nombre} detalle={T.proximo} /> : null })}
        </ul>
      )}
      {persona && <PantallaCumple key={`${persona.id}${datos.guardado ? '·guardado' : ''}`} para={persona} hoy={hoy} cargando={!!datos.guardado} onCambio={onCambio} onCerrar={() => setAbierto(null)} />}
    </section>
  )
}
