'use client'
// /home/canciones — «Canciones» del LÍDER de un equipo con biblioteca, en teléfono: la MISMA pantalla de Canciones de la administración (components/canciones/CancionesPanel.tsx), sin archivar, eliminar ni tocar adjuntos.
// Se entra desde su Inicio. Solo teléfono: desde 769 px lleva al Home de siempre; un administrador va a la suya en /admin. Quién puede lo decide el SERVIDOR: la lista (GET /api/admin/canciones) y cada guardado lo comprueban; aquí un 403 es «sin acceso».
import EntradaPestana from '@/components/movil/EntradaPestana'
import { LogOut } from 'lucide-react'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import PantallaArranque from '@/components/arranque/PantallaArranque'
import MenuLiderMovil from '@/components/lider-movil/MenuLiderMovil'
import CancionesPanel from '@/components/canciones/CancionesPanel'
import { destinoDeMenuLider } from '@/lib/lider/menuMovil'
import { etiquetaDeModo } from '@/lib/modo'
import { supabase } from '@/lib/supabase'
import { useAuthGate } from '@/lib/AuthGateContext'
import { useMemoriaMovil } from '@/lib/cache/memoriaMovil'
import { useDarkMode } from '@/lib/useDarkMode'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { TEXTOS_LIDER as T } from '@/lib/textos/servicioLider'
import type { Song } from '@/lib/types'
import { limpiarAvisosAntesDeSalir } from '@/lib/push/dispositivo'

export default function CancionesLiderPage() {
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
    if (gate.status === 'denied') window.location.href = `/login?next=${encodeURIComponent('/home/canciones')}`
    else if (esAdmin) window.location.href = '/admin?tab=canciones'
    else if (telefono === false) router.replace('/home')
  }, [gate.status, esAdmin, telefono, router])

  const [canciones, setCanciones] = useState<Song[] | null>(null), [error, setError] = useState<string | null>(null), [negado, setNegado] = useState(false)
  const listo = permitido && !esAdmin && telefono === true
  const cargar = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/canciones', { cache: 'no-store' })
      if (r.status === 401 || r.status === 403) { setNegado(true); setCanciones(null); return }
      const j = r.ok ? await r.json() : null
      if (!Array.isArray(j?.canciones)) throw new Error('canciones')
      setCanciones(j.canciones as Song[]); setError(null)
    } catch { setError(T.errorCanciones) }
  }, [])
  useEffect(() => { if (listo) void cargar() }, [listo, cargar])

  const salir = async () => { await limpiarAvisosAntesDeSalir(); await supabase.auth.signOut(); window.location.href = '/login' }
  const verificando = gate.status === 'idle' || gate.status === 'loading'

  return (
    <div className={darkMode ? 'dark' : ''} style={{ minHeight: '100vh', background: 'var(--anc-bg)' }}>
      <div className="anc">
        <AppShell orgName="Iglesia Áncora" userInitials="··" memberItems={[]} canAdmin={false} themePref={themePref} onThemePref={setThemePref}
          etiquetaModo={listo ? etiquetaDeModo(false) : undefined}
          menuMovil={listo ? <MenuLiderMovil activo="home" onSelect={k => router.push(destinoDeMenuLider(k))} /> : undefined}
          onSignOut={salir} loadPerson={async () => { throw new Error('No disponible todavía') }} onEditPerson={() => {}}>
          {listo && !negado && <EntradaPestana clave="canciones">
            <CancionesPanel lider isAdmin songs={canciones ?? []} onRefreshSongs={() => { void cargar() }} memberId={memberId} services={[]} teamTools={[]} teamMembersFlat={[]}
              errorCarga={canciones ? null : error} onReintentarCarga={() => { setError(null); void cargar() }} cargando={!canciones && !error} />
          </EntradaPestana>}
          {gate.status === 'ready' && (!permitido || negado) && (
            <div style={{ padding: '40px 20px', textAlign: 'center' }}>
              <p style={{ color: 'var(--anc-ink-2)', fontSize: 14, fontWeight: 700, marginBottom: 20 }}>{negado ? T.sinAccesoCanciones : T.sinAcceso}</p>
              <button type="button" className="anc-bt anc-bt--p" onClick={salir}><LogOut className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">Cerrar sesión</span></button>
            </div>
          )}
        </AppShell>
      </div>
      {(verificando || telefono === null) && <PantallaArranque />}
    </div>
  )
}
