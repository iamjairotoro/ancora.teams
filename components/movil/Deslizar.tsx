'use client'
// Teléfono: abrir un servicio, un equipo o una herramienta entra desde la derecha; «‹» la saca hacia la derecha y deja ver la de antes. Estilos: app/ancora-movimiento.css (M9).
//   · La pantalla nueva está montada y responde desde el primer instante: lo único que se mueve por su cuenta es una COPIA quieta de la que se va (sin toques, sin foco ni lectores de pantalla), que se quita al terminar. Nada espera a la animación.
//   · Con el «atrás» del sistema (gesto de iOS, botón del navegador) no se anima nada: iOS ya deslizó la pantalla (lib/movil/origenNavegacion.ts).
//   · Desplazamiento: al abrir, arriba; al volver, por cualquiera de los dos caminos, donde estaba. Si la lista todavía está cargando se espera a que tenga alto suficiente, salvo que la persona ya haya tocado la pantalla; y se cuida un instante más, por si aparece algo encima.
//   · En reposo no queda ningún atributo ni translate: un translate, aunque sea 0, haría de la pantalla el contenedor de sus hojas, menús y visor de PDF (position:fixed). Un toque en plena entrada la termina al instante por lo mismo.
// Es una clase por getSnapshotBeforeUpdate: la única forma de copiar la pantalla ANTES de que React la cambie.
import { Component, createRef, type ReactNode } from 'react'
import { fueGestoDelSistema } from '@/lib/movil/origenNavegacion'

interface Props { /** Qué pantalla es. */ clave: string; /** Qué tan adentro está: mayor = se abrió, menor = se volvió, igual = se cambió de una a otra (sin animación). */ nivel: number; children: ReactNode }
interface Foto { sentido: 'entra' | 'sale'; copia: HTMLElement | null; arriba: number }

const RESPALDO_MS = 700      // si el navegador no avisa el fin de la animación (pestaña oculta), se limpia igual
const ESPERA_ALTO_MS = 4000      // lo que se espera a que la lista tenga alto suficiente para volver a su lugar
const ASIENTO_MS = 600      // ya en su lugar, lo que se sigue cuidando por si aparece algo encima
/** Lo que flota sobre la pantalla (hojas, ventanas, barras fijas) no va en la copia. */
const FLOTANTES = '[data-hoja-velo],[data-hoja],[data-ventana-velo],[data-ventana],[data-pantalla],[data-funde],[role="dialog"],[class*="barraSel"],[class*="deshacer"]'

function copiar(el: HTMLElement): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement
  const campos = 'textarea,input,select', de = el.querySelectorAll<HTMLInputElement>(campos)
  c.querySelectorAll<HTMLInputElement>(campos).forEach((n, i) => { n.removeAttribute('name'); n.value = de[i].value })      // lo escrito no viaja en la copia del nodo
  c.querySelectorAll(FLOTANTES).forEach(n => n.remove())
  c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'))
  c.removeAttribute('data-desliza'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('inert', '')
  return c
}

export default class Deslizar extends Component<Props> {
  private marco = createRef<HTMLDivElement>()
  private pantalla = createRef<HTMLDivElement>()
  private alturas = new Map<string, number>()      // el desplazamiento de cada pantalla al salir de ella; vive lo que vive esta pestaña
  private terminar: (() => void) | null = null
  private dejarDeEsperar: (() => void) | null = null

  getSnapshotBeforeUpdate(previo: Props): Foto | null {
    if (previo.clave === this.props.clave) return null
    this.alturas.set(previo.clave, window.scrollY)
    if (previo.nivel === this.props.nivel) return null
    const el = this.pantalla.current, anima = !!el && !fueGestoDelSistema() && window.matchMedia('(max-width: 768px)').matches
    return { sentido: previo.nivel < this.props.nivel ? 'entra' : 'sale', copia: anima ? copiar(el) : null, arriba: anima ? el.getBoundingClientRect().top : 0 }
  }

  componentDidUpdate(_p: Props, _e: unknown, foto: Foto | null) {
    if (!foto) return
    this.terminar?.(); this.dejarDeEsperar?.()
    if (foto.sentido === 'entra' && foto.copia) window.scrollTo(0, 0)
    else this.volverA(this.alturas.get(this.props.clave) ?? 0)
    if (foto.copia) this.animar(foto.sentido, foto.copia, foto.arriba)
  }

  componentWillUnmount() { this.terminar?.(); this.dejarDeEsperar?.() }

  private animar(sentido: Foto['sentido'], copia: HTMLElement, arriba: number) {
    const marco = this.marco.current, el = this.pantalla.current
    if (!marco || !el) return
    copia.style.top = `${arriba - marco.getBoundingClientRect().top}px`      // donde se veía, aunque el desplazamiento haya cambiado
    copia.setAttribute('data-desliza-copia', sentido === 'sale' ? 'sale' : 'quieta')
    marco.appendChild(copia)
    if (sentido === 'entra') el.setAttribute('data-desliza', 'entra')
    const animado = sentido === 'entra' ? el : copia
    const alFin = (e: Event) => { if (e.target === animado) this.terminar?.() }, alToque = () => this.terminar?.()
    const t = setTimeout(alToque, RESPALDO_MS)
    marco.addEventListener('animationend', alFin); marco.addEventListener('click', alToque, true)
    this.terminar = () => {
      this.terminar = null; clearTimeout(t)
      marco.removeEventListener('animationend', alFin); marco.removeEventListener('click', alToque, true)
      el.removeAttribute('data-desliza'); copia.remove()
    }
  }

  private volverA(y: number) {
    const el = this.pantalla.current
    let t: ReturnType<typeof setTimeout>, llego = false
    const parar = () => {
      this.dejarDeEsperar = null; cancelAnimationFrame(cuadro); obs?.disconnect(); clearTimeout(t)
      window.removeEventListener('pointerdown', parar, true); window.removeEventListener('wheel', parar, true)
    }
    // Al llegar no se suelta enseguida: lo que aparece un instante después arriba de la lista (la tarjeta «Activa los avisos») la correría de su lugar.
    const llegar = () => {
      window.scrollTo(0, y)
      if (!llego && Math.abs(window.scrollY - y) < 2) { llego = true; clearTimeout(t); t = setTimeout(parar, ASIENTO_MS) }
    }
    t = setTimeout(parar, ESPERA_ALTO_MS); llegar()
    const cuadro = requestAnimationFrame(llegar)      // el navegador y Next también acomodan el desplazamiento al cambiar de pantalla: se repite un cuadro después
    const obs = !el || typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(llegar)
    if (obs && el) obs.observe(el)
    window.addEventListener('pointerdown', parar, true); window.addEventListener('wheel', parar, true)
    this.dejarDeEsperar = parar
  }

  render() { return <div ref={this.marco} data-desliza-marco=""><div ref={this.pantalla}>{this.props.children}</div></div> }
}
