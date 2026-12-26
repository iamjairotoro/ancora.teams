'use client'
// Pantalla de carga, SOLO en teléfono (≤ 768 px): la misma imagen con la que la apertura espera los datos (lib/apertura/guion.ts): fondo oscuro y el logo blanco completo y quieto, sin anillo, barra ni texto visible
// (un texto solo para el lector de pantalla), igual en tema claro y oscuro. Es una capa fija que el CSS oculta (display:none) desde 769 px: en escritorio y tablet no se ve. Las pantallas la montan SIEMPRE en el
// mismo lugar y le pasan `activa` (la carga sigue en curso) para que salga con un fundido (lib/useArranque.ts).
import { TEXTOS_ARRANQUE as T } from '@/lib/textos/arranque'
import { LOGO_APERTURA } from '@/lib/apertura/logo'
import { useArranque } from '@/lib/useArranque'
import ui from './arranque.module.css'

export default function PantallaArranque({ activa = true }: { activa?: boolean }) {
  const fase = useArranque(activa)
  if (fase === 'fuera') return null
  return (
    <div className={ui.raiz} data-fase={fase} data-arranque="" role="status">
      <span className={ui.soloLector}>{T.cargando}</span>
      <img className={ui.logo} src={LOGO_APERTURA} alt="" aria-hidden="true" />
    </div>
  )
}
