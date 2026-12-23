'use client'
// Cambiar el nombre o el número de una parte. Nada cambia hasta «Listo»: así es un solo paso de Deshacer.
import { useState } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import { tipoDeNombre, TIPOS_MOVIL, type Documento, type TipoSeccion } from '@/lib/editorAcordes'
import { nombreCon, nombreOcupado, nombresDe, numeroPropuesto } from '@/lib/ordenPartes'
import { parteDe } from '@/lib/partesCancion'
import { TEXTOS_PARTES as T } from '@/lib/textos/partesCancion'
import coloresUi from '../lectura/partes.module.css'
import { etiquetaDeParte } from './SelectorParte'
import { useHoja } from './useHoja'
import ui from './selector-parte.module.css'

const MAXIMO = 20

export default function HojaNombreParte({ doc, parte, veces, onListo, onRenumerar, onCerrar }: { doc: Documento; parte: number; veces: number; onListo: (nombre: string) => void; onRenumerar?: () => void; onCerrar: () => void }) {
  const hoja = useHoja(onCerrar), actual = nombresDe(doc)[parte] ?? ''
  const [tipo, setTipo] = useState<TipoSeccion | null>(() => tipoDeNombre(actual)), [numero, setNumero] = useState<number | null>(() => { const t = tipoDeNombre(actual); return t ? numeroPropuesto(doc, parte, t) : null })
  const nombre = tipo ? nombreCon(tipo, numero) : null, ocupado = !!nombre && nombreOcupado(doc, parte, nombre)
  return (
    <div className={ui.velo} onClick={onCerrar}>
      <div {...hoja} className={ui.hoja} role="dialog" aria-modal="true" aria-label={T.nombreTitulo} data-hoja-parte="nombre" onClick={e => e.stopPropagation()}>
        <div className={ui.cab}>
          <button type="button" className={ui.icono} onClick={onCerrar} aria-label={T.cerrar}><X size={20} aria-hidden="true" /></button>
          <h2>{T.nombreTitulo}</h2><span className={ui.icono} aria-hidden="true" />
        </div>
        <div className={`${coloresUi.colores} ${ui.rejilla}`} role="group" aria-label={T.tipo}>
          {TIPOS_MOVIL.map(t => { const p = parteDe('', nombreCon(t, null)); return (
            <button key={t} type="button" className={ui.tipo} aria-pressed={tipo === t} onClick={() => { setTipo(t); setNumero(numeroPropuesto(doc, parte, t)) }}><span className={ui.circ} data-parte={p.clave} aria-hidden="true">{p.abrev}</span><span className={ui.nombre}>{etiquetaDeParte(nombreCon(t, null))}</span></button>
          ) })}
        </div>
        <div className={ui.numero} role="group" aria-label={T.numero}>
          <span>{T.numero}</span>
          <button type="button" className={ui.icono} disabled={!tipo || numero === null} aria-label={T.menos} onClick={() => setNumero(n => (n === null || n <= 1 ? null : n - 1))}><Minus size={20} aria-hidden="true" /></button>
          <b role="status">{numero ?? T.sinNumero}</b>
          <button type="button" className={ui.icono} disabled={!tipo || (numero ?? 0) >= MAXIMO} aria-label={T.mas} onClick={() => setNumero(n => (n ?? 0) + 1)}><Plus size={20} aria-hidden="true" /></button>
        </div>
        <p className={ui.ayuda} role="status">{ocupado ? T.ocupado(etiquetaDeParte(nombre!)) : nombre ? `${T.seLlamara(etiquetaDeParte(nombre))}${veces > 1 ? ` ${T.enSusLugares(veces)}` : ''}` : T.eligeTipo}</p>
        {onRenumerar && <button type="button" className={ui.segundo} onClick={onRenumerar}>{T.renumerar}</button>}
        <button type="button" className={ui.listo} disabled={!nombre || ocupado} onClick={() => onListo(nombre!)}>{T.listo}</button>
      </div>
    </div>
  )
}
