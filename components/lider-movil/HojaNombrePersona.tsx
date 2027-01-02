'use client'
// «Editar nombre» de una persona de SU equipo: nombre, apellido y apodo, nada más. Los lee separados de /api/lider/persona (la lista trae el apodo pegado al apellido) y manda solo lo que cambió; el permiso lo decide el servidor.
import { useEffect, useId, useState } from 'react'
import HojaBase from '../admin-movil/HojaBase'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { MAX_APODO } from '@/lib/comunidad/apodo'
import { enviar } from '@/lib/lider/cliente'
import { MAX_NOMBRE } from '@/lib/lider/nombrePersona'
import { TEXTOS_PERSONAS_LIDER as T } from '@/lib/textos/servicioLider'
import ui from './lider-movil.module.css'

type Datos = { nombre: string; apellido: string; apodo?: string }

export default function HojaNombrePersona({ integrante, onGuardado, onCerrar }: { integrante: string; onGuardado: () => void; onCerrar: () => void }) {
  const id = useId(), [antes, setAntes] = useState<Datos | null>(null), [d, setD] = useState<Datos | null>(null), [error, setError] = useState<string | null>(null), [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    let vivo = true
    fetch(`/api/lider/persona?integrante=${encodeURIComponent(integrante)}`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : Promise.reject())).then(x => { if (vivo) { setAntes(x); setD(x) } }).catch(() => { if (vivo) setError(T.noSePudoLeerNombre) })
    return () => { vivo = false }
  }, [integrante])
  const cambios = antes && d ? Object.fromEntries((Object.keys(d) as (keyof Datos)[]).filter(k => d[k] !== antes[k]).map(k => [k, d[k]])) : {}
  const listo = !!d?.nombre.trim() && Object.keys(cambios).length > 0
  const campo = (k: keyof Datos, etiqueta: string, max: number) => (
    <label className={ui.campoConEtiqueta}><span>{etiqueta}</span><input className={ui.campo} value={d?.[k] ?? ''} disabled={!d || ocupado} onChange={e => { const v = e.target.value; setD(x => (x ? { ...x, [k]: v } : x)) }} maxLength={max} autoComplete="off" autoCapitalize="words" /></label>
  )
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} cabeza={<h2 id={id} className={hoja.titulo}>{T.editarNombre}</h2>}>
      {cerrar => (
        <form aria-busy={(!d && !error) || undefined} onSubmit={async e => { e.preventDefault(); if (!listo || ocupado) return; setOcupado(true); setError(null); const r = await enviar('persona', { integrante, ...cambios }); setOcupado(false); if (r.ok) cerrar(onGuardado); else setError(r.error) }}>
          <p className={ui.nota}>{T.editarNombreAyuda}</p>
          {campo('nombre', T.campoNombre, MAX_NOMBRE)}
          {campo('apellido', T.campoApellido, MAX_NOMBRE)}
          {d?.apodo !== undefined && campo('apodo', T.campoApodo, MAX_APODO)}
          {error && <p className={ui.error} role="alert">{error}</p>}
          <button type="submit" className="anc-bt anc-bt--p anc-bt--c" disabled={!listo || ocupado} aria-busy={ocupado || undefined}>{ocupado ? T.guardandoNombre : T.guardarNombre}</button>
          <button type="button" className={`anc-bt anc-bt--s anc-bt--c ${ui.cancelarHoja}`} onClick={() => cerrar()} disabled={ocupado}>Cancelar</button>
        </form>
      )}
    </HojaBase>
  )
}
