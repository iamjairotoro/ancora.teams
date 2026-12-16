'use client'
// Lo que PortalApp necesita para la invitación a los avisos: qué mostrar (tarjeta / ayuda de iPhone / nada), en qué fase va y qué hacer al tocar. La decisión es de lib/push/invitacion.ts.
import { useCallback, useEffect, useState } from 'react'
import { queMostrar, type Invitacion } from '@/lib/push/invitacion'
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
  useEffect(() => { setAhora(Date.now()) }, [])

  // Mientras se confirma («Listo, te avisaremos») o se explica que no dio permiso, la tarjeta se queda aunque ya no corresponda ofrecerla.
  const enCurso = fase === 'listo' || fase === 'sin-permiso'
  const base = ahora === null || oculta ? null
    : queMostrar({ telefono, sesion: !!memberId, instalada: push.instalada, esIOS: push.esIOS, soportado: push.soportado, sinClave: push.sinClave, permiso: push.permiso, activadas: push.activadas }, { ahoraNo: 0, ultimo: null, ayudaSafariVista: false }, ahora)
  const tipo: Invitacion = enCurso && !oculta ? 'tarjeta' : base

  useEffect(() => { if (fase !== 'listo') return; const id = setTimeout(() => setOculta(true), 4000); return () => clearTimeout(id) }, [fase])

  const activar = useCallback(() => {
    setFase('activando')
    void push.activar().then(r => setFase(r === 'ok' ? 'listo' : r === 'sin-permiso' ? 'sin-permiso' : 'fallo'))
  }, [push])
  const ahoraNo = useCallback(() => setOculta(true), [])
  return { tipo, fase, activar, ahoraNo, entendido: ahoraNo }
}
