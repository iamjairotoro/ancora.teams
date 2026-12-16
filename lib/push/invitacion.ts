// ¿Se le ofrece a esta persona activar los avisos (push) al entrar? Lógica pura, sin pantalla ni red. iOS solo deja pedir el permiso desde un toque y con la app instalada: aquí solo se decide QUÉ mostrar.
// Se muestra la tarjeta cuando: teléfono, con sesión, el navegador soporta push, hay clave en el servidor, el permiso sigue en «default» (aún no decidió) y no tiene ya una suscripción en este dispositivo.
// En iPhone sin instalar NO se pide el permiso (no funcionaría): se muestra, una sola vez, la ayuda para agregar la app a la pantalla de inicio.
export type Permiso = 'default' | 'granted' | 'denied'
export type Invitacion = 'tarjeta' | 'ayuda-safari' | null

export interface Entorno {
  telefono: boolean
  sesion: boolean
  instalada: boolean
  esIOS: boolean
  soportado: boolean
  sinClave: boolean
  /** null = todavía no se sabe (primer render, antes de mirar el navegador). */
  permiso: Permiso | null
  activadas: boolean
}
export interface Memoria {
  /** Cuántas veces tocó «Ahora no» en este dispositivo. */
  ahoraNo: number
  /** Cuándo fue la última (ms desde 1970), o null. */
  ultimo: number | null
  ayudaSafariVista: boolean
}

export const DIAS_ENTRE_OFERTAS = 7
export const MAX_AHORA_NO = 2
const DIA = 24 * 60 * 60 * 1000

export const memoriaVacia = (): Memoria => ({ ahoraNo: 0, ultimo: null, ayudaSafariVista: false })

export function queMostrar(e: Entorno, m: Memoria, ahora: number): Invitacion {
  if (!e.telefono || !e.sesion || e.permiso === null) return null
  if (e.esIOS && !e.instalada) return m.ayudaSafariVista ? null : 'ayuda-safari'
  if (!e.soportado || e.sinClave || e.activadas || e.permiso !== 'default') return null
  if (m.ahoraNo >= MAX_AHORA_NO) return null
  if (m.ahoraNo > 0 && (m.ultimo === null || ahora - m.ultimo < DIAS_ENTRE_OFERTAS * DIA)) return null
  return 'tarjeta'
}

/** «Ahora no»: una vez más, con la hora de ahora. */
export const conAhoraNo = (m: Memoria, ahora: number): Memoria => ({ ...m, ahoraNo: m.ahoraNo + 1, ultimo: ahora })
export const conAyudaVista = (m: Memoria): Memoria => ({ ...m, ayudaSafariVista: true })

// ── Dónde se recuerda: el almacenamiento del dispositivo (localStorage), una clave por persona para que otra persona en el mismo teléfono no herede la decisión ──
export interface Almacen { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const claveMemoria = (memberId: string): string => `anc.avisos.${memberId}`

export function leerMemoria(a: Almacen | null, memberId: string): Memoria {
  try {
    const t = a?.getItem(claveMemoria(memberId)); if (!t) return memoriaVacia()
    const o = JSON.parse(t)
    return { ahoraNo: Number.isInteger(o?.ahoraNo) && o.ahoraNo >= 0 ? o.ahoraNo : 0, ultimo: typeof o?.ultimo === 'number' && Number.isFinite(o.ultimo) ? o.ultimo : null, ayudaSafariVista: o?.ayudaSafariVista === true }
  } catch { return memoriaVacia() }
}
export function guardarMemoria(a: Almacen | null, memberId: string, m: Memoria): void {
  try { a?.setItem(claveMemoria(memberId), JSON.stringify(m)) } catch { /* sin almacenamiento (modo privado): se vuelve a ofrecer, no pasa nada grave */ }
}
