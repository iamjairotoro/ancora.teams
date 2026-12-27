'use client'
// El bloque «Comunidad» de los Inicios de teléfono: quién está de cumpleaños hoy (con los saludos, que ven todos) y los próximos días. Sin cumpleaños no dibuja nada.
import { useId, useState } from 'react'
import { Trash2 } from 'lucide-react'
import HojaBase from '@/components/admin-movil/HojaBase'
import Presente from '@/components/Presente'
import PersonAvatar from '@/components/PersonAvatar'
import { FilaInformativa } from '@/components/servicio-movil/FichaServicio'
import hoja from '@/app/portal/_components/disponibilidad/hoja.module.css'
import { bloqueFecha } from '@/lib/portal/inicio'
import { MAX_SALUDO, SALUDOS_RAPIDOS, type Comunidad, type CumpleHoy, type Saludo } from '@/lib/comunidad/tipos'
import { TEXTOS_COMUNIDAD as T } from '@/lib/textos/comunidad'
import ui from './comunidad.module.css'

const iniciales = (n: string) => n.split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase()
const masDias = (hoy: string, n: number) => new Date(Date.parse(hoy + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10)

export default function BloqueComunidad({ datos, hoy, onCambio }: { datos: Comunidad; hoy: string; onCambio: () => Promise<void> }) {
  const [para, setPara] = useState<CumpleHoy | null>(null)
  const [borrando, setBorrando] = useState<string | null>(null)
  if (!datos.hoy.length && !datos.proximos.length) return null

  async function borrar(id: string) {
    setBorrando(null)
    await fetch('/api/portal/comunidad', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null)
    await onCambio()
  }
  const linea = (s: Saludo) => (
    <li key={s.id} className={ui.saludo}>
      <PersonAvatar className={ui.avChico} url={s.foto} initials={iniciales(s.autor)} />
      <p className={ui.dicho}><b>{s.autor}</b>{s.texto}</p>
      {s.puedeBorrar && (borrando === s.id ? null : <button type="button" className={ui.papelera} onClick={() => setBorrando(s.id)} aria-label={T.borrarDe(s.autor)}><Trash2 size={18} aria-hidden="true" /></button>)}
      {borrando === s.id && (
        <div className={ui.confirmar} role="group" aria-label={T.confirmarBorrar}><span>{T.confirmarBorrar}</span>
          <button type="button" className={ui.enlacePeligro} onClick={() => void borrar(s.id)}>{T.borrar}</button>
          <button type="button" className={ui.enlace} onClick={() => setBorrando(null)}>{T.no}</button></div>
      )}
    </li>
  )

  return (
    <section className={ui.bloque} aria-labelledby="comunidad-titulo">
      <h2 className={ui.titulo} id="comunidad-titulo">{T.titulo}</h2>
      {datos.hoy.map(c => {
        const mio = c.saludos.find(s => s.mio)
        return (
          <article key={c.id} className={ui.tarjeta}>
            <div className={ui.cabeza}>
              <PersonAvatar className={ui.av} url={c.foto} initials={iniciales(c.nombre)} />
              <p className={ui.quien}>{c.soyYo ? <b>{T.tuDia(c.nombre)}</b> : <><b>{c.nombre}</b><span>{T.cumpleHoy}</span></>}</p>
            </div>
            {c.saludos.length > 0 ? <ul className={ui.saludos}>{c.saludos.map(linea)}</ul> : c.soyYo ? <p className={ui.vacio}>{T.sinSaludos}</p> : null}
            {c.gracias && <><p className={ui.rotulo}>{T.dijoGracias(c.gracias.autor)}</p><ul className={ui.saludos}>{linea(c.gracias)}</ul></>}
            {(!c.soyYo || c.saludos.length > 0) && (
              <button type="button" className={`anc-bt anc-bt--s ${ui.boton}`} onClick={() => setPara(c)} aria-label={c.soyYo ? undefined : T.saludarA(c.nombre)}>
                <span className="anc-bt__txt">{c.soyYo ? (c.gracias ? T.editarGracias : T.darGracias) : mio ? T.editarSaludo : T.saludar}</span>
              </button>
            )}
          </article>
        )
      })}
      {datos.proximos.length > 0 && (
        <ul className={ui.lista}>
          {datos.proximos.map(c => { const b = bloqueFecha(masDias(hoy, c.enDias)); return b ? <FilaInformativa key={c.id} fecha={{ diaSemana: b.dow, dia: String(b.dia), mes: b.mes }} titulo={c.nombre} detalle={T.proximo} /> : null })}
        </ul>
      )}
      <Presente<CumpleHoy | null> abierta={!!para} valor={para}>{p => p && <HojaSaludo para={p} onCerrar={() => setPara(null)} onEnviado={onCambio} />}</Presente>
    </section>
  )
}

function HojaSaludo({ para, onCerrar, onEnviado }: { para: CumpleHoy; onCerrar: () => void; onEnviado: () => Promise<void> }) {
  const gracias = para.soyYo, previo = gracias ? para.gracias : para.saludos.find(s => s.mio)
  const [texto, setTexto] = useState(previo?.texto || '')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const id = useId()
  async function enviar(cerrar: () => void) {
    setEnviando(true); setError('')
    try {
      const r = await fetch('/api/portal/comunidad', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ para: para.id, texto }) })
      if (!r.ok) { setError((await r.json().catch(() => null))?.error || T.sinConexion); setEnviando(false); return }
      await onEnviado(); cerrar()
    } catch { setError(T.sinConexion); setEnviando(false) }
  }
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} cabeza={<h2 id={id} className={hoja.titulo}>{gracias ? T.hojaGracias : T.hojaSaludo}</h2>}>
      {cerrar => (
        <div className={ui.form}>
          {!gracias && <p className={ui.para}>{T.para(para.nombre)}</p>}
          {!gracias && <div className={ui.rapidas}>{SALUDOS_RAPIDOS.map(s => <button key={s} type="button" className={ui.rapida} aria-pressed={texto === s} onClick={() => setTexto(s)}>{s}</button>)}</div>}
          <textarea className={ui.campo} aria-label={gracias ? T.campoGracias : T.campoSaludo} value={texto} maxLength={MAX_SALUDO} rows={3} onChange={e => setTexto(e.target.value)} />
          {error && <p className={ui.error} role="alert">{error}</p>}
          <button type="button" className={`anc-bt anc-bt--p ${ui.enviar}`} disabled={enviando || !texto.trim()} onClick={() => void enviar(cerrar)}><span className="anc-bt__txt">{enviando ? T.enviando : previo ? T.guardar : T.enviar}</span></button>
        </div>
      )}
    </HojaBase>
  )
}
