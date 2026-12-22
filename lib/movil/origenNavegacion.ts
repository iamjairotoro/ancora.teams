// De dónde vino el último cambio de pantalla: de un botón de la app o del «atrás» del sistema (el gesto de iOS o el botón del navegador). Con el atrás del sistema la app NO anima nada: iOS ya deslizó la pantalla y se vería doble.
// Los dos llegan como `popstate`; por eso, quien retrocede desde un botón propio lo avisa ANTES con `atrasDesdeBoton()`. Solo guarda dos horas en memoria: no lee ni escribe la URL ni el historial.
const VIGENCIA_MS = 1000      // lo que puede tardar el cambio de pantalla en llegar después del aviso
const ahora = (): number => performance.now()
let gestoEn = -Infinity, botonEn = -Infinity

// Se registra al cargar el módulo y en captura: corre antes que los `popstate` que cambian la pantalla.
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { gestoEn = ahora() - botonEn < VIGENCIA_MS ? -Infinity : ahora(); botonEn = -Infinity }, true)

/** Un botón de la app cambia de pantalla sin retroceder en el historial (empuja o reemplaza). */
export function navegaDesdeBoton(): void { gestoEn = -Infinity }
/** Un botón de la app («‹») está por llamar a history.back(). */
export function atrasDesdeBoton(): void { gestoEn = -Infinity; botonEn = ahora() }
/** ¿El cambio de pantalla de este momento lo pidió el sistema (gesto de iOS, atrás o adelante del navegador)? */
export const fueGestoDelSistema = (): boolean => ahora() - gestoEn < VIGENCIA_MS
