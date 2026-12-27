'use client'
/* ════════════════════════════════════════════════════════════════════════
   /home — pantalla de inicio del líder (fase 12).

   Vive en su propia ruta, fuera de /admin: no es un tab más, es el primer
   ítem de navegación (ver components/AppShell.tsx). Auth-gate idéntico al
   de app/admin/page.tsx (mismo is_org_admin) porque hoy esta app solo
   tiene login para admins/líderes — los músicos entran por
   app/portal/[token], que no pasa por acá.

   TODO (pendiente, no inventado esta pasada): falta definir qué ve un
   músico que algún día inicie sesión sin ser líder — hoy este Home solo
   se construyó para la vista de líder, tal como pidió el mockup.

   Carga sus propios datos (no comparte estado con AdminPageInner: son
   páginas/árboles de React distintos). Duplica un poco de la lógica de
   equipos/roster que ya existe en app/admin/page.tsx — queda anotado como
   candidato a extraer a un hook compartido más adelante, no se hizo acá
   para no agrandar esta pasada.
   ════════════════════════════════════════════════════════════════════════ */

import { useAperturaLista } from '@/lib/apertura/useAperturaLista'
import { generacionActual, guardarCache, leerCache } from '@/lib/cache/datosMovil'
import { pedirInicio } from '@/lib/lider/pedirInicio'
import type { DatosInicio, PersonasDelServicio } from '@/lib/lider/inicio'
import { urlServicioAdmin } from '@/lib/admin/urlServicio'
import { textoDeFallaDeCarga } from '@/lib/admin/cargaConError'
import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import type { Service, Member, Team, TeamPosition, BandaAssignment, Invitation, ServicePositionSlots, ServiceBlock } from '@/lib/types'
import type { PersonDetail, PersonTeam, ServiceHistoryEntry } from '@/components/persona/PersonDrawer'
import { Home, type HomeProps, type AttentionItem, type UpcomingService, type Birthday, type TeamTab, type RosterSlot, type TeamResponse, type VolunteerLoad, type DayDetail } from '@/components/home/Home'
import AppShell, { type ShellNavItem } from '@/components/AppShell'
import PantallaArranque from '@/components/arranque/PantallaArranque'
import TexBg from '@/components/TexBg'
import { useDarkMode } from '@/lib/useDarkMode'
import { DEFAULT_ORGANIZATION_ID, ADMIN_MENU_ITEMS } from '@/lib/constants'
import { useAuthGate } from '@/lib/AuthGateContext'
import { useClaveDeMemoria, useMemoriaMovil } from '@/lib/cache/memoriaMovil'
import { etiquetaDeModo } from '@/lib/modo'
import MenuAdminMovil from '@/components/admin-movil/MenuAdminMovil'
import MenuLiderMovil from '@/components/lider-movil/MenuLiderMovil'
import { destinoDeMenuLider, ITEMS_MENU_LIDER, RUTA_CANCIONES_LIDER } from '@/lib/lider/menuMovil'
import { activoDelMenu, ITEMS_MENU } from '@/lib/admin/menuMovil'
import { buildHistoryRaw, servedServiceCount } from '@/lib/personHistory'
import { relativeSince } from '@/lib/relativeTime'
import { blocksWindow, dayBlocks, type TeamBlockRow, type Viewer } from '@/lib/teamBlocks'
import HomeAdminMovil from '@/components/home/HomeAdminMovil'
import BloqueComunidad from '@/components/comunidad/BloqueComunidad'
import { adelantarComunidad, descartarComunidad, useComunidad } from '@/components/comunidad/useComunidad'
import { fechasConBloqueoVisible, quienBloqueo } from '@/lib/home/tira'
import { puedeAbrirAdministracion } from '@/lib/home/cifrasAdmin'
import { useResumenServicios } from '@/components/home/useResumenServicios'
import SoloLectura from '@/components/SoloLectura'
import { guardar, leer } from '@/lib/cache/guardado'
import { adelantarHome, descartarAdelanto, tomarInicio, tomarResumen } from '@/lib/home/adelanto'
import PantallaDeSalida from '@/components/movil/PantallaDeSalida'
import EntradaPestana from '@/components/movil/EntradaPestana'
import { usePrecarga, useSalidaInmediata } from '@/lib/salidaInmediata'
import { resumenServicios } from '@/lib/admin/resumenServicios'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { cargaVisible, personasDeEquipos, personasVisibles, respuestasVisibles } from '@/lib/home/recorteLider'
import { proximosCumpleanos } from '@/lib/portal/cumpleanos'
import { hoyEnSantiago } from '@/lib/portal/fechas'
import { buildPositionIndex } from '@/lib/personPositions'
import DayBlocksPanel from '@/components/DayBlocksPanel'
import TeamBlocksCalendar from '@/components/TeamBlocksCalendar'
import { comoLeDicen, nombreConApodo } from '@/lib/comunidad/apodo'
import { EVENTO_PERFIL } from '@/components/comunidad/Bienvenida'
import { useRefreshOnVisible } from '@/lib/useRefreshOnVisible'
import { resumenPorPersona } from '@/lib/resumenConvocatorias'
import { esDeOtroEquipo, estadoConvocatoria, textoAceptoEn } from '@/lib/convocatoriaEstado'
import { vacantesPorConflicto } from '@/lib/vacantesPorConflicto'
import { contar } from '@/lib/textos/plural'
import { TEXTO_VER, confirmadosDe } from '@/lib/textos/home'
import { TEXTOS } from '@/lib/textos/comun'
import { NOMBRE_MARCA } from '@/lib/organizacion'
import { limpiarAvisosAntesDeSalir } from '@/lib/push/dispositivo'
import AvisosDelLider from '@/app/portal/_components/perfil/AvisosDelLider'

const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado']
const MESES_ABBR = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']
const MESES_FULL = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1) }
function fechaCorta(fecha: string) { const d = new Date(fecha+'T12:00:00'); return `${d.getDate()} de ${cap(MESES_FULL[d.getMonth()])}` }
function relativeLabel(fecha: string) {
  const d = new Date(fecha+'T12:00:00')
  const days = Math.round((Date.now()-d.getTime())/86400000)
  if (days<=0) return 'Hoy'
  if (days===1) return 'Ayer'
  if (days<7) return `Hace ${days} días`
  if (days<35) { const w=Math.round(days/7); return `Hace ${w} semana${w!==1?'s':''}` }
  const m=Math.round(days/30); return `Hace ${m} mes${m!==1?'es':''}`
}

export default function HomePage() {
  return (
    <Suspense fallback={
      <TexBg className="min-h-screen flex items-center justify-center">
        <div style={{width:36,height:36,border:'2px solid #F5F0E6',borderTopColor:'transparent',borderRadius:'50%',animation:'spin 1s linear infinite'}}/>
      </TexBg>
    }>
      <HomePageInner />
    </Suspense>
  )
}

function HomePageInner() {
  const router = useRouter()
  // La sesión + el rol ya no se resuelven acá: AuthGateProvider (montado
  // en app/layout.tsx) los resuelve UNA vez por sesión de pestaña y los
  // comparte con /admin — ver lib/AuthGateContext.tsx. Esta página solo
  // decide, con esos hechos, si /home admite a quien está mirando (admin/
  // owner O cualquier líder de equipo — a diferencia de /admin, que exige
  // is_org_admin) y redirige si no.
  const gate = useAuthGate()
  const memberId = gate.status === 'ready' ? gate.memberId : null
  // punto 14 — /home ya no es solo para admins: un líder de equipo (sin
  // ser admin/owner) también entra, pero ve solo lo de SU equipo. viewerIsAdmin
  // = admin/owner de la organización (ve todo, como hoy). viewerTeamId = el
  // equipo del líder cuando NO es admin/owner (null si es admin/owner, o si
  // por algún motivo no se le encuentra equipo liderado).
  const viewerIsAdmin = gate.status === 'ready' && gate.isOrgAdmin
  // Mismo destino que antes (/login) para los dos casos de siempre: sin
  // sesión, o con sesión pero sin ser admin/owner/líder de ningún equipo.
  const allowed = gate.status === 'ready' && (gate.isOrgAdmin || gate.isAnyTeamLeader)
  useEffect(() => {
    // Sin sesión: no hay nada que mostrar acá, a /login (con "next" para
    // volver a esta misma URL después de loguearse).
    if (gate.status === 'denied') {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
      return
    }
    // Con sesión pero sin rol de admin/owner/líder: ANTES esto mandaba a
    // /login, que no chequea sesión — con sesión ya abierta eso solo
    // repetía el login sin resolver nada (rebote). Ahora el render de
    // abajo (gate.status!=='ready'||!allowed) muestra un estado final de
    // "no tenés acceso" con cerrar sesión, sin redirigir.
  }, [gate.status])
  // Teléfono: si la sesión aún no está confirmada, los datos se piden ya, en paralelo con ella (lib/home/adelanto.ts). Nada se dibuja hasta que la puerta confirme sesión y rol; sin permiso, se descarta.
  const usuarioRef = useRef<string | null>(null); usuarioRef.current = gate.status === 'ready' ? gate.userId : null
  const puerta = useRef(gate.status); puerta.current = gate.status
  useEffect(() => { if (puerta.current !== 'ready' && puerta.current !== 'denied' && window.matchMedia('(max-width: 768px)').matches) adelantarHome() }, [])
  useEffect(() => { if (puerta.current !== 'ready' && puerta.current !== 'denied' && window.matchMedia('(max-width: 768px)').matches) adelantarComunidad() }, [])
  useEffect(() => { if (gate.status === 'denied' || (gate.status === 'ready' && !allowed)) descartarAdelanto() }, [gate.status, allowed])
  useEffect(() => { if (gate.status === 'denied' || (gate.status === 'ready' && !allowed)) descartarComunidad() }, [gate.status, allowed])
  const { darkMode, themePref, setThemePref } = useDarkMode(memberId, { system: true })

  const [members, setMembers] = useState<Member[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [teamPositions, setTeamPositions] = useState<TeamPosition[]>([])
  const [teamMembersFlat, setTeamMembersFlat] = useState<{id:string;member_id:string;team_id:string;is_leader:boolean}[]>([])
  const [teamMemberPositions, setTeamMemberPositions] = useState<{team_member_id:string;team_position_id:string}[]>([])
  const [services, setServices] = useState<Service[]>([])
  // Punto 60: filas POR EQUIPO de team_blocks_in_range (se conserva el team_id; antes se colapsaban a pares fecha/persona).
  const [dateBlocks, setDateBlocks] = useState<TeamBlockRow[]>([])
  // La última respuesta de /api/lider/inicio: de ella salen el próximo servicio, el segundo, las canciones con acordes y las respuestas por equipo.
  const [detalle, setDetalle] = useState<DatosInicio | null>(null)
  const reintentado = useRef<string | null>(null)
  const [roleByMember, setRoleByMember] = useState<Map<string,'owner'|'admin'> | null>(null)

  const [activeTeamId, setActiveTeamId] = useState<string>('')
  const [monthOffset, setMonthOffset] = useState(0)
  // punto 15: fecha del día abierto en el calendario. null = panel cerrado.
  const [selectedDate, setSelectedDate] = useState<string|null>(null)

  // Datos del "próximo servicio": nómina, cupos y convocatoria — se
  // recargan cuando cambia el servicio de referencia.
  const [nextService, setNextService] = useState<Service|null>(null)
  const [nextBanda, setNextBanda] = useState<BandaAssignment[]>([])
  const [nextSlots, setNextSlots] = useState<ServicePositionSlots[]>([])
  const [nextInv, setNextInv] = useState<Invitation[]>([])
  // Los totales por persona: a un líder se los manda sumados el servidor (no recibe las filas de los demás equipos); el administrador los calcula aquí.
  const [nextPersonas, setNextPersonas] = useState<PersonasDelServicio | undefined>()
  const resumenProximo = useMemo(() => nextPersonas ?? resumenPorPersona(nextInv), [nextPersonas, nextInv])
  const [nextBlocks, setNextBlocks] = useState<ServiceBlock[]>([])
  const [songsWithChart, setSongsWithChart] = useState<Set<string>>(new Set())

  const [secondUpcoming, setSecondUpcoming] = useState<{svc:Service; inv:Invitation[]; totalSlots:number; filled:number; banda:BandaAssignment[]; slots:ServicePositionSlots[]; personas?:PersonasDelServicio}|null>(null)

  const [teamResponses, setTeamResponses] = useState<TeamResponse[]>([])
  const [volunteerLoad, setVolunteerLoad] = useState<VolunteerLoad[]>([])
  const telefono = useMediaQuery('(max-width: 768px)')
  useMemoriaMovil(telefono === true && gate.status === 'ready')

  // true una vez que loadBase() resolvió (services/members/etc ya están).
  // Antes de eso, Home no sabe si hay próximo servicio, si "nadie más
  // cumple este mes" o si "todo está al día" — nunca se le pasa un
  // estado vacío adivinado, solo loading. Si loadBase() falla, baseError
  // reemplaza el esqueleto por un mensaje + reintentar — nunca se queda
  // cargando para siempre.
  const [baseLoaded, setBaseLoaded] = useState(false)
  const [baseError, setBaseError] = useState<string|null>(null)
  const [deGuardado, setDeGuardado] = useState(false)      // lo que se ve viene del teléfono y todavía no llegó lo del servidor
  const claveDe = useClaveDeMemoria(), claveDeRef = useRef(claveDe); claveDeRef.current = claveDe
  const loadBase = useCallback(async () => {
    setBaseError(null)
    try {
      // Todo lo de la pantalla llega en UNA llamada al servidor (/api/lider/inicio), con la sesión de la persona: lo mismo que antes pedía el navegador con ~20 consultas. Si falla una lectura esencial, «Reintentar».
      const aplicar = (d: DatosInicio) => {
      setMembers(d.members as Member[])
      setTeams(d.teams as Team[])
      setTeamPositions(d.teamPositions as TeamPosition[])
      setTeamMembersFlat(d.teamMembers as any[])
      setTeamMemberPositions(d.teamMemberPositions as any[])
      setServices(d.services as Service[])
      setDateBlocks(d.bloqueos as TeamBlockRow[])
      setRoleByMember(d.roles ? new Map(d.roles.map((r:any) => [r.person_id, r.role] as [string,'owner'|'admin'])) : null)      // null = no se pudo leer (la ficha no muestra la etiqueta); un líder recibe [] y tampoco la ve
      setDetalle(d)
      // activeTeamId se fija más abajo (punto 14: admin ve el primer equipo,
      // un líder queda fijo en el suyo — ver el useEffect de viewerTeamId).
      setBaseLoaded(true)
      }
      // Teléfono: lo último visto se pinta ya (solo lectura) mientras llega lo nuevo.
      // Dentro de la misma apertura manda lo recordado en memoria (completo y sin cambios desde que se pidió); al abrir de cero, lo guardado en el teléfono, en solo lectura.
      const clave = claveDeRef.current('inicio'), enMemoria = leerCache<DatosInicio>(clave), desde = generacionActual()
      const previo = enMemoria ?? leer<DatosInicio>('inicio', usuarioRef.current)
      if (previo) { setDeGuardado(!enMemoria); aplicar(previo) }
      const nuevo = await tomarInicio(usuarioRef.current) ?? await pedirInicio()
      aplicar(nuevo); setDeGuardado(false); guardar('inicio', usuarioRef.current, nuevo); guardarCache(clave, nuevo, desde)
    } catch (e:any) {
      setDeGuardado(false)
      setBaseError(textoDeFallaDeCarga(e, 'home'))
    }
  }, [])

  useEffect(() => { if (allowed) loadBase() }, [allowed, loadBase])

  // Punto 60: los bloqueos se recargan al VOLVER a la pestaña (máximo una vez cada 30 s), sin repetir todo
  // loadBase: si alguien desbloquea un equipo en el portal, el Home lo muestra al volver.
  const loadBlocks = useCallback(async () => {
    const r = blocksWindow()
    const { data, error } = await supabase.rpc('team_blocks_in_range_v2', { p_from: r.from, p_to: r.to })
    if (!error) setDateBlocks((data || []) as TeamBlockRow[])
  }, [])
  useRefreshOnVisible(() => { if (baseLoaded) loadBlocks() })
  // «Queremos conocerte» guardó el nombre, el apodo o la foto: se vuelven a leer.
  useEffect(() => { const f = () => { void loadBase() }; window.addEventListener(EVENTO_PERFIL, f); return () => window.removeEventListener(EVENTO_PERFIL, f) }, [loadBase])

  // punto 14 — el equipo que este líder administra (null si es admin/owner,
  // que ven todo, o si por algún motivo no lidera ningún equipo).
  const viewerTeamId = useMemo(() => {
    if (viewerIsAdmin || !memberId) return null
    return teamMembersFlat.find(tm => tm.member_id === memberId && tm.is_leader)?.team_id || null
  }, [viewerIsAdmin, memberId, teamMembersFlat])

  useEffect(() => {
    if (viewerIsAdmin && teams[0]) setActiveTeamId(teams[0].id)
    else if (viewerTeamId) setActiveTeamId(viewerTeamId)
  }, [viewerIsAdmin, viewerTeamId, teams])

  // punto 14/15 — conteo de bloqueados de los equipos que este líder NO
  // administra, para el día abierto en el calendario. Los de SU equipo ya
  // vienen en teamMembersFlat/dateBlocks (dayDetail.blocked, abajo) — esto
  // es solo el resto, y solo aplica a un líder (un admin/owner ya ve todo
  // en `blocked`, así que no le hace falta este fetch aparte).
  const [otherTeamsBlocked, setOtherTeamsBlocked] = useState<{teamName:string; count:number}[]>([])
  useEffect(() => {
    if (!selectedDate || viewerIsAdmin || !viewerTeamId) { setOtherTeamsBlocked([]); return }
    supabase.rpc('blocked_others_summary', {
      p_email: members.find(m=>m.id===memberId)?.email || '',
      p_organization_id: DEFAULT_ORGANIZATION_ID,
      p_date: selectedDate,
      p_own_team_id: viewerTeamId,
    }).then(({ data }) => {
      setOtherTeamsBlocked((data||[]).map((r:any) => ({ teamName: r.team_name, count: Number(r.cnt) })))
    })
  }, [selectedDate, viewerIsAdmin, viewerTeamId, memberId, members])

  // ── próximo servicio (mismo criterio que loadServices en admin/page.tsx,
  // pero independiente de cualquier selección manual) ──
  const soloServicios = useMemo(() => services.filter(s=>s.tipo!=='ensayo'), [services])
  useEffect(() => {
    if (!soloServicios.length) { setNextService(null); return }
    const now = new Date()
    const next = soloServicios.find(s => new Date(s.hora_fin ? s.fecha+'T'+s.hora_fin : s.fecha+'T14:00:00') > now)
    setNextService(next || soloServicios[soloServicios.length-1] || null)
  }, [soloServicios])

  useEffect(() => {
    if (!nextService) { setNextBanda([]); setNextSlots([]); setNextInv([]); setNextPersonas(undefined); setNextBlocks([]); setSongsWithChart(new Set()); return }
    const p = detalle?.proximo
    if (p && p.servicioId === nextService.id) {
      setNextBanda(p.banda as BandaAssignment[]); setNextSlots(p.slots as ServicePositionSlots[]); setNextInv(p.invitaciones as Invitation[]); setNextPersonas(p.personas); setNextBlocks(p.bloques as ServiceBlock[])
      setSongsWithChart(new Set(detalle?.conAcordes || []))      // canciones del próximo servicio con acordes cargados, para «Necesita atención»
      return
    }
    // El servidor eligió otro «próximo» que el navegador (el reloj cruzó la hora de fin entre el pedido y la pantalla, o hay otra zona horaria): se pide ESTE servicio, una sola vez por servicio.
    if (detalle && reintentado.current !== nextService.id) { reintentado.current = nextService.id; pedirInicio(nextService.id).then(setDetalle).catch(() => {}) }
  }, [nextService, detalle])

  // el segundo servicio próximo (para "Próximos servicios")
  useEffect(() => {
    const idx = nextService ? soloServicios.findIndex(s=>s.id===nextService.id) : -1
    const svc = idx>=0 ? soloServicios[idx+1] : undefined
    if (!svc) { setSecondUpcoming(null); return }
    const sg = detalle?.segundo
    if (!sg || sg.servicioId !== svc.id) return      // el detalle de este servicio llega con la respuesta que corresponda (ver arriba)
    const sl = sg.slots as ServicePositionSlots[], inv = sg.invitaciones as Invitation[]
    const totalSlots = sl.reduce((a,s)=>a+s.slots_needed,0) || teamPositions.length
    setSecondUpcoming({ svc, inv, totalSlots, filled: inv.length, banda: sg.banda as BandaAssignment[], slots: sl, personas: sg.personas })
  }, [nextService, soloServicios, teamPositions.length, detalle])

  // ── respuesta por equipo + carga de voluntarios, últimos 3 meses ──
  useEffect(() => {
    if (!teams.length || !detalle) return
    const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth()-3)
    const cutoffStr = cutoff.toISOString().slice(0,10)
    const windowServiceIds = services.filter(s=>s.tipo!=='ensayo' && s.fecha>=cutoffStr && s.fecha<=new Date().toISOString().slice(0,10)).map(s=>s.id)
    if (!windowServiceIds.length) { setTeamResponses([]); setVolunteerLoad([]); return }
    // Las filas de la ventana ya vinieron con la respuesta del servidor (las mismas dos consultas de antes); acá solo se quedan las de los servicios de esta ventana.
    const dentro = new Set(windowServiceIds), enVentana = (f: Record<string, any>) => dentro.has(f.service_id)
    Promise.resolve([
      { data: (detalle.ventana.banda||[]).filter(enVentana) },
      { data: (detalle.ventana.invitaciones||[]).filter(enVentana) },
    ]).then(([bRes, iRes]) => {
      const banda = (bRes.data||[]) as {service_id:string; team_position_id:string|null; member_id:string|null}[]
      const invs = (iRes.data||[]) as {service_id:string; member_id:string; team_id:string|null; status:string; declined_reason:string|null; sent_at:string|null}[]

      const byTeam = new Map<string,{confirmado:number; declinado:number; pendiente:number; total:number}>()
      for (const inv of invs) {
        // Punto 52: la invitación ya trae SU equipo (antes se deducía por las asignaciones, y una persona en dos equipos contaba en uno solo).
        // «Aceptó en otro equipo» no es respuesta de ESTE equipo (ni confirmó ni dijo no): no entra en sus porcentajes.
        const teamId = inv.team_id
        if (!teamId || esDeOtroEquipo(inv)) continue
        const acc = byTeam.get(teamId) || {confirmado:0,declinado:0,pendiente:0,total:0}
        acc.total++
        if (inv.status==='confirmado') acc.confirmado++
        else if (inv.status==='declinado') acc.declinado++
        else acc.pendiente++
        byTeam.set(teamId, acc)
      }
      setTeamResponses(teams.filter(t=>byTeam.has(t.id)).map(t => {
        const a = byTeam.get(t.id)!
        return {
          teamId: t.id, teamName: t.name, color: t.color ?? null,
          confirmedPct: Math.round(a.confirmado/a.total*100),
          declinedPct: Math.round(a.declinado/a.total*100),
          noReplyPct: Math.round(a.pendiente/a.total*100),
        }
      }))

      // carga de voluntarios: cuenta = SERVICIOS distintos con invitación
      // confirmada (no asignaciones: quien tiene Voz 1 y Guitarra acústica
      // en el mismo servicio cuenta 1); población = solo quienes tienen al
      // menos una invitación con sent_at no nulo en la ventana (convocados
      // de verdad) — así "nunca convocado" no aparece igual que "convocado
      // y no sirvió".
      const invitedMemberIds = new Set(detalle.ventana.convocados ?? invs.filter(i=>i.sent_at).map(i=>i.member_id))
      const confirmedKey = new Set(invs.filter(i=>i.status==='confirmado').map(i=>`${i.service_id}_${i.member_id}`))
      const servicesByMember = new Map<string, Set<string>>()
      for (const id of Array.from(invitedMemberIds)) servicesByMember.set(id, new Set())
      for (const b of banda) {
        if (!b.member_id || !invitedMemberIds.has(b.member_id)) continue
        if (!confirmedKey.has(`${b.service_id}_${b.member_id}`)) continue
        servicesByMember.get(b.member_id)!.add(b.service_id)
      }
      const counts = new Map<string, number>()
      servicesByMember.forEach((svcs, id) => counts.set(id, svcs.size))
      const maxCount = Math.max(1, ...Array.from(counts.values()))
      const list: VolunteerLoad[] = Array.from(counts.entries())
        .map(([personId, count]) => {
          const m = members.find(x=>x.id===personId)
          return { personId, initials: m?`${m.nombre?.[0]||''}${m.apellido?.[0]||''}`.toUpperCase():'—', name: m?`${m.nombre} ${m.apellido}`:'—', count, maxCount }
        })
        .sort((a,b) => b.count-a.count)
      setVolunteerLoad(list)
    })
  }, [teams, teamPositions, services, members, detalle])

  // ── loadPerson para el PersonDrawer — mismo criterio que app/admin/page.tsx ──
  const loadPerson = useCallback(async (personId: string): Promise<PersonDetail> => {
    const member = members.find(m => m.id === personId)
    const teamsList: PersonTeam[] = teamMembersFlat.filter(tm => tm.member_id === personId).map(tm => {
      const team = teams.find(t => t.id === tm.team_id)
      const posIds = teamMemberPositions.filter(tmp => tmp.team_member_id === tm.id).map(tmp => tmp.team_position_id)
      const positionNames = posIds.map(pid => teamPositions.find(p => p.id === pid)?.name).filter(Boolean) as string[]
      return { teamId: tm.team_id, teamName: team?.name || '', isLeader: tm.is_leader, positionNames, color: team?.color ?? null }
    })
    const [bandaRes, invRes] = await Promise.all([
      supabase.from('banda_assignments').select('id,service_id,posicion,team_position_id,team_position:team_positions(name,team_id),service:services(fecha,titulo,tipo)').eq('member_id', personId),
      supabase.from('invitations').select('id,service_id,team_id,status,declined_reason,superseded_by,service:services(fecha,titulo,tipo)').eq('member_id', personId),
    ])
    const all = buildHistoryRaw({ banda: (bandaRes.data||[]) as any[], invitations: (invRes.data||[]) as any[], teamPositions, teams })
    const history: ServiceHistoryEntry[] = all.slice(0,10).map(e => ({ id:e.id, dateLabel:fechaCorta(e.fecha), positionName:e.positionName, serviceName:e.serviceName, teamName:e.teamName, status:e.status, statusNote:e.detail }))
    const served = all.filter(e=>e.status==='served')
    const now = new Date()
    const yearStart = `${now.getFullYear()}-01-01`
    const quarterAgo = new Date(now); quarterAgo.setMonth(now.getMonth()-3)
    const quarterAgoStr = quarterAgo.toISOString().slice(0,10)
    return {
      id: personId,
      fullName: member ? nombreConApodo(`${member.nombre} ${member.apellido}`, member.apodo) : '',
      initials: member ? `${member.nombre?.[0]||''}${member.apellido?.[0]||''}`.toUpperCase() : '',
      email: member?.email || '',
      phone: member?.telefono,
      hasApp: !!member?.instalado_pwa_at,
      role: roleByMember?.get(personId) ?? null,
      avatarUrl: member?.avatar_url ?? null,
      lastSeenLabel: member?.last_seen ? relativeSince(member.last_seen) : 'Nunca',
      teams: teamsList,
      stats: {
        yearCount: servedServiceCount(all, yearStart),
        lastQuarterCount: servedServiceCount(all, quarterAgoStr),
        lastServedLabel: served[0] ? relativeLabel(served[0].fecha) : 'Nunca',
      },
      history,
    }
  }, [members, teams, teamPositions, teamMembersFlat, teamMemberPositions, roleByMember])

  // «Editar» abre el pop-up de edición, que vive en /admin: ?edit= lo abre y se quita solo.
  function onEditPerson(personId: string) { router.push(`/admin?tab=personas&edit=${personId}`) }

  // ── nómina del próximo servicio (mismo patrón que equipoSections/getBanda
  // en app/admin/page.tsx, en modo solo-lectura) ──
  const getSlotsNeeded = useCallback((posId: string) => nextSlots.find(s=>s.team_position_id===posId)?.slots_needed || 1, [nextSlots])
  const getBanda = useCallback((posId: string, slotIndex: number) => {
    return nextBanda.find(b=>b.team_position_id===posId && b.slot_index===slotIndex)
  }, [nextBanda])
  // Punto 52: una invitación por (servicio, persona, equipo): el estado de una fila es el de la invitación de ESE equipo.
  const getInv = useCallback((memberId: string|undefined, teamId: string) => memberId ? nextInv.find(i=>i.member_id===memberId && i.team_id===teamId) : undefined, [nextInv])

  // punto 14 — un líder (no admin/owner) solo ve la pestaña de SU equipo,
  // no un selector de todos los equipos de la organización.
  const teamTabs: TeamTab[] = (viewerIsAdmin ? teams : teams.filter(t=>t.id===viewerTeamId))
    .map(t => ({ id:t.id, name:t.name, color:t.color ?? null, memberCount: teamMembersFlat.filter(tm=>tm.team_id===t.id).length }))
  const roster: RosterSlot[] = useMemo(() => {
    const positions = teamPositions.filter(p=>p.team_id===activeTeamId)
    const out: RosterSlot[] = []
    for (const pos of positions) {
      const n = getSlotsNeeded(pos.id)
      for (let slot=1; slot<=n; slot++) {
        const asig = getBanda(pos.id, slot)
        const inv = getInv(asig?.member_id, activeTeamId)
        const estado = estadoConvocatoria(inv)
        const aceptoEn = estado==='otro-equipo' && inv?.superseded_by ? teams.find(t=>t.id===nextInv.find(i=>i.id===inv.superseded_by)?.team_id)?.name : undefined
        out.push({
          id: `${pos.id}-${slot}`, code: pos.code,
          personName: asig?.member ? `${asig.member.nombre} ${asig.member.apellido||''}`.trim() : null,
          status: estado==='confirmado' ? 'confirmed' : estado==='rechazo' ? 'declined' : estado==='otro-equipo' ? 'elsewhere' : estado==='pendiente' ? 'pending' : null,
          note: estado==='otro-equipo' ? textoAceptoEn(aceptoEn) : undefined,
        })
      }
    }
    return out
  }, [teamPositions, teams, activeTeamId, nextInv, getSlotsNeeded, getBanda, getInv])

  // ── "Necesita atención" ──
  const attention: AttentionItem[] = useMemo(() => {
    const items: AttentionItem[] = []
    if (nextService) {
      let uncovered = 0
      const shortPositions: string[] = []
      for (const pos of teamPositions) {
        const n = getSlotsNeeded(pos.id)
        let filled = 0
        for (let slot=1; slot<=n; slot++) if (getBanda(pos.id, slot)?.member_id) filled++
        if (filled < n) { uncovered += (n-filled); shortPositions.push(n-filled>1 ? `${pos.name} ${n-filled}` : pos.name) }
      }
      if (uncovered > 0) {
        items.push({
          id: 'uncovered', count: uncovered, title: `Posiciones sin cubrir para el próximo servicio`,
          detail: shortPositions.slice(0,4).join(' · '), actionLabel: 'Asignar',
          onAction: () => router.push(urlServicioAdmin(nextService?.id)), emphasis: true,
        })
      }
      // Punto 52: quien «aceptó aquí en su lugar» dejó vacantes las posiciones de su equipo anterior. Esa vacante ya cuenta arriba como «sin cubrir»; este
      // aviso dice QUIÉN se fue y adónde, al líder de ESE equipo (un admin ve todos los equipos, un líder solo el suyo).
      const verEquipos = viewerIsAdmin ? null : new Set<string>(viewerTeamId ? [viewerTeamId] : [])
      const equipoDeAsignacion = (b: typeof nextBanda[number]) => teamPositions.find(p=>p.id===b.team_position_id)?.team_id
      const sigueAsignado = (memberId: string, teamId: string) => nextBanda.some(b=>b.member_id===memberId && equipoDeAsignacion(b)===teamId)
      const porConflicto = vacantesPorConflicto(nextInv, sigueAsignado, id=>nextInv.find(i=>i.id===id)?.team_id, verEquipos)
      if (porConflicto.length > 0) {
        const nombreEquipo = (id?: string|null) => teams.find(t=>t.id===id)?.name
        const detalle = porConflicto.slice(0,4).map(v => {
          const m = members.find(x=>x.id===v.memberId)
          return `${m?.nombre || 'Alguien'} → ${nombreEquipo(v.aceptoEnTeamId) || 'otro equipo'}${viewerIsAdmin ? ` (deja ${nombreEquipo(v.teamId) || 'su equipo'})` : ''}`
        }).join(' · ') + (porConflicto.length>4 ? ` y ${porConflicto.length-4} más` : '')
        items.push({
          id: 'conflictVacancy', count: porConflicto.length, title: 'Aceptaron en otro equipo y dejaron su lugar vacante',
          detail: detalle, actionLabel: 'Asignar', onAction: () => router.push(urlServicioAdmin(nextService?.id)),
        })
      }
      const hoursToService = (new Date(nextService.fecha+'T'+(nextService.hora_inicio||'10:00')).getTime() - Date.now()) / 3600000
      if (hoursToService <= 24 && hoursToService >= 0) {
        const pendingMembers = resumenProximo.pendientesIds.map(id=>members.find(m=>m.id===id)).filter(Boolean) as Member[]
        if (pendingMembers.length > 0) {
          const names = pendingMembers.slice(0,4).map(m=>m.nombre).join(', ') + (pendingMembers.length>4 ? ` y ${pendingMembers.length-4} más` : '')
          items.push({
            id: 'pending24h', count: pendingMembers.length, title: 'Sin confirmar a menos de 24 horas',
            detail: names, actionLabel: TEXTO_VER, onAction: () => router.push(urlServicioAdmin(nextService?.id)),
          })
        }
      }
      const songsSinAcordes = Array.from(new Set(nextBlocks.filter(b=>b.tipo==='cancion' && b.song_id && !songsWithChart.has(b.song_id!))))
      if (songsSinAcordes.length > 0) {
        items.push({
          id: 'noChart', count: songsSinAcordes.length, title: 'Canciones del domingo sin acordes cargados',
          detail: songsSinAcordes.map(b=>(b.song as any)?.nombre).filter(Boolean).join(' · '),
          actionLabel: 'Cargar', onAction: () => router.push('/admin?tab=canciones'),
        })
      }
    }
    return items
  }, [nextService, teamPositions, teams, nextBanda, getSlotsNeeded, getBanda, nextInv, resumenProximo, nextBlocks, songsWithChart, members, router, viewerIsAdmin, viewerTeamId])

  const upcoming: UpcomingService[] = useMemo(() => {
    const out: UpcomingService[] = []
    if (nextService) {
      const { confirmadas: confirmed, convocadas: called } = resumenProximo
      let uncovered = 0
      for (const pos of teamPositions) { const n=getSlotsNeeded(pos.id); let f=0; for(let s=1;s<=n;s++) if(getBanda(pos.id,s)?.member_id) f++; uncovered += Math.max(0,n-f) }
      out.push({
        id: nextService.id, dayNumber: String(new Date(nextService.fecha+'T12:00:00').getDate()), title: fechaCorta(nextService.fecha),
        detail: called===0 ? 'Sin convocar todavía' : `${confirmadosDe(confirmed, called)} · ${uncovered} sin cubrir`,
        isNext: true,
      })
    }
    if (secondUpcoming) {
      const { confirmadas: confirmed, convocadas: called } = secondUpcoming.personas ?? resumenPorPersona(secondUpcoming.inv)
      out.push({
        id: secondUpcoming.svc.id, dayNumber: String(new Date(secondUpcoming.svc.fecha+'T12:00:00').getDate()), title: fechaCorta(secondUpcoming.svc.fecha),
        detail: called===0 ? 'Sin convocar todavía' : confirmadosDe(confirmed, called),
        isNext: false,
      })
    }
    return out
  }, [nextService, resumenProximo, teamPositions, getSlotsNeeded, getBanda, secondUpcoming])

  // Equipos que lidera quien mira, y de ahí «quién mira»: el admin/owner ve todos los equipos; un líder, solo los que lidera (punto 60).
  const ledTeamIds = useMemo(
    () => new Set(teamMembersFlat.filter(tm => tm.member_id === memberId && tm.is_leader).map(tm => tm.team_id)),
    [teamMembersFlat, memberId],
  )
  const viewer = useMemo<Viewer>(() => (viewerIsAdmin ? { kind: 'admin' } : { kind: 'leader', teamIds: ledTeamIds }), [viewerIsAdmin, ledTeamIds])
  // RECORTE POR ROL (teléfono y escritorio): un líder no recibe en pantalla la respuesta ni la carga de equipos ajenos ni los cumpleaños de personas de otros equipos. Para el administrador son las MISMAS listas.
  // Las convocatorias de los equipos ajenos ya llegan recortadas del servidor (lib/lider/recorteInicio.ts); los cumpleaños y la nómina se recortan solo aquí (ver PENDIENTES, punto 50).
  const personasDeMisEquipos = useMemo(() => personasDeEquipos(teamMembersFlat, ledTeamIds), [teamMembersFlat, ledTeamIds])
  const miembrosVisibles = useMemo(() => personasVisibles(members, viewer, personasDeMisEquipos), [members, viewer, personasDeMisEquipos])
  const personasPorEquipo = useMemo(() => { const r: Record<string, Set<string>> = {}; for (const tm of teamMembersFlat) (r[tm.team_id] ??= new Set()).add(tm.member_id); return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.size])) }, [teamMembersFlat])
  // «Hoy» en teléfono. ADMINISTRADOR: el resumen del servidor (todos los próximos, por servicio y equipo; la ruta exige administrador). LÍDER: la ruta no es para él, así que se arma con el MISMO cálculo puro
  // (lib/admin/resumenServicios) sobre los datos que este Home ya carga (el próximo servicio y el siguiente).
  const resumenAdmin = useResumenServicios(viewerIsAdmin && telefono === true, gate.status === 'ready' ? gate.email : null, () => tomarResumen(usuarioRef.current))
  // «Comunidad» se pide a la vez que lo demás del Inicio y la pantalla la espera (con tope).
  const comunidad = useComunidad(telefono === true && allowed, { recurso: 'comunidadInicio' }, baseLoaded && !(viewerIsAdmin && resumenAdmin.cargando))
  // Teléfono: con el Home ya cargado se precargan los destinos del menú, y tocar uno muestra al instante su título y su esqueleto (lib/salidaInmediata.ts).
  usePrecarga(telefono === true && allowed && baseLoaded ? (viewerIsAdmin ? ITEMS_MENU.filter(i => i.key !== 'home').map(i => `/admin?tab=${i.key}`) : ITEMS_MENU_LIDER.filter(i => i.key !== 'home').map(i => i.href)) : [])
  const { saliendo, salir, quedarse } = useSalidaInmediata()
  const resumenLider = useMemo(() => {
    if (viewerIsAdmin) return null
    const svs = [nextService, secondUpcoming?.svc].filter(Boolean) as Service[]
    return resumenServicios({ services: svs as never, invitations: [...nextInv, ...(secondUpcoming?.inv ?? [])] as never, assignments: [...nextBanda, ...(secondUpcoming?.banda ?? [])] as never,
      positions: teamPositions as never, slots: [...nextSlots, ...(secondUpcoming?.slots ?? [])] as never, teams: teams as never })
  }, [viewerIsAdmin, nextService, secondUpcoming, nextInv, nextBanda, nextSlots, teamPositions, teams])
  const teamResponsesVisibles = useMemo(() => respuestasVisibles(teamResponses, viewer), [teamResponses, viewer])
  const volunteerLoadVisible = useMemo(() => cargaVisible(volunteerLoad, viewer, personasDeMisEquipos), [volunteerLoad, viewer, personasDeMisEquipos])

  // ── cumpleaños ──
  const today = new Date()
  const birthdayEntries = useMemo(() => miembrosVisibles
    .filter(m=>m.fecha_nacimiento)
    .map(m => { const d = new Date(m.fecha_nacimiento!+'T12:00:00'); return { m, day:d.getDate(), month:d.getMonth() } })
    .filter(x=>x.month===today.getMonth())
    .sort((a,b)=>a.day-b.day), [miembrosVisibles])
  const birthdayToday: Birthday|null = useMemo(() => {
    const hit = birthdayEntries.find(x=>x.day===today.getDate())
    if (!hit) return null
    return { id: hit.m.id, dayNumber: String(hit.day), name: hit.m.apodo || `${hit.m.nombre} ${hit.m.apellido}`, roleLabel: teamMembersFlat.find(tm=>tm.member_id===hit.m.id) ? (teamPositions.find(p=>teamMemberPositions.some(tmp=>tmp.team_position_id===p.id && teamMembersFlat.some(tm=>tm.id===tmp.team_member_id && tm.member_id===hit.m.id)))?.name || '') : ''
    }
  }, [birthdayEntries, teamMembersFlat, teamPositions, teamMemberPositions])
  const birthdaysThisMonth: Birthday[] = birthdayEntries.filter(x=>x.day!==today.getDate()).map(x => ({
    id: x.m.id, dayNumber: String(x.day), name: x.m.apodo || `${x.m.nombre} ${x.m.apellido}`, roleLabel: '',
  }))

  const monthDate = new Date(today.getFullYear(), today.getMonth()+monthOffset, 1)
  const monthServiceDates = useMemo(() => new Set(services.map(s=>s.fecha)), [services])

  // Punto 60: posiciones por persona y equipo, y equipos que lidera quien mira (para el panel «Por persona»).
  const positionIndex = useMemo(
    () => buildPositionIndex({ teams, positions: teamPositions, teamMembers: teamMembersFlat, memberPositions: teamMemberPositions }),
    [teams, teamPositions, teamMembersFlat, teamMemberPositions],
  )

  // punto 15: detalle del día abierto en el calendario — servicio de esa
  // fecha (si hay) + quién la bloqueó. Todo sale de datos ya cargados en
  // loadBase, sin fetch adicional al hacer clic.
  const dayDetail: DayDetail | null = useMemo(() => {
    if (!selectedDate) return null
    const d = new Date(selectedDate+'T12:00:00')
    const svc = services.find(s => s.fecha === selectedDate)
    // Panel «Por persona / Por equipo» (punto 60): se arma desde las filas por equipo que entregó la base. Un
    // admin/owner ve todos los equipos; un líder, solo los que lidera (además de lo que ya filtra la base).
    const teamSizes = new Map<string, number>()
    teamMembersFlat.forEach(tm => teamSizes.set(tm.team_id, (teamSizes.get(tm.team_id) || 0) + 1))
    const blocksPanel = (
      <DayBlocksPanel
        rows={dateBlocks} date={selectedDate} viewer={viewer}
        teams={teams.map(t => ({ id: t.id, name: t.name, color: t.color }))}
        teamSizes={teamSizes} people={members}
        personTeamIds={viewerIsAdmin ? (m: string) => teamMembersFlat.filter(tm => tm.member_id === m).map(tm => tm.team_id) : undefined}
        positionsOf={(m: string, t: string) => positionIndex.get(m)?.find(g => g.teamId === t)?.positions || []}
      />
    )
    return {
      dateISO: selectedDate,
      dateLabel: `${cap(DIAS[d.getDay()])} ${d.getDate()} de ${cap(MESES_FULL[d.getMonth()])}`,
      service: svc ? {
        title: svc.titulo,
        timeRange: svc.hora_inicio ? `${svc.hora_inicio.slice(0,5)}${svc.hora_fin ? ' — '+svc.hora_fin.slice(0,5) : ''}` : '',
        // punto 16 — "Ensayo" ya no es un tab propio: vive en Servicio,
        // como cualquier otro kind de `services`.
        onOpen: () => router.push(urlServicioAdmin(svc.id)),
      } : null,
      blocksPanel,
      otherTeamsBlocked,
    }
  }, [selectedDate, services, dateBlocks, members, teams, teamMembersFlat, positionIndex, viewer, router, viewerIsAdmin, otherTeamsBlocked])

  const currentMember = members.find(m=>m.id===memberId)
  const userInitials = currentMember ? `${currentMember.nombre?.[0]||''}${currentMember.apellido?.[0]||''}`.toUpperCase() : '··'
  // punto 14 — /admin sigue siendo solo para admin/owner (no se tocó su
  // auth-gate en esta pasada): un líder que no lo es no puede abrir
  // ninguno de esos tabs todavía, así que estos links (de escritorio)
  // quedarían muertos para él: se le queda un Home con nómina/calendario
  // de su equipo. En teléfono tiene su propio menú inferior de 3 ítems
  // (lib/lider/menuMovil.ts), solo con pantallas que sí puede abrir.
  const memberNavItems: ShellNavItem[] = viewerIsAdmin ? [
    { key:'home', label:'Home', href:'/home', active:true },
    { key:'setlist', label:'Servicio', href:'/admin?tab=setlist' },
    { key:'canciones', label:'Canciones', href:'/admin?tab=canciones' },
    { key:'disponibilidad', label:'Calendario', href:'/admin?tab=disponibilidad' },
  ] : [
    { key:'home', label:'Home', href:'/home', active:true },
  ]
  // Misma lista que app/admin/page.tsx (ADMIN_MENU_ITEMS en lib/constants.ts)
  // — "Equipos" ya no es un ítem propio, es una pestaña dentro de
  // "Personas" (components/PersonasPanel.tsx).
  const adminNavItems: ShellNavItem[] = ADMIN_MENU_ITEMS.map(({key,label}) => ({
    key, label, href:`/admin?tab=${key}`,
  }))

  // Mientras se resuelve (o mientras se decide que no está permitido y el
  // efecto de arriba todavía no alcanzó a redirigir), se muestra el marco
  // completo (AppShell con su barra) y un esqueleto en el contenido — nunca
  // el Home real. No hay "pantalla completa" que reemplace todo: eso era
  // lo que hacía que /home → /admin (o al revés) se viera como una recarga.
  //
  // "Verificando acceso..." es honesto SOLO mientras el gate todavía no
  // resolvió (idle/loading). Si ya resolvió y no está permitido, no está
  // "verificando" nada — está por redirigir — así que ahí el esqueleto
  // queda vacío, sin ese texto.
  useAperturaLista(gate.status === 'ready' && (!allowed || !!baseError || (baseLoaded && !(viewerIsAdmin && resumenAdmin.cargando) && comunidad.listo)))
  if (gate.status !== 'ready' || !allowed) {
    const verifying = gate.status === 'idle' || gate.status === 'loading'
    const noAccess = gate.status === 'ready' && !allowed
    return (
    <>
    <div className={darkMode?'dark':''} style={{minHeight:'100vh',background:'var(--anc-bg)'}}>
      <div className="anc">
        <AppShell
          orgName="Iglesia Áncora" userInitials="··" memberItems={[]}
          canAdmin={false} themePref={themePref} onThemePref={setThemePref}
          onSignOut={async()=>{ await limpiarAvisosAntesDeSalir(); await supabase.auth.signOut(); window.location.href='/login' }}
          loadPerson={async()=>{ throw new Error('No disponible todavía') }} onEditPerson={()=>{}}
        >
          {verifying && (
            <div style={{padding:'40px 0',textAlign:'center'}}>
              <div style={{width:28,height:28,border:'2px solid var(--anc-ink-4)',borderTopColor:'transparent',borderRadius:'50%',animation:'spin 1s linear infinite',margin:'0 auto 12px'}}/>
              <p style={{color:'var(--anc-ink-3)',fontSize:13,fontWeight:300}}>Verificando acceso...</p>
            </div>
          )}
          {noAccess && (
            <div style={{padding:'40px 20px',textAlign:'center'}}>
              <p style={{color:'var(--anc-ink-2)',fontSize:14,fontWeight:700,marginBottom:8}}>{TEXTOS.sinAcceso}</p>
              <p style={{color:'var(--anc-ink-3)',fontSize:13,marginBottom:20}}>Tu cuenta no tiene un rol de administrador ni de líder de equipo.</p>
              <button onClick={async()=>{ await limpiarAvisosAntesDeSalir(); await supabase.auth.signOut(); window.location.href='/login' }}
                style={{background:'var(--anc-accent)',color:'var(--anc-on-accent)',border:'none',borderRadius:'var(--anc-r)',padding:'9px 18px',fontSize:'.8125rem',fontWeight:600,cursor:'pointer'}}>
                Cerrar sesión
              </button>
            </div>
          )}
        </AppShell>
      </div>
    </div>
    <PantallaArranque key="arranque" activa={verifying} />
    </>
    )
  }

  const homeProps: HomeProps = {
    loading: !baseLoaded,
    error: baseError,
    onRetry: loadBase,
    greeting: `Hola, ${comoLeDicen(currentMember)}`,
    todayLabel: `${cap(DIAS[today.getDay()])} ${today.getDate()} de ${cap(MESES_FULL[today.getMonth()])}${nextService ? ' · el próximo servicio es ' + relativeServiceLabel(nextService.fecha) : ''}`,
    next: nextService ? {
      whenLabel: relativeServiceLabel(nextService.fecha).toUpperCase() + (nextService.hora_inicio ? ` · ${nextService.hora_inicio.slice(0,5)}` : ''),
      title: fechaCorta(nextService.fecha),
      meta: `${nextService.titulo} · ${contar(nextBlocks.length, 'ítem', 'ítems')}`,
      calledCount: resumenProximo.convocadas,
      confirmedCount: resumenProximo.confirmadas,
      uncoveredCount: attention.find(a=>a.id==='uncovered')?.count || 0,
      songCount: nextBlocks.length,
      pendingCount: resumenProximo.pendientes,
      onOpen: () => router.push(urlServicioAdmin(nextService.id)),
      onRemind: () => router.push(urlServicioAdmin(nextService.id)),
    } : null,
    calendar: {
      monthLabel: `${cap(MESES_FULL[monthDate.getMonth()])} ${monthDate.getFullYear()}`,
      grid: (
        <TeamBlocksCalendar
          year={monthDate.getFullYear()} month={monthDate.getMonth()}
          rows={dateBlocks} viewer={viewer} teams={teams.map(t => ({ id: t.id, name: t.name, color: t.color }))}
          serviceDates={monthServiceDates} today={today.toISOString().slice(0,10)}
          selectedDate={selectedDate} onDayClick={d => setSelectedDate(prev => prev === d ? null : d)}
        />
      ),
      onPrev: () => { setMonthOffset(o=>o-1); setSelectedDate(null) },
      onNext: () => { setMonthOffset(o=>o+1); setSelectedDate(null) },
      selectedDate,
      dayDetail,
      onDayClick: (dateISO) => setSelectedDate(cur => cur===dateISO ? null : dateISO),
      onCloseDay: () => setSelectedDate(null),
    },
    attention,
    upcoming,
    birthdayToday,
    birthdaysThisMonth,
    monthLabel: cap(MESES_FULL[today.getMonth()]),
    onGreet: (personId) => router.push(`/admin?tab=personas&person=${personId}`),
    teamTabs,
    activeTeamId,
    onTeamChange: setActiveTeamId,
    roster,
    teamResponses: teamResponsesVisibles,
    volunteerLoad: volunteerLoadVisible,
    onPersonClick: (personId) => router.push(`/admin?tab=personas&person=${personId}`),
  }

  // ── Teléfono: lo que necesita HomeAdminMovil, armado SOLO con lo que ya está calculado arriba (nada nuevo que consultar) ──
  const bloqueComunidad = comunidad.estado === 'si' ? <BloqueComunidad datos={comunidad.datos} hoy={hoyEnSantiago()} onCambio={comunidad.recargar} /> : comunidad.estado === 'cargando' ? null : undefined
  const cumplesMovil = proximosCumpleanos(miembrosVisibles.map(m => ({ id: m.id, nombre: comoLeDicen(m), apellido: m.apodo ? null : m.apellido, avatar_url: m.avatar_url, fecha_nacimiento: m.fecha_nacimiento })), hoyEnSantiago(), { limite: 5, ventana: 30 })
  const abrirServicios = (servicioId?: string, teamId?: string) => router.push(urlServicioAdmin(servicioId, teamId))
  const destino = saliendo ? (viewerIsAdmin ? ITEMS_MENU : ITEMS_MENU_LIDER).find(i => i.label === saliendo)?.key ?? 'home' : 'home'      // la misma clave que usa la pantalla que llega: el fundido sigue, no se repite
  const homeMovil = <EntradaPestana clave={destino}>{saliendo ? <PantallaDeSalida titulo={saliendo} /> : (
    <HomeAdminMovil
      orgName={NOMBRE_MARCA} avisos={memberId ? <AvisosDelLider memberId={memberId}/> : null} hoy={hoyEnSantiago()} servicios={viewerIsAdmin ? resumenAdmin.servicios : resumenLider} cargando={!comunidad.listo || (viewerIsAdmin ? resumenAdmin.cargando : !baseLoaded)} actualizando={viewerIsAdmin ? resumenAdmin.actualizando : false} error={viewerIsAdmin ? resumenAdmin.error : (baseError ?? null)}
      onReintentar={viewerIsAdmin ? resumenAdmin.recargar : loadBase} viewer={viewer} equipos={teams.map(t => ({ id: t.id, name: t.name, color: t.color ?? null }))} personasPorEquipo={personasPorEquipo}
      cumples={cumplesMovil} comunidad={bloqueComunidad}
      quienBloqueo={fecha => quienBloqueo({ filas: dateBlocks, fecha, viewer, personas: members, equipos: teams.map(t => ({ id: t.id, name: t.name })), equiposDe: viewerIsAdmin ? (m: string) => teamMembersFlat.filter(tm => tm.member_id === m).map(tm => tm.team_id) : undefined })}
      fechasConBloqueo={fechasConBloqueoVisible(dateBlocks, viewer)}
      {...(puedeAbrirAdministracion(viewer) ? {
        onAbrirServicio: (id: string, teamId?: string | null) => abrirServicios(id, teamId ?? undefined), onVerServicios: () => abrirServicios(),
        onVerPersonas: () => router.push('/admin?tab=personas&vista=equipos'), onAbrirEquipo: (id: string) => router.push(`/admin?tab=personas&vista=equipos&team=${id}`),
      } : { onAbrirServicio: (id: string) => router.push(`/home/servicios?servicio=${id}`), onVerServicios: () => router.push('/home/servicios'), onVerPersonas: () => router.push('/home/personas'), onAbrirEquipo: () => router.push('/home/personas'), onCanciones: detalle?.editaCanciones ? () => router.push(RUTA_CANCIONES_LIDER) : undefined })} />
  )}</EntradaPestana>

  return (
    <>
    <div className={darkMode?'dark':''} style={{minHeight:'100vh',background:'var(--anc-bg)'}}>
      <div className="anc">
        <AppShell
          orgName="Iglesia Áncora" userInitials={userInitials} memberItems={memberNavItems} adminItems={adminNavItems}
          canAdmin={viewerIsAdmin} themePref={themePref} onThemePref={setThemePref}
          menuMovil={viewerIsAdmin ? <MenuAdminMovil activo={activoDelMenu(null, true)} onSelect={k=>{ if(k==='home') quedarse(); else salir(ITEMS_MENU.find(i=>i.key===k)!.label, `/admin?tab=${k}`) }} navegaPorRuta={k=>k!=='home'} /> : telefono === true ? <MenuLiderMovil activo="home" onSelect={k=>{ if(k==='home') quedarse(); else salir(ITEMS_MENU_LIDER.find(i=>i.key===k)!.label, destinoDeMenuLider(k)) }} /> : undefined}      // el administrador tiene el menú de administración; el líder, el suyo de 4 ítems (Home, Servicios, Personas, Resumen) y solo en teléfono (en escritorio el HTML no cambia)
          etiquetaModo={etiquetaDeModo(viewerIsAdmin)}      // un administrador ve «MODO ADMIN» también aquí; solo un líder que no es administrador ve «MODO LÍDER»
          onSignOut={async()=>{ await limpiarAvisosAntesDeSalir(); await supabase.auth.signOut(); window.location.href='/login' }}
          loadPerson={loadPerson} onEditPerson={onEditPerson}
        >
          {telefono === null ? <div aria-hidden="true" style={{minHeight:'60vh'}} /> : telefono ? <SoloLectura activo={deGuardado || resumenAdmin.deGuardado}>{homeMovil}</SoloLectura> : <Home {...homeProps} />}
        </AppShell>
      </div>
    </div>
    <PantallaArranque key="arranque" activa={false} />
    </>
  )
}

function relativeServiceLabel(fecha: string): string {
  const d = new Date(fecha+'T12:00:00')
  const days = Math.round((d.getTime() - new Date(new Date().toDateString()).getTime()) / 86400000)
  if (days===0) return 'hoy'
  if (days===1) return 'mañana'
  return DIAS[d.getDay()] === DIAS[new Date().getDay()] ? `en ${days} días` : `el ${DIAS[d.getDay()]}`
}
