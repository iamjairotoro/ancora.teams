'use client'
import { avisar, confirmar } from '@/lib/ventanas/ventanas'
import MenuFlotante from '@/components/MenuFlotante'
import ErrorDeCarga from './ErrorDeCarga'
import { useState, useEffect, useCallback, useRef } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { TEXTOS } from '@/lib/textos/comun'
import { TEXTOS_CHAT } from '@/lib/textos/chat'
import { usePersonDrawer } from './persona/PersonDrawer'

const LIGHT_C = { crema:'#F2F1EE', cremaDark:'#D6D5D1', txt:'#1A1A1A', muted:'var(--ancora-muted)', card:'#FFFFFF' }
const DARK_C  = { crema:'rgba(255,255,255,0.06)', cremaDark:'rgba(255,255,255,0.08)', txt:'#F5F0E6', muted:'var(--ancora-muted)', card:'rgba(255,255,255,0.06)' }

const CADA_MS = 15000
type Msg = { id:string; content:string; created_at:string; member_id:string; service_id:string|null; member?:{nombre:string;apellido:string}; service?:{fecha:string;titulo:string;tipo:string} }

export default function ChatModerationPanel({ darkMode }:{ darkMode?:boolean }) {
  const { open } = usePersonDrawer()
  const C = darkMode ? DARK_C : LIGHT_C
  const [messages, setMessages] = useState<Msg[]>([])
  const [filter, setFilter] = useState<'todos'|'general'|'servicios'>('todos')
  const [loading, setLoading] = useState(true)
  const [falla, setFalla] = useState(false)
  const [deletingId, setDeletingId] = useState<string|null>(null)
  const [openRowMenuId, setOpenRowMenuId] = useState<string|null>(null)

  const vuelta = useRef(0), enCurso = useRef(false)      // vuelta: una respuesta pedida antes de borrar no vuelve a traer lo borrado

  // Por el servidor, y solo los chats grupales: los mensajes directos no llegan nunca a este panel.
  const load = useCallback(async()=>{
    if (enCurso.current) return
    enCurso.current = true
    const mia = vuelta.current
    try {
      const r = await fetch('/api/admin/chats', { cache:'no-store' })
      if (!r.ok) throw new Error('respondió ' + r.status)
      const d = await r.json()
      if (mia === vuelta.current) { setMessages(d.messages); setFalla(false) }
    } catch (e:any) { console.error('[chats] no se pudieron cargar los mensajes:', e?.message); setFalla(true) }
    finally { enCurso.current = false; setLoading(false) }
  },[])

  // Solo con el panel abierto (al salir se desmonta) y la pestaña visible.
  useEffect(()=>{
    const tick = ()=>{ if (document.visibilityState === 'visible') void load() }
    tick()
    const iv = setInterval(tick, CADA_MS)
    document.addEventListener('visibilitychange', tick)
    return ()=>{ clearInterval(iv); document.removeEventListener('visibilitychange', tick) }
  },[load])

  async function deleteMessage(id:string){
    if(!(await confirmar('¿Eliminar este mensaje? No se puede deshacer.', { accion: 'Eliminar', peligro: true }))) return
    setDeletingId(id)
    const r = await fetch('/api/admin/chats', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ id }) }).catch(()=>null)
    setDeletingId(null)
    if (r?.ok || r?.status === 404) { vuelta.current++; setMessages(prev=>prev.filter(m=>m.id!==id)) }      // 404: ya no estaba
    else await avisar(TEXTOS_CHAT.noSeElimino)
  }

  const filtered = messages.filter(m=>{
    if(filter==='general') return !m.service_id
    if(filter==='servicios') return !!m.service_id
    return true
  })

  function chatKeyOf(m:Msg){
    if(m.service_id) return 'svc_'+m.service_id
    return 'general'
  }

  function fmtFecha(iso:string){
    const d=new Date(iso)
    return d.toLocaleDateString('es-CL',{day:'numeric',month:'short'})+' · '+d.toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})
  }

  // Agrupa por conversación — así no se mezclan los chats de distintos servicios en un solo feed cronológico.
  const groups = new Map<string,Msg[]>()
  for(const m of filtered){
    const key = chatKeyOf(m)
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(m)
  }
  const groupList = Array.from(groups.entries()).map(([key,msgs])=>{
    const sample = msgs[0]
    const isEnsayo = sample.service?.tipo==='ensayo'
    const title = !sample.service_id
      ? 'General (todo el equipo)'
      : sample.service
        ? `${isEnsayo?'Ensayo':'Servicio'} · ${new Date(sample.service.fecha+'T12:00:00').toLocaleDateString('es-CL',{day:'numeric',month:'long',year:'numeric'})}`
        : 'Servicio eliminado'
    const lastActivity = msgs[0].created_at // ya viene ordenado desc desde la consulta
    const sortedAsc = [...msgs].sort((a,b)=>a.created_at.localeCompare(b.created_at))
    return { key, title, isEnsayo, hasService: !!sample.service_id, lastActivity, messages: sortedAsc }
  }).sort((a,b)=>b.lastActivity.localeCompare(a.lastActivity))

  if (falla && messages.length === 0) return <ErrorDeCarga titulo="No se pudieron cargar los mensajes" onReintentar={load} />

  return (
    <div style={{maxWidth:700,fontFamily:'ui-rounded,-apple-system,"SF Pro Rounded","SF Pro Display",system-ui,sans-serif'}}>
      <div className="cm-filtros" style={{display:'flex',gap:6,marginBottom:14}}>
        {(['todos','general','servicios'] as const).map(f=>(
          <button key={f} className="cm-chip" aria-pressed={filter===f} onClick={()=>setFilter(f)}
            style={{fontSize:12,fontWeight:500,padding:'6px 14px',borderRadius:20,border:'none',cursor:'pointer',fontFamily:'inherit',
              background:filter===f?'#1A1A1A':C.crema,color:filter===f?'#F5F0E6':C.muted}}>
            {f==='todos'?'Todos':f==='general'?'General':'Servicios/Ensayos'}
          </button>
        ))}
      </div>

      {falla&&messages.length>0&&(
        <p role="status" style={{fontSize:13,color:C.muted,margin:'0 0 12px'}}>{TEXTOS_CHAT.noSeActualizo} <button type="button" onClick={()=>void load()} style={{border:'none',background:'none',padding:0,font:'inherit',fontWeight:600,textDecoration:'underline',color:'inherit',cursor:'pointer'}}>{TEXTOS.reintentar}</button></p>
      )}

      {loading&&<p style={{fontSize:13,color:C.muted}}>Cargando...</p>}

      {!loading&&filtered.length===0&&(
        <div className="cm-vacio" style={{background:C.card,border:`1px solid ${C.cremaDark}`,borderRadius:12,padding:'32px 16px',textAlign:'center'}}>
          <p style={{fontSize:13,color:C.muted}}>Sin mensajes en esta vista.</p>
        </div>
      )}

      <div className="cm-lista" style={{display:'flex',flexDirection:'column',gap:14}}>
        {groupList.map(group=>(
          <div key={group.key} className="cm-tarjeta" style={{background:C.card,border:`1px solid ${C.cremaDark}`,borderRadius:12,overflow:'hidden'}}>
            {/* Header de la conversación */}
            <div className="cm-cabeza" style={{padding:'10px 14px',borderBottom:`1px solid ${C.cremaDark}`,background:group.hasService?(group.isEnsayo?'rgba(240,169,59,0.1)':C.crema):'rgba(0,0,0,0.03)',display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
              <div style={{display:'flex',alignItems:'center',gap:6}}>
                <span className="cm-tipo" style={{fontSize:9,fontWeight:700,padding:'2px 8px',borderRadius:20,
                  background:!group.hasService?'#1A1A1A':group.isEnsayo?'rgba(240,169,59,0.25)':'rgba(0,0,0,0.08)',
                  color:!group.hasService?'#F5F0E6':group.isEnsayo?'#B7791F':C.muted}}>
                  {!group.hasService?'GENERAL':group.isEnsayo?'ENSAYO':'SERVICIO'}
                </span>
                <span className="cm-titulo" style={{fontSize:13,fontWeight:600,color:C.txt}}>{group.title}</span>
              </div>
              <span className="cm-n" style={{fontSize:10,color:C.muted}}>{group.messages.length} mensaje{group.messages.length!==1?'s':''}</span>
            </div>

            {/* Mensajes de esta conversación, en orden cronológico */}
            <div style={{display:'flex',flexDirection:'column',gap:1,padding:'6px 0'}}>
              {group.messages.map(m=>(
                <div key={m.id} className="cm-fila" style={{padding:'7px 14px',display:'flex',alignItems:'flex-start',gap:10}} data-anc-row>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:'flex',alignItems:'baseline',gap:6,marginBottom:1}}>
                      <span className="cm-nombre" style={{fontSize:12,fontWeight:600,color:C.txt,cursor:'pointer'}} onClick={()=>open(m.member_id)}>{m.member?.nombre} {m.member?.apellido}</span>
                      <span className="cm-fecha" style={{fontSize:10,color:C.muted}}>{fmtFecha(m.created_at)}</span>
                    </div>
                    <p className="cm-texto" style={{fontSize:13,color:C.txt,margin:0,wordBreak:'break-word' as const}}>{m.content}</p>
                  </div>
                  <div style={{position:'relative',flexShrink:0}}>
                    <button className="anc-rowMore" aria-label="Más acciones del mensaje" disabled={deletingId===m.id}
                      onClick={()=>setOpenRowMenuId(cur=>cur===m.id?null:m.id)}>
                      <MoreHorizontal size={16}/>
                    </button>
                    {openRowMenuId===m.id && (
                      <MenuFlotante titulo="Acciones del mensaje" onCerrar={()=>setOpenRowMenuId(null)}>
                        <button className="anc-rowMenuDanger" onClick={()=>{deleteMessage(m.id);setOpenRowMenuId(null)}}>Eliminar</button>
                      </MenuFlotante>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
