'use client'
// «Persona nueva» del líder: nombre, apellido, correo y teléfono (nada más). La crea en SU equipo; si el correo ya existe en la organización se agrega a esa persona. No manda correos ni da acceso. Valida en el servidor (/api/lider/equipo, acción «crear»);
// aquí solo se piden los datos y se muestra su respuesta.
import { useId, useState } from 'react'
import HojaBase from '../admin-movil/HojaBase'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { TEXTOS_PERSONAS_LIDER as T } from '@/lib/textos/servicioLider'
import ui from './lider-movil.module.css'

export default function HojaCrearPersona({ onCrear, onCerrar }: { onCrear: (d: { nombre: string; apellido: string; email: string; telefono: string }) => Promise<string | null>; onCerrar: () => void }) {
  const id = useId(), [nombre, setNombre] = useState(''), [apellido, setApellido] = useState(''), [email, setEmail] = useState(''), [telefono, setTelefono] = useState(''), [error, setError] = useState<string | null>(null), [ocupado, setOcupado] = useState(false)
  const listo = nombre.trim().length > 0 && email.trim().length > 0
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} cabeza={<h2 id={id} className={hoja.titulo}>{T.crearTitulo}</h2>}>
      {cerrar => (
        <form onSubmit={async e => { e.preventDefault(); if (!listo || ocupado) return; setOcupado(true); setError(null); const fallo = await onCrear({ nombre, apellido, email, telefono }); setOcupado(false); if (fallo) setError(fallo); else cerrar() }}>
          <p className={ui.nota}>{T.crearAyuda}</p>
          <input className={ui.campo} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={T.campoNombre} aria-label={T.campoNombre} maxLength={60} autoComplete="off" autoCapitalize="words" required />
          <input className={ui.campo} value={apellido} onChange={e => setApellido(e.target.value)} placeholder={T.campoApellido} aria-label={T.campoApellido} maxLength={60} autoComplete="off" autoCapitalize="words" />
          <input className={ui.campo} type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={T.campoCorreo} aria-label={T.campoCorreo} maxLength={120} autoComplete="off" autoCapitalize="none" required />
          <input className={ui.campo} type="tel" inputMode="tel" value={telefono} onChange={e => setTelefono(e.target.value)} placeholder={T.campoTelefono} aria-label={T.campoTelefono} maxLength={30} autoComplete="off" />
          {error && <p className={ui.error} role="alert">{error}</p>}
          <button type="submit" className="anc-bt anc-bt--p anc-bt--c" disabled={!listo || ocupado} aria-busy={ocupado || undefined}>{ocupado ? T.creando : T.crearBoton}</button>
          <button type="button" className={`anc-bt anc-bt--s anc-bt--c ${ui.cancelarHoja}`} onClick={() => cerrar()} disabled={ocupado}>Cancelar</button>
        </form>
      )}
    </HojaBase>
  )
}
