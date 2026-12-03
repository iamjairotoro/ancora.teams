'use client'
// Hoja «Agregar integrante» del teléfono (Personas › Equipos › un equipo): reemplaza al desplegable flotante. Cabecera fija con el buscador, cuerpo que se desplaza con filas de 56 px y pie fijo (Cancelar / «Agregar N»).
// Varias personas a la vez. Quien ya está queda en gris con «En el equipo» y no se puede elegir. Sin coincidencias: «Crear persona nueva» (el mismo alta de siempre, openCreatePerson del panel).
// Escritorio no pasa por aquí. El alta real (addToTeam, un refresh al final, informe por persona) la hace el panel: esta hoja solo muestra y pide.
import { useId, useMemo, useState } from 'react'
import { Check, Plus, Search } from 'lucide-react'
import HojaBase from '../admin-movil/HojaBase'
import { filtrarPersonas, iniciales, type PersonaElegible } from '@/lib/admin/agregarIntegrante'
import { TEXTOS_AGREGAR as T } from '@/lib/textos/equipos'
import hojaCss from '@/app/portal/_components/disponibilidad/hoja.module.css'
import ui from './equipos.module.css'

export interface ResultadoAgregar { fallaron: string[]; aviso: string }

export default function HojaAgregarIntegrante({ destino, esPosicion, personas, onAgregar, onCrear, onCerrar }: {
  destino: string
  esPosicion: boolean
  personas: PersonaElegible[]
  /** Agrega a todas; devuelve quiénes fallaron (ids) y el aviso para mostrar. */
  onAgregar: (ids: string[]) => Promise<ResultadoAgregar>
  /** «Crear persona nueva»: el panel cierra esta hoja y abre su alta. */
  onCrear: (texto: string) => void
  onCerrar: () => void
}) {
  const id = useId()
  const [consulta, setConsulta] = useState(''), [elegidos, setElegidos] = useState<Set<string>>(new Set()), [ocupado, setOcupado] = useState(false), [error, setError] = useState('')
  const lista = useMemo(() => filtrarPersonas(personas, consulta), [personas, consulta])
  const n = elegidos.size, texto = consulta.trim()
  const alternar = (p: PersonaElegible) => { if (p.yaEsta || ocupado) return; setError(''); setElegidos(prev => { const s = new Set(prev); if (s.has(p.id)) s.delete(p.id); else s.add(p.id); return s }) }
  async function agregar(cerrar: () => void) {
    if (!n || ocupado) return
    setOcupado(true); setError('')
    const r = await onAgregar(Array.from(elegidos))
    setOcupado(false)
    if (!r.fallaron.length) { cerrar(); return }
    setElegidos(new Set(r.fallaron)); setError(r.aviso)       // los que entraron ya salen como «En el equipo»; quedan marcados solo los que fallaron
  }
  return (
    <HojaBase idTitulo={id} onCerrar={onCerrar} columna cabeza={<h2 className={hojaCss.titulo} id={id}>{T.titulo}</h2>}>
      {cerrar => (
        <>
          <div className={ui.agBusca}>
            <p className={ui.agDestino}>{T.destino(destino)}</p>
            <div className={ui.agCampoCaja}>
              <Search size={18} strokeWidth={1.8} className={ui.agLupa} aria-hidden="true" />
              <input className={`${ui.campo} ${ui.agCampo}`} type="search" value={consulta} placeholder={T.buscar} aria-label={T.buscar} autoComplete="off" autoCorrect="off" enterKeyHint="search" onChange={e => setConsulta(e.target.value)} />
            </div>
          </div>
          <div className={ui.hojaCuerpo}>
            <ul className={ui.agLista}>
              {lista.map(p => {
                const marcado = elegidos.has(p.id)
                return (
                  <li key={p.id}>
                    <button type="button" role="checkbox" aria-checked={p.yaEsta ? true : marcado} aria-disabled={p.yaEsta || undefined} aria-label={T.seleccionar(p.nombre)} className={`${ui.agFila} ${p.yaEsta ? ui.agFilaOff : ''}`} onClick={() => alternar(p)}>
                      <span className={ui.agIniciales} aria-hidden="true">{iniciales(p.nombre)}</span>
                      <span className={ui.agTextos}><span className={ui.agNombre}>{p.nombre}</span><span className={ui.agCorreo}>{p.email}</span></span>
                      {p.yaEsta
                        ? <span className={ui.agEtiqueta}>{esPosicion ? T.enLaPosicion : T.enElEquipo}</span>
                        : <span className={ui.agCaja} data-marcado={marcado || undefined} aria-hidden="true">{marcado && <Check size={15} strokeWidth={2.6} />}</span>}
                    </button>
                  </li>
                )
              })}
              {texto && (
                <li>
                  <button type="button" className={`${ui.agFila} ${ui.agCrear}`} onClick={() => cerrar(() => onCrear(texto))}>
                    <span className={ui.agIniciales} aria-hidden="true"><Plus size={18} strokeWidth={1.8} /></span>
                    <span className={ui.agTextos}><span className={ui.agNombre}>{T.crearPersona(texto)}</span></span>
                  </button>
                </li>
              )}
            </ul>
            {texto && !lista.length && <p className={ui.agVacio}>{T.nadie}</p>}
            {!texto && !lista.length && <p className={ui.agVacio}>{T.sinPersonas}</p>}
          </div>
          <div className={ui.hojaPie}>
            {error && <p className={`${ui.aviso} ${ui.avisoError}`} role="alert">{error}</p>}
            <div className={ui.fila2}>
              <button type="button" className="anc-bt anc-bt--s anc-bt--c" onClick={() => cerrar()} disabled={ocupado}>{T.cancelar}</button>
              <button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick={() => agregar(cerrar)} disabled={!n || ocupado} aria-busy={ocupado || undefined}>{ocupado ? T.agregando : n ? T.agregarN(n) : T.agregar}</button>
            </div>
          </div>
        </>
      )}
    </HojaBase>
  )
}
