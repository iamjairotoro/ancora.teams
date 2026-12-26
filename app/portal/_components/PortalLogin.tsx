'use client'
import { useAperturaLista } from '@/lib/apertura/useAperturaLista'
import { useEffect, useState } from 'react'
import { cargarSupabase, precargarEnReposo, precargarSupabase } from '@/lib/supabaseBajoDemanda'
import TexBg from '@/components/TexBg'
import { NOMBRE_MARCA, NOMBRE_ORG } from '@/lib/organizacion'
import ui from './acceso/acceso.module.css'

// Pantalla de entrada del portal cuando el servidor NO reconoce a nadie (ni sesión de
// Google con un correo del equipo, ni enlace de acceso vigente). Quién es la persona se
// decide en app/portal/page.tsx (servidor); acá solo se ofrece entrar con Google.
export default function PortalLogin({ notice }: { notice?: string | null }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // El cliente de Supabase se baja en reposo (y al enfocar o tocar el botón): el primer toque no espera (lib/supabaseBajoDemanda.ts).
  useEffect(() => precargarEnReposo(), [])
  useAperturaLista(true)      // sin sesión, la apertura termina aquí

  async function loginWithGoogle() {
    setLoading(true)
    let supabase
    try { supabase = await cargarSupabase() } catch { setError('No se pudo abrir Google. Revisa tu conexión e intenta de nuevo.'); setLoading(false); return }
    // Mismo camino que /login: el destino viaja en una cookie de un solo uso y el
    // callback del servidor intercambia el código; vuelve a /portal con la sesión puesta.
    document.cookie = `ancora-next=${encodeURIComponent('/portal')}; path=/; max-age=600; samesite=lax`
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` }
    })
    if (error) { setError(error.message); setLoading(false) }
  }

  return (
    <TexBg className="min-h-screen">
      <div className={ui.entrada} data-ingreso="">
        <div className={ui.centro}>
        <div className={ui.marca}>
          {/* Versión clara del logo (crema): el fondo de esta pantalla es negro en cualquier tema, y el verde no se ve sobre negro */}
          <img className={ui.marcaLogo} src="/logo-icon-cream.png" alt="Áncora" />
          <p className={ui.marcaNombre}>{NOMBRE_MARCA}</p>
          <p className={ui.marcaOrg}>{NOMBRE_ORG}</p>
        </div>
        </div>

        <div className={ui.accion}>
          {(notice || error) && <div className={ui.entradaAviso}>{notice || error}</div>}

          <button type="button" onClick={loginWithGoogle} onPointerEnter={precargarSupabase} onFocus={precargarSupabase} onTouchStart={precargarSupabase} disabled={loading} className={ui.entrar}>
            {/* Marca de Google: imagen aparte (colores de la marca, no de la paleta de Áncora) */}
            <img src="/google-g.svg" alt="" width={18} height={18} aria-hidden="true"/>
            {loading ? 'Abriendo Google…' : 'Continuar con Google'}
          </button>

          <p className={ui.entradaAyuda}>Entra con el correo registrado en el equipo Áncora.</p>
        </div>
      </div>
    </TexBg>
  )
}
