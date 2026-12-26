'use client'
// «Queremos conocerte»: pantalla completa, solo teléfono, una sola vez por persona. Se monta en el portal, el Inicio y la administración; pregunta a /api/portal/bienvenida y, si no hay nada pendiente
// (o no se puede saber), no dibuja nada. Al guardar avisa con el evento `anc:perfil` para que la pantalla de abajo vuelva a leer el nombre, el apodo y la foto.
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { CalendarDays, Camera, Check } from 'lucide-react'
import { useTelefonoYa } from '@/lib/useTelefonoYa'
import { validarBienvenida, type CampoBienvenida } from '@/lib/comunidad/bienvenida'
import { MAX_APODO } from '@/lib/comunidad/apodo'
import { textoFechaNacimiento } from '@/lib/portal/fechaNacimiento'
import { TEXTOS } from '@/lib/textos/comun'
import { TEXTOS_BIENVENIDA as T } from '@/lib/textos/bienvenida'
import perfil from '@/app/portal/_components/perfil/perfil.module.css'
import ui from './bienvenida.module.css'

export const EVENTO_PERFIL = 'anc:perfil'
type Datos = { nombre: string; apellido: string; apodo: string; telefono: string; fecha_nacimiento: string; avatar_url: string | null }
let yaRespondio = false      // en esta carga de la app ya se supo que no hay nada pendiente: no se vuelve a preguntar al cambiar de pantalla

/** El portal por el enlace de una invitación (/portal/<token>) no la muestra: ese enlace se puede reenviar. */
const esEnlaceDeInvitacion = (ruta: string) => /^\/portal\/(?!servicio(\/|$))[^/]+/.test(ruta)

export default function Bienvenida() {
  const ruta = usePathname() || ''
  const telefono = useTelefonoYa()
  const [datos, setDatos] = useState<Datos | null>(null)
  const [montada, setMontada] = useState(false)
  useEffect(() => { setMontada(true) }, [])
  const omitir = esEnlaceDeInvitacion(ruta)

  useEffect(() => {
    if (!montada || !telefono || omitir || yaRespondio || datos) return
    let vivo = true
    fetch('/api/portal/bienvenida', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!vivo || !d) return; if (d.pendiente === true && d.datos) setDatos(d.datos); else yaRespondio = true })
      .catch(() => {})
    return () => { vivo = false }
  }, [montada, telefono, omitir, ruta, datos])

  if (!montada || !telefono || omitir || !datos) return null
  return <Formulario inicial={datos} onListo={() => { yaRespondio = true; setDatos(null); window.dispatchEvent(new Event(EVENTO_PERFIL)) }} />
}

function Formulario({ inicial, onListo }: { inicial: Datos; onListo: () => void }) {
  const [f, setF] = useState(inicial)
  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState<{ campo?: CampoBienvenida; texto: string } | null>(null)
  const [fallos, setFallos] = useState(0)
  const caja = useRef<HTMLDivElement>(null), archivo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    caja.current?.focus()
    const antes = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = antes }
  }, [])
  // El foco no sale de la pantalla mientras esté abierta.
  function atrapar(e: React.KeyboardEvent) {
    if (e.key !== 'Tab' || !caja.current) return
    const e2 = Array.from(caja.current.querySelectorAll<HTMLElement>('input:not([type=file]), button')).filter(x => !x.hasAttribute('disabled'))
    const primero = e2[0], ultimo = e2[e2.length - 1]
    if (e.shiftKey && (document.activeElement === primero || document.activeElement === caja.current)) { e.preventDefault(); ultimo?.focus() }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero?.focus() }
  }

  async function elegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const foto = e.target.files?.[0]; e.target.value = ''
    if (!foto) return
    if (foto.size > 2 * 1024 * 1024) { setError({ texto: T.fotoPesada }); return }
    setSubiendo(true); setError(null)
    try {
      const form = new FormData(); form.append('file', foto)
      const r = await fetch('/api/portal/avatar', { method: 'POST', body: form })
      const d = await r.json().catch(() => null)
      if (!r.ok || !d?.avatar_url) setError({ texto: T.fotoNoSubio }); else setF(x => ({ ...x, avatar_url: d.avatar_url }))
    } catch { setError({ texto: T.fotoNoSubio }) }
    setSubiendo(false)
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    const v = validarBienvenida(f as unknown as Record<string, unknown>, new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' }))
    if (!v.ok) { setError({ campo: v.campo, texto: v.error }); caja.current?.querySelector<HTMLElement>(`[data-campo="${v.campo}"]`)?.focus(); return }
    setGuardando(true); setError(null)
    try {
      const r = await fetch('/api/portal/bienvenida', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v.datos) })
      if (r.ok || r.status === 401) { onListo(); return }
      const d = await r.json().catch(() => null)
      if (r.status === 400 && d?.campo) { setError({ campo: d.campo, texto: d.error }) } else { setFallos(n => n + 1); setError({ texto: TEXTOS.noSePudoGuardar }) }
    } catch { setFallos(n => n + 1); setError({ texto: TEXTOS.noSePudoGuardarConexion }) }
    setGuardando(false)
  }

  const campo = (id: 'nombre' | 'apellido' | 'apodo' | 'telefono', etiqueta: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={perfil.campo}><label htmlFor={`bv-${id}`}>{etiqueta}</label>
      <input id={`bv-${id}`} data-campo={id} value={f[id]} aria-invalid={error?.campo === id || undefined} onChange={e => setF({ ...f, [id]: e.target.value })} {...extra} /></div>
  )

  return (
    <div className={ui.capa} role="dialog" aria-modal="true" aria-labelledby="bv-titulo" tabIndex={-1} ref={caja} onKeyDown={atrapar}>
      <form className={`${perfil.form} ${perfil.formTel} ${ui.hoja}`} onSubmit={guardar} noValidate>
        <h1 className={ui.titulo} id="bv-titulo">{T.titulo}</h1>
        <div className={ui.foto}>
          <span className={ui.circulo} aria-hidden="true">{f.avatar_url ? <img src={f.avatar_url} alt="" /> : <Camera size={24} />}</span>
          <button type="button" className={`anc-bt anc-bt--s ${ui.fotoBt}`} disabled={subiendo || guardando} onClick={() => archivo.current?.click()}><span className="anc-bt__txt">{subiendo ? T.subiendo : f.avatar_url ? T.cambiarFoto : T.agregarFoto}</span></button>
          <input ref={archivo} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={elegirFoto} />
        </div>
        {campo('nombre', T.nombre, { autoComplete: 'given-name', required: true, maxLength: 200 })}
        {campo('apellido', T.apellido, { autoComplete: 'family-name', required: true, maxLength: 200 })}
        <div className={perfil.campo}><label htmlFor="bv-nac">{T.nacimiento}</label>
          <div className={`${perfil.fechaCaja} ${ui.fecha}`}>
            <span className={`${perfil.fechaTxt}${f.fecha_nacimiento ? '' : ` ${perfil.fechaVacia}`}`} aria-hidden="true">{textoFechaNacimiento(f.fecha_nacimiento)}</span><CalendarDays size={20} aria-hidden="true" className={perfil.fechaIcono} />
            <input id="bv-nac" data-campo="fecha_nacimiento" className={perfil.fechaInput} type="date" required value={f.fecha_nacimiento} autoComplete="bday" aria-invalid={error?.campo === 'fecha_nacimiento' || undefined} onChange={e => setF({ ...f, fecha_nacimiento: e.target.value })} />
          </div>
        </div>
        {campo('apodo', T.apodo, { autoComplete: 'nickname', maxLength: MAX_APODO })}
        {campo('telefono', T.telefono, { type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: 30 })}
        {error && <p className={perfil.err} role="alert" style={{ padding: 0 }}>{error.texto}</p>}
        <button type="submit" className={`anc-bt anc-bt--p ${ui.seguir}`} disabled={guardando || subiendo}><Check className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">{guardando ? T.guardando : T.continuar}</span></button>
        {/* Si guardar falla dos veces, se puede entrar igual: volverá a preguntar la próxima vez. */}
        {fallos >= 2 && <button type="button" className={ui.sinGuardar} onClick={onListo}>{T.entrarSinGuardar}</button>}
      </form>
    </div>
  )
}
