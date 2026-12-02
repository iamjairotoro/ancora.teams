// El texto de un error de la base para mostrar (sin importar el cliente de Supabase: lo usan módulos que viajan en el arranque de TODA la app, ver lib/supabaseBajoDemanda.ts). `lib/addToTeam.ts` lo vuelve a exportar: quien lo importaba de allí no cambia.

export const looksLikeRls = (code?: string | null, message?: string | null) =>
  code === '42501' || /row-level security|permission denied|not authorized|violates .*polic/i.test(message || '')

/** Texto para mostrar: SIEMPRE el nuestro (`fallback`), sin el mensaje de la base; si parece de permisos, se agrega «Revisa los permisos.». El mensaje de la base va solo a la consola. */
export function dbErrorText(error: { code?: string | null; message?: string | null } | null, fallback: string): string {
  if (error) console.error('[base de datos]', error.code || '', (error.message || '').slice(0, 200))
  return looksLikeRls(error?.code, error?.message) ? `${fallback} Revisa los permisos.` : fallback
}
