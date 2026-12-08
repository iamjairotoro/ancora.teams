'use client'
// Editor de canciones de ESCRITORIO, paso 3: «Ver como músico» (la hoja REAL del músico, HojaAcordes, con lo que hay en pantalla aunque no esté guardado) y el checklist de publicación.
// Publicar es una acción explícita y aparte: este paso no escribe nada por sí mismo. El botón avisa a EditorCancionEscritorio, que pide confirmación y llama a `onPublicar`, que cambia SOLO songs.publicada. La notación ABC/123 y el tono de la vista previa son locales (no se guardan en el perfil).
import { useMemo, useState } from 'react'
import { AlertTriangle, Check, X } from 'lucide-react'
import HojaAcordes from '@/components/canciones/HojaAcordes'
import { DEFAULT_LECTURA_PREFS, DEFAULT_LYRIC_PREFS, type LecturaPrefs } from '@/lib/lyricPrefs'
import type { Documento } from '@/lib/editorAcordes'
import type { CodigosPropios } from '@/lib/editorEscritorio'
import { checklistDePublicacion, DESTINO, hojaDeVistaPrevia, puedePublicar, type ActualGuardado, type ClaveItem } from '@/lib/editorPublicarEscritorio'
import { TEXTOS_EDITOR_ESCRITORIO as T } from '@/lib/textos/editorEscritorio'
import ui from './paso-publicar.module.css'

type Props = {
  nombre: string; tono: string; doc: Documento; propios: CodigosPropios; actual: ActualGuardado
  sinGuardar: boolean; borrador: boolean; publicando: boolean; error: string | null; recienPublicada: boolean
  onIr: (destino: 'titulo' | 'tono' | 'letra' | 'acordes' | 'guardar') => void
  onPublicar: () => void
}

export default function PasoPublicar({ nombre, tono, doc, propios, actual, sinGuardar, borrador, publicando, error, recienPublicada, onIr, onPublicar }: Props) {
  const [prefs, setPrefs] = useState<LecturaPrefs>(DEFAULT_LECTURA_PREFS)      // solo de esta vista: no se manda al perfil
  const hoja = useMemo(() => hojaDeVistaPrevia(doc, propios, tono, actual), [doc, propios, tono, actual])
  const items = useMemo(() => checklistDePublicacion({ titulo: nombre, tono, doc, sinGuardar }), [nombre, tono, doc, sinGuardar])
  const puede = puedePublicar(items, borrador) && !publicando
  const texto = (c: ClaveItem, ok: boolean): string => {
    switch (c) {
      case 'titulo': return ok ? T.checkTituloOk : T.checkTituloFalta
      case 'tono': return ok ? T.checkTonoOk(tono) : T.checkTonoFalta
      case 'letra': return ok ? T.checkLetraOk : T.checkLetraFalta
      case 'acordes': return ok ? T.checkAcordesOk(doc.anclas.length) : T.checkAcordesAviso
      default: return ok ? T.checkGuardadoOk : T.checkGuardadoFalta
    }
  }
  return (
    <div className={ui.cuerpo}>
      <section className={ui.previa} aria-label={T.previaRegion}>
        <h3 className={ui.titulo}>{T.previaTitulo}</h3>
        {sinGuardar && <p className={ui.aviso} role="note">{T.previaSinGuardar}</p>}
        {hoja ? (
          <div className={ui.hoja}>
            <HojaAcordes title={nombre} hoja={hoja} prefs={prefs} onPrefs={p => setPrefs(a => ({ ...a, ...p }))} typography={DEFAULT_LYRIC_PREFS} />
          </div>
        ) : <p className={ui.vacio}>{T.previaVacia}</p>}
      </section>
      <aside className={ui.panel} aria-label={T.checkRegion}>
        <p className={`${ui.estado}${borrador ? '' : ` ${ui.estadoPublicada}`}`} role="status">{borrador ? T.estadoBorrador : T.estadoPublicada}</p>
        <h3 className={ui.titulo}>{T.checkTitulo}</h3>
        <ul className={ui.lista}>
          {items.map(i => {
            const aviso = !i.ok && !i.requerido
            return (
              <li key={i.clave} className={ui.item} data-estado={i.ok ? 'ok' : aviso ? 'aviso' : 'falta'}>
                <span className={ui.marca} aria-hidden="true">{i.ok ? <Check size={14} /> : aviso ? <AlertTriangle size={14} /> : <X size={14} />}</span>
                <span className={ui.soloLector}>{i.ok ? T.checkOk : aviso ? T.checkAviso : T.checkFalta}: </span>
                <span className={ui.txt}>{texto(i.clave, i.ok)}</span>
                {!i.ok && <button type="button" className="anc-btn anc-btn--quiet" onClick={() => onIr(DESTINO[i.clave])}>{T.arreglar[DESTINO[i.clave]]}</button>}
              </li>
            )
          })}
        </ul>
        {borrador && <button type="button" className="anc-btn anc-btn--accent" disabled={!puede} onClick={onPublicar}>{publicando ? T.publicando : T.publicar}</button>}
        {recienPublicada && <p className={ui.ok} role="status">{T.publicadaOk}</p>}
        {error && <p className={ui.error} role="alert">{error}</p>}
      </aside>
    </div>
  )
}
