'use client'
/* ════════════════════════════════════════════════════════════════════════
   AuthGateContext — resuelve sesión + rol UNA vez por sesión de pestaña,
   compartido entre /home y /admin (antes cada uno repetía getSession() +
   is_org_admin/is_org_owner/is_any_team_leader desde cero al montarse,
   así que navegar de una a la otra volvía a pasar por "Verificando
   acceso..." — cambiar de tab DENTRO de /admin no, porque ahí no hay
   remount, solo estado local).

   Perezoso a propósito (punto del pedido): el provider vive en
   app/layout.tsx, por encima de TODA la app — incluidas rutas públicas
   como /login y /portal/[token]. Para que esas rutas no disparen
   ninguna consulta, el provider NO resuelve nada por su cuenta al
   montarse: solo arranca cuando useAuthGate() se llama por primera vez
   (home/admin la llaman, login/portal no la importan ni la llaman).

   No decide POR SÍ SOLO quién puede entrar a qué pantalla — eso sigue
   siendo de cada página (home admite admin-u-owner-o-líder, admin solo
   admin-u-owner), exactamente como antes. Este contexto solo entrega los
   HECHOS (sesión, email, rol) una vez, para que cada página arme su
   propia decisión sin repetir las consultas.
   ════════════════════════════════════════════════════════════════════════ */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { cargarSupabase } from './supabaseBajoDemanda'
import { DEFAULT_ORGANIZATION_ID } from './constants'
import { findMemberByEmail } from './findMemberByEmail'
import { almacenLocal, borrarBorradores } from './borradorCancion'

export type AuthGateState =
  | { status: 'idle' }
  | { status: 'loading' }
  // Sin sesión — mismo destino que ya usaban /home y /admin (redirigir a
  // /login lo decide cada página, este contexto solo informa el hecho).
  | { status: 'denied' }
  | {
      status: 'ready'
      email: string
      userId: string
      memberId: string | null
      isOrgAdmin: boolean
      isOrgOwner: boolean
      isAnyTeamLeader: boolean
    }

interface AuthGateContextValue {
  state: AuthGateState
  ensureStarted: () => void
}

const AuthGateContext = createContext<AuthGateContextValue | null>(null)

export function AuthGateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthGateState>({ status: 'idle' })
  const estadoRef = useRef<AuthGateState>(state)
  estadoRef.current = state
  // Se pone en true la primera vez que algún useAuthGate() pide arrancar.
  // Mientras siga en false (rutas públicas que nunca llaman al hook), ni
  // resolve() ni el listener de abajo disparan ninguna consulta.
  const usuarioRef = useRef<string | null>(null)      // quién tenía la sesión lista: si al volver es otra cuenta, NO se cambia en silencio
  const startedRef = useRef(false)
  const [armado, setArmado] = useState(false)      // true desde la primera vez que alguien pide la sesión: recién entonces se escucha el cambio de cuenta

  // El cliente de Supabase se baja SOLO cuando alguna página pide la sesión (home/admin): el provider vive en el layout de toda la app y no debe cargarlo en /login ni en el portal.
  // Si no se pudo bajar (sin conexión) se reintenta una vez; si sigue fallando, se informa «sin sesión» (cada página decide qué hacer, como con cualquier otra falta de sesión).
  // `silenciosa` (solo cuando ya había una sesión lista): Supabase emite SIGNED_IN cada vez que la app vuelve de segundo plano, aunque sea la misma persona. Esa revisión NO pasa por 'loading':
  // las pantallas (admin, home) reemplazan todo por el esqueleto mientras no hay rol listo, y eso desmontaba el editor de letra con lo escrito sin guardar. En silencio el estado se conserva
  // y solo se reemplaza si el resultado cambió de verdad (otra cuenta o otro rol); una falla pasajera (sin señal) no saca a nadie de su pantalla.
  const resolve = useCallback(async (silenciosa = false) => {
    if (!silenciosa) setState({ status: 'loading' })
    const fallar = () => { if (!silenciosa) setState({ status: 'denied' }) }
    let supabase: Awaited<ReturnType<typeof cargarSupabase>>
    try { supabase = await cargarSupabase() } catch { await new Promise(r => setTimeout(r, 800)); try { supabase = await cargarSupabase() } catch { fallar(); return } }
    const { data: { session }, error: errSesion } = await supabase.auth.getSession()
    if (!session?.user?.email) {
      // Sin sesión de verdad (vencida, inválida o cerrada): pantalla de siempre y se van los borradores. Sin señal (fallo de red al renovar) NO es sesión perdida: en silencio se conserva todo.
      if (silenciosa && errSesion?.name === 'AuthRetryableFetchError') return
      if (!errSesion || errSesion.name !== 'AuthRetryableFetchError') borrarBorradores(almacenLocal())
      usuarioRef.current = null; setState({ status: 'denied' }); return
    }
    const email = session.user.email, userId = session.user.id
    // Otra cuenta (otro id) tras una revisión silenciosa: lo de la persona anterior se descarta y se pasa por «Verificando acceso…» como en un ingreso nuevo, sin dejar nada suyo montado.
    if (silenciosa && usuarioRef.current && usuarioRef.current !== userId) { borrarBorradores(almacenLocal(), userId); usuarioRef.current = null; return resolve(false) }
    borrarBorradores(almacenLocal(), userId)      // y los borradores de letra que no sean de esta cuenta

    // Las cuatro consultas son independientes entre sí: salen JUNTAS (antes iban en tres saltos seguidos: roles → dueño → persona → invitación). Ninguna puede CONCEDER nada por fallar:
    //   · un error al consultar un rol deja ESE rol en falso (y en una revisión silenciosa no cambia nada: se conserva lo que había);
    //   · «dueño» solo cuenta si además es administrador (sin sesión de administrador nunca hay dueño);
    //   · una excepción (sin red, cliente caído) en el ingreso es «denied»; en una revisión silenciosa no saca a nadie ni da nada.
    let resultados: [any, any, any, Awaited<ReturnType<typeof findMemberByEmail>>]
    try {
      resultados = await Promise.all([
        supabase.rpc('is_org_admin', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
        supabase.rpc('is_any_team_leader', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
        supabase.rpc('is_org_owner', { p_email: email, p_organization_id: DEFAULT_ORGANIZATION_ID }),
        findMemberByEmail(email),      // sin distinguir mayúsculas (la misma comparación que usan las funciones de rol)
      ])
    } catch { fallar(); return }
    const [{ data: esAdmin, error: e1 }, { data: esLider, error: e2 }, { data: esDueno, error: e3 }, found] = resultados
    if (silenciosa && (e1 || e2 || e3 || found.status === 'error')) return      // una falla pasajera al consultar no baja a nadie de rol en silencio
    const isOrgAdmin = !e1 && esAdmin === true, isAnyTeamLeader = !e2 && esLider === true
    const isOrgOwner = isOrgAdmin && !e3 && esDueno === true
    const member = found.status === 'found' ? { id: found.id } : null

    const listo: AuthGateState = {
      status: 'ready', email, userId, memberId: member?.id || null,
      isOrgAdmin, isOrgOwner, isAnyTeamLeader,
    }
    usuarioRef.current = userId
    setState(prev => silenciosa && prev.status === 'ready' && JSON.stringify(prev) === JSON.stringify(listo) ? prev : listo)
  }, [])

  const ensureStarted = useCallback(() => {
    if (startedRef.current) return
    startedRef.current = true
    setArmado(true)
    resolve()
  }, [resolve])

  // Invalida la caché en cualquier cambio real de quién está logueado —
  // cerrar sesión o entrar con otra cuenta no debe dejar un rol viejo en
  // memoria. Gateado por startedRef: en /login o /portal, donde nadie
  // llamó a useAuthGate(), este listener no hace nada aunque esté armado.
  useEffect(() => {
    if (!armado) return      // /login y el portal: nadie pidió la sesión, no se escucha nada ni se baja el cliente
    let cancelado = false, suscripcion: { unsubscribe: () => void } | null = null
    cargarSupabase().then(supabase => {
      if (cancelado) return
      suscripcion = supabase.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') { borrarBorradores(almacenLocal()); resolve() }
        else if (event === 'SIGNED_IN') resolve(estadoRef.current.status === 'ready')
      }).data.subscription
    }).catch(() => {})
    return () => { cancelado = true; suscripcion?.unsubscribe() }
  }, [armado, resolve])

  return (
    <AuthGateContext.Provider value={{ state, ensureStarted }}>
      {children}
    </AuthGateContext.Provider>
  )
}

export function useAuthGate(): AuthGateState {
  const ctx = useContext(AuthGateContext)
  if (!ctx) throw new Error('useAuthGate debe usarse dentro de <AuthGateProvider>')
  useEffect(() => { ctx.ensureStarted() }, [ctx])
  return ctx.state
}

/** El id de la persona con sesión lista, o null (sin sesión lista o fuera del provider: p. ej. en las pruebas de pantalla). No arranca la revisión de sesión. */
export function useUsuarioId(): string | null {
  const ctx = useContext(AuthGateContext)
  return ctx && ctx.state.status === 'ready' ? ctx.state.userId : null
}
