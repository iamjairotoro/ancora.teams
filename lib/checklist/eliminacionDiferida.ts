// «Eliminar» con «Deshacer» (checklist del líder, teléfono): lo eliminado se ESCONDE y el servidor lo borra recién al pasar el plazo. «Deshacer» dentro del plazo cancela el borrado y no se manda nada al servidor.
// Si se abre otra eliminación antes del plazo, la anterior se confirma en ese momento (solo hay una pendiente a la vez). Si se cierra la pantalla antes del plazo, NO se borra nada (`alSalir`): el ítem queda.
// Lógica pura (sin React ni red): el temporizador y la ejecución se inyectan, así se prueba aparte.
export interface Temporizador { poner: (f: () => void, ms: number) => unknown; quitar: (id: unknown) => void }
const reloj: Temporizador = { poner: (f, ms) => setTimeout(f, ms), quitar: id => clearTimeout(id as ReturnType<typeof setTimeout>) }

export interface EliminacionDiferida {
  /** Programa el borrado de estos ids (antes confirma el pendiente, si hay). */
  programar: (ids: string[]) => Promise<void>
  /** «Deshacer»: cancela el borrado pendiente; no se manda nada. Devuelve los ids que vuelven a verse. */
  deshacer: () => string[]
  /** Confirma ya el borrado pendiente (también lo llama el plazo). */
  confirmar: () => Promise<void>
  /** La pantalla se cierra: se cancela el plazo SIN borrar. */
  alSalir: () => void
  pendientes: () => string[]
}

export function crearEliminacionDiferida(ms: number, ejecutar: (ids: string[]) => Promise<void>, alCambiar: (ids: string[]) => void, t: Temporizador = reloj): EliminacionDiferida {
  let ids: string[] = [], plazo: unknown = null
  const parar = () => { if (plazo !== null) t.quitar(plazo); plazo = null }
  const confirmar = async () => {
    const a = ids; parar(); ids = []; if (a.length === 0) return
    try { await ejecutar(a) } finally { alCambiar(ids) }          // lo escondido reaparece solo cuando ya terminó (o falló) el borrado: sin parpadeo
  }
  return {
    programar: async nuevos => { await confirmar(); ids = [...nuevos]; alCambiar(ids); plazo = t.poner(() => { void confirmar() }, ms) },
    deshacer: () => { const a = ids; parar(); ids = []; alCambiar([]); return a },
    confirmar,
    alSalir: () => { parar(); ids = [] },
    pendientes: () => [...ids],
  }
}
