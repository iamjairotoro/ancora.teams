'use client'
// Controlador de las acciones de una convocatoria en el portal (punto 52, commits 4 y 5): responder, «Declinar» una confirmada, «Aceptar aquí en su lugar»
// y «Quitar mi confirmación». Un 410 («Esta convocatoria ya cerró», pasó el día del servicio) cierra la hoja, avisa y recarga: la pantalla pasa a «cerrada».
// Lo usa CUALQUIER pantalla: le pasa sus entradas y cómo recargarse. Habla con /api/confirm-rsvp y con las rutas
// /api/portal/aceptar-aqui y /quitar-confirmacion (la persona la resuelve el servidor; aquí solo viaja el id de la convocatoria).
import { useCallback, useRef, useState } from 'react'
import { portalFetch } from '@/lib/portal/portalFetch'
import { TEXTO_CERRADA } from '@/lib/convocatoriaCerrada'
import { aCambiarDesde, aDeclinar, textoDelCruce } from '@/lib/portal/doble'
import { TEXTOS_DOBLE as TD } from '@/lib/textos/doble'
import type { EntradaConvocatoria } from './tipos'

export type TipoHoja = 'aceptar-aqui' | 'quitar' | 'declinar' | 'confirmar' | 'cambiar'
export interface HojaAbierta {
  tipo: TipoHoja
  entrada: EntradaConvocatoria
  /** Aceptar aquí: el equipo que se deja (null si no se sabe). */
  deja: string | null
  /** Quitar / declinar: los equipos cuya convocatoria había quedado declinada por esta confirmación y volverán a pendiente. */
  vuelven: string[]
  /** Confirmar: los equipos cuya convocatoria quedará declinada por esta confirmación, y la regla del cruce dicha en una frase. */
  declina: string[]
  cruce: string
  /** Cambiar: la convocatoria CONFIRMADA que se deja (su id viaja al servidor junto con la de `entrada`). */
  desdeId?: string | null
  error: string | null
}

export interface ControladorConvocatorias {
  /** Hay una petición en curso: nada se puede pulsar dos veces. */
  ocupado: boolean
  /** Resultado para el lector de pantalla (región aria-live). */
  aviso: string | null
  /** Error de «Confirmo / No puedo» (no el de la hoja). */
  errorRespuesta: string | null
  hoja: HojaAbierta | null
  responder(entrada: EntradaConvocatoria, respuesta: 'si' | 'no'): Promise<boolean>
  /** «Confirmo»: si hay otra convocatoria sin responder que chocaría (mismo día y horas que se traslapan) y la pantalla pidió avisar, abre la ventana «¿Confirmar en X?»; si no, confirma directo. */
  pedirConfirmar(entrada: EntradaConvocatoria): void
  /** «Cambiar» (teléfono): abre la ventana para pasar a esta convocatoria (declinada solo por el cruce) y dejar la confirmada. No hace nada si no corresponde. */
  pedirCambiar(entrada: EntradaConvocatoria): void
  pedirAceptarAqui(entrada: EntradaConvocatoria): void
  pedirQuitar(entrada: EntradaConvocatoria): void
  /** «Declinar» una convocatoria ya confirmada: un «No puedo» normal (queda declinada y lo que había desplazado vuelve a pendiente). */
  pedirDeclinar(entrada: EntradaConvocatoria): void
  confirmarHoja(): Promise<void>
  cancelarHoja(): void
}

const ERROR_GENERICO = 'No se pudo completar. Intenta de nuevo.'

export function useConvocatorias(o: {
  /** Token del portal por enlace (/portal/<token>); null en el portal por sesión. */
  token: string | null
  /** Todas las entradas que la pantalla muestra (sirve para nombrar el otro equipo). */
  entradas: EntradaConvocatoria[]
  /** Vuelve a cargar los datos de la pantalla tras un cambio. */
  recargar: () => Promise<unknown> | void
  /** Teléfono: avisar con una ventana antes de confirmar si eso declina otra convocatoria. El escritorio confirma directo, como siempre. */
  avisarAlConfirmar?: boolean
}): ControladorConvocatorias {
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [errorRespuesta, setErrorRespuesta] = useState<string | null>(null)
  const [hoja, setHoja] = useState<HojaAbierta | null>(null)
  const ultimo = useRef(o); ultimo.current = o
  const enCurso = useRef(false)

  const responder = useCallback(async (entrada: EntradaConvocatoria, respuesta: 'si' | 'no'): Promise<boolean> => {
    const invitacion = entrada.invitation?.id
    if (!invitacion || enCurso.current) return false
    enCurso.current = true; setOcupado(true); setErrorRespuesta(null)
    const res = await portalFetch(ultimo.current.token, '/api/confirm-rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invitacion, respuesta }) }).catch(() => null)
    const data = res ? await res.json().catch(() => null) : null
    enCurso.current = false; setOcupado(false)
    if (res?.ok) {
      setAviso(respuesta === 'si' ? `Confirmaste${entrada.team ? ' en ' + entrada.team.name : ''}.` : `Dijiste que no puedes${entrada.team ? ' en ' + entrada.team.name : ''}.`)
      await ultimo.current.recargar(); return true
    }
    if (res?.status === 409 && data?.codigo === 'conflicto') {
      // Ya confirmó en otro equipo que se cruza: se ofrece la misma salida de «Aceptar aquí en su lugar».
      const otra = ultimo.current.entradas.find(e => e.invitation?.id && e.invitation.id === data?.conflicto?.invitacion)
      setHoja({ tipo: 'aceptar-aqui', entrada, deja: otra?.team?.name ?? null, vuelven: [], declina: [], cruce: '', error: null })
      return false
    }
    if (res?.status === 410) { setAviso(TEXTO_CERRADA + '.'); await ultimo.current.recargar(); return false }
    if (res?.status === 401) { setErrorRespuesta('Tu sesión venció. Recarga la página para entrar de nuevo.'); return false }
    setErrorRespuesta(typeof data?.error === 'string' && res && res.status < 500 ? data.error : 'No se pudo guardar tu respuesta. Intenta de nuevo.')
    return false
  }, [])

  const pedirConfirmar = useCallback((entrada: EntradaConvocatoria) => {
    const todas = ultimo.current.entradas as unknown as Parameters<typeof aDeclinar>[1]
    const declina = ultimo.current.avisarAlConfirmar ? aDeclinar(entrada as never, todas) : []
    if (!declina.length) { void responder(entrada, 'si'); return }
    setErrorRespuesta(null)
    setHoja({ tipo: 'confirmar', entrada, deja: null, vuelven: [], declina: declina.map(d => d.team?.name ?? 'otro equipo'), cruce: textoDelCruce(entrada as never, declina), error: null })
  }, [responder])

  const pedirCambiar = useCallback((entrada: EntradaConvocatoria) => {
    const desde = aCambiarDesde(entrada as never, ultimo.current.entradas as never) as EntradaConvocatoria | null
    if (!desde) return
    setErrorRespuesta(null)
    setHoja({ tipo: 'cambiar', entrada, deja: desde.team?.name ?? null, vuelven: [], declina: [], cruce: textoDelCruce(entrada as never, [desde] as never), desdeId: desde.invitation?.id ?? null, error: null })
  }, [])

  const pedirAceptarAqui = useCallback((entrada: EntradaConvocatoria) => {
    setErrorRespuesta(null)
    setHoja({ tipo: 'aceptar-aqui', entrada, deja: entrada.reemplazadaPor?.name || null, vuelven: [], declina: [], cruce: '', error: null })
  }, [])

  // Los equipos cuya convocatoria quedó declinada POR esta confirmación: al quitarla o declinarla vuelven a pendiente — solo si la persona SIGUE con
  // posiciones en ese equipo (si «aceptó aquí» en esta y dejó las de aquel, no vuelve: lo dice la base, migración 037c).
  const vuelvenPor = (entrada: EntradaConvocatoria): string[] => {
    const equipo = entrada.team?.id
    const nombres = equipo ? ultimo.current.entradas
      .filter(e => e !== entrada && e.invitation?.declined_reason === 'conflict' && e.invitation.status === 'declinado' && e.reemplazadaPor?.id === equipo && e.posiciones.length > 0 && e.team?.name)
      .map(e => e.team!.name) : []
    return Array.from(new Set(nombres))
  }

  const pedirQuitar = useCallback((entrada: EntradaConvocatoria) => {
    setErrorRespuesta(null)
    setHoja({ tipo: 'quitar', entrada, deja: null, vuelven: vuelvenPor(entrada), declina: [], cruce: '', error: null })
  }, [])

  const pedirDeclinar = useCallback((entrada: EntradaConvocatoria) => {
    setErrorRespuesta(null)
    setHoja({ tipo: 'declinar', entrada, deja: null, vuelven: vuelvenPor(entrada), declina: [], cruce: '', error: null })
  }, [])

  const confirmarHoja = useCallback(async () => {
    const h = hoja
    if (!h || enCurso.current) return
    if (h.tipo === 'confirmar') { setHoja(null); await responder(h.entrada, 'si'); return }      // la ventana avisó; la respuesta es la de siempre (un 409 abre «Aceptar aquí»)
    const id = h.entrada.invitation?.id
    if (h.tipo === 'cambiar' && !h.desdeId) { setHoja({ ...h, error: 'No se pudo identificar la convocatoria. Recarga la pantalla e intenta de nuevo.' }); return }
    if (!id) { setHoja({ ...h, error: 'No se pudo identificar la convocatoria. Recarga la pantalla e intenta de nuevo.' }); return }
    enCurso.current = true; setOcupado(true)
    // «Declinar» es un «No puedo» normal: va por el mismo camino que responder. Las otras dos, por las rutas del portal.
    const res = h.tipo === 'declinar'
      ? await portalFetch(ultimo.current.token, '/api/confirm-rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invitacion: id, respuesta: 'no' }) }).catch(() => null)
      : h.tipo === 'cambiar'
        ? await portalFetch(ultimo.current.token, '/api/portal/cambiar-convocatoria', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ desde: h.desdeId, hacia: id }) }).catch(() => null)
        : await portalFetch(ultimo.current.token, h.tipo === 'aceptar-aqui' ? '/api/portal/aceptar-aqui' : '/api/portal/quitar-confirmacion',
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invitacion: id }) }).catch(() => null)
    const data = res ? await res.json().catch(() => null) : null
    enCurso.current = false; setOcupado(false)
    if (res?.ok) {
      const eq = h.entrada.team?.name
      setHoja(null)
      setAviso(h.tipo === 'cambiar' ? TD.cambiarListo(eq ?? 'este equipo') : h.tipo === 'aceptar-aqui' ? `Listo: dejaste ${h.deja ?? 'el otro equipo'} y confirmaste${eq ? ' en ' + eq : ''}.`
        : h.tipo === 'declinar' ? `Dijiste que no puedes${eq ? ' en ' + eq : ''}.` : `Quitaste tu confirmación${eq ? ' en ' + eq : ''}.`)
      await ultimo.current.recargar(); return
    }
    if (res?.status === 410) { setHoja(null); setAviso(TEXTO_CERRADA + '.'); await ultimo.current.recargar(); return }      // pasó el día del servicio
    const mensaje = res?.status === 401 ? 'Tu sesión venció. Recarga la página para entrar de nuevo.'
      : typeof data?.error === 'string' && res && res.status < 500 ? data.error : ERROR_GENERICO
    setHoja({ ...h, error: mensaje })
  }, [hoja, responder])

  const cancelarHoja = useCallback(() => { if (!enCurso.current) setHoja(null) }, [])

  return { ocupado, aviso, errorRespuesta, hoja, responder, pedirConfirmar, pedirCambiar, pedirAceptarAqui, pedirQuitar, pedirDeclinar, confirmarHoja, cancelarHoja }
}
