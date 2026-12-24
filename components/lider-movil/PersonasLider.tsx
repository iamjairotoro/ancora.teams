'use client'
// «Personas» del LÍDER en teléfono (etapa 3): SU equipo, que puede administrar (agregar a una persona que ya existe, quitarla, cambiar sus posiciones), y los demás equipos plegados en «Solo lectura» con nombre y posiciones.
// Los datos vienen de /api/lider/personas, que recorta en el servidor (teléfono y correo solo de su equipo; nunca foto). El filtro del buscador es solo de pantalla sobre lo que ya llegó. Un equipo ajeno se dibuja con
// PersonasEquipoAjeno, que no recibe ni importa nada que escriba; el único bloque que escribe es PersonasEquipoPropio, y «Gestionar equipo» abre GestionarEquipoLider (la misma pantalla que en Servicios; escribe por /api/lider/*).
import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import ErrorDeCarga from '../ErrorDeCarga'
import PersonasEquipoAjeno from './PersonasEquipoAjeno'
import BarraSuperior from '../servicio-movil/BarraSuperior'
import pantallas from '../servicio-movil/pantallas.module.css'
import GestionarEquipoLider from './GestionarEquipoLider'
import PersonasEquipoPropio from './PersonasEquipoPropio'
import SoloLectura from '@/components/SoloLectura'
import { useCarga } from './useCarga'
import type { EquipoPersonas } from '@/lib/lider/personasLider'
import { TEXTOS_LIDER as T, TEXTOS_PERSONAS_LIDER as TP } from '@/lib/textos/servicioLider'
import ui from './lider-movil.module.css'

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function PersonasLider() {
  const [c, recargar, deGuardado] = useCarga<{ equipos: EquipoPersonas[] }>('/api/lider/personas', 'liderPersonas')
  const [q, setQ] = useState('')
  const [gestionando, setGestionando] = useState<EquipoPersonas | null>(null), alto = useRef(0)
  const filtro = sinTildes(q.trim())
  // Al volver de «Gestionar equipo» la lista queda en el mismo lugar (se guarda el desplazamiento al salir) y se recarga: lo que se cambió allí ya se ve aquí.
  const abrir = (e: EquipoPersonas) => { alto.current = window.scrollY; setGestionando(e); window.scrollTo(0, 0) }
  const volver = () => { setGestionando(null); recargar() }
  useEffect(() => { if (!gestionando && alto.current) { const y = alto.current; alto.current = 0; requestAnimationFrame(() => window.scrollTo(0, y)) } }, [gestionando])
  const coincide = (nombre: string, apellido: string, posiciones: string[]) => !filtro || sinTildes(`${nombre} ${apellido} ${posiciones.join(' ')}`).includes(filtro)
  if (gestionando) return (
    <div className={pantallas.raiz}>
      <BarraSuperior atras={{ texto: TP.titulo, etiqueta: TP.volverAPersonas, onClick: volver }} />
      <GestionarEquipoLider equipoId={gestionando.id} nombre={gestionando.nombre} color={gestionando.color} />
    </div>
  )
  return (
    <SoloLectura activo={deGuardado}>
    <div className={ui.pagina}>
      <h1 className={ui.titulo}>{TP.titulo}</h1>
      <p className={ui.ayuda}>{TP.ayuda}</p>
      <label className={ui.buscador}><Search size={18} aria-hidden="true" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={TP.buscarEnPantalla} aria-label={TP.buscarEnPantalla} autoComplete="off" /></label>
      {c.estado === 'cargando' ? <p className={ui.mensaje} role="status">{T.cargando}</p>
        : c.estado === 'prohibido' ? <p className={ui.mensaje}>{T.sinAcceso}</p>
        : c.estado === 'error' ? <ErrorDeCarga compacto titulo={T.noSePudoCargar} cuerpo={T.noSePudoCargarCuerpo} onReintentar={recargar} />
        : c.datos.equipos.map(e => e.tuEquipo
          ? <PersonasEquipoPropio key={e.id} equipo={e} onCambio={recargar} onGestionar={() => abrir(e)} personasVisibles={e.personas.filter(p => coincide(p.nombre, p.apellido, p.posiciones.map(x => x.nombre)))} />
          : (!filtro || e.personas.some(p => coincide(p.nombre, p.apellido, p.posiciones))) && <PersonasEquipoAjeno key={e.id} abierto={!!filtro} equipo={filtro ? { ...e, personas: e.personas.filter(p => coincide(p.nombre, p.apellido, p.posiciones)) } : e} />)}
    </div>
    </SoloLectura>
  )
}
