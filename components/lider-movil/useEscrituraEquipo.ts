'use client'
// La ESCRITURA de las personas de SU equipo (agregar, crear, quitar, cambiar posiciones), en un solo lugar: la usan «Gestionar equipo» (GestionarEquipoLider) y los atajos de Personas (PersonasEquipoPropio), que así
// hacen exactamente lo mismo: las mismas llamadas a /api/lider/equipo (que vuelve a autorizar y a validar en el servidor: no quitar a un líder ni a uno mismo, ni a quien tenga servicios próximos, con 409 y detalle) y la misma
// confirmación de quitar. Quitar devuelve null si la persona cancela.
import { useState } from 'react'
import { confirmar } from '@/lib/ventanas/ventanas'
import { enviar, type Resultado } from '@/lib/lider/cliente'
import { TEXTOS_DETALLE as TD } from '@/lib/textos/equipos'

export function useEscrituraEquipo({ equipoId, nombreEquipo, alCambiar }: { equipoId: string; nombreEquipo: string; alCambiar: () => void }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState<string | null>(null)
  const escribir = async (cuerpo: Record<string, unknown>): Promise<Resultado> => {
    setOcupado(true); setError(null); const r = await enviar('equipo', cuerpo); setOcupado(false); if (!r.ok) setError(r.error); alCambiar(); return r
  }
  return {
    ocupado, error,
    agregar: (persona: string) => escribir({ accion: 'agregar', equipo: equipoId, persona }),
    crear: (datos: Record<string, unknown>) => escribir({ accion: 'crear', equipo: equipoId, ...datos }),
    posiciones: (integrante: string, posiciones: string[]) => escribir({ accion: 'posiciones', integrante, posiciones }),
    quitar: async (integrante: string, nombre: string): Promise<Resultado | null> => {
      if (!(await confirmar(TD.confirmarQuitar(nombre, nombreEquipo), { accion: TD.quitarAccion, peligro: true }))) return null
      return escribir({ accion: 'quitar', integrante })
    },
  }
}
