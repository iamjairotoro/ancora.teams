'use client'
// La línea tal como está en el PDF o en lo que se pegó (acordes arriba, letra debajo), con cada trozo en su sitio: va encima del resultado mientras se revisa una importación. Solo dibuja; si no cabe, se desliza de lado.
import type { Original } from '@/lib/importar/cancionPdf'
import { TEXTOS_EDITOR as T } from '@/lib/textos/editorAcordes'
import ui from './importar-cancion.module.css'

const LETRA = 12, FILA = 17      // el tamaño de la letra y de cada fila, en px
export default function LineaPdf({ originales }: { originales: Original[] }) {
  const hay = originales.filter(o => o.filas.some(f => f.length)); if (!hay.length) return null
  return (
    <div className={ui.pdf} data-pdf="">
      {hay.map((o, i) => {
        const k = LETRA / (o.h || LETRA), ancho = Math.ceil(o.ancho * k) + 2
        return (
          <svg key={i} role="img" aria-label={(o.de === 'texto' ? T.enLoPegado : T.enElPdf)(o.filas.map(f => f.map(t => t.t).join(' ')).join('. '))} width={ancho} height={o.filas.length * FILA} viewBox={`0 0 ${ancho} ${o.filas.length * FILA}`}>
            {o.filas.map((f, n) => f.map((t, j) => <text key={`${n}-${j}`} x={t.x * k} y={n * FILA + 13} fontSize={LETRA} textLength={Math.max(1, t.w * k)} lengthAdjust="spacingAndGlyphs">{t.t}</text>))}
          </svg>
        )
      })}
    </div>
  )
}
