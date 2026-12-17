// Textos de la invitación a activar los avisos (notificaciones) y de su estado en el Perfil. Tuteo, frases cortas.
import { NOMBRE_MARCA } from '@/lib/organizacion'

export const TEXTOS_AVISOS = {
  tarjetaTitulo: 'Activa los avisos',
  tarjetaTexto: 'Para enterarte cuando te convoquen.',
  activar: 'Activar avisos',
  activarCorto: 'Activar',
  activando: 'Activando…',
  ahoraNo: 'Ahora no',
  listo: 'Listo, te avisaremos',
  reintentar: 'Intentar de nuevo',
  sinPermiso: 'No diste permiso. Puedes activarlo cuando quieras desde Perfil.',
  fallo: 'No pudimos activar los avisos. Intenta de nuevo.',
  sinClave: 'Los avisos todavía no están listos para este equipo.',
  ayudaTitulo: 'Para recibir avisos, agrega la app a tu pantalla de inicio',
  ayudaPaso1: 'Toca Compartir (el cuadrado con la flecha) en Safari.',
  ayudaPaso2: 'Elige «Agregar a pantalla de inicio».',
  ayudaPaso3: 'Abre la app desde el ícono nuevo y activa los avisos.',
  entendido: 'Entendido',
  perfilRechazado: `Los avisos están bloqueados. Para activarlos, abre Ajustes de tu iPhone, entra a Notificaciones, elige ${NOMBRE_MARCA} y activa «Permitir notificaciones». En Android o en el navegador: Ajustes del sitio → Notificaciones.`,
} as const
