'use client'
// «Volver a la versión anterior» (menú ⋯ de la ficha en teléfono). Se abre en la versión más reciente: cuándo se cambió, quién la cambió (si se sabe) y la letra tal como estaba; «Ver otra versión» da la lista.
// Solo lee hasta que la persona confirma. Vuelve por /api/admin/canciones/versiones con lo que se vio (`huella`, `orden`): si otra persona guardó después, no se pisa nada y se avisa.
import { useCallback, useEffect, useRef, useState } from 'react'
import HojaBase from '@/components/admin-movil/HojaBase'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { TEXTOS_VERSION as T } from '@/lib/textos/importarCancion'
import type { Version, Versiones } from '@/lib/versionCancion'
import form from './nueva-cancion-movil.module.css'
import ui from './ficha-hojas.module.css'
import v from './versiones-hoja.module.css'

const RUTA = '/api/admin/canciones/versiones'
const cuando = (iso: string): string => { const d = new Date(iso); return isNaN(d.getTime()) ? iso : `${d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}, ${d.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })}` }
const Quien = ({ x }: { x: Version }) => <>{x.por ? T.por(x.por) : T.sinPor}</>

export default function VersionesHoja({ songId, onCerrar, onVuelta }: { songId: string; onCerrar: () => void; onVuelta: () => void }) {
  const [datos, setDatos] = useState<Versiones | null>(null), [fallo, setFallo] = useState(false), [cual, setCual] = useState<string | null>(null), [lista, setLista] = useState(false)
  const [error, setError] = useState<{ texto: string; recargar: boolean } | null>(null), [enviando, setEnviando] = useState(false)
  const ocupada = useRef(false), libre = useRef(false), cuerpo = useRef<HTMLDivElement>(null)
  const cargar = useCallback(async () => {
    setFallo(false); setError(null); setDatos(null)
    try {
      const r = await fetch(`${RUTA}?id=${encodeURIComponent(songId)}`, { cache: 'no-store' }), j = r.ok ? await r.json() as Versiones : null
      if (!j) { setFallo(true); return }
      setDatos(j); setCual(j.versiones[0]?.id ?? null); setLista(false)
    } catch { setFallo(true) }
  }, [songId])
  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => { cuerpo.current?.scrollTo?.({ top: 0 }) }, [cual, lista])

  const x = datos?.versiones.find(y => y.id === cual) ?? null
  async function volver(cerrar: (despues?: () => void) => void) {
    if (!datos || !x || ocupada.current) return
    ocupada.current = true; setEnviando(true); setError(null)
    try {
      const r = await fetch(RUTA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ songId, version: x.id, base: datos.huella, baseOrden: datos.orden }) }), j = await r.json().catch(() => null)
      if (r.ok && j?.ok) { libre.current = true; cerrar(onVuelta); return }
      setError({ texto: typeof j?.error === 'string' ? j.error : T.errorNadaCambio, recargar: r.status === 409 || j?.parcial === true })
    } catch { setError({ texto: T.errorNadaCambio, recargar: false }) } finally { ocupada.current = false; setEnviando(false) }
  }

  return (
    <HojaBase idTitulo="versiones" columna onCerrar={onCerrar} puedeCerrar={() => libre.current || !ocupada.current} cabeza={<h2 id="versiones" className={hoja.titulo}>{lista ? T.titulo : T.menu}</h2>}>
      {cerrar => (
        <>
          <div ref={cuerpo} className={ui.cuerpo} data-ficha="versiones">
            {fallo ? <div className={ui.aviso} role="alert"><p>{T.errorLeer}</p><button type="button" className={ui.boton} onClick={() => void cargar()}>{T.reintentar}</button></div>
              : !datos ? <p className={ui.ayuda} role="status">{T.cargando}</p>
              : !datos.versiones.length ? <p className={ui.ayuda}>{T.ninguna}</p>
              : lista ? (<>
                <p className={v.explica}>{T.explica}</p>
                <ul className={v.lista}>{datos.versiones.map(y => (
                  <li key={y.id}><button type="button" className={v.fila} aria-current={y.id === cual || undefined} onClick={() => { setCual(y.id); setLista(false); setError(null) }}>
                    <b>{T.cambiada(cuando(y.fecha))}</b><span><Quien x={y} /></span><span>{T.resumen(y.tono, y.partes.length)}</span></button></li>))}</ul>
              </>) : x && (<>
                <p className={v.dato}><b>{T.cambiada(cuando(x.fecha))}</b><span><Quien x={x} /></span>{x.distinto.length > 0 && <span>{T.distinto(x.distinto)}</span>}</p>
                <section className={v.letra} aria-label={T.ver}>
                  <p className={v.resumen}>{T.resumen(x.tono, x.partes.length)}</p>
                  {x.partes.length ? x.partes.map((p, i) => <div key={i} className={v.parte}><h3>{p.nombre}</h3>{p.lineas.length ? p.lineas.map((l, j) => <p key={j}>{l}</p>) : <p className={v.tenue}>{T.instrumental}</p>}</div>) : x.letra.trim() ? <p className={v.suelta}>{x.letra}</p> : <p className={v.tenue}>{T.sinLetra}</p>}
                </section>
              </>)}
          </div>
          {x && !lista && (
            <div className={ui.pie}>
              {error ? <p className={form.error} role="alert">{error.texto}</p> : <p className={v.explica}>{T.vuelven}</p>}
              {error?.recargar ? <button type="button" className={form.principal} onClick={() => void cargar()}>{T.recargar}</button>
                : <button type="button" className={form.principal} onClick={() => void volver(cerrar)} disabled={enviando}>{enviando ? T.volviendo : T.confirmar}</button>}
              {datos!.versiones.length > 1 && <button type="button" className={ui.boton} onClick={() => { setLista(true); setError(null) }} disabled={enviando}>{T.otra}</button>}
            </div>
          )}
        </>
      )}
    </HojaBase>
  )
}
