// Las opciones de TODOS los selectores de tono: dos grupos, «Mayores» y «Menores» (lib/tonos.ts). Va dentro de un <select>; la opción vacía la pone cada pantalla.
// `tonos`: los que ya tiene la canción; uno que no esté en la lista va primero, para que el selector nunca quede vacío. `cancion`: el tono de la canción, solo donde se elige el tono de un SERVICIO: el otro modo se ve apagado, porque el músico leería la canción en su tono original.
import { gruposDeTono, tonoVisto } from '@/lib/tonos'

export default function OpcionesTono({ tonos, cancion }: { tonos: (string | null | undefined)[]; cancion?: string | null }) {
  const g = gruposDeTono(tonos, cancion), suelto = tonoVisto(tonos[0])
  return (
    <>
      {g.raros.map(t => <option key={t} value={t}>{t}</option>)}
      {g.grupos.map(x => <optgroup key={x.nombre} label={x.nombre}>{x.tonos.map(t => <option key={t} value={t} disabled={x.apagado && t !== suelto}>{t}</option>)}</optgroup>)}
    </>
  )
}
