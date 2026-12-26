'use client'
// Pantalla de arranque / verificación de acceso, SOLO en teléfono (≤ 768 px): el logo se dibuja solo —el anillo dorado se traza y la marca se revela de izquierda a derecha—, sin texto visible (un texto solo para el lector de pantalla).
// Es una capa fija que cubre toda la pantalla y que el CSS oculta (display:none) desde 769 px: en escritorio y tablet no se ve ni cambia nada de lo que ya había debajo. Desde el primer pintado cubre con el fondo del tema del teléfono (sin
// destello); el logo aparece solo si la carga pasa de 300 ms y, una vez visible, completa el trazado antes de salir con un fundido (lib/arranque.ts, lib/useArranque.ts). Las pantallas la montan SIEMPRE en el mismo lugar y le pasan `activa`
// (la carga sigue en curso) para que la salida pueda animarse en vez de desaparecer de golpe. Con «reducir movimiento» el logo queda completo y quieto.
import { TEXTOS_ARRANQUE as T } from '@/lib/textos/arranque'
import { useArranque } from '@/lib/useArranque'
import ui from './arranque.module.css'

export default function PantallaArranque({ activa = true }: { activa?: boolean }) {
  const fase = useArranque(activa)
  if (fase === 'fuera') return null
  return (
    <div className={ui.raiz} data-fase={fase} data-arranque="" role="status">
      <span className={ui.soloLector}>{T.cargando}</span>
      <div className={ui.marco} aria-hidden="true">
        <svg className={ui.anillo} viewBox="10 10 124 124" focusable="false"><path pathLength={1} d="M62.3 10.7A62 62 0 1 0 132.6 59.1" /></svg>
        <div className={ui.revela}><i className={ui.marca} /></div>
      </div>
    </div>
  )
}
