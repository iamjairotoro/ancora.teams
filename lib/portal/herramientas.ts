// Qué herramientas de equipo están ENCENDIDAS en este entorno: el ÚNICO lugar de verdad (interfaz, fuentes de datos y endpoints lo consultan aquí; nada más lee la variable).
// Pura y sin acceso a datos: no toca la base ni escribe nada; los datos de las herramientas apagadas se quedan donde están (team_tools, service_schedule_items, service_notes…).
//
// Regla (falla segura):
//   · `NEXT_PUBLIC_TOOLS_ENABLED=setlist,checklist` (lista separada por comas, tipos de ToolType) manda en cualquier entorno.
//   · Sin variable (o sin ningún tipo válido): en PRODUCCIÓN solo `setlist` y `checklist`; en dev, Preview y local, TODAS.
//   · «Producción» = el despliegue de producción de Vercel de la rama `main` (VERCEL_ENV === 'production' Y rama 'main'). Se exige también la rama porque el proyecto de `dev`
//     puede llamarse «producción» en Vercel (CLAUDE.md): con solo VERCEL_ENV, `dev` quedaría recortado. Un build local (`next build`/`next start`, verificar.sh) no es producción.
//   · Límite conocido: si algún día la rama de producción se renombra, el entorno no se reconocería como producción y quedaría todo encendido salvo que se ponga la variable.
// Las `NEXT_PUBLIC_*` se fijan al compilar: cambiar la variable en Vercel exige volver a desplegar. En el navegador y en el servidor da el mismo resultado.
import type { ToolType } from '@/lib/types'

export const TODAS_LAS_HERRAMIENTAS: readonly ToolType[] = ['setlist', 'checklist', 'schedule', 'notes', 'file_upload']
export const HERRAMIENTAS_DE_PRODUCCION: readonly ToolType[] = ['setlist', 'checklist']

export interface EntornoHerramientas { lista?: string | null; entorno?: string | null; rama?: string | null }

/** El entorno actual (los valores se inlinean al compilar: por eso se leen con el nombre completo). */
export const entornoActual = (): EntornoHerramientas => ({
  lista: process.env.NEXT_PUBLIC_TOOLS_ENABLED, entorno: process.env.NEXT_PUBLIC_ANC_ENTORNO, rama: process.env.NEXT_PUBLIC_ANC_RAMA,
})

export const esProduccion = (e: EntornoHerramientas): boolean => e.entorno === 'production' && e.rama === 'main'

/** Los tipos de la variable que existen (ignora lo desconocido y repetidos); [] = ninguno válido. */
export const tiposDeLaLista = (lista: string | null | undefined): ToolType[] => {
  const pedidos = (lista || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
  return TODAS_LAS_HERRAMIENTAS.filter(t => pedidos.includes(t))
}

export function herramientasActivas(e: EntornoHerramientas = entornoActual()): readonly ToolType[] {
  const dePuesta = tiposDeLaLista(e.lista)
  if (dePuesta.length) return dePuesta
  return esProduccion(e) ? HERRAMIENTAS_DE_PRODUCCION : TODAS_LAS_HERRAMIENTAS
}

/** ¿Hay alguna herramienta apagada en este entorno? */
export const hayRecorte = (e?: EntornoHerramientas): boolean => herramientasActivas(e).length < TODAS_LAS_HERRAMIENTAS.length

export const herramientaActiva = (tipo: string | null | undefined, e?: EntornoHerramientas): boolean => !!tipo && (herramientasActivas(e) as readonly string[]).includes(tipo)

/** ¿La herramienta está OCULTA (migración 060, team_tools.hidden_at)? Quitar una herramienta la oculta sin borrar sus datos. Si la columna aún no existe en la base la fila no trae `hidden_at` y nada se considera oculto:
 *  por eso los lectores piden las columnas con `select('*')` (pedir `hidden_at` por nombre rompería la consulta antes de correr la 060). */
export const estaOculta = (f: { hidden_at?: string | null } | null | undefined): boolean => !!f && !!f.hidden_at
export const sinOcultas = <T extends { hidden_at?: string | null }>(filas: T[]): T[] => filas.filter(f => !estaOculta(f))

/** De las herramientas de UN equipo y UN tipo, la OCULTA más antigua (la que «Añadir» reactiva antes de crear otra); undefined si no hay ocultas. */
export const elegirOculta = <T extends { created_at?: string | null; hidden_at?: string | null }>(filas: T[]): T | undefined =>
  filas.filter(estaOculta).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')))[0]

/** Deja solo las filas cuyo `tool_type` está encendido Y que no están ocultas (la fuente de teamTools: así ninguna pantalla ve lo apagado ni lo quitado). */
export const soloActivas = <T extends { tool_type?: string | null; hidden_at?: string | null }>(filas: T[], e?: EntornoHerramientas): T[] => {
  const activas = herramientasActivas(e) as readonly string[]
  return filas.filter(f => !!f.tool_type && activas.includes(f.tool_type) && !estaOculta(f))
}

/** Lo que se ofrece en «Añadir herramienta». Con todo lo ofrecido encendido es lo de siempre (la lista tal cual, se pueden repetir). Con el entorno recortado se ofrece solo lo encendido que el equipo todavía NO tiene
 *  (y si no queda nada, el llamador oculta «Añadir»). `existentes` = los tipos que el equipo ya tiene. */
export function tiposParaAnadir<T extends string>(ofrecidos: readonly T[], existentes: readonly string[], e?: EntornoHerramientas): T[] {
  const activos = ofrecidos.filter(t => herramientaActiva(t, e))
  return activos.length < ofrecidos.length ? activos.filter(t => !existentes.includes(t)) : [...ofrecidos]
}

/** Respuesta de los endpoints de una herramienta apagada: 404, como si no existiera. */
export const respuestaApagada = (): Response => new Response(JSON.stringify({ error: 'No disponible' }), { status: 404, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
