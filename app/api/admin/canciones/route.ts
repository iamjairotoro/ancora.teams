// La biblioteca para quien la edita (administrador, o líder de un equipo activo con biblioteca). GET: las canciones de SU organización, también los borradores; las archivadas no. POST { id?, datos, reintento? }: crea una canción como BORRADOR.
// `id` lo decide quien importa, para poder reintentar sin duplicar: si ya existe, 409 «existe»; con `reintento: true` (el mismo intento, que ya la había creado) solo se ponen al día sus datos.
// La organización sale de la SESIÓN. Llave de servicio: el navegador no necesita permiso de escritura en la base.
import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { MSG } from '@/lib/textos/mensajes'
import { TEXTOS_NUEVA as T } from '@/lib/nuevaCancion'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { requireLibraryEditorDeLaSesion } from '@/lib/auth/authorize'
import { validarNuevaFila } from '@/lib/admin/datosCancion'

export const dynamic = 'force-dynamic'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const respuesta = (cuerpo: unknown, status: number) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET() {
  const a = await requireLibraryEditorDeLaSesion()
  if (!a.ok) return a.response
  const { data, error } = await createAdminSupabase().from('songs').select('*').eq('organization_id', a.organizationId).is('archived_at', null).order('nombre')
  return error ? respuesta({ error: MSG.noSePudoLeer }, 500) : respuesta({ canciones: data || [] }, 200)
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!b || typeof b !== 'object' || Array.isArray(b) || !Object.keys(b).every(k => ['id', 'datos', 'reintento'].includes(k))) return respuesta({ error: `${MSG.valorNoValido} en cuerpo` }, 400)
  if (b.id !== undefined && (typeof b.id !== 'string' || !UUID.test(b.id))) return respuesta({ error: `${MSG.valorNoValido} en id` }, 400)
  if (b.reintento !== undefined && (b.reintento !== true || !b.id)) return respuesta({ error: `${MSG.valorNoValido} en reintento` }, 400)
  const v = validarNuevaFila(b.datos)
  if (!v.ok) return respuesta({ error: v.campo === 'tono_original' ? T.tonoNoValido : `${MSG.valorNoValido} en ${v.campo}`, campo: v.campo }, 400)
  const a = await requireLibraryEditorDeLaSesion()
  if (!a.ok) return a.response
  const admin = createAdminSupabase(), id = (b.id as string | undefined) ?? randomUUID()
  if (b.reintento) {
    const r = await admin.from('songs').update(v.fila).eq('id', id).eq('organization_id', a.organizationId).select('*')
    return r.error ? respuesta({ error: T.errorCrear }, 500) : r.data?.length === 1 ? respuesta({ cancion: r.data[0] }, 200) : respuesta({ error: T.errorCrear, campo: 'existe' }, 409)
  }
  const r = await admin.from('songs').insert({ ...v.fila, id, organization_id: a.organizationId, letra: null, publicada: false }).select('*').single()
  if (r.error?.code === '23505') return respuesta({ error: T.errorCrear, campo: 'existe' }, 409)
  return r.error || !r.data ? respuesta({ error: T.errorCrear }, 500) : respuesta({ cancion: r.data }, 200)
}
