'use client'
// Las letras grandes de una palabra (tocar otra vez la palabra elegida): se toca la letra donde va el acorde. Con un acorde en la palabra, lo lleva ahí; sin ninguno (o con «Agregar otro acorde»), elige el lugar para el que se va a poner.
// En la primera y la última palabra de la línea ofrece también «Antes» y «Después». Ocupa el sitio de la barra de acordes.
import { useEffect, useRef, useState } from 'react'
import type { Acorde } from '@/lib/acordes'
import { nombreHablado, type LetraGrande } from '@/lib/editorAcordesMovil'
import { TEXTOS_EDITOR as T } from '@/lib/textos/editorAcordes'
import ui from './barra-acordes.module.css'

type Props = {
  palabra: string
  letras: LetraGrande[]
  elegida: number                              // el lugar marcado
  objetivo: Acorde | null                      // el acorde de esta palabra que se va a llevar
  ver: (a: Acorde) => string
  onLlevar: (at: number) => void
  onElegir: (at: number) => void               // elegir un lugar (o el acorde que ya está ahí)
  antes?: { ocupado: boolean; onLlevar: () => void; onElegir: () => void }
  despues?: { ocupado: boolean; onLlevar: () => void; onElegir: () => void }
  onCerrar: () => void
}

export default function LetrasGrandes({ palabra, letras, elegida, objetivo, ver, onLlevar, onElegir, antes, despues, onCerrar }: Props) {
  const [otro, setOtro] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => { raiz.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true }) }, [])
  const mueve = !!objetivo && !otro
  const orilla = (o: Props['antes'], texto: string, nombre: string) => o && <button type="button" className={ui.orilla} aria-label={nombre} disabled={o.ocupado && mueve} onClick={() => { if (mueve) o.onLlevar(); else o.onElegir() }}>{texto}</button>
  return (
    <div ref={raiz} className={ui.barra} role="group" aria-label={palabra} data-barra="" data-letras="" onKeyDown={e => { if (e.key === 'Escape') onCerrar() }}>
      <p className={ui.rotulo} role="status">{mueve ? T.letrasMover(ver(objetivo!)) : T.letrasNuevo}</p>
      <div className={ui.letras}>
        {orilla(antes, T.antes, T.acordeAntes)}
        {letras.map((l, i) => (
          <button key={l.at} type="button" className={ui.letra} aria-pressed={l.at === elegida} aria-label={T.letraNumero(l.ch, i + 1, letras.length, l.acorde ? nombreHablado(ver(l.acorde)) : null)}
            onClick={() => { if (l.acorde || !mueve) onElegir(l.at); else onLlevar(l.at) }}><small aria-hidden="true">{l.acorde ? ver(l.acorde) : ''}</small><span>{l.ch}</span></button>
        ))}
        {orilla(despues, T.despues, T.acordeDespues)}
      </div>
      <div className={ui.pie}>
        {objetivo && <button type="button" aria-pressed={otro} onClick={() => setOtro(o => !o)}>{T.otroAcordeAqui}</button>}
        <button type="button" className={ui.listo} onClick={onCerrar}>{T.listo}</button>
      </div>
    </div>
  )
}
