'use client'
// «Orden del servicio» del LÍDER de Alabanza (teléfono): la misma lista y la misma hoja del administrador, solo para las canciones: agregar, cambiar (canción, tono, quién dirige, observación), quitar y mover. Los demás bloques se ven.
// Lee y escribe por /api/lider/setlist, que decide en el servidor. Cada cambio manda lo que se estaba viendo: si otra persona lo cambió, no se guarda y se vuelve a leer. No avisa a nadie.
import { useEffect, useRef, useState } from 'react'
import ErrorDeCarga from '../ErrorDeCarga'
import EsqueletoServicio from '../servicio-movil/EsqueletoServicio'
import HojaBloqueOrden from '../orden/HojaBloqueOrden'
import OrdenTelefono from '../orden/OrdenTelefono'
import Presente from '@/components/Presente'
import { avisar } from '@/lib/ventanas/ventanas'
import { moverA } from '@/lib/checklist/orden'
import { cambiarSetlist, enOrden, ordenarSetlist, type ResultadoSetlist } from '@/lib/lider/setlistCliente'
import type { BloqueDelSetlist, VistaSetlist } from '@/lib/lider/setlist'
import { tonoVisto } from '@/lib/tonos'
import { nuevoId } from '@/lib/nuevoId'
import { TEXTOS_SETLIST_LIDER as TS } from '@/lib/textos/setlistLider'
import { TEXTOS_LIDER as T } from '@/lib/textos/servicioLider'
import type { ServiceBlock, Song } from '@/lib/types'
import { useCarga } from './useCarga'
import ui from './lider-movil.module.css'

/** Lo que la hoja muestra o deja, como lo entiende la ruta (vacío = nulo: así «—» y «Sin asignar» sí se guardan). */
const datosDe = (b: { song_id?: string | null; tono?: string | null; lead_id?: string | null; notas?: string | null }) => ({ cancion: b.song_id || null, tono: b.tono || null, lidera: b.lead_id || null, nota: b.notas || null })
const vistos = (b: BloqueDelSetlist) => ({ cancion: b.song_id, tono: b.tono, lidera: b.lead_id, nota: b.notas })
const VACIO = { id: '', orden: 0, tipo: 'cancion', titulo: '', song_id: null, tono: null, lead_id: null, notas: null, duracion_min: null, song: null } as BloqueDelSetlist
const enSegundos = (b: BloqueDelSetlist) => (b.tipo === 'cancion' && b.song?.duracion_min) || b.duracion_min || 0

export default function SetlistLider({ servicioId }: { servicioId: string }) {
  const [c, recargar] = useCarga<VistaSetlist>(`/api/lider/setlist?servicio=${encodeURIComponent(servicioId)}`)
  const [orden, setOrden] = useState<string[] | null>(null), [ocupado, setOcupado] = useState(false)
  const [abierto, setAbierto] = useState<{ bloque: BloqueDelSetlist; nueva: boolean } | null>(null)
  const idNuevo = useRef('')
  const datos = c.estado === 'ok' ? c.datos : null
  useEffect(() => { setOrden(null) }, [datos])      // ya llegó lo que guardó el servidor
  if (c.estado === 'cargando') return <EsqueletoServicio />
  if (c.estado === 'prohibido') return <p className={ui.mensaje}>{T.sinAcceso}</p>
  if (!datos) return <ErrorDeCarga compacto titulo={T.noSePudoCargar} cuerpo={T.noSePudoCargarCuerpo} onReintentar={recargar} />

  const { cerrado } = datos, bloques = orden ? enOrden(datos.bloques, orden) : datos.bloques, ids = bloques.map(b => b.id)
  const mover = async (nuevo: string[]) => {
    if (ocupado) return
    setOcupado(true); setOrden(nuevo)
    const r = await ordenarSetlist(servicioId, ids, nuevo)
    if (!r.ok) { setOrden(null); await avisar(r.error) }
    recargar(); setOcupado(false)
  }
  /** Un fallo deja la hoja abierta con lo escrito; si la canción ya no es la que se veía, se cierra y se muestra lo actual. */
  const cerrarCon = async (r: ResultadoSetlist): Promise<string | void> => {
    if (!r.ok && !r.actual) return r.error
    recargar()
    if (!r.ok) await avisar(r.error)
  }
  const b = abierto?.bloque
  const guardar = async (x: Partial<ServiceBlock>) => {
    const nuevos = datosDe(x as Parameters<typeof datosDe>[0])
    if (abierto!.nueva) return cerrarCon(await cambiarSetlist(servicioId, { accion: 'agregar', bloque: idNuevo.current, datos: nuevos }))
    const antes = vistos(b!)      // un tono con nombre antiguo (A#) se muestra como el de la lista (Bb): abrir y guardar sin cambiar nada no lo escribe
    if (nuevos.cancion === antes.cancion && nuevos.lidera === antes.lidera && nuevos.nota === (antes.nota || null) && (nuevos.tono || '') === tonoVisto(antes.tono)) return
    return cerrarCon(await cambiarSetlist(servicioId, { accion: 'editar', bloque: b!.id, antes, datos: nuevos }))
  }
  const quienes = b ? [...datos.personas, ...datos.dirigen.filter(d => d.id === b.lead_id && !datos.personas.some(p => p.id === d.id))] : []
  const canciones = b?.song && !datos.canciones.some(x => x.id === b.song!.id) ? [b.song, ...datos.canciones] : datos.canciones
  return (
    <>
      <OrdenTelefono blocks={bloques as unknown as ServiceBlock[]} members={[...datos.personas, ...datos.dirigen]} totalSecs={bloques.reduce((n, x) => n + enSegundos(x), 0)} paneles={null}
        textoAnadir={TS.anadirCancion} ayuda={cerrado ? TS.servicioPasado : bloques.length > 1 ? `${TS.soloCanciones} ${TS.mantenParaMover}` : TS.soloCanciones} soloCanciones ocupado={ocupado}
        onAnadir={cerrado ? undefined : () => { idNuevo.current = bloques.find(x => x.tipo === 'bloque' && x.titulo === 'Canciones')?.id ?? nuevoId(); setAbierto({ bloque: VACIO, nueva: true }) }}
        onEditar={cerrado ? undefined : x => { const y = bloques.find(z => z.id === x.id); if (y) setAbierto({ bloque: y, nueva: false }) }}
        onMover={cerrado ? undefined : n => void mover(n)} />
      <Presente abierta={!!abierto} valor={abierto}>{a => (
        <HojaBloqueOrden block={a!.bloque as unknown as ServiceBlock} songs={canciones as unknown as Song[]} vocalistas={quienes} nueva={a!.nueva}
          lugar={a!.nueva ? undefined : { i: ids.indexOf(a!.bloque.id), total: ids.length, ocupado }} onMover={a!.nueva ? undefined : d => void mover(moverA(ids, a!.bloque.id, ids.indexOf(a!.bloque.id) + d))}
          onGuardar={guardar} onQuitar={async () => cerrarCon(await cambiarSetlist(servicioId, { accion: 'quitar', bloque: a!.bloque.id, antes: vistos(a!.bloque) }))} onCerrar={() => setAbierto(null)} />
      )}</Presente>
    </>
  )
}
