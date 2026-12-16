'use client'
// Lo que PortalApp necesita para la invitación a los avisos: qué mostrar (tarjeta / ayuda de iPhone / nada), en qué fase va y qué hacer al tocar. La decisión es de lib/push/invitacion.ts.
import { useCallback, useEffect, useState } from 'react'
import { conAhoraNo, conAyudaVista, guardarMemoria, leerMemoria, queMostrar, type Invitacion, type Memoria } from '@/lib/push/invitacion'
import { useTelefonoYa } from '@/lib/useTelefonoYa'
import type { ControlPush } from './tipos'
import type { FaseAvisos } from './InvitacionAvisos'

export function useInvitacionAvisos(push: ControlPush, memberId: string | undefined): {
  tipo: Invitacion; fase: FaseAvisos; activar: () => void; ahoraNo: () => void; entendido: () => void
} {
  const telefono = useTelefonoYa()
  const [fase, setFase] = useState<FaseAvisos>('inicio')
  const [oculta, setOculta] = useState(false)       // en esta sesión de la app ya la cerró
  const [ahora, setAhora] = useState<number | null>(null)
  const [memoria, setMemoria] = useState<Memoria | null>(null)       // lo que se recuerda en ESTE dispositivo (null = aún no se lee: no se muestra nada para no parpadear)
  const almacen = () => (typeof window === 'undefined' ? null : window.localStorage)
  useEffect(() => { setAhora(Date.now()); if (memberId) setMemoria(leerMemoria(almacen(), memberId)) }, [memberId])

  // Mientras se confirma («Listo, te avisaremos») o se explica que no dio permiso, la tarjeta se queda aunque ya no corresponda ofrecerla.
  const enCurso = fase === 'listo' || fase === 'sin-permiso'
  const base = ahora === null || memoria === null || oculta ? null
    : queMostrar({ telefono, sesion: !!memberId, instalada: push.instalada, esIOS: push.esIOS, soportado: push.soportado, sinClave: push.sinClave, permiso: push.permiso, activadas: push.activadas }, memoria === null ? { ahoraNo: 0, ultimo: null, ayudaSafariVista: false } : memoria, ahora)
  const tipo: Invitacion = enCurso && !oculta ? 'tarjeta' : base

  useEffect(() => { if (fase !== 'listo') return; const id = setTimeout(() => setOculta(true), 4000); return () => clearTimeout(id) }, [fase])

  const activar = useCallback(() => {
    setFase('activando')
    void push.activar().then(r => setFase(r === 'ok' ? 'listo' : r === 'sin-permiso' ? 'sin-permiso' : 'fallo'))
  }, [push])
  // «Ahora no»: se recuerda en el dispositivo (7 días, máximo dos veces). Si lo toca cuando ya está el aviso de «no diste permiso» no cuenta como rechazo de la oferta.
  const ahoraNo = useCallback(() => {
    if (memberId && memoria && fase !== 'sin-permiso') { const m = conAhoraNo(memoria, Date.now()); setMemoria(m); guardarMemoria(almacen(), memberId, m) }
    setOculta(true)
  }, [memberId, memoria, fase])
  // «Entendido» de la ayuda de iPhone: no vuelve a salir en este dispositivo.
  const entendido = useCallback(() => {
    if (memberId && memoria && tipo === 'ayuda-safari') { const m = conAyudaVista(memoria); setMemoria(m); guardarMemoria(almacen(), memberId, m) }
    setOculta(true)
  }, [memberId, memoria, tipo])
  return { tipo, fase, activar, ahoraNo, entendido }
}
