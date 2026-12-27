// Cumpleaños de TODA la iglesia (la organización de quien pregunta) y sus saludos. Solo servidor. De cada fecha sale únicamente el día y el mes.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hoyEnSantiago } from '@/lib/portal/fechas'
import { proximosCumpleanos } from '@/lib/portal/cumpleanos'
import { apodosDe } from '@/lib/comunidad/disponible'
import type { Comunidad, Saludo } from '@/lib/comunidad/tipos'

interface Ficha { id: string; nombre: string; apellido: string | null; avatar_url: string | null; fecha_nacimiento: string | null }

export async function personasDe(admin: SupabaseClient, orgId: string): Promise<Ficha[]> {
  const { data, error } = await admin.from('members').select('id, nombre, apellido, avatar_url, fecha_nacimiento').eq('organization_id', orgId)
  if (error) throw new Error('members: ' + error.message)
  return (data || []) as Ficha[]
}

/** Quienes cumplen HOY (día de Chile). */
export function cumplenHoy(personas: Ficha[], ahora: Date): Set<string> {
  return new Set(proximosCumpleanos(personas, hoyEnSantiago(ahora), { ventana: 0, limite: personas.length }).map(c => c.id))
}

export async function comunidadDe(admin: SupabaseClient, me: string, orgId: string, moderaTodo: boolean, ahora = new Date()): Promise<Comunidad> {
  const [personas, apodos] = await Promise.all([personasDe(admin, orgId), apodosDe(admin, orgId)])
  const ficha = new Map(personas.map(p => [p.id, p]))
  const nombre = (id: string) => apodos.get(id) || `${ficha.get(id)?.nombre ?? ''} ${ficha.get(id)?.apellido ?? ''}`.trim()
  const hoy = hoyEnSantiago(ahora)
  const semana = proximosCumpleanos(personas, hoy, { ventana: 6, limite: personas.length })
  const deHoy = semana.filter(c => c.enDias === 0)
  let filas: { id: string; cumpleanero_id: string; autor_id: string; texto: string }[] = []
  if (deHoy.length) {
    const { data, error } = await admin.from('cumple_saludos').select('id, cumpleanero_id, autor_id, texto, creado_at')
      .eq('organization_id', orgId).eq('anio', +hoy.slice(0, 4)).in('cumpleanero_id', deHoy.map(c => c.id)).order('creado_at', { ascending: true })
    if (error) throw new Error('cumple_saludos: ' + error.message)
    filas = (data || []) as typeof filas
  }
  const saludo = (f: typeof filas[number]): Saludo => ({ id: f.id, autor: nombre(f.autor_id), foto: ficha.get(f.autor_id)?.avatar_url ?? null, texto: f.texto, mio: f.autor_id === me, puedeBorrar: f.autor_id === me || moderaTodo })
  return {
    disponible: true,
    // Primero la persona que pregunta, si es su día.
    hoy: deHoy.sort((a, b) => Number(b.id === me) - Number(a.id === me)).map(c => {
      const suyos = filas.filter(f => f.cumpleanero_id === c.id), gracias = suyos.find(f => f.autor_id === c.id)
      return { id: c.id, nombre: nombre(c.id), foto: c.avatar_url, soyYo: c.id === me, saludos: suyos.filter(f => f.autor_id !== c.id).map(saludo), gracias: gracias ? saludo(gracias) : null }
    }),
    proximos: semana.filter(c => c.enDias > 0).map(c => ({ id: c.id, nombre: nombre(c.id), dia: c.dia, mes: c.mes, enDias: c.enDias })),
  }
}
