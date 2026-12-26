'use client'
// La barra de acordes del teléfono (canciones, etapa 3): baja, fija y siempre del mismo alto, para que la letra se vea encima. Dos filas: los siete acordes del tono con «Otro», y las variantes (fila que se desliza) con mover, quitar y saltar.
// La fila de arriba pone el acorde en el lugar elegido; la de abajo cambia el acorde que dice el rótulo (el último puesto o el que se tocó). «Otro» y «/ bajo» ocupan el mismo sitio con las doce notas. Aquí no se decide nada del documento: todo sale por los avisos.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { mostrarAcorde, paleta, type Acorde } from '@/lib/acordes'
import { conBajo, conModificador, gradosCromaticos, MODIFICADORES } from '@/lib/editorAcordes'
import { mismoAcorde, nombreHablado } from '@/lib/editorAcordesMovil'
import { TEXTOS_EDITOR as T } from '@/lib/textos/editorAcordes'
import ui from './barra-acordes.module.css'

export type Notacion = 'american' | 'number'
type Props = {
  tono: string
  notacion: Notacion
  rotulo: string
  activa: boolean                              // hay un lugar elegido: se puede poner un acorde
  puesto: Acorde | null                        // el acorde que ya está en el lugar elegido (sale marcado en la fila de arriba)
  objetivo: Acorde | null                      // el acorde al que se aplican las variantes
  onElegir: (a: Acorde) => void
  onVariante: (a: Acorde) => void
  onMover?: ((delta: -1 | 1) => void)
  puedeMover?: { antes: boolean; despues: boolean }
  nombresMover?: { antes: string; despues: string }
  onQuitar?: () => void
  nombreQuitar?: string
  onSaltar?: () => void
  confirmar?: { nombre: string; onClick: () => void }      // el acorde está «por revisar»: decir que ya está bien donde está
  sinSaltar?: boolean                          // en una línea de acordes no hay palabras que saltar
  piezas?: ReactNode                           // en una línea de acordes: espacio, barra de compás y ancho
}

const corto = (t: string) => t.replace('dim', '°')      // «G♯dim» no cabe en una tecla de 44 px

export default function BarraAcordes({ tono, notacion, rotulo, activa, puesto, objetivo, onElegir, onVariante, onMover, puedeMover, nombresMover, onQuitar, nombreQuitar, onSaltar, sinSaltar, piezas, confirmar }: Props) {
  const [vista, setVista] = useState<'escala' | 'otro' | 'bajo'>('escala')
  const raiz = useRef<HTMLDivElement>(null), previa = useRef(vista)
  const ver = (a: Acorde) => mostrarAcorde(a, tono, notacion)
  const abierta = (vista === 'otro' && !activa) || (vista === 'bajo' && !objetivo) ? 'escala' : vista      // si Deshacer dejó la barra sin nada que cambiar, vuelve a las dos filas
  useEffect(() => { if (previa.current !== abierta) { previa.current = abierta; raiz.current?.querySelector<HTMLElement>('[data-foco]')?.focus({ preventScroll: true }) } }, [abierta])      // la tecla que se tocó desaparece con el cambio de vista: el foco pasa a su pareja

  return (
    <div ref={raiz} className={ui.barra} role="group" aria-label={T.acordesEnTono(tono)} data-barra="">
      <p className={ui.rotulo} role="status">{abierta === 'otro' ? T.otroTitulo : abierta === 'bajo' ? T.bajoTitulo(ver(objetivo!)) : rotulo}</p>
      {abierta === 'escala' ? (
        <>
          <div className={ui.escala}>
            {paleta(tono).map(p => (
              <button key={p.acorde.g} type="button" className={ui.tecla} disabled={!activa} aria-pressed={mismoAcorde(puesto, p.acorde)} aria-label={nombreHablado(ver(p.acorde))} onClick={() => onElegir(p.acorde)}><span>{corto(ver(p.acorde))}</span></button>
            ))}
            <button type="button" className={`${ui.tecla} ${ui.otro}`} disabled={!activa} aria-label={T.otroNombre} data-foco="" onClick={() => setVista('otro')}><span>{T.otro}</span></button>
          </div>
          <div className={ui.abajo}>
            <div className={ui.variantes} role="group" aria-label={T.variantes}>
              {confirmar && <button type="button" className={ui.confirmar} aria-label={confirmar.nombre} onClick={confirmar.onClick}>{T.estaBien}</button>}
              {piezas}
              {(!piezas || objetivo) && <>
                {MODIFICADORES.map(m => (
                  <button key={m} type="button" disabled={!objetivo} aria-pressed={!!objetivo && (m === 'm' ? /^m(?!aj)/.test(objetivo.cal) : objetivo.cal.replace(/^m(?!aj)/, '') === m)} aria-label={m === 'm' ? T.menor : undefined} onClick={() => objetivo && onVariante(conModificador(objetivo, m))}>{m}</button>
                ))}
                <button type="button" disabled={!objetivo} aria-pressed={!!objetivo?.bajo} aria-label={T.bajoNombre} onClick={() => setVista('bajo')}>{T.bajo}</button>
              </>}
            </div>
            <div className={ui.fijas}>
              <button type="button" className={ui.flecha} aria-label={nombresMover?.antes ?? T.moverAntes} disabled={!puedeMover?.antes} onClick={() => onMover?.(-1)}>‹</button>
              <button type="button" className={ui.flecha} aria-label={nombresMover?.despues ?? T.moverDespues} disabled={!puedeMover?.despues} onClick={() => onMover?.(1)}>›</button>
              <button type="button" disabled={!onQuitar} aria-label={nombreQuitar} onClick={onQuitar}>{T.quitar}</button>
              {!sinSaltar && <button type="button" disabled={!onSaltar} aria-label={T.saltarNombre} onClick={onSaltar}>{T.saltar}</button>}
            </div>
          </div>
        </>
      ) : (
        <div className={ui.notas}>
          {gradosCromaticos(tono).map(p => {
            const nota = { g: p.g, ...(p.alt ? { alt: p.alt } : {}) }, a: Acorde = { ...nota, cal: '' }
            return <button key={`${p.alt ?? ''}${p.g}`} type="button" className={ui.tecla} aria-pressed={abierta === 'bajo' ? !!objetivo?.bajo && mismoAcorde({ ...objetivo.bajo, cal: '' }, a) : mismoAcorde(puesto, a)} aria-label={nombreHablado(ver(a))} onClick={() => { if (abierta === 'bajo') onVariante(conBajo(objetivo!, nota)); else onElegir(a); setVista('escala') }}><span>{ver(a)}</span></button>
          })}
          {abierta === 'bajo' && <button type="button" className={`${ui.tecla} ${ui.otro}`} disabled={!objetivo?.bajo} onClick={() => { onVariante(conBajo(objetivo!, null)); setVista('escala') }}><span>{T.sinBajo}</span></button>}
          <button type="button" className={`${ui.tecla} ${ui.otro} ${abierta === 'otro' ? ui.doble : ''}`} data-foco="" onClick={() => setVista('escala')}><span>{T.volver}</span></button>
        </div>
      )}
    </div>
  )
}
