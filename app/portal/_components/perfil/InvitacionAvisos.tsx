'use client'
// La invitación a activar los avisos que aparece al entrar a la app (teléfono): una FRANJA compacta de una fila (campana · título y una línea de texto · «Activar» y «×» = «Ahora no»), o —en iPhone sin instalar— la
// ayuda para agregar la app a la pantalla de inicio con el mismo formato. Es el ÚNICO componente: lo usan el portal, /home y /admin. Solo presenta: quién la muestra y cuándo lo decide lib/push/invitacion.ts;
// lo que pasa al tocar lo hace quien la monta con usePush. Sin permisos ni red aquí. Cada estado crece solo lo que necesita (el error y los pasos de la ayuda).
import { Bell, Share, X } from 'lucide-react'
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
    <section className={ui.franja} aria-labelledby="avisos-ayuda">
      <span className={ui.icono}><Share size={20} aria-hidden="true" /></span>
      <div className={ui.cuerpo}><h2 id="avisos-ayuda" className={ui.titulo}>{T.ayudaTitulo}</h2></div>
      <div className={ui.acciones}><button type="button" className={ui.activar} onClick={onEntendido}>{T.entendido}</button></div>
      <ol className={ui.pasos}><li>{T.ayudaPaso1}</li><li>{T.ayudaPaso2}</li><li>{T.ayudaPaso3}</li></ol>
    </section>
  )
  if (fase === 'listo') return (
    <section className={ui.franja} role="status"><span className={ui.icono}><Bell size={20} aria-hidden="true" /></span><div className={ui.cuerpo}><p className={ui.titulo}>{T.listo}</p></div></section>
  )
  const ocupado = fase === 'activando'
  return (
    <section className={ui.franja} aria-labelledby="avisos-titulo">
      <span className={ui.icono}><Bell size={20} aria-hidden="true" /></span>
      <div className={ui.cuerpo}><h2 id="avisos-titulo" className={ui.titulo}>{T.tarjetaTitulo}</h2><p className={ui.texto}>{T.tarjetaTexto}</p></div>
      <div className={ui.acciones}>
        {fase === 'sin-permiso'
          ? <button type="button" className={ui.activar} onClick={onAhoraNo}>{T.entendido}</button>
          : <>
              <button type="button" className={ui.activar} disabled={ocupado} aria-label={fase === 'inicio' ? T.activar : undefined} onClick={onActivar}>{ocupado ? T.activando : fase === 'fallo' ? T.reintentar : T.activarCorto}</button>
              <button type="button" className={ui.cerrar} disabled={ocupado} aria-label={T.ahoraNo} onClick={onAhoraNo}><X size={18} aria-hidden="true" /></button>
            </>}
      </div>
      {fase === 'sin-permiso' && <p role="alert" className={ui.error}>{T.sinPermiso}</p>}
      {fase === 'fallo' && <p role="alert" className={ui.error}>{T.fallo}</p>}
    </section>
  )
}
