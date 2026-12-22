'use client'
// /home/personas — «Personas» del LÍDER en teléfono (etapa 3). Solo teléfono: desde 769 px lleva al Home de siempre (el escritorio no cambia). Acceso: administrador/owner o líder de algún equipo (el mismo control
// de /home); un administrador va a su pantalla de Personas en /admin. Todo lo que muestra lo decide el servidor (/api/lider/*): aquí no se lee ninguna tabla.
import EntradaPestana from '@/components/movil/EntradaPestana'
import { LogOut } from 'lucide-react'
import { Suspense, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import PantallaArranque from '@/components/arranque/PantallaArranque'
import MenuLiderMovil from '@/components/lider-movil/MenuLiderMovil'
import PersonasLider from '@/components/lider-movil/PersonasLider'
import { destinoDeMenuLider } from '@/lib/lider/menuMovil'
import { etiquetaDeModo } from '@/lib/modo'
import { supabase } from '@/lib/supabase'
import { useAuthGate } from '@/lib/AuthGateContext'
import { useMemoriaMovil } from '@/lib/cache/memoriaMovil'
import { useDarkMode } from '@/lib/useDarkMode'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { TEXTOS_LIDER as T } from '@/lib/textos/servicioLider'
import { limpiarAvisosAntesDeSalir } from '@/lib/push/dispositivo'

export default function PersonasLiderPage() {
  return <Suspense fallback={null}><Inner /></Suspense>
}

function Inner() {
  const router = useRouter()
  const gate = useAuthGate()
  const telefono = useMediaQuery('(max-width: 768px)')
  useMemoriaMovil(telefono === true && gate.status === 'ready')
  const memberId = gate.status === 'ready' ? gate.memberId : null
  const { darkMode, themePref, setThemePref } = useDarkMode(memberId, { system: true })
  const esAdmin = gate.status === 'ready' && gate.isOrgAdmin
  const permitido = gate.status === 'ready' && (gate.isOrgAdmin || gate.isAnyTeamLeader)
  useEffect(() => {
    if (gate.status === 'denied') window.location.href = `/login?next=${encodeURIComponent('/home/personas')}`
    else if (esAdmin) window.location.href = '/admin?tab=personas'
    else if (telefono === false) router.replace('/home')
  }, [gate.status, esAdmin, telefono, router])

  const salir = async () => { await limpiarAvisosAntesDeSalir(); await supabase.auth.signOut(); window.location.href = '/login' }
  const verificando = gate.status === 'idle' || gate.status === 'loading'
  const listo = permitido && !esAdmin && telefono === true

  return (
    <div className={darkMode ? 'dark' : ''} style={{ minHeight: '100vh', background: 'var(--anc-bg)' }}>
      <div className="anc">
        <AppShell orgName="Iglesia Áncora" userInitials="··" memberItems={[]} canAdmin={false} themePref={themePref} onThemePref={setThemePref}
          etiquetaModo={listo ? etiquetaDeModo(false) : undefined}
          menuMovil={listo ? <MenuLiderMovil activo="personas" onSelect={k => { if (k !== 'personas') router.push(destinoDeMenuLider(k)) }} /> : undefined}
          onSignOut={salir} loadPerson={async () => { throw new Error('No disponible todavía') }} onEditPerson={() => {}}>
          {listo && <EntradaPestana clave="personas"><PersonasLider /></EntradaPestana>}
          {gate.status === 'ready' && !permitido && (
            <div style={{ padding: '40px 20px', textAlign: 'center' }}>
              <p style={{ color: 'var(--anc-ink-2)', fontSize: 14, fontWeight: 700, marginBottom: 20 }}>{T.sinAcceso}</p>
              <button type="button" className="anc-bt anc-bt--p" onClick={salir}><LogOut className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">Cerrar sesión</span></button>
            </div>
          )}
        </AppShell>
      </div>
      {(verificando || telefono === null) && <PantallaArranque />}
    </div>
  )
}
