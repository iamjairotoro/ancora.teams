'use client'
import { useTelefonoYa } from '@/lib/useTelefonoYa'
import { confirmar } from '@/lib/ventanas/ventanas'
import MenuFlotante from '@/components/MenuFlotante'
import { TEXTOS } from '@/lib/textos/comun'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { urlConEquipo } from '@/lib/admin/urlPestana'
import { Pencil, Archive, Plus, Crown, X, ChevronUp, ChevronDown, GripVertical, MoreHorizontal } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { Team, TeamPosition, Member } from '@/lib/types'
import { DEFAULT_ORGANIZATION_ID } from '@/lib/constants'
import styles from './ui.module.css'
import { usePersonDrawer } from './persona/PersonDrawer'
import { useAuthGate } from '@/lib/AuthGateContext'
import { addToTeam } from '@/lib/addToTeam'
import { normalizeText } from '@/lib/personFilters'
import { nextFreeColor, type TeamColorKey } from '@/lib/teamColors'
import { TeamColorPicker, TeamMono, TeamStripe } from './TeamColor'
import LibraryAccessSwitch from './LibraryAccessSwitch'
import { contar, plural } from '@/lib/textos/plural'
import EquiposTelefono from './equipos/EquiposTelefono'
import HojaAgregarIntegrante, { type ResultadoAgregar } from './equipos/HojaAgregarIntegrante'
import Presente from './Presente'
import { TEXTOS_AGREGAR } from '@/lib/textos/equipos'
import { planOrden, siguienteOrden } from '@/lib/admin/ordenEquipos'
import { TEXTOS_EQUIPOS, TEXTOS_DETALLE } from '@/lib/textos/equipos'
import DetalleEquipoTelefono, { type Resultado, type ResultadoNueva, type ResultadoPosiciones } from './equipos/DetalleEquipoTelefono'
import { armarFilas, diffPosiciones, type FilaIntegrante } from '@/lib/admin/detalleEquipo'
import { enOrden } from '@/lib/admin/ordenEquipos'

interface Props {
  darkMode?: boolean
  // PersonasPanel (quien monta esto ahora, dentro de la pestaña Equipos)
  // no tiene forma de saber cómo se agrega un equipo acá adentro — se la
  // registra una vez, con la función que ya hace exactamente eso, para
  // que el botón primario del encabezado compartido dispare esto sin
  // tocar el formulario inline en sí (sigue siendo siempre visible, tal
  // como está).
  onRequestNew?: (trigger: () => void) => void
  // Punto 39: avisa al padre (/admin) tras cualquier cambio de personas,
  // equipos, membresías o posiciones, para que el selector de asignar y la
  // ficha de la persona no queden con datos viejos.
  onMembersChanged?: () => void
  // «Gestionar equipo» desde un bloque de Personas abre directo el detalle de ese equipo: PersonasPanel lo pasa aquí (no se espera a que useSearchParams refleje la URL).
  initialTeamId?: string | null
  initialFilter?: string
  // Teléfono: avisa si hay un equipo abierto, para que PersonasPanel quite su «‹ Personas» (el detalle trae su único «‹ Equipos»).
  onDetalle?: (abierto: boolean) => void
}

interface FlatTeamMember { id: string; member_id: string; team_id: string; is_leader: boolean }
interface FlatLink { team_member_id: string; team_position_id: string }
interface DetailRow { id: string; member_id: string; is_leader: boolean; member: Member }
// 'all' = todos los integrantes del equipo activo · 'leaders' = líderes del equipo activo ·
// cualquier otro valor = id de una posición del equipo activo — filtra sus integrantes,
// sin cambiar de equipo activo ni navegar.
type SidebarFilter = 'all' | 'leaders' | string
type PageTab = 'members' | 'settings'

function suggestCode(name: string) {
  return name.trim().slice(0, 8).toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function initials(nombre?: string, apellido?: string) {
  return `${(nombre || '')[0] || ''}${(apellido || '')[0] || ''}`.toUpperCase()
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function TeamsAdminPanel({ darkMode, onRequestNew, onMembersChanged, initialTeamId, initialFilter, onDetalle }: Props) {
  const { open } = usePersonDrawer()
  const searchParams = useSearchParams()
  const gate = useAuthGate()
  // Punto 43: solo owner y admin cambian el color (la política de escritura de
  // teams también lo exige; esto evita ofrecer un control que no va a guardar).
  const canEditColor = gate.status === 'ready' && gate.isOrgAdmin
  const [colorBusy, setColorBusy] = useState(false)
  const [colorErr, setColorErr] = useState<string | null>(null)
  // Punto 59: acceso a la biblioteca de canciones; se guarda por una RUTA DE SERVIDOR (requireOrgAdmin), no desde el navegador.
  const [libBusy, setLibBusy] = useState(false)
  const [libErr, setLibErr] = useState<string | null>(null)
  const newTeamInputRef = useRef<HTMLInputElement>(null)
  const pendingFocusNewTeamRef = useRef(false)
  // Teléfono: «+ → Equipo» (desde Personas) pide abrir la hoja «Nuevo equipo» de la lista nueva (components/equipos/EquiposTelefono.tsx); ella lo atiende al estar lista.
  const [pedirNuevo, setPedirNuevo] = useState(false)

  const [teams, setTeams] = useState<Team[]>([])
  const [positions, setPositions] = useState<TeamPosition[]>([])
  const [teamMembers, setTeamMembers] = useState<FlatTeamMember[]>([])
  const [memberPositions, setMemberPositions] = useState<FlatLink[]>([])
  const [allMembers, setAllMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState<string | null>(null)

  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(initialTeamId !== undefined ? initialTeamId : searchParams.get('team'))
  const [selectedFilter, setSelectedFilter] = useState<SidebarFilter>(initialFilter || searchParams.get('filter') || 'all')
  const [detailRows, setDetailRows] = useState<DetailRow[]>([])
  const [pageTab, setPageTab] = useState<PageTab>('members')
  // Sin acciones destructivas sueltas en la fila (regla del brief) — corona
  // y "sacar del equipo" viven detrás de este menú contextual por fila.
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null)
  const [showTeamMenu, setShowTeamMenu] = useState(false)
  const [showPosMenu, setShowPosMenu] = useState(false)   // «⋯» de la tarjeta de la posición (teléfono)
  // "Agregar integrante" es el único botón primario de la pantalla — el
  // buscador solo aparece al pedirlo, no siempre visible.
  const [showAddPerson, setShowAddPerson] = useState(false)
  // "+ Posición" es una acción secundaria — el campo no está siempre visible.
  const [showAddPositionForm, setShowAddPositionForm] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingPosId, setEditingPosId] = useState<string | null>(null)
  const [editingPosName, setEditingPosName] = useState('')
  const [newName, setNewName] = useState('')
  const [newLeaderIds, setNewLeaderIds] = useState<string[]>([])
  const [newPosName, setNewPosName] = useState('')
  const [newPosCode, setNewPosCode] = useState('')
  const [codeTouched, setCodeTouched] = useState(false)
  // El código se genera solo, sin mostrarse — el campo recién aparece si
  // la base rechaza el generado automático por chocar con otra posición
  // del mismo equipo, para que el usuario lo ajuste a mano.
  const [showCodeField, setShowCodeField] = useState(false)
  const [draggedPosId, setDraggedPosId] = useState<string | null>(null)
  const [personQuery, setPersonQuery] = useState('')
  // Mientras se agrega a alguien al equipo: se ignoran más elecciones del buscador.
  const [addingMember, setAddingMember] = useState(false)
  const [showPersonDropdown, setShowPersonDropdown] = useState(false)
  const [creatingPerson, setCreatingPerson] = useState(false)
  const emptyNewPerson = { nombre:'', apellido:'', email:'', telefono:'', fecha_nacimiento:'', direccion:'', genero:'', estado_civil:'', fecha_aniversario:'' }
  const [newPerson, setNewPerson] = useState(emptyNewPerson)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  // Mantiene la URL sincronizada con el equipo/filtro seleccionados, para que refrescar la página o compartir el link no vuelva siempre al inicio.
  // Con history.replaceState(null, …) sobre la URL ACTUAL (lib/admin/urlPestana.ts), no con router.replace sobre `searchParams`: ese camino perdía la carrera contra las demás escrituras de la URL
  // (?person=, ?tab=) y dejaba parámetros viejos.
  useEffect(() => {
    const nueva = urlConEquipo(window.location.href, selectedTeamId, selectedFilter)
    if (nueva) window.history.replaceState(null, '', nueva)
  }, [selectedTeamId, selectedFilter])

  // Si "Agregar equipo" se pide estando en el detalle de un equipo, hay
  // que volver a la lista primero — el input todavía no existe en el DOM
  // ahí. pendingFocusNewTeamRef guarda ese pedido hasta que selectedTeamId
  // se limpia de verdad y el input vuelve a montarse.
  function requestNewTeam() {
    if (telefonoYa) { setSelectedTeamId(null); setPedirNuevo(true); return }
    if (!selectedTeamId) {
      newTeamInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      newTeamInputRef.current?.focus()
    } else {
      pendingFocusNewTeamRef.current = true
      setSelectedTeamId(null)
    }
  }
  useEffect(() => {
    if (pendingFocusNewTeamRef.current && !selectedTeamId && newTeamInputRef.current) {
      newTeamInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      newTeamInputRef.current.focus()
      pendingFocusNewTeamRef.current = false
    }
  }, [selectedTeamId])
  useEffect(() => { onRequestNew?.(requestNewTeam) }, [onRequestNew, selectedTeamId])

  const loadAll = useCallback(async () => {
    setLoadErr(null)
    try {
      const [teamsRes, posRes, tmRes, mpRes, membersRes] = await Promise.all([
        supabase.from('teams').select('id, organization_id, name, description, sort_order, archived_at, tool_type, color, library_access, created_at')
          .eq('organization_id', DEFAULT_ORGANIZATION_ID).is('archived_at', null).order('sort_order'),
        supabase.from('team_positions').select('id, organization_id, team_id, name, code, default_slots, sort_order, archived_at, created_at')
          .eq('organization_id', DEFAULT_ORGANIZATION_ID).is('archived_at', null).order('sort_order'),
        supabase.from('team_members').select('id, member_id, team_id, is_leader').eq('organization_id', DEFAULT_ORGANIZATION_ID),
        supabase.from('team_member_positions').select('team_member_id, team_position_id'),
        supabase.from('members').select('*').order('nombre'),
      ])
      setTeams(teamsRes.data || [])
      setPositions(posRes.data || [])
      setTeamMembers((tmRes.data || []) as FlatTeamMember[])
      setMemberPositions((mpRes.data || []) as FlatLink[])
      setAllMembers(membersRes.data || [])
      setLoading(false)
    } catch (e: any) {
      setLoadErr(e?.message || TEXTOS.noSePudoCargar)
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadAll() }, [loadAll])

  // 'all'/'leaders' consultan directo team_members del equipo activo;
  // cualquier otro valor de selectedFilter es el id de una posición — se
  // resuelve vía team_member_positions, sin que selectedTeamId cambie.
  const loadDetailRows = useCallback(async () => {
    if (!selectedTeamId) { setDetailRows([]); return }
    if (selectedFilter === 'leaders') {
      const { data } = await supabase.from('team_members')
        .select('id, member_id, is_leader, member:members(*)')
        .eq('team_id', selectedTeamId).eq('is_leader', true)
      setDetailRows((data || []) as any)
      return
    }
    if (selectedFilter === 'all') {
      const { data } = await supabase.from('team_members')
        .select('id, member_id, is_leader, member:members(*)')
        .eq('team_id', selectedTeamId)
      setDetailRows((data || []) as any)
      return
    }
    const { data: links } = await supabase.from('team_member_positions').select('team_member_id').eq('team_position_id', selectedFilter)
    const ids = (links || []).map((l: any) => l.team_member_id)
    if (!ids.length) { setDetailRows([]); return }
    const { data } = await supabase.from('team_members')
      .select('id, member_id, is_leader, member:members(*)')
      .in('id', ids)
    setDetailRows((data || []) as any)
  }, [selectedTeamId, selectedFilter])

  useEffect(() => { loadDetailRows() }, [loadDetailRows])

  async function refresh() { await loadAll(); await loadDetailRows(); onMembersChanged?.() }

  // «Agregar integrante»: al abrir se recarga la lista de personas (quien se creó
  // después de entrar acá tiene que aparecer), SIN esqueleto ni tocar nada más.
  const reloadAllMembers = useCallback(async () => {
    const { data, error } = await supabase.from('members').select('*').order('nombre')
    if (!error && data) setAllMembers(data)
  }, [])
  function toggleAddPerson() {
    const next = !showAddPerson
    setShowAddPerson(next)
    if (next) void reloadAllMembers()
  }

  function openTeam(id: string) { setColorErr(null); setLibErr(null); setSelectedTeamId(id); setSelectedFilter('all'); setEditingId(null); setPageTab('members') }

  function badgesFor(teamMemberId: string): string[] {
    return memberPositions
      .filter(mp => mp.team_member_id === teamMemberId)
      .map(mp => positions.find(p => p.id === mp.team_position_id)?.name)
      .filter(Boolean) as string[]
  }

  // `nombreArg` y `colorArg` son OPCIONALES (la hoja «Nuevo equipo» del teléfono los pasa; el escritorio llama igual que siempre, con el campo de abajo y el color automático). Devuelve null si salió bien o el texto del error.
  async function addTeam(leaderIds: string[] = [], nombreArg?: string, colorArg?: TeamColorKey): Promise<string | null> {
    const nombre = (nombreArg ?? newName).trim()
    if (!nombre) return null
    setSaving(true); setErr(''); setMsg('')
    const nextOrder = siguienteOrden(teams)      // el máximo + 1 (0 si no hay): el equipo nuevo queda al final, también si hay sort_order repetidos
    // Color: el primero libre del orden, mirando SOLO equipos activos.
    const color = colorArg ?? nextFreeColor(teams.filter(t => !t.archived_at).map(t => t.color))
    const { data, error } = await supabase.from('teams').insert({
      name: nombre,
      organization_id: DEFAULT_ORGANIZATION_ID,
      sort_order: nextOrder,
      color,
    }).select().single()
    if (error) { setErr(error.message); setSaving(false); return error.message }
    if (leaderIds.length && data) {
      await supabase.from('team_members').insert(
        leaderIds.map(id => ({ member_id: id, team_id: data.id, organization_id: DEFAULT_ORGANIZATION_ID, is_leader: true }))
      )
    }
    setMsg(`✓ "${nombreArg ?? newName}" agregado`); setNewName(''); setNewLeaderIds([])
    await refresh()
    setSaving(false)
    return null
  }

  // Guarda al pulsar. Si falla (o la política no deja escribir y el update
  // afecta 0 filas), vuelve al color anterior y lo dice. Tras guardar se
  // refrescan las listas del padre (/admin) para que Servicio, Personas y el
  // resto muestren el color nuevo sin recargar.
  async function changeTeamColor(team: Team, next: TeamColorKey) {
    if (colorBusy || team.color === next) return
    const prev = team.color ?? null
    setColorBusy(true); setColorErr(null)
    setTeams(ts => ts.map(t => t.id === team.id ? { ...t, color: next } : t))
    const { data, error } = await supabase.from('teams').update({ color: next }).eq('id', team.id).select('id')
    if (error || !data || data.length === 0) {
      setTeams(ts => ts.map(t => t.id === team.id ? { ...t, color: prev } : t))
      setColorErr(`No se pudo guardar el color${error ? `: ${error.message}` : ' (no se modificó ninguna fila; revisa tus permisos)'}. Se mantiene el color anterior.`)
      setColorBusy(false)
      return
    }
    await refresh()
    setColorBusy(false)
  }

  // Punto 59: no hay cambio optimista; el interruptor queda deshabilitado mientras guarda y solo cambia en pantalla
  // si el servidor confirmó. Si falla, se ve el error y queda el valor anterior.
  async function changeLibraryAccess(team: Team, next: boolean) {
    if (libBusy) return
    setLibBusy(true); setLibErr(null)
    try {
      const res = await fetch('/api/admin/teams/library-access', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: team.id, enabled: next }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body?.ok) {
        setLibErr(res.status === 401 || res.status === 403
          ? 'No se pudo guardar: solo propietario y admin pueden cambiarlo. Se mantiene el valor anterior.'
          : `No se pudo guardar${body?.error ? `: ${body.error}` : ''}. Se mantiene el valor anterior.`)
        return
      }
      setTeams(ts => ts.map(t => t.id === team.id ? { ...t, library_access: body.libraryAccess === true } : t))
    } catch {
      setLibErr('No se pudo guardar: sin conexión con el servidor. Se mantiene el valor anterior.')
    } finally {
      setLibBusy(false)
    }
  }

  async function addPosition() {
    if (!selectedTeamId || !newPosName.trim()) return
    setSaving(true); setErr(''); setMsg('')
    const siblings = positions.filter(p => p.team_id === selectedTeamId)
    const nextOrder = siblings.length ? Math.max(...siblings.map(p => p.sort_order)) + 1 : 0
    const code = (newPosCode.trim() || suggestCode(newPosName)).toUpperCase()
    const { error } = await supabase.from('team_positions').insert({
      team_id: selectedTeamId, organization_id: DEFAULT_ORGANIZATION_ID,
      name: newPosName.trim(), code, default_slots: 1, sort_order: nextOrder,
    })
    if (error) {
      if (error.code === '23505') {
        setShowCodeField(true)
        setNewPosCode(code)
        setErr(`Ya hay una posición con un código parecido ("${code}") en este equipo — ajústalo abajo.`)
      } else setErr(error.message)
    } else {
      setMsg(`✓ "${newPosName}" agregada`); setNewPosName(''); setNewPosCode(''); setCodeTouched(false); setShowCodeField(false)
      await refresh()
    }
    setSaving(false)
  }

  async function saveTeamRename(id: string) {
    if (!editingName.trim()) return
    await supabase.from('teams').update({ name: editingName.trim() }).eq('id', id)
    setEditingId(null)
    await refresh()
  }

  async function savePositionRename(id: string) {
    if (!editingPosName.trim()) return
    const { error } = await supabase.from('team_positions').update({ name: editingPosName.trim() }).eq('id', id)
    if (error) { setErr(error.message); return }
    setEditingPosId(null)
    await refresh()
  }

  async function archiveTeam(team: Team) {
    const posCount = positions.filter(p => p.team_id === team.id).length
    const memberCount = teamMembers.filter(tm => tm.team_id === team.id).length
    const warning = `¿Archivar "${team.name}"? Afecta ${contar(posCount, 'posición', 'posiciones')} y ${contar(memberCount, 'integrante', 'integrantes')} — ${plural(posCount + memberCount, 'deja', 'dejan')} de verse en Equipos y en el selector de Servicio, pero no se borra ningún historial.`
    if (!(await confirmar(warning, { accion: 'Archivar', peligro: true }))) return
    const { error } = await supabase.from('teams').update({ archived_at: new Date().toISOString() }).eq('id', team.id)
    if (error) { setErr(error.message); return }
    setMsg(`"${team.name}" archivado`)
    if (team.id === selectedTeamId) setSelectedTeamId(null)
    await refresh()
  }

  async function archivePosition(pos: TeamPosition) {
    const memberCount = memberPositions.filter(mp => mp.team_position_id === pos.id).length
    const warning = `¿Archivar "${pos.name}"? Afecta a ${contar(memberCount, 'integrante', 'integrantes')} con esta posición — deja de verse aquí y en el selector de Servicio, pero no se borra ningún historial.`
    if (!(await confirmar(warning, { accion: 'Archivar', peligro: true }))) return
    const { error } = await supabase.from('team_positions').update({ archived_at: new Date().toISOString() }).eq('id', pos.id)
    if (error) { setErr(error.message); return }
    setMsg(`"${pos.name}" archivada`)
    if (selectedFilter === pos.id) setSelectedFilter('all')
    await refresh()
  }

  async function moveTeam(team: Team, direction: 'up' | 'down') {
    const siblings = [...teams].sort((a, b) => a.sort_order - b.sort_order)
    const idx = siblings.findIndex(t => t.id === team.id)
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= siblings.length) return
    const other = siblings[swapIdx]
    await Promise.all([
      supabase.from('teams').update({ sort_order: other.sort_order }).eq('id', team.id),
      supabase.from('teams').update({ sort_order: team.sort_order }).eq('id', other.id),
    ])
    await refresh()
  }

  // Arrastrar-y-soltar: mueve draggedId a la posición de targetId dentro del
  // mismo equipo y reasigna sort_order de todo el grupo en bloque (0,1,2...).
  async function reorderPositions(draggedId: string, targetId: string) {
    if (draggedId === targetId) return
    const siblings = positions.filter(p => p.team_id === selectedTeamId).sort((a, b) => a.sort_order - b.sort_order)
    const fromIdx = siblings.findIndex(p => p.id === draggedId)
    const toIdx = siblings.findIndex(p => p.id === targetId)
    if (fromIdx === -1 || toIdx === -1) return
    const reordered = [...siblings]
    const [moved] = reordered.splice(fromIdx, 1)
    reordered.splice(toIdx, 0, moved)
    await Promise.all(reordered.map((p, i) => supabase.from('team_positions').update({ sort_order: i }).eq('id', p.id)))
    await refresh()
  }

  // Agrega una persona (ya existente, o recién creada) al equipo/posición
  // activo. Si el filtro activo es una posición y la persona todavía no es
  // integrante del equipo raíz, primero se crea esa fila — recién ahí se
  // puede enlazar la posición (mismo requisito que ya exigía el picker
  // anterior, ahora resuelto automáticamente en vez de exigirlo a mano).
  async function addPersonAndAssign(memberId: string) {
    if (!selectedTeamId || addingMember) return
    setErr(''); setMsg('')
    const inPosition = selectedFilter !== 'all' && selectedFilter !== 'leaders'
    const existing = teamMembers.find(tm => tm.team_id === selectedTeamId && tm.member_id === memberId)
    setAddingMember(true)
    // lib/addToTeam.ts: un duplicado es «ya estaba»; cualquier otro error o 0
    // filas vuelve con el texto de la base (y «revisá permisos» si parece RLS).
    const res = await addToTeam(memberId, selectedTeamId,
      inPosition ? { positionId: selectedFilter, existingTeamMemberId: existing?.id } : undefined)
    setAddingMember(false)
    if (res.status === 'error') { setErr(res.message); return }
    if (res.status === 'already' && !inPosition) setMsg('Ya era integrante de este equipo')
    setPersonQuery(''); setShowPersonDropdown(false)
    await refresh()
  }

  // Teléfono (hoja «Agregar integrante»): varias personas a la vez. Un solo refresh al final; si alguna falla se dice cuáles entraron y cuáles no (nada se pierde en silencio).
  // Usa la misma addToTeam que addPersonAndAssign (esa, de una en una, sigue para el alta de persona nueva y para escritorio).
  async function agregarVarias(ids: string[]): Promise<ResultadoAgregar> {
    if (!selectedTeamId || addingMember) return { fallaron: ids, aviso: '' }
    setErr(''); setMsg('')
    const inPosition = selectedFilter !== 'all' && selectedFilter !== 'leaders'
    setAddingMember(true)
    const entraron: string[] = [], fallaron: { id: string; nombre: string; motivo: string }[] = []
    for (const memberId of ids) {
      const m = allMembers.find(x => x.id === memberId), nombre = m ? `${m.nombre} ${m.apellido}`.trim() : memberId
      const existing = teamMembers.find(tm => tm.team_id === selectedTeamId && tm.member_id === memberId)
      const res = await addToTeam(memberId, selectedTeamId, inPosition ? { positionId: selectedFilter, existingTeamMemberId: existing?.id } : undefined)
      if (res.status === 'error') fallaron.push({ id: memberId, nombre, motivo: res.message }); else entraron.push(nombre)
    }
    setAddingMember(false)
    await refresh()
    if (!fallaron.length) { setMsg(TEXTOS_AGREGAR.agregadas(entraron.length)); return { fallaron: [], aviso: '' } }
    return { fallaron: fallaron.map(f => f.id), aviso: TEXTOS_AGREGAR.parcial(entraron, fallaron) }
  }

  function openCreatePerson(query: string) {
    setNewPerson({ ...emptyNewPerson, nombre: query.trim() })
    setCreatingPerson(true); setShowPersonDropdown(false); setErr('')
  }

  async function submitNewPerson() {
    if (!newPerson.nombre.trim() || !newPerson.email.trim()) { setErr('Nombre y correo son obligatorios'); return }
    setSaving(true); setErr('')
    const { data, error } = await supabase.from('members').insert({
      nombre: newPerson.nombre.trim(),
      apellido: newPerson.apellido.trim() || null,
      email: newPerson.email.trim(),
      telefono: newPerson.telefono.trim() || null,
      fecha_nacimiento: newPerson.fecha_nacimiento || null,
      direccion: newPerson.direccion.trim() || null,
      genero: newPerson.genero || null,
      estado_civil: newPerson.estado_civil || null,
      fecha_aniversario: newPerson.fecha_aniversario || null,
    }).select().single()
    if (error) { setErr(error.message); setSaving(false); return }
    setCreatingPerson(false); setNewPerson(emptyNewPerson)
    await loadAll()
    onMembersChanged?.() // la persona ya existe aunque falle agregarla al equipo
    if (data) await addPersonAndAssign(data.id)
    setSaving(false)
  }

  // Teléfono (hoja «Ordenar equipos»): el mismo intercambio de sort_order que moveTeam, pero comprobando cada escritura (RLS puede dejar 0 filas) y renumerando si hay sort_order repetidos (lib/admin/ordenEquipos.ts).
  // Recarga siempre, para que la pantalla quede como quedó la base. Devuelve null si salió bien o el texto del aviso. moveTeam (escritorio) no cambia.
  async function moverEquipoTelefono(id: string, direction: 'up' | 'down'): Promise<string | null> {
    const cambios = planOrden(teams, id, direction)
    if (!cambios.length) return null
    const resultados = await Promise.all(cambios.map(c => supabase.from('teams').update({ sort_order: c.sort_order }).eq('id', c.id).select('id')))
    const fallo = resultados.some(r => r.error || !r.data || r.data.length === 0)
    await refresh()
    return fallo ? TEXTOS_EQUIPOS.noSePudoOrdenar : null
  }

  // 'all' = sale del equipo entero (borra la fila de team_members, que en
  // cascada se lleva sus posiciones). 'leaders' = deja de ser líder, sigue
  // en el equipo. Una posición = solo se quita esa posición puntual, la
  // persona sigue en el equipo (regla del brief: quitar posiciones no saca
  // del equipo).
  async function removeRow(row: DetailRow) {
    if (selectedFilter === 'leaders') {
      await supabase.from('team_members').update({ is_leader: false }).eq('id', row.id)
    } else if (selectedFilter === 'all') {
      await supabase.from('team_members').delete().eq('id', row.id)
    } else {
      await supabase.from('team_member_positions').delete().eq('team_member_id', row.id).eq('team_position_id', selectedFilter)
    }
    await refresh()
  }

  async function toggleLeader(row: DetailRow) {
    await supabase.from('team_members').update({ is_leader: !row.is_leader }).eq('id', row.id)
    await refresh()
  }

  // ── Teléfono: detalle de un equipo (components/equipos/DetalleEquipoTelefono.tsx). Las escrituras son las de siempre, pero cada una comprueba el error y que haya tocado al menos una fila (RLS puede dejar 0) y lo dice.
  // Escritorio sigue con removeRow / toggleLeader / reorderPositions / addPosition de arriba, sin cambios.
  const nombreEquipoActual = () => teams.find(t => t.id === selectedTeamId)?.name ?? ''
  async function cambiarLiderTelefono(fila: FilaIntegrante): Promise<Resultado> {
    setErr(''); setMsg('')
    const { data, error } = await supabase.from('team_members').update({ is_leader: !fila.esLider }).eq('id', fila.id).select('id')
    if (error || !data || data.length === 0) return TEXTOS_DETALLE.noSePudoLider
    await refresh()
    return null
  }
  async function quitarDelEquipoTelefono(fila: FilaIntegrante): Promise<void> {
    if (!(await confirmar(TEXTOS_DETALLE.confirmarQuitar(fila.nombre, nombreEquipoActual()), { accion: TEXTOS_DETALLE.quitarAccion, peligro: true }))) return
    setErr(''); setMsg('')
    const { data, error } = await supabase.from('team_members').delete().eq('id', fila.id).select('id')
    if (error || !data || data.length === 0) { setErr(TEXTOS_DETALLE.noSePudoQuitar); return }
    setMsg(TEXTOS_DETALLE.quitado(fila.nombre))
    await refresh()
  }
  // Mismas escrituras de hoy (addToTeam para agregar una posición; delete en team_member_positions para quitarla). Si una falla a mitad, sigue con las demás, dice cuáles quedaron y cuáles no, y refresca UNA sola vez.
  async function guardarPosicionesPersona(fila: FilaIntegrante, ids: string[]): Promise<ResultadoPosiciones> {
    if (!selectedTeamId) return { aviso: '', seleccion: ids }
    setErr(''); setMsg('')
    const { agregar, quitar } = diffPosiciones(fila.posiciones.map(x => x.id), ids)
    const nombreDe = (id: string) => positions.find(x => x.id === id)?.name ?? id
    const hechas: string[] = [], fallaron: { nombre: string; motivo: string }[] = []
    let seleccion = fila.posiciones.map(x => x.id)
    for (const pid of agregar) {
      const res = await addToTeam(fila.memberId, selectedTeamId, { positionId: pid, existingTeamMemberId: fila.id })
      if (res.status === 'error') fallaron.push({ nombre: nombreDe(pid), motivo: res.message }); else { hechas.push(nombreDe(pid)); seleccion = [...seleccion, pid] }
    }
    for (const pid of quitar) {
      const { data, error } = await supabase.from('team_member_positions').delete().eq('team_member_id', fila.id).eq('team_position_id', pid).select('team_member_id')
      if (error || !data || data.length === 0) fallaron.push({ nombre: nombreDe(pid), motivo: error?.message ?? 'no se modificó ninguna fila; revisa los permisos' }); else { hechas.push(nombreDe(pid)); seleccion = seleccion.filter(x => x !== pid) }
    }
    await refresh()
    if (!fallaron.length) { setMsg(TEXTOS_DETALLE.posicionesGuardadas(fila.nombre)); return { aviso: '', seleccion } }
    return { aviso: TEXTOS_DETALLE.parcialPosiciones(hechas, fallaron), seleccion }
  }
  // Orden de las posiciones: el mismo intercambio de sort_order que el arrastre de escritorio, renumerando si hay repetidos (lib/admin/ordenEquipos.ts) y comprobando cada escritura. Recarga siempre.
  async function moverPosicionTelefono(posId: string, dir: 'up' | 'down'): Promise<string | null> {
    const cambios = planOrden(positions.filter(x => x.team_id === selectedTeamId), posId, dir)
    if (!cambios.length) return null
    const rs = await Promise.all(cambios.map(c => supabase.from('team_positions').update({ sort_order: c.sort_order }).eq('id', c.id).select('id')))
    const fallo = rs.some(r => r.error || !r.data || r.data.length === 0)
    await refresh()
    return fallo ? TEXTOS_DETALLE.noSePudoOrdenarPosiciones : null
  }
  async function crearPosicionTelefono(nombre: string, codigoManual?: string): Promise<ResultadoNueva> {
    if (!selectedTeamId) return { estado: 'error', mensaje: TEXTOS_DETALLE.noSePudoCrearPosicion }
    setErr(''); setMsg('')
    const codigo = (codigoManual?.trim() || suggestCode(nombre)).toUpperCase()
    const { error } = await supabase.from('team_positions').insert({
      team_id: selectedTeamId, organization_id: DEFAULT_ORGANIZATION_ID, name: nombre, code: codigo, default_slots: 1,
      sort_order: siguienteOrden(positions.filter(x => x.team_id === selectedTeamId)),
    })
    if (error) return error.code === '23505' ? { estado: 'choque', codigo } : { estado: 'error', mensaje: TEXTOS_DETALLE.noSePudoCrearPosicion }
    setMsg(TEXTOS_DETALLE.posicionCreada(nombre))
    await refresh()
    return { estado: 'ok' }
  }
  async function renombrarPosicionTelefono(id: string, nombre: string): Promise<string | null> {
    const { data, error } = await supabase.from('team_positions').update({ name: nombre }).eq('id', id).select('id')
    if (error || !data || data.length === 0) return TEXTOS_DETALLE.noSePudoRenombrar
    await refresh()
    return null
  }
  async function archivarPosicionTelefono(id: string): Promise<void> {
    const pos = positions.find(x => x.id === id)
    if (!pos) return
    const memberCount = memberPositions.filter(mp => mp.team_position_id === pos.id).length
    const warning = `¿Archivar "${pos.name}"? Afecta a ${contar(memberCount, 'integrante', 'integrantes')} con esta posición — deja de verse aquí y en el selector de Servicio, pero no se borra ningún historial.`
    if (!(await confirmar(warning, { accion: 'Archivar', peligro: true }))) return
    setErr(''); setMsg('')
    const { data, error } = await supabase.from('team_positions').update({ archived_at: new Date().toISOString() }).eq('id', pos.id).select('id')
    if (error || !data || data.length === 0) { setErr(TEXTOS_DETALLE.noSePudoArchivar); return }
    setMsg(TEXTOS_DETALLE.posicionArchivada(pos.name))
    if (selectedFilter === pos.id) setSelectedFilter('all')
    await refresh()
  }
  // Ajustes: nombre y (solo admin de la organización) color, en una sola escritura comprobada. «null» = salió bien.
  async function guardarAjustesTelefono(nombre: string, color: TeamColorKey | null): Promise<string | null> {
    const team = teams.find(t => t.id === selectedTeamId)
    if (!team) return TEXTOS_DETALLE.noSePudoGuardar
    const cambios: { name?: string; color?: TeamColorKey } = {}
    if (nombre && nombre !== team.name) cambios.name = nombre
    if (color && color !== team.color) cambios.color = color
    if (!Object.keys(cambios).length) return null
    const { data, error } = await supabase.from('teams').update(cambios).eq('id', team.id).select('id')
    if (error || !data || data.length === 0) return TEXTOS_DETALLE.noSePudoGuardar
    await refresh()
    return null
  }

  const telefonoYa = useTelefonoYa()
  useEffect(() => { onDetalle?.(telefonoYa && !!selectedTeamId); return () => onDetalle?.(false) }, [telefonoYa, selectedTeamId]) // eslint-disable-line react-hooks/exhaustive-deps
  // Títulos del panel «Equipos». Teléfono: la misma escala y tono que el título de Personas (personas-panel.module.css); escritorio: lo de siempre (mismo estilo en línea, el HTML no cambia).
  const estiloTituloEquipos: React.CSSProperties = telefonoYa
    ? { fontSize:'2.125rem', lineHeight:1.1, fontWeight:700, color:'var(--anc-ink)', letterSpacing:'-.02em', marginBottom:2 }
    : { fontSize:15.5, fontWeight:700, color:'var(--ink)', letterSpacing:'-0.012em', marginBottom:2 }
  const estiloSubEquipos: React.CSSProperties = telefonoYa
    ? { fontSize:'max(11px, calc(13px * var(--esc, 1)))', color:'var(--anc-ink-3)' }
    : { fontSize:11.5, color:'var(--ink-3)' }
  // Letra de las filas de la lista de equipos y de sus rótulos: teléfono = px de diseño × --esc con piso de 11 px y el tono de Personas; escritorio = los valores de siempre.
  const letraTel = (px: number): string | number => telefonoYa ? `max(11px, calc(${px}px * var(--esc, 1)))` : px
  const tonoTel = telefonoYa ? 'var(--anc-ink-3)' : 'var(--ink-3)'
  const tonoNombreTel = telefonoYa ? 'var(--anc-ink)' : 'var(--ink)'
  const padAccion = telefonoYa ? 13 : 4   // zona táctil de los íconos de cada equipo (teléfono ≈ 40 px)
  const rootStyle: React.CSSProperties = telefonoYa ? {} : { fontFamily:'var(--font-jakarta), ui-rounded, -apple-system, "SF Pro Rounded", system-ui, sans-serif' }      // teléfono: la letra del body (sin Plus Jakarta)

  const alerts = (
    <>
      {msg && <p style={{fontSize:12,color:'var(--on-ok)',background:'var(--ok)',padding:'6px 10px',borderRadius:6,marginBottom:10,fontWeight:500}}>{msg}</p>}
      {err && <p style={{fontSize:12,color:'#fff',background:'var(--no)',padding:'6px 10px',borderRadius:6,marginBottom:10,fontWeight:500}}>{err}</p>}
    </>
  )

  if (loadErr) {
    return (
      <div style={{maxWidth:760,...rootStyle}}>
        <div className={styles.card} style={{padding:'16px 18px 14px'}}>
          <h2 style={estiloTituloEquipos}>Equipos</h2>
          <p style={{...estiloSubEquipos,marginBottom:14}}>Estructura organizacional. Elige un equipo para ver sus posiciones e integrantes.</p>
          <p style={{fontSize:12,color:'var(--ink-3)',marginBottom:10}}>{loadErr}</p>
          <button onClick={loadAll} className={`${styles.btn} ${styles.btnPrimary}`}>{TEXTOS.reintentar}</button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{maxWidth:760,...rootStyle}}>
        <div className={styles.card}>
          <div style={{padding:'16px 18px 14px'}}>
            <h2 style={estiloTituloEquipos}>Equipos</h2>
            <p style={estiloSubEquipos}>Estructura organizacional. Elige un equipo para ver sus posiciones e integrantes.</p>
          </div>
          <div style={{borderTop:'1px solid var(--hairline)',paddingTop:6,paddingBottom:6}}>
            {Array.from({length:4}).map((_,i)=>(
              <div key={i} style={{padding:'8px 18px'}}>
                <div className={styles.skel} style={{height:16,width: i%2===0 ? '60%' : '40%'}}/>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ── VISTA DETALLE — portado de docs/mockup-v2.html (Pantalla B), sin el
  // nivel de sección (equipo→posición plano, decisión ya tomada) ──
  if (selectedTeamId) {
    const team = teams.find(t => t.id === selectedTeamId)
    if (!team) { setSelectedTeamId(null); return null }
    const children = positions.filter(p => p.team_id === selectedTeamId)
    const isPositionScope = selectedFilter !== 'all' && selectedFilter !== 'leaders'
    const parentMemberIds = new Set(teamMembers.filter(tm => tm.team_id === selectedTeamId).map(tm => tm.member_id))
    const assignedIds = isPositionScope
      ? new Set(
          memberPositions.filter(mp => mp.team_position_id === selectedFilter)
            .map(mp => teamMembers.find(tm => tm.id === mp.team_member_id)?.member_id)
            .filter(Boolean) as string[]
        )
      : parentMemberIds
    const availableToAdd = allMembers.filter(m =>
      !assignedIds.has(m.id) && (!isPositionScope || parentMemberIds.has(m.id))
    )
    // «Agregar integrante»: primero quienes no están en NINGÚN equipo, luego por nombre.
    const activeTeamIds = new Set(teams.map(t => t.id))
    const inSomeTeam = new Set(teamMembers.filter(tm => activeTeamIds.has(tm.team_id)).map(tm => tm.member_id))
    const sortedToAdd = [...availableToAdd].sort((a, b) =>
      (inSomeTeam.has(a.id) ? 1 : 0) - (inSomeTeam.has(b.id) ? 1 : 0)
      || `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`, 'es'))
    const totalMembers = teamMembers.filter(tm => tm.team_id === selectedTeamId).length
    const totalLeaders = teamMembers.filter(tm => tm.team_id === selectedTeamId && tm.is_leader).length
    const selectedPosition = children.find(c => c.id === selectedFilter)
    const isTableRow = !isPositionScope && selectedFilter !== 'leaders'

    return (
      <div style={rootStyle}>
        {telefonoYa ? (
          <DetalleEquipoTelefono
            equipo={team}
            filas={armarFilas({ equipoId: team.id, teamMembers, personas: allMembers, vinculos: memberPositions, posiciones: children })}
            posiciones={enOrden(children).map(x => ({ id: x.id, name: x.name, integrantes: memberPositions.filter(mp => mp.team_position_id === x.id).length }))}
            filtro={selectedFilter} onFiltro={setSelectedFilter}
            aviso={{ msg, err }}
            puedeColor={canEditColor}
            biblioteca={{ value: team.library_access === true, busy: libBusy, error: libErr, onToggle: next => changeLibraryAccess(team, next) }}
            onVolver={() => setSelectedTeamId(null)}
            onAbrirPersona={open}
            onAgregar={toggleAddPerson}
            onCambiarLider={cambiarLiderTelefono}
            onQuitar={quitarDelEquipoTelefono}
            onGuardarPosiciones={guardarPosicionesPersona}
            onMover={moverPosicionTelefono}
            onCrearPosicion={crearPosicionTelefono}
            onRenombrarPosicion={renombrarPosicionTelefono}
            onArchivarPosicion={archivarPosicionTelefono}
            onGuardarAjustes={guardarAjustesTelefono}
            onArchivarEquipo={() => { void archiveTeam(team) }} />
        ) : (
        <>
        <nav className={styles.crumb}>
          Personas › <button onClick={() => setSelectedTeamId(null)} style={{background:'none',border:'none',cursor:'pointer',color:'inherit',font:'inherit',padding:0}}>Equipos</button> › <b>{team.name}</b>
        </nav>

        <TeamStripe color={team.color} />
        <header className={styles.pageHead}>
          {editingId === team.id ? (
            <div style={{ display:'flex', gap:8, flex:1, minWidth:200 }}>
              <input className={styles.input} style={{flex:1}} value={editingName} onChange={e => setEditingName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveTeamRename(team.id)} autoFocus />
              <button onClick={() => saveTeamRename(team.id)} className={`${styles.btn} ${styles.btnPrimary}`}>Guardar</button>
            </div>
          ) : (
            <div style={{ display:'flex', gap:12, alignItems:'center' }}>
              <TeamMono name={team.name} color={team.color} />
              <div>
                <h1>{team.name}</h1>
                <p className={styles.sub}>{contar(totalMembers, 'integrante', 'integrantes')} · {contar(children.length, 'posición', 'posiciones')}</p>
              </div>
            </div>
          )}
          <div style={{ display:'flex', gap:9, alignItems:'center' }}>
            {!telefonoYa && <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setPageTab('settings')}>Ajustes</button>}
            {/* Cabecera del equipo — siempre visible, mismo "⋯" que las filas. */}
            <div style={{position:'relative'}}>
              <button className="anc-rowMore" style={{opacity:1}} aria-label={`Más acciones de ${team.name}`}
                onClick={() => setShowTeamMenu(v => !v)}>
                <MoreHorizontal size={16}/>
              </button>
              {showTeamMenu && (
                <MenuFlotante titulo="Acciones del equipo" onCerrar={() => setShowTeamMenu(false)}>
                  <button onClick={() => { setEditingId(team.id); setEditingName(team.name); setShowTeamMenu(false) }}>
                    <Pencil size={13}/> Renombrar equipo
                  </button>
                  <div className="anc-rowMenuSep"/>
                  <button className="anc-rowMenuDanger" onClick={() => { archiveTeam(team); setShowTeamMenu(false) }}>
                    <Archive size={13}/> Archivar equipo
                  </button>
                </MenuFlotante>
              )}
            </div>
            {!telefonoYa && selectedFilter !== 'leaders' && (
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={toggleAddPerson}>Agregar integrante</button>
            )}
          </div>
        </header>

        <div className={styles.tabs} role="tablist">
          <button role="tab" aria-selected={pageTab === 'members'} onClick={() => setPageTab('members')}>Integrantes</button>
          <button role="tab" aria-selected={pageTab === 'settings'} onClick={() => setPageTab('settings')}>Ajustes</button>
        </div>

        {pageTab === 'settings' && (
          <div className={styles.card} style={{padding:18,display:'flex',flexDirection:'column',gap:10,alignItems:'flex-start'}}>
            {canEditColor && (
              <div style={{width:'100%',paddingBottom:14,marginBottom:4,borderBottom:'1px solid var(--hairline)'}}>
                <h3 style={{fontSize:'.9375rem',fontWeight:700,color:'var(--ink)',margin:'0 0 10px'}}>Color del equipo</h3>
                <TeamColorPicker value={team.color} busy={colorBusy} error={colorErr}
                  others={teams.filter(t => t.id !== team.id && !t.archived_at).map(t => ({ id: t.id, name: t.name, color: t.color }))}
                  onPick={k => changeTeamColor(team, k)} />
              </div>
            )}
            {canEditColor && (
              <div style={{width:'100%',paddingBottom:14,marginBottom:4,borderBottom:'1px solid var(--hairline)'}}>
                <LibraryAccessSwitch value={team.library_access === true} busy={libBusy} error={libErr}
                  onToggle={next => changeLibraryAccess(team, next)} />
              </div>
            )}
            <button onClick={() => { setEditingId(team.id); setEditingName(team.name); setPageTab('members') }} className={`${styles.btn} ${styles.btnGhost}`}>
              <Pencil size={13} style={{marginRight:6,verticalAlign:-2}}/>Renombrar equipo
            </button>
            <button onClick={() => archiveTeam(team)} className={`${styles.btn} ${styles.btnGhost}`} style={{color:'var(--no)'}}>
              <Archive size={13} style={{marginRight:6,verticalAlign:-2}}/>Archivar equipo
            </button>
          </div>
        )}

        {pageTab === 'members' && (
        <div className={styles.split}>
          {/* ── riel: lista plana de posiciones ── */}
          <aside className={`${styles.card} ${styles.tree}`}>
            <button className={styles.treeTop} aria-pressed={selectedFilter === 'all'} onClick={() => setSelectedFilter('all')}>
              Todos los integrantes<span className={styles.treeN}>{totalMembers}</span>
            </button>
            <button className={styles.treeTop} aria-pressed={selectedFilter === 'leaders'} onClick={() => setSelectedFilter('leaders')}>
              Líderes<span className={styles.treeN}>{totalLeaders}</span>
            </button>

            <div className={styles.treeRule}/>
            <div className={styles.treeLabel}>Posiciones</div>

            {children.length === 0 && <p style={{fontSize:12,color:'var(--ink-3)',padding:'0 12px 8px'}}>Sin posiciones todavía.</p>}
            {children.map(child => {
              const count = memberPositions.filter(mp => mp.team_position_id === child.id).length
              return (
                <div key={child.id}
                  draggable
                  onDragStart={() => setDraggedPosId(child.id)}
                  onDragOver={e => e.preventDefault()}
                  onDrop={() => { if (draggedPosId) reorderPositions(draggedPosId, child.id); setDraggedPosId(null) }}
                  onDragEnd={() => setDraggedPosId(null)}
                  style={{display:'flex',alignItems:'center',gap:2,opacity:draggedPosId===child.id?0.4:1}}>
                  <span className={styles.treeGrip} title="Arrastrar para reordenar"><GripVertical size={13}/></span>
                  <button className={styles.treePos} style={{flex:1}} aria-pressed={selectedFilter === child.id} onClick={() => setSelectedFilter(child.id)}>
                    {child.name}<span className={styles.treeN}>{count}</span>
                  </button>
                  {!telefonoYa && <button onClick={() => archivePosition(child)} title="Archivar"
                    style={{background:'none',border:'none',cursor:'pointer',color:'var(--ink-3)',padding:4,display:'flex'}}><Archive size={12}/></button>}
                </div>
              )
            })}

            <div className={styles.treeRule}/>
            {alerts}
            <div className={styles.treeFoot}>
              {!showAddPositionForm ? (
                <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setShowAddPositionForm(true)}>
                  <Plus size={13} style={{verticalAlign:-2}}/> Posición
                </button>
              ) : (
                <div style={{display:'flex',flexDirection:'column',gap:6,width:'100%',padding:'0 6px'}}>
                  <input className={styles.input} placeholder="Nombre de la posición" value={newPosName} autoFocus
                    onChange={e => { setNewPosName(e.target.value); if (!codeTouched) setNewPosCode(suggestCode(e.target.value)); setErr(''); setMsg('') }} />
                  {showCodeField && (
                    <input className={styles.input} placeholder="Código" value={newPosCode}
                      onChange={e => { setCodeTouched(true); setNewPosCode(e.target.value) }} />
                  )}
                  <div style={{display:'flex',gap:6}}>
                    <button onClick={async () => { await addPosition(); setShowAddPositionForm(false) }} disabled={saving || !newPosName.trim()}
                      className={`${styles.btn} ${styles.btnPrimary}`} style={{flex:1}}>Añadir</button>
                    <button onClick={() => { setShowAddPositionForm(false); setNewPosName(''); setNewPosCode(''); setCodeTouched(false); setShowCodeField(false); setErr('') }}
                      className={`${styles.btn} ${styles.btnGhost}`}>Cancelar</button>
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* ── tabla ── */}
          <section className={styles.card}>
            {isPositionScope && editingPosId === selectedPosition?.id ? (
              <div style={{display:'flex',gap:8,padding:'14px 16px'}}>
                <input className={styles.input} style={{flex:1}} value={editingPosName} onChange={e => setEditingPosName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && savePositionRename(selectedPosition!.id)} autoFocus />
                <button onClick={() => savePositionRename(selectedPosition!.id)} className={`${styles.btn} ${styles.btnPrimary}`}>Guardar</button>
                <button onClick={() => setEditingPosId(null)} className={`${styles.btn} ${styles.btnGhost}`}>Cancelar</button>
              </div>
            ) : isPositionScope && selectedPosition ? (
              <div style={{display:'flex',alignItems:'center',gap:8,padding:'14px 16px 4px'}}>
                <h3 style={{fontSize:14,fontWeight:700,color:'var(--ink)',margin:0,flex:1}}>{selectedPosition.name}</h3>
                {telefonoYa ? (
                  <div style={{position:'relative'}}>
                    <button className="anc-rowMore" style={{opacity:1}} aria-label={`Más acciones de ${selectedPosition.name}`} aria-haspopup="menu" aria-expanded={showPosMenu}
                      onClick={() => setShowPosMenu(v => !v)}>
                      <MoreHorizontal size={16}/>
                    </button>
                    {showPosMenu && (
                      <MenuFlotante titulo="Acciones de la posición" onCerrar={() => setShowPosMenu(false)}>
                        <button onClick={() => { setEditingPosId(selectedPosition.id); setEditingPosName(selectedPosition.name); setShowPosMenu(false) }}>
                          <Pencil size={13}/> Renombrar
                        </button>
                        <div className="anc-rowMenuSep"/>
                        <button className="anc-rowMenuDanger" onClick={() => { archivePosition(selectedPosition); setShowPosMenu(false) }}>
                          <Archive size={13}/> Archivar posición
                        </button>
                      </MenuFlotante>
                    )}
                  </div>
                ) : (
                  <button onClick={() => { setEditingPosId(selectedPosition.id); setEditingPosName(selectedPosition.name) }} title="Renombrar posición"
                    style={{background:'none',border:'none',cursor:'pointer',color:'var(--ink-3)'}}><Pencil size={14}/></button>
                )}
              </div>
            ) : null}

            {isTableRow && detailRows.length > 0 && (
              <div className={styles.tblHead}>
                <span className={styles.cellAv} aria-hidden/>
                <span className={styles.cellName}>Integrante</span>
                <span className={styles.cellPos}>Posiciones</span>
                <span style={{flex:'0 0 28px'}} aria-hidden/>
              </div>
            )}

            <div className={styles.tblRows}>
              {detailRows.length === 0 ? (
                <p className={styles.empty}>
                  <b>Sin integrantes en esta vista</b>
                  {selectedFilter==='leaders' ? 'Sin líderes asignados a este equipo todavía.' : 'Agrega personas al equipo o cambia el filtro del panel izquierdo.'}
                </p>
              ) : (
                detailRows.map(row => {
                  const badges = badgesFor(row.id)
                  return (
                    <div key={row.id} className={styles.row}>
                      <div className={styles.cellAv}><div className={styles.avatar}>{initials(row.member?.nombre, row.member?.apellido)}</div></div>

                      <div className={styles.cellName}>
                        <button className={styles.name} onClick={() => open(row.member_id)}>
                          {row.member?.nombre} {row.member?.apellido}
                          {row.is_leader && !isPositionScope && <span className={styles.tagLeader} style={{marginLeft:6}}>Líder</span>}
                        </button>
                        <span className={styles.email}>{row.member?.email}</span>
                      </div>

                      {isTableRow && (
                        <div className={styles.cellPos}>
                          <div className={styles.chips}>{badges.map(b => <span className={styles.chip} key={b}>{b}</span>)}</div>
                        </div>
                      )}

                      <button className={styles.rowMore} aria-label={`Acciones para ${row.member?.nombre}`}
                        onClick={() => setOpenRowMenuId(cur => cur === row.id ? null : row.id)}>
                        <MoreHorizontal size={16}/>
                      </button>
                      {openRowMenuId === row.id && (
                        <MenuFlotante titulo="Acciones de la fila" onCerrar={() => setOpenRowMenuId(null)} claseCaja={styles.rowMenu}>
                          {!isPositionScope && (
                            <>
                              <button onClick={() => { toggleLeader(row); setOpenRowMenuId(null) }}>
                                <Crown size={13}/> {row.is_leader ? 'Quitar liderazgo' : 'Hacer líder'}
                              </button>
                              <div className={styles.rowMenuSep}/>
                            </>
                          )}
                          <button className={styles.rowMenuDanger} onClick={() => { removeRow(row); setOpenRowMenuId(null) }}>
                            <X size={13}/> {selectedFilter==='leaders' ? 'Quitar de líderes' : isPositionScope ? 'Quitar esta posición' : 'Sacar del equipo'}
                          </button>
                        </MenuFlotante>
                      )}
                    </div>
                  )
                })
              )}
            </div>

            {telefonoYa && selectedFilter !== 'leaders' && (
              <div className={styles.treeFoot}>
                <button className={`${styles.btn} ${styles.btnGhost}`} aria-expanded={showAddPerson} onClick={toggleAddPerson}>
                  <Plus size={13} style={{verticalAlign:-2}}/> Agregar integrante
                </button>
              </div>
            )}

            {!telefonoYa && selectedFilter !== 'leaders' && showAddPerson && (
              <div style={{padding:'0 12px 12px'}}>
                {isPositionScope && availableToAdd.length === 0 && (
                  <p style={{fontSize:11,color:'var(--ink-3)',marginBottom:8}}>
                    No hay nadie disponible — solo se puede asignar a esta posición a quien ya sea integrante de "{team.name}".
                  </p>
                )}
                {(() => {
                  // Lista completa (con scroll), sin límite; el buscador mira nombre y
                  // correo sin distinguir tildes ni mayúsculas.
                  const q = normalizeText(personQuery)
                  const matches = q ? sortedToAdd.filter(m =>
                    normalizeText(`${m.nombre} ${m.apellido}`).includes(q) || normalizeText(m.email).includes(q)
                  ) : sortedToAdd
                  return (
                    <div style={{position:'relative'}}>
                      <input className={styles.input} style={{width:'100%'}} placeholder="Buscar o crear persona..."
                        value={personQuery}
                        onChange={e => { setPersonQuery(e.target.value); setShowPersonDropdown(true) }}
                        onFocus={() => setShowPersonDropdown(true)}
                        onBlur={() => setTimeout(() => setShowPersonDropdown(false), 150)} />
                      {showPersonDropdown && (
                        <div onMouseDown={e => e.preventDefault()}
                          style={{position:'absolute',top:'100%',left:0,right:0,marginTop:4,background:'var(--surface-solid)',borderRadius:10,zIndex:20,maxHeight:240,overflowY:'auto',boxShadow:'var(--e2)'}}>
                          {matches.map(m => (
                            <button key={m.id} onMouseDown={() => addPersonAndAssign(m.id)} disabled={addingMember}
                              style={{width:'100%',textAlign:'left',padding:'8px 12px',background:'none',border:'none',cursor:addingMember?'progress':'pointer',display:'block',opacity:addingMember?0.6:1}}>
                              <p style={{fontSize:13,fontWeight:500,color:'var(--ink)'}}>
                                {m.nombre} {m.apellido}
                                {!inSomeTeam.has(m.id) && <span style={{marginLeft:7,fontSize:10,fontWeight:700,padding:'1px 6px',borderRadius:6,color:'var(--anc-pe)',background:'var(--anc-pe-bg)'}}>Sin equipo</span>}
                              </p>
                              <p style={{fontSize:11,color:'var(--ink-3)'}}>{m.email}</p>
                            </button>
                          ))}
                          {matches.length === 0 && !q && (
                            <p style={{fontSize:12,color:'var(--ink-3)',padding:'8px 12px'}}>Sin nadie disponible — escribe un nombre para crear una persona nueva.</p>
                          )}
                          {q && (
                            <button onMouseDown={() => openCreatePerson(personQuery)}
                              style={{width:'100%',textAlign:'left',padding:'9px 12px',background:'var(--surface-2)',border:'none',cursor:'pointer',fontWeight:600,fontSize:13,color:'var(--ink)'}}>
                              + Crear persona: &quot;{personQuery}&quot;
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })()}
              </div>
            )}

          </section>
        </div>
        )}
        </>
        )}

        {/* Teléfono: hoja «Agregar integrante». Fuera de la tarjeta del equipo (si no, su contenedor la encierra y la barra inferior queda encima). */}
        {telefonoYa && (
          <Presente abierta={showAddPerson && (selectedFilter !== 'leaders' || telefonoYa)}>{() => (
            <HojaAgregarIntegrante
              destino={isPositionScope ? (selectedPosition?.name ?? team.name) : team.name}
              esPosicion={isPositionScope}
              personas={[...allMembers].filter(m => !isPositionScope || parentMemberIds.has(m.id))
                .sort((a, b) => `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`, 'es'))
                .map(m => ({ id: m.id, nombre: `${m.nombre} ${m.apellido}`.trim(), email: m.email, yaEsta: assignedIds.has(m.id) }))}
              onAgregar={agregarVarias}
              onCrear={texto => openCreatePerson(texto)}
              onCerrar={() => setShowAddPerson(false)} />
          )}</Presente>
        )}

        {/* Modal "Nueva persona" — se abre desde el buscador de "agregar integrante" */}
        {creatingPerson && (
          <div style={{position:'fixed',inset:0,zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
            <div onClick={() => setCreatingPerson(false)} style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.5)'}}/>
            <div style={{position:'relative',width:'100%',maxWidth:420,background:'var(--surface-solid)',boxShadow:'var(--e3)',borderRadius:14,padding:20,maxHeight:'86vh',overflowY:'auto',...rootStyle}}>
              <h3 style={{fontSize:16,fontWeight:700,color:'var(--ink)',marginBottom:14}}>Nueva persona</h3>
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                <div style={{display:'flex',gap:8}}>
                  <input className={styles.input} style={{flex:1}} placeholder="Nombre *" value={newPerson.nombre}
                    onChange={e => setNewPerson({...newPerson, nombre: e.target.value})} autoFocus />
                  <input className={styles.input} style={{flex:1}} placeholder="Apellido" value={newPerson.apellido}
                    onChange={e => setNewPerson({...newPerson, apellido: e.target.value})} />
                </div>
                <input className={styles.input} placeholder="Correo *" type="email" value={newPerson.email}
                  onChange={e => setNewPerson({...newPerson, email: e.target.value})} />
                <input className={styles.input} placeholder="Teléfono" value={newPerson.telefono}
                  onChange={e => setNewPerson({...newPerson, telefono: e.target.value})} />
                <div>
                  <label style={{fontSize:11,color:'var(--ink-3)',display:'block',marginBottom:3}}>Fecha de nacimiento</label>
                  <input className={styles.input} style={{width:'100%'}} type="date" value={newPerson.fecha_nacimiento}
                    onChange={e => setNewPerson({...newPerson, fecha_nacimiento: e.target.value})} />
                </div>
                <input className={styles.input} placeholder="Dirección" value={newPerson.direccion}
                  onChange={e => setNewPerson({...newPerson, direccion: e.target.value})} />
                <div style={{display:'flex',gap:8}}>
                  <select className={styles.input} style={{flex:1}} value={newPerson.genero} onChange={e => setNewPerson({...newPerson, genero: e.target.value})}>
                    <option value="">Género</option>
                    <option value="femenino">Femenino</option>
                    <option value="masculino">Masculino</option>
                    <option value="otro">Otro</option>
                  </select>
                  <select className={styles.input} style={{flex:1}} value={newPerson.estado_civil} onChange={e => setNewPerson({...newPerson, estado_civil: e.target.value})}>
                    <option value="">Estado civil</option>
                    <option value="soltero">Soltero/a</option>
                    <option value="casado">Casado/a</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
                {newPerson.estado_civil === 'casado' && (
                  <div>
                    <label style={{fontSize:11,color:'var(--ink-3)',display:'block',marginBottom:3}}>Fecha de aniversario</label>
                    <input className={styles.input} style={{width:'100%'}} type="date" value={newPerson.fecha_aniversario}
                      onChange={e => setNewPerson({...newPerson, fecha_aniversario: e.target.value})} />
                  </div>
                )}
              </div>
              {err && <p style={{color:'var(--no)',fontSize:12,marginTop:10}}>{err}</p>}
              <div style={{display:'flex',gap:8,marginTop:16}}>
                <button onClick={submitNewPerson} disabled={saving} className={`${styles.btn} ${styles.btnPrimary}`}>{saving ? 'Creando...' : 'Crear y agregar'}</button>
                <button onClick={() => { setCreatingPerson(false); setErr('') }} className={`${styles.btn} ${styles.btnGhost}`}>Cancelar</button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── VISTA LISTA ──
  // Teléfono: la lista nueva de tarjetas (components/equipos/EquiposTelefono.tsx). El código de abajo es el del teléfono de antes y queda sin usarse en esa pantalla (se limpia después, ver docs/PENDIENTES-code.md); el escritorio sigue por aquí.
  if (telefonoYa) {
    return (
      <div style={rootStyle}>
        <EquiposTelefono
          equipos={teams}
          conteo={id => ({ integrantes: teamMembers.filter(tm => tm.team_id === id).length, posiciones: positions.filter(p => p.team_id === id).length, lideres: teamMembers.filter(tm => tm.team_id === id && tm.is_leader).length })}
          colorPorDefecto={nextFreeColor(teams.filter(t => !t.archived_at).map(t => t.color))}
          aviso={{ msg, err }}
          onAbrir={openTeam}
          onMover={moverEquipoTelefono}
          onArchivar={id => { const t = teams.find(x => x.id === id); if (t) void archiveTeam(t) }}
          onCrear={async (nombre, color) => { const fallo = await addTeam([], nombre, color); if (fallo) setErr(''); return fallo }}      // el error se muestra en la hoja, no también arriba
          pedirNuevo={pedirNuevo}
          onPedidoAtendido={() => setPedirNuevo(false)} />
      </div>
    )
  }
  return (
    <div style={{maxWidth:760,...rootStyle}}>
      <div className={styles.card}>
        <div style={{padding:'16px 18px 14px'}}>
          <h2 style={estiloTituloEquipos}>Equipos</h2>
          <p style={estiloSubEquipos}>Estructura organizacional. Elige un equipo para ver sus posiciones e integrantes.</p>
        </div>

        {teams.length === 0 ? (
          <div style={{padding:32,textAlign:'center',color:'var(--ink-3)',fontSize:13}}>Sin equipos todavía — agrega el primero abajo.</div>
        ) : (
          <div className={styles.tblRows} style={{borderTop:'1px solid var(--hairline)',paddingTop:6}}>
            {!telefonoYa && (
              <div className={styles.tblHead} style={{gridTemplateColumns:'2fr 1fr 1fr 1fr auto',display:'grid'}}>
                <span>Nombre</span><span>Posiciones</span><span>Líderes</span><span>Integrantes</span><span/>
              </div>
            )}
            {teams.map((team, i) => {
              const subCount = positions.filter(p => p.team_id === team.id).length
              const leaderCount = teamMembers.filter(tm => tm.team_id === team.id && tm.is_leader).length
              const memberCount = teamMembers.filter(tm => tm.team_id === team.id).length
              const isEditing = editingId === team.id
              return (
                <div key={team.id} className={styles.row} style={{display:'grid',gridTemplateColumns:telefonoYa ? 'minmax(0,1fr) auto' : '2fr 1fr 1fr 1fr auto'}}>
                  {isEditing ? (
                    <div style={{gridColumn:telefonoYa ? '1 / -1' : '1 / span 4',display:'flex',gap:8}}>
                      <input className={styles.input} style={{flex:1}} value={editingName} onChange={e => setEditingName(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && saveTeamRename(team.id)} autoFocus />
                      <button onClick={() => saveTeamRename(team.id)} className={`${styles.btn} ${styles.btnPrimary}`}>Guardar</button>
                      <button onClick={() => setEditingId(null)} className={`${styles.btn} ${styles.btnGhost}`}>Cancelar</button>
                    </div>
                  ) : (
                    telefonoYa ? (
                      <span style={{display:'flex',alignItems:'center',gap:9,minWidth:0}}>
                        <TeamMono name={team.name} color={team.color} />
                        <span style={{display:'flex',flexDirection:'column',alignItems:'flex-start',minWidth:0,flex:1}}>
                          <button onClick={() => openTeam(team.id)} style={{background:'none',border:'none',textAlign:'left',cursor:'pointer',fontFamily:'inherit',fontSize:letraTel(13),fontWeight:600,color:tonoNombreTel,padding:0,maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                            {team.name}
                          </button>
                          <span style={{fontSize:letraTel(11.5),color:tonoTel,maxWidth:'100%',overflowWrap:'anywhere'}}>
                            {contar(subCount, 'posición', 'posiciones')} · {contar(leaderCount, 'líder', 'líderes')} · {contar(memberCount, 'integrante', 'integrantes')}
                          </span>
                        </span>
                      </span>
                    ) : (
                    <>
                      <span style={{display:'flex',alignItems:'center',gap:9,minWidth:0}}>
                        <TeamMono name={team.name} color={team.color} />
                        <button onClick={() => openTeam(team.id)} style={{background:'none',border:'none',textAlign:'left',cursor:'pointer',fontFamily:'inherit',fontSize:letraTel(12.5),fontWeight:600,color:tonoNombreTel,padding:0}}>
                          {team.name}
                        </button>
                      </span>
                      <span style={{fontSize:letraTel(12),color:tonoTel}}>{subCount}</span>
                      <span style={{fontSize:letraTel(12),color:tonoTel}}>{leaderCount}</span>
                      <span style={{fontSize:letraTel(12),color:tonoTel}}>{memberCount}</span>
                    </>
                    )
                  )}
                  {!isEditing && (
                    <div style={{display:'flex',gap:2,alignItems:'center'}}>
                      <button onClick={() => moveTeam(team, 'up')} disabled={i===0} style={{background:'none',border:'none',cursor:i===0?'default':'pointer',color:'var(--ink-3)',opacity:i===0?0.3:1,padding:padAccion}} title="Subir"><ChevronUp size={13}/></button>
                      <button onClick={() => moveTeam(team, 'down')} disabled={i===teams.length-1} style={{background:'none',border:'none',cursor:i===teams.length-1?'default':'pointer',color:'var(--ink-3)',opacity:i===teams.length-1?0.3:1,padding:padAccion}} title="Bajar"><ChevronDown size={13}/></button>
                      <button onClick={() => { setEditingId(team.id); setEditingName(team.name) }} style={{background:'none',border:'none',cursor:'pointer',color:'var(--ink-3)',padding:padAccion}} title="Renombrar"><Pencil size={13}/></button>
                      <button onClick={() => archiveTeam(team)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--ink-3)',padding:padAccion}} title="Archivar"><Archive size={13}/></button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div style={{padding:'14px 18px',borderTop:'1px solid var(--hairline)'}}>
          {alerts}
          <p style={{fontSize:letraTel(10.5),fontWeight:700,color:tonoTel,marginBottom:6,textTransform:'uppercase',letterSpacing:0.5}}>Agregar equipo</p>
          <div style={{display:'flex',gap:8,marginBottom:newName.trim()?10:0}}>
            <input ref={newTeamInputRef} className={styles.input} style={{flex:1}} placeholder="Nombre del equipo" value={newName}
              onChange={e => { setNewName(e.target.value); setErr(''); setMsg('') }}
              onKeyDown={e => e.key === 'Enter' && addTeam(newLeaderIds)} />
            <button onClick={() => addTeam(newLeaderIds)} disabled={saving || !newName.trim()} className={`${styles.btn} ${styles.btnPrimary}`}>
              <Plus size={13} style={{marginRight:4,verticalAlign:-2}}/> {saving ? '...' : 'Agregar'}
            </button>
          </div>
          {newName.trim() && (
            <div>
              <p style={{fontSize:10,fontWeight:600,color:'var(--ink-3)',marginBottom:5,textTransform:'uppercase',letterSpacing:0.5}}>Líderes (opcional)</p>
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {allMembers.length === 0 && <span style={{fontSize:11,color:'var(--ink-3)'}}>Sin personas todavía.</span>}
                {allMembers.map(m => {
                  const active = newLeaderIds.includes(m.id)
                  return (
                    <button key={m.id} type="button"
                      onClick={() => setNewLeaderIds(cur => active ? cur.filter(id => id !== m.id) : [...cur, m.id])}
                      style={{fontSize:11,fontWeight:500,padding:'4px 10px',borderRadius:14,border:'none',
                        background:active?'var(--pine)':'var(--surface-2)',color:active?'var(--on-primary)':'var(--ink)',cursor:'pointer',fontFamily:'inherit'}}>
                      {m.nombre}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
