'use client'
/* ════════════════════════════════════════════════════════════════════════
   EnsayoPanel — punto 16 de docs/PENDIENTES-code.md.

   Ya no es un tab propio ("Ensayo" salió del menú): AdminServiceView lo
   renderiza inline cuando el servicio seleccionado tiene kind='rehearsal'.
   La selección, creación, edición de horario/lugar y borrado del ensayo
   viven ahora en AdminServiceView (mismo mecanismo que cualquier
   servicio — un ensayo es una fila de `services` como cualquier otra).

   Lo que SÍ sigue siendo propio de este componente:
   - Canciones y banda: NO se editan acá — se heredan del servicio padre
     (parent_service_id) y se muestran de solo lectura. "Hereda canciones
     y nómina, así no hay que convocar dos veces" (punto 16).
   - La convocatoria del ensayo: su propia lista de invitations, con su
     propio checklist de a quién convocar y su propio botón de envío
     (app/api/send-ensayo-invites). Se puede convocar a cualquier persona
     de la organización; quién viene marcado: lib/admin/convocarEnsayo.ts.
     A quien ya está convocado solo se le vuelve a enviar si el
     administrador lo marca a mano. El portal del
     músico (app/portal/[token]/**) sigue leyendo esa misma invitación
     propia sin cambios. Queda anotado en el README como inconsistencia
     asumida a propósito: la vista de admin ya hereda setlist/nómina,
     pero al músico le sigue llegando como invitación separada.
   ════════════════════════════════════════════════════════════════════════ */
import { COLUMNAS_INVITACION_ADMIN } from '@/lib/admin/columnasInvitacion'
import { textoFalloDeEnvio, textoSinConexionDeEnvio } from '@/lib/textos/correo'
import { TEXTOS_ENSAYO as T } from '@/lib/textos/ensayo'
import { gruposParaConvocar, marcadosAlAbrir, tieneCorreo, yaConvocados, type EquipoEnsayo, type IntegranteEnsayo } from '@/lib/admin/convocarEnsayo'
import { DEFAULT_ORGANIZATION_ID } from '@/lib/constants'
import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import MensajeConvocatoria from './MensajeConvocatoria'
import ProblemaCorreo from './ProblemaCorreo'
import ErrorDeCarga from './ErrorDeCarga'
import type { AvisoConvocatoria, ResultadoDestinatario } from '@/lib/convocatoriaTypes'
import { juntarResultados, problemaDeCorreo, resultadoDe } from '@/lib/problemasCorreo'
import type { Service } from '@/lib/types'
import { etiquetaDePosicion } from '@/lib/bandaPosicion'
import { cuentaComoRechazo, esDeOtroEquipo, textoAceptoEn } from '@/lib/convocatoriaEstado'

const AMBER = '#B7791F'
const AMBER_BG = 'rgba(240,169,59,0.15)'
const ACCENT = '#1A1A1A'

type Member = { id:string; nombre:string; apellido:string; email:string }
type CancionRow = { id:string; orden:number; song_id:string; song?:{nombre:string; artista:string} }
type BandaRow = { id:string; member_id?:string|null; posicion?:string|null; team_position?:{name:string; team_id?:string}|{name:string; team_id?:string}[]|null; member?:Member|null }
type Invitation = { id:string; member_id:string; team_id?:string|null; status:string; sent_at?:string|null; member?:Member; email_status?:'enviado'|'falló'|null; email_error?:string|null; email_attempted_at?:string|null }

interface Props {
  ensayo: Service
  members: Member[]
  darkMode?: boolean
  C: { crema:string; cremaDark:string; txt:string; muted:string; card:string }
}

export default function EnsayoPanel({ ensayo, members, darkMode, C }: Props) {
  const [parentTitle, setParentTitle] = useState<string|null>(null)
  const [canciones, setCanciones] = useState<CancionRow[]>([])
  const [banda, setBanda] = useState<BandaRow[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [sending, setSending] = useState(false)
  // Punto 61 (ajuste de octubre 2026): `aviso` = error general (rojo, hasta «Cerrar») o info (una línea que se va sola). El resultado POR PERSONA no tiene panel: con éxito no se
  // muestra nada y quien tiene un problema de correo lleva un «!»; resultadosCorreo es lo que devolvieron los envíos de este ensayo (se pierde al cambiar de ensayo).
  const [aviso, setAviso] = useState<AvisoConvocatoria|null>(null)
  const [resultadosCorreo, setResultadosCorreo] = useState<ResultadoDestinatario[]>([])
  const [reintentandoId, setReintentandoId] = useState<string|null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [equipos, setEquipos] = useState<EquipoEnsayo[]>([])
  const [integrantes, setIntegrantes] = useState<IntegranteEnsayo[]>([])
  const [estadoLista, setEstadoLista] = useState<'cargando'|'lista'|'falla'>('cargando')
  const enviando = useRef(false)      // cierra el paso al instante: `sending` (estado) llega tarde a un segundo toque
  const membersRef = useRef(members); membersRef.current = members

  // A quién convocar: equipos, integrantes, la nómina y las respuestas del servicio del que depende, y las convocatorias de este ensayo. Todo o nada: con una lectura fallida no se marca a nadie ni se puede enviar.
  const pedido = useRef(0)
  const cargarLista = useCallback(async ()=>{
    const este = ++pedido.current
    setEstadoLista('cargando'); setSelectedIds(new Set()); setAviso(null); setResultadosCorreo([]); setInvitations([]); setBanda([])
    const padre = ensayo.parent_service_id, vacia = Promise.resolve({ data: [] as any[], error: null })
    const [eq, tm, bandaRes, invPadre, inv] = await Promise.all([
      supabase.from('teams').select('id,name,sort_order,library_access').eq('organization_id', DEFAULT_ORGANIZATION_ID).is('archived_at', null),
      supabase.from('team_members').select('member_id,team_id').eq('organization_id', DEFAULT_ORGANIZATION_ID),
      padre ? supabase.from('banda_assignments').select('id,member_id,posicion,team_position:team_positions(name,team_id),member:members(id,nombre,apellido)').eq('service_id', padre) : vacia,
      padre ? supabase.from('invitations').select('member_id,team_id,status').eq('service_id', padre) : vacia,
      supabase.from('invitations').select(COLUMNAS_INVITACION_ADMIN).eq('service_id', ensayo.id),
    ])
    if (este !== pedido.current) return
    const error = eq.error || tm.error || bandaRes.error || invPadre.error || inv.error
    if (error) { console.error('[ensayo] no se pudo cargar a quién convocar:', error.message); setEstadoLista('falla'); return }
    const nomina = bandaRes.data as unknown as BandaRow[], delEnsayo = inv.data as unknown as Invitation[]
    setEquipos(eq.data as EquipoEnsayo[]); setIntegrantes(tm.data as IntegranteEnsayo[]); setBanda(nomina.filter(b=>b.member)); setInvitations(delEnsayo)
    setSelectedIds(marcadosAlAbrir({ members: membersRef.current, equipos: eq.data as EquipoEnsayo[], bandaDelServicio: nomina, invitacionesDelServicio: invPadre.data as any[], invitacionesDelEnsayo: delEnsayo }))
    setEstadoLista('lista')
  },[ensayo.id, ensayo.parent_service_id])

  const loadInherited = useCallback(async ()=>{
    if (!ensayo.parent_service_id) { setParentTitle(null); setCanciones([]); return }
    const [parentRes, blocksRes] = await Promise.all([
      supabase.from('services').select('titulo,fecha').eq('id', ensayo.parent_service_id).single(),
      fetch(`/api/service-blocks?serviceId=${ensayo.parent_service_id}`).then(r=>r.json()),
    ])
    setParentTitle(parentRes.data ? parentRes.data.titulo : null)
    setCanciones((blocksRes.blocks||[]).filter((b:any)=>b.tipo==='cancion'))
  },[ensayo.parent_service_id])

  const loadInvitations = useCallback(async ()=>{
    const este = pedido.current, { data, error } = await supabase.from('invitations').select(COLUMNAS_INVITACION_ADMIN).eq('service_id', ensayo.id)
    if (error) { console.error('[ensayo] no se pudieron releer las convocatorias:', error.message); return }
    if (este === pedido.current) setInvitations((data||[]) as any[])
  },[ensayo.id])

  useEffect(()=>{ loadInherited() },[loadInherited])
  useEffect(()=>{ cargarLista() },[cargarLista])

  const convocados = yaConvocados(invitations)
  const marcados = members.filter(m=>selectedIds.has(m.id) && tieneCorreo(m)).map(m=>m.id)
  const nuevas = marcados.filter(id=>!convocados.has(id)), otraVez = marcados.filter(id=>convocados.has(id))
  const grupos = gruposParaConvocar(members, equipos, integrantes)

  function toggleMember(id:string){
    setSelectedIds(prev=>{ const n=new Set(prev); n.has(id)?n.delete(id):n.add(id); return n })
  }

  // Un error de la petición NUNCA se muestra como éxito; el problema de un destinatario queda en su «!».
  async function llamar(cuerpo: Record<string,unknown>): Promise<boolean> {
    let bien = false
    try {
      const res = await fetch('/api/send-ensayo-invites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({serviceId:ensayo.id, ...cuerpo})})
      const data = await res.json().catch(()=>null)
      if(!res.ok || !data || data.error || !Array.isArray(data.results)){
        setAviso({tipo:'error',texto:data?.error||textoFalloDeEnvio(res.status,'convocatorias')})
      } else if(data.results.length===0){
        setAviso({tipo:'info',texto:data.message}); bien = true
      } else {
        bien = true
        setResultadosCorreo(prev=>juntarResultados(prev,data.results))
      }
    } catch { setAviso({tipo:'error',texto:textoSinConexionDeEnvio('convocatorias')}) }
    await loadInvitations()
    return bien
  }

  async function sendConvocatoria(){
    if(enviando.current || estadoLista!=='lista' || marcados.length===0) return
    enviando.current = true; setSending(true); setAviso(null)
    const este = pedido.current
    try { if (await llamar({memberIds:nuevas, reenviarA:otraVez}) && este === pedido.current) setSelectedIds(new Set()) }      // enviado: nadie queda marcado, así que otro toque no repite el envío
    finally { enviando.current = false; setSending(false) }
  }

  // «Reintentar correo»: solo el correo de UNA persona; sent_at y el push no se tocan.
  async function reintentarCorreo(memberId:string){
    if(enviando.current) return
    enviando.current = true; setReintentandoId(memberId); setAviso(null)
    try { await llamar({reintentarCorreoDe:memberId}) } finally { enviando.current = false; setReintentandoId(null) }
  }

  return (
    <div style={{maxWidth:900,fontFamily:'ui-rounded,-apple-system,"SF Pro Rounded","SF Pro Display",system-ui,sans-serif'}}>
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:14}}>
        <span style={{fontSize:11,fontWeight:600,background:AMBER_BG,color:AMBER,padding:'4px 10px',borderRadius:20}}>Ensayo</span>
        {(ensayo.lugar || ensayo.direccion) && (
          <span style={{fontSize:12,color:C.muted}}>{[ensayo.lugar,ensayo.direccion].filter(Boolean).join(' · ')}</span>
        )}
        {ensayo.maps_link && (
          <a href={ensayo.maps_link} target="_blank" rel="noopener noreferrer" style={{fontSize:12,color:ACCENT,textDecoration:'underline'}}>Ver en Maps</a>
        )}
      </div>

      <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,320px)',gap:16}} className="admin-layout-grid">

        <div style={{background:C.card,border:`1px solid ${C.cremaDark}`,borderRadius:12,padding:16}}>
          <div style={{borderBottom:`1px solid ${C.cremaDark}`,paddingBottom:14,marginBottom:14}}>
            <p style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.5,margin:'0 0 6px'}}>HEREDA DE</p>
            {ensayo.parent_service_id ? (
              <p style={{fontSize:13,color:C.txt,margin:0}}>{parentTitle || '—'}</p>
            ) : (
              <p style={{fontSize:12,color:C.muted,margin:0}}>Sin servicio asociado — no hay canciones ni banda para heredar.</p>
            )}
          </div>

          <div>
            <p style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.5,margin:'0 0 10px'}}>CANCIONES A REPASAR</p>
            {canciones.length===0 ? (
              <p style={{fontSize:12,color:C.muted,padding:'8px 0'}}>
                {ensayo.parent_service_id ? 'El servicio del que depende todavía no tiene canciones.' : 'Sin canciones aún.'}
              </p>
            ) : (
              <div style={{display:'flex',flexDirection:'column',gap:5}}>
                {canciones.map(c=>(
                  <div key={c.id} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 10px',background:C.crema,borderRadius:8}}>
                    <span style={{fontSize:13,color:C.txt,flex:1}}>{c.song?.nombre||'—'}</span>
                    {c.song?.artista && <span style={{fontSize:11,color:C.muted}}>{c.song.artista}</span>}
                  </div>
                ))}
              </div>
            )}
            <p style={{fontSize:10,color:C.muted,marginTop:8}}>Para agregar o quitar canciones, se edita el servicio del que depende.</p>
          </div>

          {banda.length > 0 && (
            <div style={{marginTop:16,borderTop:`1px solid ${C.cremaDark}`,paddingTop:14}}>
              <p style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.5,margin:'0 0 10px'}}>BANDA DEL SERVICIO</p>
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {banda.map(b=>(
                  <span key={b.id} style={{fontSize:11,padding:'4px 10px',background:C.crema,borderRadius:20,color:C.txt}}>
                    {etiquetaDePosicion(b)}: {b.member?.nombre} {b.member?.apellido}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div style={{marginTop:16}}>
            <p aria-live="polite" style={{fontSize:13,fontWeight:500,color:C.txt,margin:'0 0 8px'}}>{estadoLista==='lista' ? T.recibiranCorreo(marcados.length) : ' '}</p>
            <button onClick={sendConvocatoria} disabled={sending||reintentandoId!==null||estadoLista!=='lista'||marcados.length===0}
              style={{width:'100%',minHeight:44,background:'var(--anc-accent)',color:'var(--anc-on-accent)',border:'none',borderRadius:8,padding:11,fontSize:13,fontWeight:500,cursor:marcados.length===0?'default':'pointer',opacity:marcados.length===0?0.5:1,fontFamily:'inherit'}}>
              {sending?T.enviando:marcados.length===0?T.eligeAQuien:T.boton(nuevas.length,otraVez.length)}
            </button>
            <MensajeConvocatoria aviso={aviso} onCerrar={()=>setAviso(null)} />
          </div>
        </div>

        <div style={{background:C.card,border:`1px solid ${C.cremaDark}`,borderRadius:12,overflow:'hidden'}}>
          <div style={{padding:'12px 16px',borderBottom:`1px solid ${C.cremaDark}`,background:C.crema}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
              <div>
                <p style={{fontSize:13,fontWeight:700,color:C.txt,margin:0}}>{T.aQuienConvocar}</p>
                <p style={{fontSize:11,color:C.muted,margin:'2px 0 0'}}>{T.marcadas(marcados.length)}</p>
              </div>
              {marcados.length>0 && <button onClick={()=>setSelectedIds(new Set())} disabled={sending}
                style={{fontSize:12,color:C.txt,background:'none',border:'none',cursor:'pointer',fontFamily:'inherit',padding:'8px 0 8px 12px'}}>{T.quitarMarcas}</button>}
            </div>
          </div>
          {estadoLista==='falla' && <ErrorDeCarga compacto titulo={T.noSePudoCargar} onReintentar={cargarLista} />}
          {estadoLista==='cargando' && <p style={{fontSize:12,color:C.muted,padding:'20px 16px',textAlign:'center'}}>Cargando…</p>}
          {estadoLista==='lista' && members.length===0 && <p style={{fontSize:12,color:C.muted,padding:'20px 16px',textAlign:'center'}}>{T.noHayPersonas}</p>}
          {estadoLista==='lista' && grupos.map(g=>(
          <div key={g.id??'sin'} role="group" aria-label={g.nombre??T.sinEquipo}>
          <p style={{fontSize:11,fontWeight:600,color:C.muted,margin:0,padding:'12px 16px 6px'}}>{g.nombre??T.sinEquipo}</p>
          {g.personas.map((m,i)=>{
            const inv = invitations.find(x=>x.member_id===m.id && x.sent_at)      // sin enviar = todavía no está convocada
            const status = inv?.status || 'no_convocado'
            const style = status==='confirmado'?{bg:'#D8F3DC',fg:'#1B4332',label:'Confirmado'}
              : cuentaComoRechazo(inv)?{bg:'#FEE2E2',fg:'#B91C1C',label:'No puede'}
              : esDeOtroEquipo(inv)?{bg:C.crema,fg:C.muted,label:textoAceptoEn(null)}      // punto 52: aceptó en otro equipo; NO es «No puede»
              : status==='pendiente'?{bg:'#FFF3CD',fg:'#664D03',label:'Pendiente'}
              : {bg:C.crema,fg:C.muted,label:'No convocado'}
            const conCorreo = tieneCorreo(m), checked = conCorreo && selectedIds.has(m.id)
            const prob = problemaDeCorreo({ email: m.email, estadoGuardado: inv?.email_status, errorGuardado: inv?.email_error, ultimo: resultadoDe(resultadosCorreo, m.id, null) })
            return(
              <div key={m.id} style={{display:'flex',alignItems:'center',borderBottom:i<g.personas.length-1?`1px solid ${C.cremaDark}`:'none'}}>
              <label style={{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:10,padding:'10px 16px',cursor:conCorreo?'pointer':'default'}}>
                <input type="checkbox" checked={checked} disabled={!conCorreo||sending} onChange={()=>toggleMember(m.id)}
                  style={{width:16,height:16,cursor:conCorreo?'pointer':'default',accentColor:'var(--anc-accent)',flexShrink:0}}/>
                <div style={{width:28,height:28,borderRadius:'50%',background:'var(--anc-accent)',color:'var(--anc-on-accent)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:600,flexShrink:0,opacity:checked?1:0.4}}>
                  {m.nombre?.[0]}{m.apellido?.[0]||''}
                </div>
                <span style={{fontSize:13,color:C.txt,flex:1,minWidth:0}}>{m.nombre} {m.apellido}
                  {(!conCorreo || (checked && inv)) && <span style={{display:'block',fontSize:11,color:C.muted}}>{conCorreo ? T.seVuelveAEnviar : T.sinCorreoAyuda}</span>}
                </span>
                <span style={{fontSize:10,fontWeight:600,padding:'3px 8px',borderRadius:20,background:conCorreo||inv?style.bg:C.crema,color:conCorreo||inv?style.fg:C.muted,flexShrink:0}}>{conCorreo||inv?style.label:T.sinCorreo}</span>
              </label>
              {/* Fuera del <label>: un botón dentro de él también marcaría o desmarcaría la casilla. Con éxito no se dibuja nada (punto 61). */}
              {prob && <span style={{flex:'none',paddingRight:10}}><ProblemaCorreo nombre={m.nombre||'la persona'} problema={prob} reintentando={reintentandoId===m.id} onReintentar={()=>reintentarCorreo(m.id)} /></span>}
              </div>
            )
          })}
          </div>
          ))}
        </div>

      </div>
    </div>
  )
}
