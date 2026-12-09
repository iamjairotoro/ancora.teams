'use client'
// La barra superior del portal en TELÉFONO (≤768 px; en escritorio no existe: el menú flotante lleva la marca y el modo). Fija arriba (sticky), con fondo sólido y la zona segura del iPhone: el logo y «Teams» (la marca; el nombre completo «Ancora Teams» lo anuncia el lector de pantalla) a la izquierda y, solo con rol, «Modo Admin» o «Modo Líder» a la derecha (el mismo
// botón de la app, 44 px de zona táctil). Sin rol queda solo el nombre. Se quita con la canción abierta y con un chat abierto (pantallas con su propio encabezado); entonces la franja sólida de `PortalStatusFade` sigue tapando la zona de la hora y la batería.
import { BotonModo } from '@/components/modo'
import type { BotonDeModo } from '@/lib/modo'
import { NOMBRE_MARCA } from '@/lib/organizacion'
import PortalLogo from './PortalLogo'
import ui from './portal-barra.module.css'

// Lo que se VE de la marca es el logo y esta palabra; el nombre completo (NOMBRE_MARCA) va como texto oculto para los lectores de pantalla.
const PALABRA_MARCA = 'Teams'

export default function PortalBarraSuperior({ boton, oculta }: { boton: BotonDeModo | null; oculta: boolean }) {
  if (oculta) return null
  return (
    <header className={ui.barra}>
      <div className={ui.fila}>
        <span className={ui.marca}>
          <span className={ui.logo}><PortalLogo height={26} decorativo /></span>
          <span className={ui.nombre} aria-hidden="true">{PALABRA_MARCA}</span>
          <span className={ui.soloLectores}>{NOMBRE_MARCA}</span>
        </span>
        <BotonModo modo={boton} className={ui.modoBtn} />
      </div>
    </header>
  )
}
