'use client'
// La invitación a activar los avisos que aparece al entrar a la app (teléfono): una tarjeta con «Activar avisos» y «Ahora no», o —en iPhone sin instalar— la ayuda para agregar la app a la pantalla de inicio.
// Solo presenta: quién la muestra y cuándo lo decide lib/push/invitacion.ts; lo que pasa al tocar lo hace PortalApp con usePush. Sin permisos ni red aquí.
import { Bell, Share } from 'lucide-react'
import { TEXTOS_AVISOS as T } from '@/lib/textos/avisos'
import ui from './invitacion-avisos.module.css'

export type FaseAvisos = 'inicio' | 'activando' | 'listo' | 'sin-permiso' | 'fallo'

export default function InvitacionAvisos({ tipo, fase, onActivar, onAhoraNo, onEntendido }: {
  tipo: 'tarjeta' | 'ayuda-safari'
  fase: FaseAvisos
  onActivar: () => void
  onAhoraNo: () => void
  onEntendido: () => void
}) {
  if (tipo === 'ayuda-safari') return (
    <section className={ui.tarjeta} aria-labelledby="avisos-ayuda">
      <div className={ui.cabeza}><span className={ui.icono}><Share size={20} aria-hidden="true" /></span><h2 id="avisos-ayuda" className={ui.titulo}>{T.ayudaTitulo}</h2></div>
      <ol className={ui.pasos}><li>{T.ayudaPaso1}</li><li>{T.ayudaPaso2}</li><li>{T.ayudaPaso3}</li></ol>
      <button type="button" className={ui.principal} onClick={onEntendido}>{T.entendido}</button>
    </section>
  )
  if (fase === 'listo') return <section className={ui.tarjeta} role="status"><div className={ui.cabeza}><span className={ui.icono}><Bell size={20} aria-hidden="true" /></span><p className={ui.titulo}>{T.listo}</p></div></section>
  const ocupado = fase === 'activando'
  return (
    <section className={ui.tarjeta} aria-labelledby="avisos-titulo">
      <div className={ui.cabeza}><span className={ui.icono}><Bell size={20} aria-hidden="true" /></span>
        <div><h2 id="avisos-titulo" className={ui.titulo}>{T.tarjetaTitulo}</h2><p className={ui.texto}>{T.tarjetaTexto}</p></div></div>
      {fase === 'sin-permiso' && <p role="alert" className={ui.error}>{T.sinPermiso}</p>}
      {fase === 'fallo' && <p role="alert" className={ui.error}>{T.fallo}</p>}
      {fase !== 'sin-permiso' && <button type="button" className={ui.principal} disabled={ocupado} onClick={onActivar}>{ocupado ? T.activando : fase === 'fallo' ? T.reintentar : T.activar}</button>}
      <button type="button" className={ui.discreto} disabled={ocupado} onClick={onAhoraNo}>{fase === 'sin-permiso' ? T.entendido : T.ahoraNo}</button>
    </section>
  )
}
