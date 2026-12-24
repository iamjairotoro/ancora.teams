'use client'
// /home/servicios — «Servicios» del LÍDER en teléfono (etapa 1). Solo teléfono: desde 769 px lleva al Home de siempre (el escritorio no cambia). Acceso: administrador/owner o líder de algún equipo (el mismo control
// de /home); un administrador va a su pantalla de Servicios en /admin. Todo lo que muestra lo decide el servidor (/api/lider/*): aquí no se lee ninguna tabla.
import { navegaDesdeBoton } from '@/lib/movil/origenNavegacion'
import EntradaPestana from '@/components/movil/EntradaPestana'
import { LogOut } from 'lucide-react'
import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import AppShell from '@/components/AppShell'
import PantallaArranque from '@/components/arranque/PantallaArranque'
import MenuLiderMovil from '@/components/lider-movil/MenuLiderMovil'
import ServiciosLider, { type DestinoLider } from '@/components/lider-movil/ServiciosLider'
import type { Vista } from '@/components/lider-movil/EquipoPropio'
import { destinoDeMenuLider } from '@/lib/lider/menuMovil'
import { etiquetaDeModo } from '@/lib/modo'
import { supabase } from '@/lib/supabase'
import { useAuthGate } from '@/lib/AuthGateContext'
import { useMemoriaMovil } from '@/lib/cache/memoriaMovil'
import { useDarkMode } from '@/lib/useDarkMode'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { TEXTOS_LIDER as T } from '@/lib/textos/servicioLider'
import { limpiarAvisosAntesDeSalir } from '@/lib/push/dispositivo'

export default function ServiciosLiderPage() {
  return <Suspense fallback={null}><Inner /></Suspense>
}

function Inner() {
  const router = useRouter()
  const params = useSearchParams()
  const gate = useAuthGate()
  const telefono = useMediaQuery('(max-width: 768px)')
  useMemoriaMovil(telefono === true && gate.status === 'ready')
  const memberId = gate.status === 'ready' ? gate.memberId : null
  const { darkMode, themePref, setThemePref } = useDarkMode(memberId, { system: true })
  const esAdmin = gate.status === 'ready' && gate.isOrgAdmin
  const permitido = gate.status === 'ready' && (gate.isOrgAdmin || gate.isAnyTeamLeader)
  const servicioId = params.get('servicio')
  const VISTAS: readonly string[] = ['checklist', 'horario', 'notas', 'equipo', 'orden']
  const vistaParam = servicioId ? params.get('vista') : null
  const vista = vistaParam && VISTAS.includes(vistaParam) ? (vistaParam as Vista) : null
  const refId = vista ? params.get('ref') : null
  const equipoId = servicioId ? params.get('equipo') : null

  useEffect(() => {
    if (gate.status === 'denied') window.location.href = `/login?next=${encodeURIComponent('/home/servicios')}`
    else if (esAdmin) window.location.href = '/admin?tab=setlist'
    else if (telefono === false) router.replace('/home')
  }, [gate.status, esAdmin, telefono, router])

  const irA = (d: DestinoLider) => {
    const q = new URLSearchParams()
    if (d.servicio) q.set('servicio', d.servicio)
    if (d.servicio && d.equipo) q.set('equipo', d.equipo)
    if (d.servicio && d.vista) { q.set('vista', d.vista); if (d.ref) q.set('ref', d.ref) }
    navegaDesdeBoton()
    router.push(`/home/servicios${q.size ? `?${q}` : ''}`, { scroll: false })      // el desplazamiento lo lleva Deslizar: arriba al abrir, donde estaba al volver
  }
  const salir = async () => { await limpiarAvisosAntesDeSalir(); await supabase.auth.signOut(); window.location.href = '/login' }
  const verificando = gate.status === 'idle' || gate.status === 'loading'
  const listo = permitido && !esAdmin && telefono === true

  return (
    <div className={darkMode ? 'dark' : ''} style={{ minHeight: '100vh', background: 'var(--anc-bg)' }}>
      <div className="anc">
        <AppShell orgName="Iglesia Áncora" userInitials="··" memberItems={[]} canAdmin={false} themePref={themePref} onThemePref={setThemePref}
          etiquetaModo={listo ? etiquetaDeModo(false) : undefined}
          menuMovil={listo ? <MenuLiderMovil activo="servicios" onSelect={k => { if (k === 'servicios') router.push('/home/servicios'); else router.push(destinoDeMenuLider(k)) }} /> : undefined}
          onSignOut={salir} loadPerson={async () => { throw new Error('No disponible todavía') }} onEditPerson={() => {}}>
          {listo && <EntradaPestana clave="servicios"><ServiciosLider servicioId={servicioId} equipoId={equipoId} vista={vista} refId={refId} irA={irA} /></EntradaPestana>}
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
