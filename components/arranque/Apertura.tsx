// La capa de la apertura, tal cual en el HTML del servidor: estilos, lienzo y guion (lib/apertura/guion.ts). React no toca su interior.
import { CSS_APERTURA, guionApertura } from '@/lib/apertura/guion'
import { LOGO_APERTURA } from '@/lib/apertura/logo'

const HTML = `<style>${CSS_APERTURA}</style><div id="apertura" aria-hidden="true"><canvas></canvas></div><script>${guionApertura(LOGO_APERTURA)}</script>`

export default function Apertura() {
  return <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: HTML }} />
}
