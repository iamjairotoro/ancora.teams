'use client'
// Arrastrar ítems y bloques del checklist del líder (teléfono): mantener apretado ~300 ms levanta el ítem (o el bloque, por su título); se arrastra, los demás se apartan dejando un hueco y la pantalla se desplaza sola en los bordes.
// Un toque corto sigue abriendo la hoja y deslizar sin mantener sigue siendo scroll. Alternativa sin arrastre: con el foco en un ítem (o título de bloque), ↑ ↓ lo mueven, Enter lo suelta y Escape cancela, con aviso hablado.
// Este archivo solo MIDE y DECIDE (con lib/checklist/arrastre.ts) y avisa lo que pasó; lo que se guarda en el servidor lo hace ChecklistLider con las acciones de siempre.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as TeclaReact, type PointerEvent as PunteroReact, type RefObject } from 'react'
import { crearPulsacionLarga } from '@/lib/checklist/pulsacionLarga'
import { destinoBloque, destinoItem, lugarDe, pasoTeclado, type Destino, type GeomBloque, type GrupoIds } from '@/lib/checklist/arrastre'
import ui from './checklist-lider.module.css'

export type Arrastre =
  | { tipo: 'item'; id: string; posClave: string; origen: Destino; dest: Destino | null; modo: 'puntero' | 'teclado'; texto: string; checked: boolean; left: number; top: number; ancho: number; alto: number }
  | { tipo: 'bloque'; id: string; posClave: string; origen: number; dest: number | null; modo: 'puntero' | 'teclado'; texto: string; left: number; top: number; ancho: number; alto: number }

interface Opciones {
  raiz: RefObject<HTMLElement | null>
  /** false mientras hay otra cosa en curso (seleccionar varios, una acción al servidor…). */
  habilitado: boolean
  /** Los bloques de la posición como se ven (el suelto primero) con los ids de sus ítems visibles. */
  grupos: (posClave: string) => GrupoIds[]
  /** Los ids de los bloques con nombre, en orden. */
  nombrados: (posClave: string) => string[]
  alSoltarItem: (posClave: string, id: string, destino: Destino) => void
  alSoltarBloque: (posClave: string, id: string, indice: number) => void
  decir: (texto: string) => void
  textos: { elegido: string; cancelado: string; posicion: (n: number, total: number) => string }
}

const ZONA = 88, VELOCIDAD = 18, LEVANTE = 10, MS_MOVER = 180
const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function contenedorDeScroll(el: HTMLElement | null): HTMLElement | null {
  for (let e = el?.parentElement ?? null; e; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight) return e }
  return null
}

export function useArrastreChecklist(o: Opciones) {
  const [arr, setArr] = useState<Arrastre | null>(null)
  const arrRef = useRef<Arrastre | null>(null), ob = useRef(o); ob.current = o
  const ptr = useRef({ y: 0, dy: 0 }), fantasma = useRef<HTMLDivElement | null>(null), posPrevias = useRef(new Map<string, number>()), raf = useRef(0), foco = useRef<{ tipo: 'item' | 'bloque'; id: string } | null>(null)
  const limpiarSesion = useRef<(() => void) | null>(null)
  const poner = useCallback((a: Arrastre | null) => { arrRef.current = a; setArr(a) }, [])

  // el dedo, ya levantado, no debe mover la pantalla: un touchmove que se pueda cancelar, puesto de antemano (en iOS no sirve ponerlo después)
  useEffect(() => {
    const f = (e: TouchEvent) => { if (arrRef.current?.modo === 'puntero' && e.cancelable) e.preventDefault() }
    window.addEventListener('touchmove', f, { passive: false })
    return () => { window.removeEventListener('touchmove', f); limpiarSesion.current?.(); cancelAnimationFrame(raf.current); quitarFantasma(); sinSeleccion(false) }
  }, [])

  // El «fantasma» es una COPIA de la misma fila (o del título del bloque): casilla, texto y ⋯ incluidos, mismo ancho y alto, levantada con sombra suave.
  function sinSeleccion(si: boolean) {
    const st = document.body.style as CSSStyleDeclaration & { webkitUserSelect?: string }
    st.userSelect = si ? 'none' : ''; st.webkitUserSelect = si ? 'none' : ''
    if (si) document.getSelection()?.removeAllRanges()
  }
  function crearFantasma(el: HTMLElement, tipo: 'item' | 'bloque') {
    quitarFantasma()
    const r = el.getBoundingClientRect(), clon = el.cloneNode(true) as HTMLElement
    clon.removeAttribute('data-item'); clon.querySelectorAll('[id],[data-item],[tabindex]').forEach(n => { n.removeAttribute('id'); n.removeAttribute('data-item'); n.removeAttribute('tabindex') })
    const f = document.createElement('div'); f.className = tipo === 'bloque' ? ui.fantasmaBloque : ui.fantasma; f.setAttribute('aria-hidden', 'true'); f.appendChild(clon)
    Object.assign(f.style, { left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` })
    if (tipo === 'item') { const caja = el.closest<HTMLElement>('[class*="caja"]'); if (caja) f.style.borderRadius = getComputedStyle(caja).borderRadius }
    document.body.appendChild(f); fantasma.current = f; aplicarFantasma()
  }
  function quitarFantasma() { fantasma.current?.remove(); fantasma.current = null }
  /** Al soltar: el fantasma «aterriza» sobre el hueco, pierde la sombra y se va; sin movimiento reducido, desaparece sin más. */
  function aterrizar() {
    const f = fantasma.current; if (!f) return; fantasma.current = null
    const hueco = ob.current.raiz.current?.querySelector<HTMLElement>('[data-hueco]')
    if (!hueco || sinMovimiento()) { f.remove(); return }
    f.dataset.aterrizando = '1'; f.style.transition = `transform ${MS_MOVER}ms ease-out, box-shadow ${MS_MOVER}ms ease-out`
    f.style.transform = `translate3d(0, ${hueco.getBoundingClientRect().top}px, 0) scale(1)`; f.style.boxShadow = 'none'
    setTimeout(() => f.remove(), MS_MOVER + 40)
  }
  // Los vecinos se apartan con una transición corta (FLIP: se mide dónde estaba cada uno y dónde quedó, y se anima la diferencia con transform).
  const destClave = arr ? (arr.dest === null ? 'x' : typeof arr.dest === 'number' ? String(arr.dest) : `${arr.dest.grupoId}:${arr.dest.indice}`) : ''
  function medirPosiciones(tipo: 'item' | 'bloque') {
    const raiz = ob.current.raiz.current, m = new Map<string, { el: HTMLElement; top: number }>(); if (!raiz) return m
    const base = raiz.getBoundingClientRect().top
    raiz.querySelectorAll<HTMLElement>(tipo === 'item' ? 'li[data-item]' : '[data-bloque]').forEach(el => m.set(el.dataset.item ?? `b${el.dataset.bloque}`, { el, top: el.getBoundingClientRect().top - base }))
    return m
  }
  useLayoutEffect(() => {
    if (!arr) { posPrevias.current = new Map(); return }
    const ahora = medirPosiciones(arr.tipo), antes = posPrevias.current
    if (!sinMovimiento()) ahora.forEach(({ el, top }, k) => { const p = antes.get(k); if (p !== undefined && Math.abs(p - top) > 1) el.animate([{ transform: `translateY(${p - top}px)` }, { transform: 'none' }], { duration: MS_MOVER, easing: 'ease-out' }) })
    posPrevias.current = new Map(Array.from(ahora, ([k, v]) => [k, v.top] as [string, number]))
  }, [arr?.id, destClave])  // eslint-disable-line react-hooks/exhaustive-deps

  const aplicarFantasma = () => { const f = fantasma.current; if (f && !f.dataset.aterrizando) f.style.transform = `translate3d(0, ${ptr.current.y - ptr.current.dy - LEVANTE}px, 0) scale(1.02)` }
  useLayoutEffect(() => { aplicarFantasma() }, [arr?.id, arr?.tipo])

  // tras soltar con el teclado, y en cada paso, el foco vuelve a lo que se mueve (la fila se vuelve a dibujar en otro lugar)
  useEffect(() => {
    const f = arr?.modo === 'teclado' ? { tipo: arr.tipo, id: arr.id } : foco.current; if (!f) return
    const el = ob.current.raiz.current?.querySelector<HTMLElement>(f.tipo === 'item' ? `[data-item="${CSS.escape(f.id)}"] [data-foco]` : `[data-bloque="${CSS.escape(f.id)}"] [data-foco]`)
    el?.focus({ preventScroll: false }); if (!arr) foco.current = null
  }, [arr])

  function medirBloques(sec: HTMLElement): GeomBloque[] {
    return Array.from(sec.querySelectorAll<HTMLElement>('[data-bloque]')).map(b => { const r = b.getBoundingClientRect(); return { grupoId: b.dataset.bloque === '_' ? null : b.dataset.bloque!, top: r.top, bottom: r.bottom, centros: Array.from(b.querySelectorAll<HTMLElement>('li[data-item]')).map(li => { const q = li.getBoundingClientRect(); return q.top + q.height / 2 }) } })
  }
  function recalcular() {
    const a = arrRef.current, raiz = ob.current.raiz.current; if (!a || a.modo !== 'puntero' || !raiz) return
    const y = ptr.current.y, secs = Array.from(raiz.querySelectorAll<HTMLElement>('section[data-pos]'))
    const sobre = secs.find(s => { const r = s.getBoundingClientRect(); return y >= r.top && y <= r.bottom })
    if (sobre && sobre.dataset.pos !== a.posClave) { if (a.dest !== null) poner({ ...a, dest: null }); return }      // otra posición: las posiciones son fijas, no se ilumina nada
    const sec = secs.find(s => s.dataset.pos === a.posClave); if (!sec) return
    if (a.tipo === 'item') {
      const d = destinoItem(y, a.dest ?? a.origen, medirBloques(sec))
      if (!a.dest || a.dest.grupoId !== d.grupoId || a.dest.indice !== d.indice) poner({ ...a, dest: d })
    } else {
      const centros = Array.from(sec.querySelectorAll<HTMLElement>('[data-bloque]:not([data-bloque="_"])')).map(b => { const r = b.getBoundingClientRect(); return r.top + r.height / 2 })
      const k = destinoBloque(y, a.dest ?? a.origen, centros); if (a.dest !== k) poner({ ...a, dest: k })
    }
  }
  function bucle() {
    const a = arrRef.current; if (!a || a.modo !== 'puntero') { raf.current = 0; return }
    const y = ptr.current.y, h = window.innerHeight; let v = 0
    if (y < ZONA) v = -Math.ceil(((ZONA - y) / ZONA) * VELOCIDAD); else if (y > h - ZONA) v = Math.ceil(((y - (h - ZONA)) / ZONA) * VELOCIDAD)
    if (v) { const c = contenedorDeScroll(ob.current.raiz.current); if (c) c.scrollTop += v; else window.scrollBy(0, v); recalcular() }
    raf.current = requestAnimationFrame(bucle)
  }

  function textoPosicion(a: Arrastre, d: Destino | number): string {
    const gs = ob.current.grupos(a.posClave)
    if (a.tipo === 'item' && typeof d !== 'number') { const g = gs.find(x => x.grupoId === d.grupoId); const total = (g ? g.ids.filter(x => x !== a.id).length : 0) + 1; return ob.current.textos.posicion(d.indice + 1, total) }
    return typeof d === 'number' ? ob.current.textos.posicion(d + 1, ob.current.nombrados(a.posClave).length) : ''
  }
  const anunciarPosicion = (a: Arrastre, d: Destino | number) => ob.current.decir(textoPosicion(a, d))
  function terminar(cancelado: boolean) {
    const a = arrRef.current; cancelAnimationFrame(raf.current); raf.current = 0; limpiarSesion.current?.(); limpiarSesion.current = null
    if (!a) return
    if (a.modo === 'teclado') foco.current = { tipo: a.tipo, id: a.id }
    if (a.modo === 'puntero') aterrizar()
    sinSeleccion(false)
    poner(null)
    if (cancelado || a.dest === null) { if (a.modo === 'teclado' || cancelado) ob.current.decir(ob.current.textos.cancelado); return }
    if (a.tipo === 'item') { const d = a.dest, o2 = a.origen; if (d.grupoId === o2.grupoId && d.indice === o2.indice) return; anunciarPosicion(a, d); ob.current.alSoltarItem(a.posClave, a.id, d) }
    else { if (a.dest === a.origen) return; anunciarPosicion(a, a.dest); ob.current.alSoltarBloque(a.posClave, a.id, a.dest) }
  }

  /** Mantener apretado sobre una fila o un título: tras 300 ms quieta se levanta; si el dedo se va antes, es scroll y no pasa nada. */
  function pulsar(e: PunteroReact<HTMLElement>, base: { tipo: 'item' | 'bloque'; posClave: string; id: string; texto: string; checked: boolean }) {
    if (!ob.current.habilitado || arrRef.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    if ((e.target as HTMLElement).closest('[data-sin-arrastre]')) return
    const el = e.currentTarget; let activo = false
    // al levantarse, la fila sale del árbol (queda el hueco) y sus touchmove ya no llegan a window: sin este, el navegador lo tomaba por scroll y cancelaba el arrastre
    const sinScroll = (ev: TouchEvent) => { if (activo && ev.cancelable) ev.preventDefault() }
    const quitar = () => { el.removeEventListener('touchmove', sinScroll); window.removeEventListener('pointermove', mueve); window.removeEventListener('pointerup', arriba); window.removeEventListener('pointercancel', cancela); window.removeEventListener('keydown', tecla, true); window.removeEventListener('contextmenu', noMenu, true); window.removeEventListener('selectstart', noMenu, true) }
    const pl = crearPulsacionLarga((x, y) => {
      const r = el.getBoundingClientRect(), gs = ob.current.grupos(base.posClave)
      activo = true; navigator.vibrate?.(12); sinSeleccion(true)
      ptr.current = { y, dy: y - r.top }
      const comun = { posClave: base.posClave, id: base.id, modo: 'puntero' as const, texto: base.texto, left: r.left, top: r.top, ancho: r.width, alto: r.height }
      if (base.tipo === 'item') { const l = lugarDe(gs, base.id); if (!l) { activo = false; quitar(); return } poner({ tipo: 'item', ...comun, checked: base.checked, origen: l, dest: l }) }
      else { const k = ob.current.nombrados(base.posClave).indexOf(base.id); if (k < 0) { activo = false; quitar(); return } poner({ tipo: 'bloque', ...comun, origen: k, dest: k }) }
      crearFantasma(el, base.tipo); raf.current = requestAnimationFrame(bucle)
    })
    const mueve = (ev: PointerEvent) => { if (activo) { ptr.current.y = ev.clientY; aplicarFantasma(); recalcular() } else if (pl.mueve(ev.clientX, ev.clientY)) quitar() }
    const fin = (cancelado: boolean) => {
      const era = activo; pl.cancela(); quitar(); limpiarSesion.current = null
      if (era) {
        const sinClic = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }      // soltar sobre el botón del texto NO debe abrir la hoja
        window.addEventListener('click', sinClic, true); setTimeout(() => window.removeEventListener('click', sinClic, true), 350)
        terminar(cancelado)
      }
    }
    const arriba = () => fin(false), cancela = () => fin(true)
    const tecla = (ev: KeyboardEvent) => { if (activo && ev.key === 'Escape') { ev.preventDefault(); fin(true) } }
    const noMenu = (ev: Event) => { if (activo || pl.activa()) ev.preventDefault() }
    limpiarSesion.current = () => { pl.cancela(); quitar() }
    el.addEventListener('touchmove', sinScroll, { passive: false }); window.addEventListener('pointermove', mueve); window.addEventListener('pointerup', arriba); window.addEventListener('pointercancel', cancela); window.addEventListener('keydown', tecla, true); window.addEventListener('contextmenu', noMenu, true); window.addEventListener('selectstart', noMenu, true)
    pl.abajo(e.clientX, e.clientY)
  }

  /** Teclado: ↑ ↓ con el foco en la fila o el título levantan y mueven; Enter suelta; Escape cancela. */
  function teclado(e: TeclaReact<HTMLElement>, base: { tipo: 'item' | 'bloque'; posClave: string; id: string; texto: string; checked: boolean }) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    if (!ob.current.habilitado || arrRef.current) return
    e.preventDefault()
    const delta = e.key === 'ArrowUp' ? -1 : 1, gs = ob.current.grupos(base.posClave), comun = { posClave: base.posClave, id: base.id, modo: 'teclado' as const, texto: base.texto, left: 0, top: 0, ancho: 0, alto: 0 }
    let a: Arrastre
    if (base.tipo === 'item') { const l = lugarDe(gs, base.id); if (!l) return; const n = pasoTeclado(gs, base.id, l, delta); a = { tipo: 'item', ...comun, checked: base.checked, origen: l, dest: n ?? l } }
    else { const ns = ob.current.nombrados(base.posClave), k = ns.indexOf(base.id); if (k < 0) return; const n = k + delta; a = { tipo: 'bloque', ...comun, origen: k, dest: n >= 0 && n < ns.length ? n : k } }
    poner(a)
    const mover = (d: -1 | 1) => {
      const c = arrRef.current; if (!c || c.modo !== 'teclado') return
      if (c.tipo === 'item') { const s = pasoTeclado(ob.current.grupos(c.posClave), c.id, c.dest ?? c.origen, d); if (s) { poner({ ...c, dest: s }); anunciarPosicion(c, s) } }
      else { const ns = ob.current.nombrados(c.posClave), k = (c.dest ?? c.origen) + d; if (k >= 0 && k < ns.length) { poner({ ...c, dest: k }); anunciarPosicion(c, k) } }
    }
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); ev.stopPropagation(); mover(ev.key === 'ArrowUp' ? -1 : 1) }
      else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); terminar(false) }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); terminar(true) }
      else if (ev.key === 'Tab') terminar(false)
    }
    window.addEventListener('keydown', tecla, true); limpiarSesion.current = () => window.removeEventListener('keydown', tecla, true)
    ob.current.decir(a.dest !== a.origen && a.dest !== null ? `${ob.current.textos.elegido} ${textoPosicion(a, a.dest)}` : ob.current.textos.elegido)
  }

  return {
    arr,
    propsItem: (posClave: string, id: string, texto: string, checked: boolean) => ({ onPointerDown: (e: PunteroReact<HTMLElement>) => pulsar(e, { tipo: 'item', posClave, id, texto, checked }), onContextMenu: (e: { preventDefault: () => void }) => { if (ob.current.habilitado) e.preventDefault() } }),
    tecladoItem: (posClave: string, id: string, texto: string, checked: boolean) => (e: TeclaReact<HTMLElement>) => teclado(e, { tipo: 'item', posClave, id, texto, checked }),
    propsBloque: (posClave: string, id: string, texto: string) => ({ onPointerDown: (e: PunteroReact<HTMLElement>) => pulsar(e, { tipo: 'bloque', posClave, id, texto, checked: false }), onContextMenu: (e: { preventDefault: () => void }) => { if (ob.current.habilitado) e.preventDefault() } }),
    tecladoBloque: (posClave: string, id: string, texto: string) => (e: TeclaReact<HTMLElement>) => teclado(e, { tipo: 'bloque', posClave, id, texto, checked: false }),
  }
}
