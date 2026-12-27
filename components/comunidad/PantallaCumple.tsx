'use client'
// La pantalla completa de un cumpleaños (diseno-comunidad, pantallas 2 y 3). De quien cumple hoy: sus saludos y, abajo, las respuestas rápidas, el campo y «Enviar». Si es la propia persona: sus saludos y «Dar las gracias».
// Se cierra con «‹ Inicio», Escape o el gesto «atrás» (agrega una entrada al historial al abrirse). Con el teclado abierto la capa ocupa solo lo visible: el campo y «Enviar» quedan encima del teclado.
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, Trash2 } from 'lucide-react'
import PersonAvatar from '@/components/PersonAvatar'
import { teamColorProps } from '@/components/TeamColor'
import { useTecladoPantalla } from '@/components/useTecladoHoja'
import { MAX_SALUDO, SALUDOS_RAPIDOS, type CumpleHoy, type Saludo } from '@/lib/comunidad/tipos'
import { TEXTOS_COMUNIDAD as T } from '@/lib/textos/comunidad'
import ui from './pantalla.module.css'

const MARCA = 'ancCumple'
/** Cuántos saludos ve quien cumple antes de «y N saludos más». */
const A_LA_VISTA = 3
const enviarA = (method: string, body: unknown) => fetch('/api/portal/comunidad', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export default function PantallaCumple({ para, hoy, cargando = false, onCambio, onCerrar }: { /** Aún se muestra lo guardado: los saludos están por llegar. */ cargando?: boolean; para: CumpleHoy; hoy: string; onCambio: () => Promise<void>; onCerrar: () => void }) {
  const mio = para.soyYo
  const previo = mio ? para.gracias : para.saludos.find(s => s.mio) ?? null
  const [texto, setTexto] = useState(previo?.texto || '')
  const [escribiendo, setEscribiendo] = useState(false)
  const [todos, setTodos] = useState(false)
  const [borrando, setBorrando] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const capa = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), idTitulo = useId(), idCampo = useId()
  const cierra = useRef(onCerrar); cierra.current = onCerrar
  useTecladoPantalla(capa)
  // Abierta sobre lo guardado: al llegar los saludos, el mío aparece en el campo (sin pisar lo que ya se esté escribiendo).
  useEffect(() => { if (!cargando && previo) setTexto(t => t || previo.texto) }, [cargando])      // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const antes = document.body.style.overflow; document.body.style.overflow = 'hidden'
    const foco = document.activeElement as HTMLElement | null
    capa.current?.focus({ preventScroll: true })
    if (!(history.state as Record<string, unknown> | null)?.[MARCA]) history.pushState({ [MARCA]: true }, '')
    const alAtras = () => cierra.current()
    window.addEventListener('popstate', alAtras)
    return () => { window.removeEventListener('popstate', alAtras); document.body.style.overflow = antes; foco?.focus({ preventScroll: true }) }
  }, [])
  const volver = () => { if ((history.state as Record<string, unknown> | null)?.[MARCA]) history.back(); else onCerrar() }

  function tecla(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); volver(); return }
    if (e.key !== 'Tab') return
    const f = Array.from(capa.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input') || [])
    if (!f.length) return
    const act = document.activeElement
    if (e.shiftKey && (act === f[0] || act === capa.current)) { e.preventDefault(); f[f.length - 1].focus() }
    else if (!e.shiftKey && act === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (enviando || cargando) return
    if (!texto.trim()) { campo.current?.focus(); return }      // con el campo vacío, «Enviar» lleva a escribir
    setEnviando(true); setError('')
    try {
      const r = await enviarA('POST', { para: para.id, texto })
      if (!r.ok) setError((await r.json().catch(() => null))?.error || T.sinConexion)
      else { setTexto(texto.trim()); await onCambio(); setEscribiendo(false) }
    } catch { setError(T.sinConexion) }
    setEnviando(false)
  }
  async function borrar(s: Saludo) {
    setBorrando(null)
    await enviarA('DELETE', { id: s.id }).catch(() => null)
    if (s.mio) setTexto('')
    await onCambio()
  }

  const tarjeta = (s: Saludo, autor = s.autor) => (
    <li key={s.id} className={ui.saludo}>
      <div className={ui.dicho}><b>{autor}</b><p>{s.texto}</p></div>
      {s.puedeBorrar && borrando !== s.id && <button type="button" className={ui.papelera} onClick={() => setBorrando(s.id)} aria-label={T.borrarDe(s.autor)}><Trash2 size={16} aria-hidden="true" /></button>}
      {borrando === s.id && (
        <div className={ui.confirmar} role="group" aria-label={T.confirmarBorrar}><span>{T.confirmarBorrar}</span>
          <button type="button" className={ui.peligro} onClick={() => void borrar(s)}>{T.borrar}</button>
          <button type="button" className={ui.texto} onClick={() => setBorrando(null)}>{T.no}</button></div>
      )}
    </li>
  )
  const vistos = mio && !todos ? para.saludos.slice(0, A_LA_VISTA) : para.saludos
  const fecha = new Date(`${hoy}T12:00:00Z`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', timeZone: 'UTC' })
  const conCampo = !mio || escribiendo

  return createPortal(
    <div ref={capa} className={ui.capa} role="dialog" aria-modal="true" aria-labelledby={idTitulo} tabIndex={-1} onKeyDown={tecla}>
      <div className={ui.arriba}>
        <button type="button" className={ui.volver} onClick={volver}><ChevronLeft size={18} aria-hidden="true" />{T.volver}</button>
      </div>
      <div className={ui.cuerpo}>
        <div className={ui.cabeza}>
          <PersonAvatar className={`${ui.avatar}${para.color ? '' : ` ${ui.avatarNeutro}`}`} url={para.foto} initials={para.iniciales} {...teamColorProps(para.color)} />
          <h1 id={idTitulo}>{mio ? T.tuDia(para.nombre) : T.estaDeCumple(para.nombre)}</h1>
          <p>{mio ? T.tuComunidad(para.cuantos ?? para.saludos.length) : [fecha, para.equipo].filter(Boolean).join(' · ')}</p>
        </div>
        {(vistos.length > 0 || para.gracias) && (
          <ul className={ui.saludos}>
            {!mio && para.gracias && tarjeta(para.gracias, T.dijoGracias(para.gracias.autor))}
            {vistos.map(s => tarjeta(s))}
            {mio && para.gracias && tarjeta(para.gracias, T.dijoGracias(para.gracias.autor))}
          </ul>
        )}
        {cargando && <p className={ui.vacio} role="status">{T.cargandoSaludos}</p>}
        {mio && !cargando && para.saludos.length === 0 && <p className={ui.vacio}>{T.sinSaludos}</p>}
        {vistos.length < para.saludos.length && <button type="button" className={ui.mas} onClick={() => setTodos(true)}>{T.masSaludos(para.saludos.length - vistos.length)}</button>}
      </div>
      {conCampo ? (
        <form className={ui.pie} onSubmit={enviar}>
          {!mio && <div className={ui.rapidas}>{SALUDOS_RAPIDOS.map(s => <button key={s} type="button" className={ui.rapida} aria-pressed={texto === s} onClick={() => setTexto(s)}>{s}</button>)}</div>}
          <label className={ui.rotulo} htmlFor={idCampo}>{mio ? T.hojaGracias : T.hojaSaludo}</label>
          {error && <p className={ui.error} role="alert">{error}</p>}
          <div className={ui.fila}>
            <input ref={campo} id={idCampo} className={ui.campo} value={texto} maxLength={MAX_SALUDO} placeholder={mio ? T.escribeGracias : T.escribePara(para.nombre)} enterKeyHint="send" autoComplete="off" autoFocus={mio} onChange={e => setTexto(e.target.value)} />
            <button type="submit" className={ui.enviar} disabled={enviando || cargando || (!!previo && texto.trim() === previo.texto)}>{enviando ? T.enviando : previo ? T.guardar : T.enviar}</button>
          </div>
        </form>
      ) : para.saludos.length > 0 && (
        <div className={ui.pie}><button type="button" className={ui.grande} onClick={() => setEscribiendo(true)}>{para.gracias ? T.editarGracias : T.darGracias}</button></div>
      )}
    </div>,
    document.body,
  )
}
