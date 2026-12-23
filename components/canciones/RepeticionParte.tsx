'use client'
// Un lugar donde una parte se repite, en el editor del teléfono: se ve entera, como la verá el músico, y se nota que es la misma letra. Aquí no se edita: «Editar en…» lleva a donde está escrita.
import { mostrarAcorde } from '@/lib/acordes'
import { estructura, INSTRUMENTAL, lineasDeCompas, type Documento } from '@/lib/editorAcordes'
import { TEXTOS_PARTES as T } from '@/lib/textos/partesCancion'
import { TEXTOS_EDITOR } from '@/lib/textos/editorAcordes'
import { etiquetaDeParte } from './nueva/SelectorParte'
import LineaConAcordes from './LineaConAcordes'
import ui from './editor-cancion-movil.module.css'
import pt from './partes-editor.module.css'

type Props = { doc: Documento; parte: number; lugar: number; nombre: string; tono: string; notacion: 'american' | 'number'; conAcordes: boolean; onParte: () => void; onIr: () => void }

export default function RepeticionParte({ doc, parte, lugar, nombre, tono, notacion, conAcordes, onParte, onIr }: Props) {
  const est = estructura(doc.texto), lineas = est.secciones[parte].lineas.map(i => est.lineas[i])
  return (
    <section className={pt.rep} data-lugar={lugar} data-repeticion="">
      <button type="button" className={ui.secNombre} aria-haspopup="dialog" onClick={onParte}>{nombre} <span aria-hidden="true">▾</span></button>
      <p className={pt.misma}>{T.mismaLetra}</p>
      <div className={pt.copia}>
        {lineas.map((l, n) => {
          const anclas = conAcordes ? doc.anclas.filter(a => a.at >= l.ini && a.at <= l.fin) : [], cortes = Array.from(new Set([l.ini, ...anclas.map(a => a.at)])).sort((a, b) => a - b)
          return (
            <div key={n}>
              {l.txt.trim() === INSTRUMENTAL ? <p className={ui.fijo}>{TEXTOS_EDITOR.letraInstrumental}</p> : (
                <LineaConAcordes como="p" className={conAcordes ? ui.linea : pt.letra} trozos={cortes.map((d, i) => ({ texto: l.txt.slice(d - l.ini, (cortes[i + 1] ?? l.fin) - l.ini), acorde: anclas.find(a => a.at === d)?.acorde }))} acorde={p => <span className={pt.ac}>{mostrarAcorde(p.acorde, tono, notacion)}</span>} />
              )}
              {conAcordes && lineasDeCompas(doc, l.fin).map((c, i) => <p key={`c${i}`} className={pt.ac}>{c.map(x => ('acorde' in x ? mostrarAcorde(x.acorde, tono, notacion) : x.texto)).join(' ')}</p>)}
            </div>
          )
        })}
      </div>
      <button type="button" className={ui.agregar} onClick={onIr}>{T.irAlOriginal(etiquetaDeParte(nombre))}</button>
    </section>
  )
}
