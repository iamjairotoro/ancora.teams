// Teléfono: lo que se ve entre el toque en el menú y la llegada de la otra ruta: el título del destino en el mismo lugar y tamaño que tendrá allá, y el esqueleto de siempre (que aparece a los 150 ms: si la ruta llega antes, no se ve).
import EsqueletoLista from '@/components/servicio-movil/EsqueletoLista'
import ui from '@/components/servicio-movil/lista.module.css'

export default function PantallaDeSalida({ titulo }: { titulo: string }) {
  return (
    <div className={ui.raiz} data-salida="">
      <div className={ui.cab}><h1 className={ui.titulo}>{titulo}</h1></div>
      <EsqueletoLista seccion />
    </div>
  )
}
