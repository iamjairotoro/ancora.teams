'use client'
// La pantalla Perfil del portal (punto 54, commit 1; rediseño de Claudia). Referencia: docs/mockup-musico-v2.html (Perfil). Es un componente suelto, no un parche dentro de PortalApp: recibe lo que el
// servidor ya resolvió (equipos) y las acciones. Orden: título «Perfil» · tarjeta de la persona (foto de 60 px con la cámara, nombre y correo) · Mis equipos (solo el nombre,
// tarjetas de alto fijo en dos columnas) · Apariencia (selector segmentado) · Cuenta («Mis datos»; el acceso a Admin/Líder ya no es una fila: es el botón de modo de Inicio y del menú de escritorio) · bloque final sin título (Notificaciones y Cerrar sesión).
// Ya NO están: la tipografía de la letra (vive solo en el «Aa» de cada canción), la lista de posiciones, «Mis instrumentos» ni la fila transitoria «Mi disponibilidad» (su lugar es Servicios, commit 4).
import { toqueEnTitulo } from '@/lib/diagnosticoViewport'
import { useEffect, useId, useRef, useState } from 'react'
import { Bell, ChevronRight, LogOut } from 'lucide-react'
import { cargarSupabase, precargarEnReposo, precargarSupabase } from '@/lib/supabaseBajoDemanda'
import { portalFetch } from '@/lib/portal/portalFetch'
import { borrarGuardado } from '@/lib/cache/guardado'
import { avisar } from '@/lib/ventanas/ventanas'
import type { ThemePref } from '@/lib/useDarkMode'
import AparienciaControl from '../AparienciaControl'
import BotonApariencia from './BotonApariencia'
import { useTelefonoYa } from '@/lib/useTelefonoYa'
import FotoPerfil from './FotoPerfil'
import MisDatos from './MisDatos'
import MisEquipos from './MisEquipos'
import { TEXTOS_AVISOS } from '@/lib/textos/avisos'
import { conLimite, quitarSuscripcionDeEsteDispositivo } from '@/lib/push/dispositivo'
import type { ControlPush, DatosPersona, EquipoPerfil } from './tipos'
import ui from './perfil.module.css'

function FilaNotificaciones({ push }: { push: ControlPush }) {
  const t = useId(), d = useId()
  const Icono = <Bell size={18} aria-hidden="true" />
  const info = (texto: React.ReactNode) => (
    <>
      <div className={`${ui.fila} ${ui.soloLectura}`}>{Icono}<span className={ui.txt}><span className={ui.t}>Notificaciones</span><span className={ui.s}>Convocatorias y recordatorios</span></span></div>
      <p className={ui.nota}>{texto}</p>
    </>
  )
  if (!push.soportado) return info('Este navegador no admite notificaciones.')
  if (push.permiso === 'denied' && !push.activadas) return info(TEXTOS_AVISOS.perfilRechazado)
  if (push.sinClave) return info('Aún no están habilitadas para este equipo — falta un ajuste del administrador en el servidor.')
  if (push.esIOS && !push.instalada) return info(<>Para recibir notificaciones en iPhone, agrega esta app a tu pantalla de inicio: toca <b>Compartir</b> (el cuadrado con la flecha) en Safari y luego <b>«Agregar a pantalla de inicio»</b>.</>)
  return (
    <>
      <button type="button" data-guarda role="switch" aria-checked={push.activadas} aria-labelledby={t} aria-describedby={d} className={ui.fila} disabled={push.cargando} onClick={push.alternar}>
        {Icono}
        <span className={ui.txt}><span className={ui.t} id={t}>Notificaciones</span><span className={ui.s} id={d}>Convocatorias y recordatorios</span></span>
        <span className={ui.sw}>{push.activadas ? 'Activadas' : 'Desactivadas'}<span className={ui.pista} aria-hidden="true"><span className={ui.perilla} /></span></span>
      </button>
      {push.error && <p className={ui.err} role="alert">{push.error}</p>}
    </>
  )
}

export default function Perfil({ token, esSesion, persona, equipos, themePref, onThemePref, push, onGuardado, onFoto }: {
  token: string | null
  esSesion: boolean
  persona: DatosPersona
  equipos: EquipoPerfil[]
  themePref: ThemePref
  onThemePref: (p: ThemePref) => void
  push: ControlPush
  onGuardado: (cambios: { nombre: string; apellido: string; telefono: string; fecha_nacimiento: string }) => void
  onFoto: (url: string) => void
}) {
  const telefono = useTelefonoYa()
  const [editando, setEditando] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const [errorFoto, setErrorFoto] = useState<string | null>(null)
  const filaDatos = useRef<HTMLButtonElement>(null)
  const idDatos = useId()
  const nombreCompleto = `${persona.nombre || ''} ${persona.apellido || ''}`.trim()

  // El cliente de Supabase solo hace falta para cerrar sesión: se baja en reposo y al enfocar o tocar el botón, así el primer toque no espera (lib/supabaseBajoDemanda.ts).
  useEffect(() => precargarEnReposo(), [])

  async function cerrarSesion() {
    // Primero se quita la suscripción de avisos de ESTE dispositivo (necesita la sesión todavía abierta); no se espera más de 4 s ni se frena el cierre si falla.
    await conLimite(quitarSuscripcionDeEsteDispositivo(token), 4000)
    // Cierra la sesión del enlace de acceso (cookie + fila) y también la de Google.
    borrarGuardado()
    await portalFetch(token, '/api/portal/salir', { method: 'POST' }).catch(() => {})
    try { await (await cargarSupabase()).auth.signOut() }
    catch { await avisar('No se pudo cerrar la sesión. Revisa tu conexión e intenta de nuevo.'); return }      // sin conexión el cliente no se pudo bajar: se queda aquí, sin dejar la sesión de Google a medias
    window.location.href = esSesion ? '/portal' : '/login'
  }

  return (
    <div className={ui.perfil}>
      {telefono
        ? <div className={ui.cabecera}><h1 className={ui.titulo} onClick={() => { toqueEnTitulo() }}>Perfil</h1><BotonApariencia pref={themePref} onChange={onThemePref} /></div>      // teléfono: Perfil-A
        : <h1 className={ui.titulo} onClick={() => { toqueEnTitulo() }}>Perfil</h1>}

      <section className={`${ui.tarjeta} ${ui.persona}`} aria-label="Tu perfil">
        <FotoPerfil token={token} url={persona.avatar_url} nombre={persona.nombre || ''} apellido={persona.apellido} onFoto={onFoto} onError={setErrorFoto} />
        <div className={ui.quien}>
          <p className={ui.nombre}>{nombreCompleto || 'Sin nombre'}</p>
          {persona.email && <p className={ui.correo}>{persona.email}</p>}
        </div>
      </section>
      {errorFoto && <p className={ui.err} role="alert" style={{ marginTop: '-0.875rem', padding: '0 0.25rem' }}>{errorFoto}</p>}

      <MisEquipos equipos={equipos} />

      {!telefono && <AparienciaControl pref={themePref} onChange={onThemePref} />}

      <section aria-labelledby="perfil-cuenta">
        <h2 className={ui.seccion} id="perfil-cuenta">Cuenta</h2>
        <div className={ui.tarjeta}>
          <button type="button" ref={filaDatos} className={ui.fila} aria-expanded={editando} aria-controls={idDatos}
            onClick={() => { setEditando(e => !e); setGuardado(false) }}>
            <span className={ui.txt}><span className={ui.t}>Mis datos</span><span className={ui.s}>Teléfono, nacimiento</span></span>
            <ChevronRight className={ui.chev} aria-hidden="true" />
          </button>
          {guardado && !editando && <p className={ui.guardado} role="status">Datos guardados.</p>}
          {editando && (
            <MisDatos id={idDatos} persona={persona} esSesion={esSesion} token={token} onGuardado={onGuardado}
              onCerrar={g => { setEditando(false); setGuardado(g); filaDatos.current?.focus() }} />
          )}
        </div>
      </section>

      <div className={ui.final}>
        <div className={ui.tarjeta}><FilaNotificaciones push={push} /></div>
        {telefono
          ? <button type="button" className="anc-bt anc-bt--s" onClick={cerrarSesion} onPointerEnter={precargarSupabase} onFocus={precargarSupabase} onTouchStart={precargarSupabase}><LogOut className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">Cerrar sesión</span></button>
          : <div className={ui.tarjeta}>
              <button type="button" className={`${ui.fila} ${ui.centrada}`} onClick={cerrarSesion} onPointerEnter={precargarSupabase} onFocus={precargarSupabase} onTouchStart={precargarSupabase}><LogOut size={18} aria-hidden="true" />Cerrar sesión</button>
            </div>}
      </div>
    </div>
  )
}
