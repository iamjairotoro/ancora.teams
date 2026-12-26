'use client'
import { useAperturaLista } from '@/lib/apertura/useAperturaLista'
import ui from './login.module.css'
import acceso from '@/app/portal/_components/acceso/acceso.module.css'
import { NOMBRE_MARCA, NOMBRE_ORG } from '@/lib/organizacion'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { borrarGuardado } from '@/lib/cache/guardado'

function LoginContent() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const searchParams = useSearchParams()

  // En la pantalla de ingreso no hay nadie: lo «último visto» guardado en el teléfono se borra.
  useEffect(() => { borrarGuardado() }, [])
  useAperturaLista(true)

  useEffect(() => {
    if (searchParams.get('error') === 'not-member') {
      setError('Tu cuenta de Google no está registrada en el equipo. Contacta al administrador.')
    }
  }, [searchParams])

  async function loginWithGoogle() {
    setLoading(true); setError('')
    // Si /home o /admin te mandaron acá por no tener sesión, "next" trae
    // el destino original (ver app/auth/callback/route.ts). Viaja en una
    // cookie de 10 minutos, no en el redirectTo de OAuth: las Redirect
    // URLs de Supabase se validan por URL exacta/wildcard, y si la de
    // producción no tiene comodín, un redirectTo con query string se
    // descarta en silencio y "next" se pierde sin aviso. La cookie no
    // depende de esa lista — viaja sola y la lee el callback del lado
    // del servidor, sin tocar la config de Supabase.
    const next = searchParams.get('next')
    if (next) {
      document.cookie = `ancora-next=${encodeURIComponent(next)}; path=/; max-age=600; samesite=lax`
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` }
    })
    if (error) { setError(error.message); setLoading(false) }
  }

  return (
    <div className={ui.fondo}>
      {/* Velo oscuro en degradado sobre la foto: más sombra donde va el texto (marca al centro, botón y ayuda abajo). Contraste medido en tests/e2e-menus/login-contraste.js */}
      <div className={ui.velo} aria-hidden="true"/>
      {/* Mismo diseño que la entrada del portal (PortalLogin): sin tarjeta, marca centrada, botón píldora abajo. Estilos reutilizados de acceso.module.css */}
      <div className={`${acceso.entrada} ${ui.contenido}`} data-ingreso="">
        <div className={acceso.centro}>
          <div className={acceso.marca}>
            <img className={acceso.marcaLogo} src="/logo-icon-cream.png" alt="Áncora" />
            <p className={acceso.marcaNombre}>{NOMBRE_MARCA}</p>
            <p className={acceso.marcaOrg}>{NOMBRE_ORG}</p>
          </div>
        </div>

        <div className={acceso.accion}>
          {error && <div className={acceso.entradaAviso}>{error}</div>}

          <button type="button" onClick={loginWithGoogle} disabled={loading} className={acceso.entrar}>
            {loading ? (
              <div className={ui.giro} />
            ) : (
              <img src="/google-g.svg" alt="" width={18} height={18} aria-hidden="true"/>
            )}
            {loading ? 'Conectando...' : 'Continuar con Google'}
          </button>

          <p className={acceso.entradaAyuda}>Solo miembros del equipo Áncora pueden acceder.</p>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: '100vh', background: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 32, height: 32, border: '2px solid #F5F0E6', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
      </div>
    }>
      <LoginContent />
    </Suspense>
  )
}
