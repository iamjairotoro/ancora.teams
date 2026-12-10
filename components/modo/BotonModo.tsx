'use client'
// Botón de modo (Modo · D, opción 1): chip de 32 px con ícono y texto, sin chevron, con zona táctil de 44 px. Es un ENLACE (cambia de pantalla). Lo usan el portal («Modo Admin» / «Modo Líder») y la barra de /admin y /home
// («Modo Usuario»). Solo dibuja lo que recibe: qué botón corresponde lo decide lib/modo.ts, y quién tiene rol lo decide el servidor.
// Respuesta al toque (solo teléfono, ver modo.module.css): al presionar se encoge y, al tocar, el ícono pasa a un indicador giratorio hasta que la pantalla nueva reemplaza a esta. El enlace sigue siendo una navegación normal
// (documento nuevo); el botón no cambia a qué lugar lleva ni cómo. Si el botón existe, la persona tiene rol: en tiempo ocioso se precarga el destino (router.prefetch) para que el cambio no parta de cero.
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Shield, User, Users } from 'lucide-react'
import type { BotonDeModo } from '@/lib/modo'
import { esperaOciosa } from '@/lib/esperaOciosa'
import { programarCapa } from '@/lib/capaModo'
import { TEXTOS_CAPA_MODO as T } from '@/lib/textos/modo'
import ui from './modo.module.css'

const ICONOS = { admin: Shield, lider: Users, usuario: User } as const
/** Si la navegación no ocurre (se cancela, sin conexión), el indicador se apaga solo pasado este tiempo. */
const INDICADOR_MAX_MS = 12000

export function BotonModo({ modo, className }: { modo: BotonDeModo | null; className?: string }) {
  const router = useRouter()
  const [yendo, setYendo] = useState(false)
  const [capa, setCapa] = useState(false)           // la capa a pantalla completa «Cambiando a …»: solo si la pantalla nueva tarda más de CAPA_ESPERA_MS
  const cancelarCapa = useRef<(() => void) | null>(null)
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null)
  const href = modo?.href

  useEffect(() => {
    if (!href) return
    return esperaOciosa(() => { try { router.prefetch(href) } catch { /* sin precarga el botón funciona igual */ } })
  }, [href, router])

  useEffect(() => {
    // Volver con «atrás» puede restaurar esta pantalla desde la caché del navegador: el indicador no debe quedar encendido.
    const alMostrar = (e: PageTransitionEvent) => { if (e.persisted) { setYendo(false); setCapa(false) } }
    window.addEventListener('pageshow', alMostrar)
    return () => { window.removeEventListener('pageshow', alMostrar); if (reloj.current) clearTimeout(reloj.current); cancelarCapa.current?.() }
  }, [])

  if (!modo) return null
  const Icono = ICONOS[modo.icono]
  const alTocar = (e: MouseEvent<HTMLAnchorElement>) => {
    // Un clic con modificador (abrir en otra pestaña) o ya cancelado no navega aquí: no hay nada que esperar.
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    setYendo(true)
    cancelarCapa.current?.(); cancelarCapa.current = programarCapa(() => setCapa(true))
    if (reloj.current) clearTimeout(reloj.current)
    reloj.current = setTimeout(() => { setYendo(false); setCapa(false) }, INDICADOR_MAX_MS)
  }
  return (
    <a href={modo.href} onClick={alTocar} data-yendo={yendo ? '' : undefined} aria-busy={yendo || undefined} className={`${ui.boton}${className ? ` ${className}` : ''}`}>
      <Icono className={ui.icono} size="1rem" strokeWidth={1.75} aria-hidden="true" />
      <span>{modo.texto}</span>
      {capa && createPortal(
        <div className={ui.capa} role="status" aria-live="polite"><span className={ui.capaRueda} aria-hidden="true" /><span className={ui.capaTexto}>{T.cambiandoA(modo.texto)}</span></div>,
        document.body,
      )}
    </a>
  )
}

/** «MODO ADMIN» / «MODO LÍDER»: dice dónde estás. Es texto, no un control. */
export function EtiquetaModo({ texto }: { texto: string }) {
  return <span className={ui.etiqueta}>{texto}</span>
}
