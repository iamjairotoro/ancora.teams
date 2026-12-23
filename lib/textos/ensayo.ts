// Textos de la convocatoria a un ensayo (components/EnsayoPanel.tsx y /api/send-ensayo-invites).
import { contar } from './plural'

const personas = (n: number) => contar(n, 'persona', 'personas')

export const TEXTOS_ENSAYO = {
  aQuienConvocar: 'A quién convocar',
  sinEquipo: 'Sin equipo',
  sinCorreo: 'Sin correo',
  sinCorreoAyuda: 'No tiene correo: agrégalo en su ficha para convocarla',
  quitarMarcas: 'Quitar marcas',
  noHayPersonas: 'No hay personas en la organización todavía.',
  noSePudoCargar: 'No se pudo cargar a quién convocar',
  eligeAQuien: 'Elige a quién convocar',
  enviando: 'Enviando…',
  seVuelveAEnviar: 'Se le envía de nuevo',
  marcadas: (n: number) => contar(n, 'marcada', 'marcadas'),
  recibiranCorreo: (n: number) => (n === 0 ? 'Nadie recibirá correo' : n === 1 ? 'Recibirá correo 1 persona' : `Recibirán correo ${n} personas`),
  boton: (nuevas: number, otraVez: number) => (!otraVez ? `Enviar a ${personas(nuevas)}` : !nuevas ? `Volver a enviar a ${personas(otraVez)}` : `Enviar a ${nuevas} y volver a enviar a ${otraVez}`),
  personaDeOtraOrganizacion: 'Alguna de esas personas no es de tu organización. No se envió nada.',
  yaEstabanConvocadas: 'Ya estaban convocadas: no se envió nada.',
  noSePudoComprobar: 'No se pudo comprobar a quién convocar. No se envió nada; inténtalo de nuevo.',
} as const
