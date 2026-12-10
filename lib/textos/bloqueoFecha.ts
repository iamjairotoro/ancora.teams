// Textos del flujo de fecha «Seleccionar equipo» / «Bloquear fecha» (teléfono, Home). Mockup: docs/mockups/bloquear-fecha-flujo.html.
import { unirNombres } from '@/lib/portal/fechaFlujo'

export const TEXTOS_FECHA = {
  pregunta: '¿Cómo quedas ese día?',
  seleccionar: 'Seleccionar equipo', seleccionarAyuda: 'Elijo en qué equipo sirvo',
  bloquear: 'Bloquear fecha', bloquearAyuda: 'No estoy disponible para ningún equipo',
  cancelar: 'Cancelar', volver: 'Volver', confirmar: 'Confirmar',
  equiposTitulo: (dia: string) => `¿En qué equipo sirves el ${dia}?`,
  tusEquipos: 'Tus equipos',
  equiposAyuda: 'Elige uno o más equipos. En los demás figurarás como no disponible, sin pedirte motivo.',
  todosAyuda: 'Marcaste todos tus equipos: no hace falta confirmar nada.',
  servirasEn: (n: readonly string[]) => `Servirás en ${unirNombres(n)}`,
  confirmarCon: (n: readonly string[]) => `Confirmar: ${unirNombres(n)}`,
  unEquipoTitulo: (dia: string) => `Bloquear ${dia}`,
  unEquipoTexto: (equipo: string) => `No estarás disponible en ${equipo} ese día.`,
  guardadoVen: (otros: readonly string[], texto: string) => `${unirNombres(otros)} ven: «${texto}».`,
  quitar: 'Quitar', cambiarEquipo: 'Cambiar equipo',
  bloqueada: 'Fecha bloqueada', motivoDe: (m: string) => `Motivo: ${m}`,
  lideresVen: (n: readonly string[]) => `Tus líderes de ${unirNombres(n)} lo ven.`,
  quitarBloqueo: 'Quitar bloqueo', editarMotivo: 'Editar motivo',
  motivoTitulo: (dia: string) => `Bloquear ${dia}`,
  motivoTextoVarios: 'No estarás disponible para ningún equipo. Tus líderes verán el motivo.',
  motivoTextoUno: (equipo: string) => `No estarás disponible en ${equipo}. Tu líder verá el motivo.`,
  motivoApoyoVarios: 'Tus líderes verán el motivo.', motivoApoyoUno: 'Tu líder verá el motivo.',      // la ventana del motivo (teléfono): UNA sola línea de apoyo bajo el título
  motivoEtiqueta: 'Motivo (obligatorio)', motivoPlaceholder: 'Escribe por qué no puedes ese día',
  motivoAyuda: 'Escribe un motivo para poder bloquear.',
  motivoSinCambios: 'Cambia el motivo para poder guardar.',
  noSePudoGuardar: 'No se pudo guardar. Intenta de nuevo.',
  // Disponibilidad (teléfono, FechaTelefono.tsx): el día sin servicio y el día que ya pasó.
  sinMotivo: 'Sin motivo. Escribe uno con «Editar motivo».', sinServicio: 'Sin servicio ni ensayo este día.', diaPasado: 'Este día ya pasó: no se puede bloquear.',
}
