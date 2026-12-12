// El líder escribe SOLO en SU equipo (etapa 2): las seis rutas de /api/lider/* (asignar, cupos, horario, notas, equipo, herramientas), con requireLiderDeLaSesion y las funciones de rol REALES sobre una base simulada con la semántica real.
// Por cada ruta: líder de su equipo sí; de otro equipo, persona sin rol y sin sesión no; administrador sí; un recurso que no existe, de otra organización o de otro equipo responden EXACTAMENTE lo mismo (403 genérico); no-store siempre;
// campos de más (is_leader, rol, team_id…) se rechazan; listas blancas de lo que se escribe PROPIAS de esta prueba; nadie se otorga un rol. Las MUTACIONES se corren a mano (ver el reporte): si se rompe la comprobación, esta prueba falla.
// Correr: `npm run test:auth`.
const { assert, db, estado, prueba, terminar, correr, stubs, resolver, RAIZ, fijarReloj, soltarReloj } = require('../portal/_banco')
const path = require('path')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
const logs = []; const infoOriginal = console.info; console.info = (...a) => logs.push(a.join(' '))
let sesion = { email: null }
const lc = s => String(s || '').toLowerCase()
const emailDe = id => lc((db.members.find(m => m.id === id) || {}).email)
const RPC = {
  is_org_admin: a => db.organization_members.some(o => emailDe(o.person_id) === lc(a.p_email) && o.organization_id === a.p_organization_id && ['owner', 'admin'].includes(o.role)),
  is_any_team_leader: a => db.team_members.some(t => emailDe(t.member_id) === lc(a.p_email) && t.organization_id === a.p_organization_id && t.is_leader === true),
}
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => ({ data: { user: sesion.email ? { email: sesion.email } : null } }) }, rpc: async (fn, a) => { assert.ok(RPC[fn], `función desconocida ${fn}`); return { data: RPC[fn](a) } } }) }
const real = n => require(resolver(path.join(RAIZ, n)))
const R = { asignar: real('app/api/lider/asignar/route'), cupos: real('app/api/lider/cupos/route'), horario: real('app/api/lider/horario/route'), notas: real('app/api/lider/notas/route'), equipo: real('app/api/lider/equipo/route'), herramientas: real('app/api/lider/herramientas/route'), posiciones: real('app/api/lider/posiciones/route'), 'equipo-ajustes': real('app/api/lider/equipo-ajustes/route') }
const fuente = n => require('fs').readFileSync(path.join(RAIZ, n), 'utf8')

const ORG = 'org-1', ORG2 = 'org-2'
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const TA = U(10), TB = U(11), TX = U(12)
const PA1 = U(20), PA2 = U(21), PB1 = U(22), PARCH = U(23), PX = U(24)
const S1 = U(30), SPASADO = U(31), SX = U(32), NOEXISTE = U(99)
const T_SCHED_A = U(40), T_NOTES_A = U(41), T_SCHED_B = U(42), T_CHECK_A = U(43)
const M = { ana: U(1), beto: U(2), cami: U(3), pablo: U(4), rita: U(5), zoe: U(6), dani: U(7), fer: U(8), luz: U(9) }
const mundo = () => {
  estado.escrituras.length = 0; estado.fallan.clear(); estado.sinColumna = null; logs.length = 0; db.n = 0
  const m = (id, nombre, email, org = ORG) => ({ id, nombre, apellido: 'Prueba', email, telefono: '+56 9 CANARIO', fecha_nacimiento: '1999-12-31', organization_id: org })
  db.members = [m(M.ana, 'Ana', 'ana@ejemplo.test'), m(M.beto, 'Beto', 'beto@ejemplo.test'), m(M.cami, 'Cami', 'cami@ejemplo.test'), m(M.pablo, 'Pablo', 'pablo@ejemplo.test'), m(M.rita, 'Rita', 'rita@ejemplo.test'), m(M.zoe, 'Zoe', 'zoe@ejemplo.test'), m(M.dani, 'Dani', 'dani@ejemplo.test'), m(M.fer, 'Fer', 'fer@ejemplo.test', ORG2), m(M.luz, 'Luz', 'luz@ejemplo.test')]
  db.teams = [{ id: TA, name: 'Alabanza', organization_id: ORG, archived_at: null }, { id: TB, name: 'Producción', organization_id: ORG, archived_at: null }, { id: TX, name: 'De otra org', organization_id: ORG2, archived_at: null }]
  db.team_positions = [{ id: PA1, name: 'Voz', team_id: TA, organization_id: ORG, archived_at: null, sort_order: 1 }, { id: PA2, name: 'Bajo', team_id: TA, organization_id: ORG, archived_at: null, sort_order: 2 }, { id: PB1, name: 'Sonido', team_id: TB, organization_id: ORG, archived_at: null, sort_order: 1 },
    { id: PARCH, name: 'Archivada', team_id: TA, organization_id: ORG, archived_at: '2026-01-01', sort_order: 3 }, { id: PX, name: 'Otra org', team_id: TX, organization_id: ORG2, archived_at: null, sort_order: 1 }]
  db.team_members = [{ id: U(50), member_id: M.ana, team_id: TA, organization_id: ORG, is_leader: true }, { id: U(51), member_id: M.beto, team_id: TB, organization_id: ORG, is_leader: true }, { id: U(52), member_id: M.cami, team_id: TA, organization_id: ORG, is_leader: false },
    { id: U(53), member_id: M.pablo, team_id: TA, organization_id: ORG, is_leader: false }, { id: U(54), member_id: M.rita, team_id: TB, organization_id: ORG, is_leader: false }, { id: U(55), member_id: M.dani, team_id: TA, organization_id: ORG, is_leader: false }, { id: U(56), member_id: M.luz, team_id: TA, organization_id: ORG, is_leader: true }]
  db.team_member_positions = [{ team_member_id: U(52), team_position_id: PA1 }]
  db.organization_members = [{ person_id: M.dani, organization_id: ORG, role: 'admin' }]
  db.team_admins = []
  const svc = (id, fecha, org = ORG) => ({ id, fecha, titulo: 'Servicio', organization_id: org })
  db.services = [svc(S1, '2099-01-04'), svc(SPASADO, '2020-01-05'), svc(SX, '2099-01-04', ORG2)]
  db.service_position_slots = [{ id: 'sl1', service_id: S1, team_position_id: PA1, slots_needed: 2 }, { id: 'sl2', service_id: S1, team_position_id: PA2, slots_needed: 1 }]
  db.banda_assignments = [{ id: 'b1', service_id: S1, team_position_id: PA1, member_id: M.pablo, slot_index: 2 }]
  db.team_tools = [{ id: T_CHECK_A, team_id: TA, tool_type: 'checklist', sort_order: 1 }, { id: T_SCHED_A, team_id: TA, tool_type: 'schedule', sort_order: 2 }, { id: T_NOTES_A, team_id: TA, tool_type: 'notes', sort_order: 3 }, { id: T_SCHED_B, team_id: TB, tool_type: 'schedule', sort_order: 1 }]
  db.service_schedule_items = [{ id: U(60), service_id: S1, team_id: TA, team_tool_id: T_SCHED_A, hora: '09:00', texto: 'Llegada', sort_order: 0 }, { id: U(61), service_id: S1, team_id: TB, team_tool_id: T_SCHED_B, hora: '09:30', texto: 'Prueba', sort_order: 0 }]
  db.service_notes = [{ id: U(70), service_id: S1, team_id: TA, team_tool_id: T_NOTES_A, texto: 'Nota vieja' }]
  db.invitations = []
}
const llamar = async (ruta, metodo, email, cuerpo, url = 'http://x/') => { sesion = { email }; const u = new URL(url); const req = { nextUrl: u, url, json: async () => { if (cuerpo === 'MAL') throw new Error('json'); return cuerpo } }; return R[ruta][metodo](req) }
const post = (ruta, email, cuerpo) => llamar(ruta, 'POST', email, cuerpo)
const GENERICO = { error: 'No autorizado' }
const sinCache = r => assert.equal((r.headers || {})['Cache-Control'], 'no-store')
const escrituras = () => estado.escrituras.slice()
const NO_ESCRIBIO = () => assert.equal(estado.escrituras.length, 0, 'no debió escribir: ' + JSON.stringify(estado.escrituras))
const llaves = o => Object.keys(o).sort()
// Listas blancas PROPIAS: qué columnas se pueden escribir en cada tabla (si una ruta escribe una columna nueva, esta prueba falla).
const ESCRIBIBLE = { banda_assignments: ['member_id', 'service_id', 'slot_index', 'team_position_id'], service_position_slots: ['service_id', 'slots_needed', 'team_position_id'], service_schedule_items: ['hora', 'service_id', 'sort_order', 'team_id', 'team_tool_id', 'texto'],
  service_notes: ['service_id', 'team_id', 'team_tool_id', 'texto', 'updated_at'], team_members: ['is_leader', 'member_id', 'organization_id', 'team_id'], team_member_positions: ['team_member_id', 'team_position_id'], team_tools: ['hidden_at', 'sort_order', 'team_id', 'tool_type'], team_positions: ['archived_at', 'code', 'default_slots', 'name', 'organization_id', 'sort_order', 'team_id'], members: ['apellido', 'created_by_member_id', 'email', 'nombre', 'organization_id', 'telefono'], teams: ['color', 'name'] }
const TABLAS_NUNCA = ['organization_members', 'team_admins', 'services', 'invitations', 'service_blocks', 'tool_templates']
const revisarEscrituras = () => { for (const w of estado.escrituras) { assert.ok(ESCRIBIBLE[w.tabla], `escribió en una tabla no permitida: ${w.tabla}`); assert.ok(!TABLAS_NUNCA.includes(w.tabla)); for (const v of [].concat(w.valor || [])) for (const k of Object.keys(v)) assert.ok(ESCRIBIBLE[w.tabla].includes(k), `columna no permitida ${w.tabla}.${k}`) } }

correr(async () => {
  fijarReloj('2026-11-02T16:00:00Z')
  try {
    console.log('asignar')
    mundo()
    const base = { servicio: S1, posicion: PA1, slot: 1, persona: M.cami }
    await prueba('el líder de Alabanza asigna a una persona de SU equipo en una posición de su equipo: escribe SOLO banda_assignments con las 4 columnas', async () => {
      const r = await post('asignar', 'ana@ejemplo.test', base); assert.equal(r.status, 200); sinCache(r)
      assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['banda_assignments', 'upsert']]); assert.deepEqual(llaves(escrituras()[0].valor), ESCRIBIBLE.banda_assignments); assert.equal(escrituras()[0].valor.member_id, M.cami); revisarEscrituras()
      assert.ok(logs.some(l => l.includes('[lider-cambio]') && l.includes('"accion":"asignar"') && l.includes(M.ana)) && !logs.some(l => l.includes('@')), 'deja una línea con quién y qué, sin correos')
    })
    mundo()
    await prueba('quitar (persona null) en su equipo funciona; en el cupo 2 (hay 2 cupos) funciona', async () => { assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, persona: null })).status, 200); assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, slot: 2, persona: M.cami })).status, 200) })
    mundo()
    const ajena = await post('asignar', 'ana@ejemplo.test', { ...base, posicion: PB1, persona: null })
    await prueba('en una posición de OTRO equipo no puede ni asignar ni quitar: 403 genérico y no se escribe nada en banda_assignments', async () => {
      assert.equal(ajena.status, 403); assert.deepEqual(ajena.body, GENERICO); sinCache(ajena)
      assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, posicion: PB1, persona: M.rita })).status, 403)
      assert.equal((await post('asignar', 'beto@ejemplo.test', base)).status, 403, 'el líder de Producción tampoco escribe en Alabanza'); NO_ESCRIBIO()
    })
    await prueba('una posición que no existe, de otra organización, un servicio inexistente, de otra organización o un id mal escrito responden EXACTAMENTE lo mismo que «equipo ajeno»', async () => {
      for (const c of [{ posicion: NOEXISTE }, { posicion: PX }, { servicio: NOEXISTE }, { servicio: SX }]) { const r = await post('asignar', 'ana@ejemplo.test', { ...base, ...c }); assert.equal(r.status, 403, JSON.stringify(c)); assert.deepEqual(r.body, ajena.body); assert.deepEqual(r.headers, ajena.headers) }
      NO_ESCRIBIO()
    })
    await prueba('persona sin rol: 403; sin sesión: 401; el administrador asigna en CUALQUIER equipo de su organización', async () => {
      assert.equal((await post('asignar', 'cami@ejemplo.test', base)).status, 403); assert.equal((await post('asignar', null, base)).status, 401); NO_ESCRIBIO()
      assert.equal((await post('asignar', 'dani@ejemplo.test', base)).status, 200); assert.equal((await post('asignar', 'dani@ejemplo.test', { ...base, posicion: PB1, persona: M.rita })).status, 200)
    })
    mundo()
    await prueba('validaciones: persona de otro equipo o inexistente (409), servicio cerrado (409), posición archivada (409), cupo que no existe (400), cuerpo con campos de más (400): nada se escribe', async () => {
      assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, persona: M.rita })).status, 409); assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, persona: NOEXISTE })).status, 409)
      assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, servicio: SPASADO })).status, 409)
      assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, posicion: PARCH })).status, 409)
      assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, slot: 3 })).status, 400); assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, slot: 0 })).status, 400)
      for (const extra of [{ is_leader: true }, { rol: 'admin' }, { team_id: TB }, { organization_id: ORG2 }, { posicion_texto: 'Voz' }]) assert.equal((await post('asignar', 'ana@ejemplo.test', { ...base, ...extra })).status, 400, JSON.stringify(extra))
      assert.equal((await post('asignar', 'ana@ejemplo.test', 'MAL')).status, 400); assert.equal((await post('asignar', 'ana@ejemplo.test', [])).status, 400); NO_ESCRIBIO()
    })

    console.log('cupos')
    mundo()
    const cp = { servicio: S1, posicion: PA1, cupos: 3 }
    await prueba('el líder cambia los cupos de una posición de su equipo (solo service_position_slots); no baja de los ya asignados; en otro equipo 403; fuera de 1–20, 400; servicio cerrado 409', async () => {
      assert.equal((await post('cupos', 'ana@ejemplo.test', cp)).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['service_position_slots', 'upsert']]); assert.deepEqual(llaves(escrituras()[0].valor), ESCRIBIBLE.service_position_slots); revisarEscrituras()
      assert.equal((await post('cupos', 'ana@ejemplo.test', { ...cp, cupos: 1 })).status, 409, 'Pablo está en el cupo 2')
      estado.escrituras.length = 0
      assert.equal((await post('cupos', 'ana@ejemplo.test', { ...cp, posicion: PB1 })).status, 403); assert.equal((await post('cupos', 'beto@ejemplo.test', cp)).status, 403); assert.equal((await post('cupos', 'cami@ejemplo.test', cp)).status, 403); assert.equal((await post('cupos', null, cp)).status, 401)
      assert.equal((await post('cupos', 'ana@ejemplo.test', { ...cp, cupos: 0 })).status, 400); assert.equal((await post('cupos', 'ana@ejemplo.test', { ...cp, cupos: 21 })).status, 400); assert.equal((await post('cupos', 'ana@ejemplo.test', { ...cp, servicio: SPASADO })).status, 409)
      assert.equal((await post('cupos', 'ana@ejemplo.test', { ...cp, is_leader: true })).status, 400); NO_ESCRIBIO()
      assert.equal((await post('cupos', 'dani@ejemplo.test', { ...cp, posicion: PB1 })).status, 200)
    })

    console.log('horario')
    mundo()
    const hz = { servicio: S1, herramienta: T_SCHED_A }
    await prueba('el líder crea, edita y elimina filas del horario de SU equipo (solo service_schedule_items); GET lee las suyas', async () => {
      const c = await post('horario', 'ana@ejemplo.test', { ...hz, accion: 'crear', hora: '10:00', texto: 'Ensayo general' }); assert.equal(c.status, 200); assert.deepEqual(llaves(escrituras()[0].valor), ESCRIBIBLE.service_schedule_items); assert.equal(escrituras()[0].valor.team_id, TA, 'el equipo sale de la herramienta'); revisarEscrituras()
      assert.equal((await post('horario', 'ana@ejemplo.test', { ...hz, accion: 'editar', fila: U(60), texto: 'Llegada del equipo' })).status, 200)
      assert.equal((await post('horario', 'ana@ejemplo.test', { ...hz, accion: 'eliminar', fila: U(60) })).status, 200); revisarEscrituras()
      const g = await llamar('horario', 'GET', 'ana@ejemplo.test', null, `http://x/?servicio=${S1}&herramienta=${T_SCHED_A}`); assert.equal(g.status, 200); sinCache(g); assert.deepEqual(llaves(g.body), ['cerrado', 'filas']); for (const f of g.body.filas) assert.deepEqual(llaves(f), ['hora', 'id', 'orden', 'texto'])
    })
    mundo()
    await prueba('el horario de OTRO equipo, una herramienta de otro tipo, una fila de otra herramienta o de otro servicio: 403 genérico idéntico; nada se escribe', async () => {
      const ref = await post('horario', 'ana@ejemplo.test', { servicio: S1, herramienta: T_SCHED_B, accion: 'crear', texto: 'x' }); assert.equal(ref.status, 403); assert.deepEqual(ref.body, GENERICO); sinCache(ref)
      for (const c of [{ herramienta: NOEXISTE, accion: 'crear', texto: 'x' }, { herramienta: T_NOTES_A, accion: 'crear', texto: 'x' }, { ...hz, accion: 'editar', fila: U(61), texto: 'x' }, { ...hz, accion: 'eliminar', fila: NOEXISTE }, { ...hz, servicio: SX, accion: 'crear', texto: 'x' }]) { const r = await post('horario', 'ana@ejemplo.test', { servicio: S1, ...c }); assert.equal(r.status, 403, JSON.stringify(c)); assert.deepEqual(r.body, ref.body) }
      assert.equal((await post('horario', 'beto@ejemplo.test', { ...hz, accion: 'crear', texto: 'x' })).status, 403); assert.equal((await post('horario', 'cami@ejemplo.test', { ...hz, accion: 'crear', texto: 'x' })).status, 403)
      const g = await llamar('horario', 'GET', 'ana@ejemplo.test', null, `http://x/?servicio=${S1}&herramienta=${T_SCHED_B}`); assert.equal(g.status, 403); assert.deepEqual(g.body, GENERICO); sinCache(g); NO_ESCRIBIO()
      assert.equal((await post('horario', 'ana@ejemplo.test', { ...hz, servicio: SPASADO, accion: 'crear', texto: 'x' })).status, 409)
      assert.equal((await post('horario', 'ana@ejemplo.test', { ...hz, accion: 'crear', texto: '' })).status, 400); assert.equal((await post('horario', 'ana@ejemplo.test', { ...hz, accion: 'crear', texto: 'x', hora: 'x'.repeat(30) })).status, 400)
      assert.equal((await post('horario', 'ana@ejemplo.test', { ...hz, accion: 'crear', texto: 'x', team_id: TB })).status, 400); NO_ESCRIBIO()
      assert.equal((await post('horario', 'dani@ejemplo.test', { servicio: S1, herramienta: T_SCHED_B, accion: 'crear', texto: 'admin' })).status, 200)
    })

    console.log('notas')
    mundo()
    const nt = { servicio: S1, herramienta: T_NOTES_A }
    await prueba('el líder guarda las notas de su equipo (actualiza la existente; si no hay, crea): solo service_notes; el texto es lo único libre', async () => {
      assert.equal((await post('notas', 'ana@ejemplo.test', { ...nt, texto: 'Traer cables' })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['service_notes', 'update']]); revisarEscrituras()
      db.service_notes.length = 0; estado.escrituras.length = 0
      assert.equal((await post('notas', 'ana@ejemplo.test', { ...nt, texto: 'Primera nota' })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['service_notes', 'insert']]); assert.equal(escrituras()[0].valor.team_id, TA); revisarEscrituras()
      const g = await llamar('notas', 'GET', 'ana@ejemplo.test', null, `http://x/?servicio=${S1}&herramienta=${T_NOTES_A}`); assert.deepEqual(g.body, { cerrado: false, texto: 'Primera nota' }); sinCache(g)
    })
    mundo()
    await prueba('notas de otro equipo, herramienta de otro tipo, sin rol, sin sesión, cerrado, demasiado largo o con campos de más: rechazado y sin escribir', async () => {
      const ref = await post('notas', 'beto@ejemplo.test', { ...nt, texto: 'x' }); assert.equal(ref.status, 403); assert.deepEqual(ref.body, GENERICO)
      assert.equal((await post('notas', 'ana@ejemplo.test', { servicio: S1, herramienta: T_SCHED_A, texto: 'x' })).status, 403); assert.equal((await post('notas', 'cami@ejemplo.test', { ...nt, texto: 'x' })).status, 403); assert.equal((await post('notas', null, { ...nt, texto: 'x' })).status, 401)
      assert.equal((await post('notas', 'ana@ejemplo.test', { ...nt, servicio: SPASADO, texto: 'x' })).status, 409); assert.equal((await post('notas', 'ana@ejemplo.test', { ...nt, texto: 'x'.repeat(5001) })).status, 400); assert.equal((await post('notas', 'ana@ejemplo.test', { ...nt, texto: 'x', team_id: TB })).status, 400); NO_ESCRIBIO()
      assert.equal((await post('notas', 'dani@ejemplo.test', { ...nt, texto: 'admin' })).status, 200)
    })

    console.log('equipo (composición)')
    mundo()
    await prueba('el líder agrega a una persona EXISTENTE a su equipo: team_members con is_leader SIEMPRE false; el equipo del pedido se valida contra los que lidera', async () => {
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, persona: M.zoe })).status, 200); assert.deepEqual(llaves(escrituras()[0].valor), ESCRIBIBLE.team_members); assert.equal(escrituras()[0].valor.is_leader, false); assert.equal(escrituras()[0].valor.organization_id, ORG); revisarEscrituras()
      estado.escrituras.length = 0
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'agregar', equipo: TB, persona: M.zoe })).status, 403, 'otro equipo'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'agregar', equipo: TX, persona: M.zoe })).status, 403, 'equipo de otra organización')
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'agregar', equipo: NOEXISTE, persona: M.zoe })).status, 403); assert.equal((await post('equipo', 'cami@ejemplo.test', { accion: 'agregar', equipo: TA, persona: M.zoe })).status, 403)
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, persona: M.pablo })).status, 409, 'ya está'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, persona: M.fer })).status, 409, 'persona de otra organización'); NO_ESCRIBIO()
    })
    mundo()
    await prueba('NADIE se otorga ni quita un rol: is_leader, rol, administrador, team_admins y similares se rechazan (400) en todas las acciones, y la base queda igual', async () => {
      const antes = JSON.stringify(db.team_members)
      for (const extra of [{ is_leader: true }, { esLider: true }, { rol: 'admin' }, { role: 'owner' }, { team_admins: true }, { organization_members: true }]) {
        assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, persona: M.zoe, ...extra })).status, 400, JSON.stringify(extra))
        assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'posiciones', integrante: U(52), posiciones: [], ...extra })).status, 400)
        assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(52), ...extra })).status, 400)
      }
      NO_ESCRIBIO(); assert.equal(JSON.stringify(db.team_members), antes)
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(50) })).status, 409, 'no puede quitarse a sí misma (es líder)'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(56) })).status, 409, 'ni quitar a otra líder de su equipo'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'cambiar-lider', integrante: U(52) })).status, 400, 'no existe esa acción')
      assert.equal((await post('equipo', 'dani@ejemplo.test', { accion: 'quitar', integrante: U(55) })).status, 409, 'ni siquiera un administrador se quita a sí mismo desde aquí'); NO_ESCRIBIO()
    })
    mundo()
    await prueba('quitar a una persona de SU equipo (borra su fila y sus posiciones); no a un líder; el equipo sale de la fila: una fila de otro equipo, inexistente o de otra organización dan el mismo 403', async () => {
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(52) })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['team_member_positions', 'delete'], ['team_members', 'delete']]); estado.escrituras.length = 0
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(51) })).status, 403, 'es de Producción'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: NOEXISTE })).status, 403)
      assert.equal((await post('equipo', 'beto@ejemplo.test', { accion: 'quitar', integrante: U(53) })).status, 403); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(50) })).status, 409); NO_ESCRIBIO()
      assert.equal((await post('equipo', 'dani@ejemplo.test', { accion: 'quitar', integrante: U(54) })).status, 200, 'el administrador sí, en cualquier equipo')
    })
    mundo()
    await prueba('no se puede quitar a quien tiene servicios PRÓXIMOS en ese equipo: 409 que dice cuántas y en qué servicios (fecha y título) y «Pide a quien administra que lo resuelva»; no se escribe nada', async () => {
      const quitar = (id, quien = 'ana@ejemplo.test') => post('equipo', quien, { accion: 'quitar', integrante: id })
      const conAsig = await quitar(U(53))      // Pablo: asignado en una posición de Alabanza en un servicio futuro
      assert.equal(conAsig.status, 409); sinCache(conAsig); assert.ok(/1 asignación/.test(conAsig.body.error) && /\(Servicio\)/.test(conAsig.body.error) && /Pide a quien administra que lo resuelva\./.test(conAsig.body.error), conAsig.body.error); assert.ok(!/convocatoria/.test(conAsig.body.error)); NO_ESCRIBIO()
      db.invitations = [{ id: 'iv1', service_id: S1, member_id: M.cami, team_id: TA, status: 'pendiente' }]
      const conInv = await quitar(U(52)); assert.equal(conInv.status, 409); assert.ok(/1 convocatoria/.test(conInv.body.error) && !/asignación/.test(conInv.body.error), conInv.body.error); NO_ESCRIBIO()
      db.banda_assignments.push({ id: 'b2', service_id: S1, team_position_id: PA2, member_id: M.cami, slot_index: 1 })
      const ambas = await quitar(U(52)); assert.equal(ambas.status, 409); assert.ok(/1 asignación y 1 convocatoria/.test(ambas.body.error), ambas.body.error); NO_ESCRIBIO()
      assert.equal((await quitar(U(52), 'dani@ejemplo.test')).status, 409, 'el administrador por esta ruta tiene el mismo bloqueo')
      assert.equal((await quitar(U(52), 'cami@ejemplo.test')).status, 403, 'sin rol, el 403 de siempre (no se averigua nada)'); NO_ESCRIBIO()
    })
    mundo()
    await prueba('el mensaje lista hasta 5 servicios con «y N más»', async () => {
      db.services.push(...[11, 12, 13, 14, 15].map(n => ({ id: U(80 + n), fecha: `2099-02-${String(n).padStart(2, '0')}`, titulo: 'Servicio — otro', organization_id: ORG })))
      db.invitations = [S1, ...[11, 12, 13, 14, 15].map(n => U(80 + n))].map((sid, i) => ({ id: 'iv' + i, service_id: sid, member_id: M.cami, team_id: TA, status: 'pendiente' }))
      const r = await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(52) }); assert.equal(r.status, 409); assert.ok(/6 convocatorias/.test(r.body.error) && / y 1 más\./.test(r.body.error), r.body.error); NO_ESCRIBIO()
    })
    mundo()
    await prueba('NO cuenta lo de otro equipo, lo de otra organización ni lo pasado: se puede quitar', async () => {
      db.invitations = [{ id: 'a', service_id: S1, member_id: M.cami, team_id: TB, status: 'pendiente' }, { id: 'b', service_id: SX, member_id: M.cami, team_id: TA, status: 'pendiente' }, { id: 'c', service_id: SPASADO, member_id: M.cami, team_id: TA, status: 'confirmado' }]
      db.banda_assignments.push({ id: 'b3', service_id: S1, team_position_id: PB1, member_id: M.cami, slot_index: 1 }, { id: 'b4', service_id: SPASADO, team_position_id: PA1, member_id: M.cami, slot_index: 1 })
      const r = await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(52) }); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['team_member_positions', 'delete'], ['team_members', 'delete']])
      assert.ok(!estado.escrituras.some(w => ['banda_assignments', 'invitations'].includes(w.tabla)), 'esta ruta no toca asignaciones ni convocatorias')
    })
    mundo()
    await prueba('el equipo sale de la FILA del integrante, nunca del pedido: un «equipo» de más en «quitar» se ignora (no cambia a quién se quita ni qué se revisa)', async () => {
      db.invitations = [{ id: 'iv', service_id: S1, member_id: M.rita, team_id: TB, status: 'pendiente' }]
      const ajena = await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(54), equipo: TA }); assert.equal(ajena.status, 403, 'Rita es de Producción: el equipo del pedido no la acerca a Ana'); NO_ESCRIBIO()
      const propia = await post('equipo', 'ana@ejemplo.test', { accion: 'quitar', integrante: U(52), equipo: TB }); assert.equal(propia.status, 200)
      assert.deepEqual(escrituras().map(w => [w.tabla, w.filas && w.filas.length]), [['team_member_positions', 1], ['team_members', 1]]); assert.ok(!db.team_members.some(t => t.id === U(52)) && db.team_members.some(t => t.id === U(54)))
    })
    mundo()
    await prueba('las posiciones de una persona de su equipo: agrega y quita (solo team_member_positions); solo posiciones ACTIVAS del mismo equipo; is_leader no cambia', async () => {
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'posiciones', integrante: U(52), posiciones: [PA2] })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['team_member_positions', 'delete'], ['team_member_positions', 'insert']]); revisarEscrituras(); estado.escrituras.length = 0
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'posiciones', integrante: U(52), posiciones: [PB1] })).status, 400, 'posición de otro equipo'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'posiciones', integrante: U(52), posiciones: [PARCH] })).status, 400, 'archivada')
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'posiciones', integrante: U(54), posiciones: [PB1] })).status, 403, 'integrante de otro equipo'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'posiciones', integrante: U(52), posiciones: 'x' })).status, 400); NO_ESCRIBIO()
      assert.deepEqual(db.team_members.filter(t => t.is_leader).map(t => t.member_id).sort(), [M.ana, M.beto, M.luz].sort())
    })
    mundo()
    await prueba('GET de la composición: solo de un equipo que lidera; devuelve ids, nombres y posiciones, sin teléfono, correo ni nacimiento', async () => {
      const g = await llamar('equipo', 'GET', 'ana@ejemplo.test', null, `http://x/?equipo=${TA}`); assert.equal(g.status, 200); sinCache(g); assert.deepEqual(llaves(g.body), ['integrantes', 'posiciones'], 'ya no entrega la lista de personas: el selector usa la búsqueda por nombre (/api/lider/personas/buscar)')
      for (const i of g.body.integrantes) assert.deepEqual(llaves(i), ['apellido', 'esLider', 'id', 'nombre', 'posiciones']); for (const p of g.body.posiciones) assert.deepEqual(llaves(p), ['id', 'nombre'])
      const t = JSON.stringify(g.body); for (const c of ['CANARIO', '1999-12-31', '@ejemplo.test']) assert.ok(!t.includes(c), c)
      assert.ok(!g.body.posiciones.some(p => p.nombre === 'Archivada')); assert.ok(!t.includes(M.zoe) && !t.includes(M.fer), 'ninguna persona que no es del equipo')
      for (const eq of [TB, TX, NOEXISTE, 'mal']) { const r = await llamar('equipo', 'GET', 'ana@ejemplo.test', null, `http://x/?equipo=${eq}`); assert.equal(r.status, 403); assert.deepEqual(r.body, GENERICO); sinCache(r) }
    })

    console.log('herramientas')
    mundo()
    db.team_tools = db.team_tools.filter(t => t.id !== T_NOTES_A)
    await prueba('el líder AGREGA y OCULTA una herramienta de su equipo (solo team_tools; checklist, horario o notas); no agrega Orden ni archivos; otro equipo 403; ya existe 409', async () => {
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, tipo: 'notes' })).status, 200); assert.deepEqual(llaves(escrituras()[0].valor), ['sort_order', 'team_id', 'tool_type']); revisarEscrituras(); estado.escrituras.length = 0
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, tipo: 'notes' })).status, 409)
      for (const tipo of ['setlist', 'file_upload', 'otra']) assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, tipo })).status, 400, tipo)
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'agregar', equipo: TB, tipo: 'checklist' })).status, 403)
      assert.equal((await post('herramientas', 'cami@ejemplo.test', { accion: 'agregar', equipo: TA, tipo: 'checklist' })).status, 403); assert.equal((await post('herramientas', null, { accion: 'agregar', equipo: TA, tipo: 'checklist' })).status, 401); NO_ESCRIBIO()
      assert.equal((await post('herramientas', 'dani@ejemplo.test', { accion: 'agregar', equipo: TB, tipo: 'notes' })).status, 200)
      assert.ok(!estado.escrituras.some(w => w.op === 'delete'), 'ninguna ruta del líder borra herramientas')
    })
    await prueba('QUITAR = OCULTAR (hidden_at), nunca borrar: la fila y sus datos siguen; no se oculta dos veces (409); otro equipo, sin rol y sin sesión no pueden; AGREGAR de nuevo reactiva la más antigua oculta (sin insertar) y el 409 «ya existe» ignora las ocultas', async () => {
      mundo(); const notas = () => db.team_tools.filter(t => t.team_id === TA && t.tool_type === 'notes')
      db.team_tools = db.team_tools.filter(t => t.id !== T_NOTES_A).concat([{ id: U(60), team_id: TA, tool_type: 'notes', sort_order: 5, created_at: '2026-02-01', hidden_at: '2026-03-01' }, { id: U(61), team_id: TA, tool_type: 'notes', sort_order: 6, created_at: '2026-01-01', hidden_at: '2026-03-02' }])
      db.service_notes = [{ id: U(70), service_id: S1, team_id: TA, team_tool_id: U(61), texto: 'DATOS QUE DEBEN SOBREVIVIR' }]
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'quitar', equipo: TA, tipo: 'notes' })).status, 409, 'no hay ninguna visible: nada que quitar'); NO_ESCRIBIO()
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, tipo: 'notes' })).status, 200, 'las ocultas no cuentan para el 409'); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['team_tools', 'update']], 'reactiva, NO inserta')
      assert.deepEqual(llaves(escrituras()[0].valor), ['hidden_at']); assert.equal(escrituras()[0].valor.hidden_at, null); revisarEscrituras()
      assert.equal(db.team_tools.find(t => t.id === U(61)).hidden_at, null, 'reactivó la MÁS ANTIGUA (created_at 2026-01-01)'); assert.ok(db.team_tools.find(t => t.id === U(60)).hidden_at, 'la otra sigue oculta'); assert.equal(notas().length, 2, 'no se creó una fila nueva')
      estado.escrituras.length = 0
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'agregar', equipo: TA, tipo: 'notes' })).status, 409, 'ahora hay una visible')
      assert.equal((await post('herramientas', 'beto@ejemplo.test', { accion: 'quitar', equipo: TA, tipo: 'notes' })).status, 403, 'líder de otro equipo'); assert.equal((await post('herramientas', 'cami@ejemplo.test', { accion: 'quitar', equipo: TA, tipo: 'notes' })).status, 403, 'sin rol de líder'); assert.equal((await post('herramientas', null, { accion: 'quitar', equipo: TA, tipo: 'notes' })).status, 401); NO_ESCRIBIO()
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'quitar', equipo: TA, tipo: 'notes' })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['team_tools', 'update']]); assert.deepEqual(llaves(escrituras()[0].valor), ['hidden_at']); assert.ok(escrituras()[0].valor.hidden_at); revisarEscrituras()
      assert.ok(!estado.escrituras.some(w => w.op === 'delete') && db.team_tools.some(t => t.id === U(61)) && db.service_notes.length === 1 && db.service_notes[0].texto === 'DATOS QUE DEBEN SOBREVIVIR', 'ocultar conserva la fila y sus datos')
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'quitar', equipo: TA, tipo: 'notes' })).status, 409, 'ya está oculta')
      assert.equal((await post('herramientas', 'ana@ejemplo.test', { accion: 'quitar', equipo: TA, tipo: 'setlist' })).status, 400, 'solo checklist, horario y notas')
      const fte = fuente('app/api/lider/herramientas/route.ts'); assert.ok(!/\.delete\(/.test(fte), 'la ruta no tiene ningún delete'); assert.ok(/if \(o\.error\) return rechazo\(503, E\.noSePuedeOcultar\)/.test(fte), 'sin la columna (060 sin ejecutar) responde un error claro y no toca nada')
    })

    console.log('posiciones')
    const pos = (email, cuerpo) => post('posiciones', email, cuerpo), activas = () => db.team_positions.filter(p => p.team_id === TA && !p.archived_at)
    await prueba('CREAR: el líder crea una posición en SU equipo (solo team_positions; organización de la sesión; orden al final; código corto); nombre de 1 a 60; sin repetir (sin mayúsculas ni espacios); una archivada con ese nombre no cuenta; máximo de 40', async () => {
      mundo(); const r = await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre: '  Teclado  ' }); assert.equal(r.status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op]), [['team_positions', 'insert']]); revisarEscrituras()
      const v = escrituras()[0].valor; assert.deepEqual(llaves(v), ['code', 'default_slots', 'name', 'organization_id', 'sort_order', 'team_id']); assert.equal(v.organization_id, ORG); assert.equal(v.team_id, TA); assert.equal(v.name, 'Teclado'); assert.equal(v.code, 'TECLADO'); assert.equal(v.sort_order, 3); assert.equal(v.default_slots, 1)
      estado.escrituras.length = 0
      for (const nombre of ['', '   ', 'x'.repeat(61), 7, null, undefined]) { const x = await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre }); assert.equal(x.status, 400, JSON.stringify(nombre)); assert.ok(/1 a 60/.test(x.body.error)) }
      for (const nombre of ['voz', ' VOZ ', 'Teclado']) assert.equal((await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre })).status, 409, nombre); NO_ESCRIBIO()
      assert.equal((await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre: 'Archivada' })).status, 200, 'una posición archivada no bloquea el nombre'); assert.equal(escrituras().at(-1).valor.code, 'ARCHIVAD')
      assert.equal((await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre: 'Voz 2' })).status, 200); assert.equal(escrituras().at(-1).valor.code, 'VOZ2', 'código propio sin chocar')
      assert.equal((await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre: 'Órgano' })).status, 200); assert.equal(escrituras().at(-1).valor.code, 'ORGANO', 'sin tildes')
      assert.equal((await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre: '!!!' })).status, 200); assert.equal(escrituras().at(-1).valor.code, 'POS', 'un nombre sin letras ni cifras')
      mundo(); for (let i = 0; i < 38; i++) db.team_positions.push({ id: U(300 + i), name: 'P' + i, code: 'C' + i, team_id: TA, organization_id: ORG, archived_at: null, sort_order: 10 + i })
      assert.equal(activas().length, 40); estado.escrituras.length = 0; assert.equal((await pos('ana@ejemplo.test', { accion: 'crear', equipo: TA, nombre: 'Una más' })).status, 409, 'el máximo'); NO_ESCRIBIO() })
    await prueba('el índice único de la base es la última barrera: su 23505 se traduce a «ya hay una posición con ese nombre» (crear y renombrar); la ruta no tiene ningún delete', async () => {
      const c = fuente('app/api/lider/posiciones/route.ts').replace(/\/\/.*$/gm, ''); assert.equal(c.split("w.error.code === '23505' ? rechazo(409, E.posicionDuplicada) : falloDeBase()").length - 1, 2); assert.ok(!/\.delete\(/.test(c)) })
    await prueba('RENOMBRAR: solo el nombre de una posición de SU equipo; no deja repetir el de otra; puede cambiar solo las mayúsculas del propio; una archivada no se renombra', async () => {
      mundo(); assert.equal((await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: PA2, nombre: 'Contrabajo' })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op, w.filas]), [['team_positions', 'update', [PA2]]]); assert.deepEqual(llaves(escrituras()[0].valor), ['name']); revisarEscrituras(); assert.equal(db.team_positions.find(p => p.id === PA2).name, 'Contrabajo')
      estado.escrituras.length = 0; assert.equal((await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: PA2, nombre: 'voz' })).status, 409); assert.equal((await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: PA2, nombre: '' })).status, 400); NO_ESCRIBIO()
      assert.equal((await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: PA2, nombre: 'CONTRABAJO' })).status, 200, 'el propio nombre con otras mayúsculas')
      estado.escrituras.length = 0; assert.equal((await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: PARCH, nombre: 'Nueva' })).status, 409); NO_ESCRIBIO() })
    await prueba('ORDENAR: sube o baja una posición de SU equipo intercambiando sort_order; en el extremo no escribe; dirección inválida 400', async () => {
      mundo(); assert.equal((await pos('ana@ejemplo.test', { accion: 'ordenar', posicion: PA1, direccion: 'down' })).status, 200); revisarEscrituras(); assert.ok(escrituras().every(w => w.tabla === 'team_positions' && w.op === 'update' && llaves(w.valor).join() === 'sort_order'))
      assert.equal(db.team_positions.find(p => p.id === PA1).sort_order, 2); assert.equal(db.team_positions.find(p => p.id === PA2).sort_order, 1); estado.escrituras.length = 0
      assert.equal((await pos('ana@ejemplo.test', { accion: 'ordenar', posicion: PA2, direccion: 'up' })).status, 200); NO_ESCRIBIO()   // PA2 (ahora 1) ya es la primera
      assert.equal((await pos('ana@ejemplo.test', { accion: 'ordenar', posicion: PA2, direccion: 'sideways' })).status, 400); NO_ESCRIBIO() })
    await prueba('OTRO EQUIPO, equipo ARCHIVADO, otra organización, sin rol y sin sesión: 403/401 idéntico en crear, renombrar y ordenar, sin escribir nada (también si la posición no existe)', async () => {
      mundo(); const cuerpos = (eq, p) => [{ accion: 'crear', equipo: eq, nombre: 'Nueva' }, { accion: 'renombrar', posicion: p, nombre: 'Nueva' }, { accion: 'ordenar', posicion: p, direccion: 'up' }]
      const igual = async (email, cs) => { const rs = []; for (const c of cs) rs.push(await pos(email, c)); return rs }
      for (const r of await igual('ana@ejemplo.test', cuerpos(TB, PB1))) assert.equal(r.status, 403, 'líder de Alabanza en Producción')
      for (const r of await igual('ana@ejemplo.test', cuerpos(TX, PX))) assert.equal(r.status, 403, 'otra organización')
      const noExiste = await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: NOEXISTE, nombre: 'N' }), ajena = await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: PB1, nombre: 'N' }); assert.deepEqual(noExiste.body, ajena.body, 'misma respuesta')
      for (const r of await igual('cami@ejemplo.test', cuerpos(TA, PA1))) assert.equal(r.status, 403, 'sin rol de líder'); for (const r of await igual(null, cuerpos(TA, PA1))) assert.equal(r.status, 401); NO_ESCRIBIO()
      db.teams.find(t => t.id === TA).archived_at = '2026-06-01'; for (const r of await igual('ana@ejemplo.test', cuerpos(TA, PA1))) assert.equal(r.status, 403, 'equipo archivado'); NO_ESCRIBIO()
      db.teams.find(t => t.id === TA).archived_at = null; assert.equal((await pos('dani@ejemplo.test', { accion: 'crear', equipo: TA, nombre: 'Del admin' })).status, 200, 'quien administra sí') })
    await prueba('ESCALADA: campos de más (líder, rol, equipo ajeno al renombrar, organización, código), acciones que no existen (eliminar, borrar) y cuerpos mal formados se rechazan con 400 sin escribir', async () => {
      mundo(); for (const c of [{ accion: 'crear', equipo: TA, nombre: 'X', is_leader: true }, { accion: 'crear', equipo: TA, nombre: 'X', organization_id: ORG2 }, { accion: 'crear', equipo: TA, nombre: 'X', code: 'ADMIN' }, { accion: 'crear', equipo: TA, nombre: 'X', archived_at: 'x' },
        { accion: 'eliminar', posicion: PA1 }, { accion: 'borrar', posicion: PA1 }, { accion: 'renombrar', posicion: 'no-es-id', nombre: 'X' }, { accion: 'renombrar', nombre: 'X' }, { accion: 'crear', equipo: 'no-es-id', nombre: 'X' }, {}, []]) assert.ok([400, 403].includes((await pos('ana@ejemplo.test', c)).status), JSON.stringify(c)); NO_ESCRIBIO()
      const r = await pos('ana@ejemplo.test', { accion: 'renombrar', posicion: PA1, equipo: TB, nombre: 'X' }); assert.equal(r.status, 400, 'un equipo en «renombrar» es un campo de más: el equipo sale de la posición'); NO_ESCRIBIO() })

    await prueba('ARCHIVAR posición: se archiva (solo archived_at) si no tiene asignaciones ni convocatorias en servicios ABIERTOS; si las tiene, 409 con el detalle y sin escribir; lo de servicios cerrados o un cupo vacío no cuenta', async () => {
      mundo(); const r = await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PA2 }); assert.equal(r.status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op, w.filas]), [['team_positions', 'update', [PA2]]]); assert.deepEqual(llaves(escrituras()[0].valor), ['archived_at']); assert.ok(db.team_positions.find(p => p.id === PA2).archived_at); estado.escrituras.length = 0
      const x = await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PA1 }); assert.equal(x.status, 409); assert.ok(/1 asignación/.test(x.body.error) && /No se puede archivar/.test(x.body.error), x.body.error); NO_ESCRIBIO(); assert.equal(db.team_positions.find(p => p.id === PA1).archived_at, null)
      mundo(); db.invitations = [{ id: 'i1', service_id: S1, team_id: TA, member_id: M.cami, status: 'confirmado', confirmed_position_ids: [PA2] }]
      const y = await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PA2 }); assert.equal(y.status, 409); assert.ok(/1 convocatoria/.test(y.body.error), y.body.error); NO_ESCRIBIO()
      mundo(); db.banda_assignments.push({ id: 'b2', service_id: SPASADO, team_position_id: PA2, member_id: M.pablo, slot_index: 1 }, { id: 'b3', service_id: S1, team_position_id: PA2, member_id: null, slot_index: 1 }); db.invitations = [{ id: 'i2', service_id: SPASADO, team_id: TA, member_id: M.cami, status: 'confirmado', confirmed_position_ids: [PA2] }]
      assert.equal((await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PA2 })).status, 200, 'un servicio cerrado y un cupo vacío no bloquean') })
    await prueba('ARCHIVAR: otro equipo, equipo archivado, sin rol y sin sesión no pueden; una ya archivada 409; campos de más 400; nunca borra', async () => {
      mundo(); assert.equal((await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PB1 })).status, 403); assert.equal((await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PX })).status, 403); assert.equal((await pos('cami@ejemplo.test', { accion: 'archivar', posicion: PA2 })).status, 403); assert.equal((await pos(null, { accion: 'archivar', posicion: PA2 })).status, 401)
      assert.equal((await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PARCH })).status, 409); assert.equal((await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PA2, equipo: TB })).status, 400); assert.equal((await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PA2, nombre: 'x' })).status, 400); NO_ESCRIBIO()
      db.teams.find(t => t.id === TA).archived_at = '2026-06-01'; assert.equal((await pos('ana@ejemplo.test', { accion: 'archivar', posicion: PA2 })).status, 403); NO_ESCRIBIO(); assert.ok(!/\.delete\(/.test(fuente('app/api/lider/posiciones/route.ts'))) })
    await prueba('una posición archivada: no se asigna a nadie nuevo (409) pero SÍ se puede quitar a quien siguió en ella', async () => {
      mundo(); db.banda_assignments.push({ id: 'b9', service_id: S1, team_position_id: PARCH, member_id: M.pablo, slot_index: 1 })
      assert.equal((await post('asignar', 'ana@ejemplo.test', { servicio: S1, posicion: PARCH, slot: 1, persona: M.cami })).status, 409); NO_ESCRIBIO()
      assert.equal((await post('asignar', 'ana@ejemplo.test', { servicio: S1, posicion: PARCH, slot: 1, persona: null })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op, w.valor.team_position_id, w.valor.member_id]), [['banda_assignments', 'upsert', PARCH, null]]) })
    console.log('persona nueva y ajustes del equipo')
    const nueva = (email, c) => post('equipo', email, { accion: 'crear', equipo: TA, ...c }), miembrosTA = () => db.team_members.filter(t => t.team_id === TA)
    await prueba('CREAR PERSONA: el líder crea a alguien en SU equipo (members con la organización de la SESIÓN y team_members con is_leader false; sin rol: nada en organization_members ni team_admins; sin correos); datos limpios; queda quién la creó', async () => {
      mundo(); const r = await nueva('ana@ejemplo.test', { nombre: '  Nora  ', apellido: 'Díaz', email: ' NORA@Ejemplo.TEST ', telefono: '+56 9 5555' }); assert.equal(r.status, 200); revisarEscrituras()
      const [m, tm, quien] = escrituras(); assert.deepEqual([m.tabla, m.op], ['members', 'insert']); assert.deepEqual(llaves(m.valor), ['apellido', 'email', 'nombre', 'organization_id', 'telefono']); assert.equal(m.valor.organization_id, ORG); assert.equal(m.valor.email, 'nora@ejemplo.test'); assert.equal(m.valor.nombre, 'Nora')
      assert.deepEqual([tm.tabla, tm.op, tm.valor.team_id, tm.valor.is_leader, tm.valor.organization_id], ['team_members', 'insert', TA, false, ORG]); assert.deepEqual([quien.tabla, quien.op, quien.valor.created_by_member_id], ['members', 'update', M.ana], 'quién la creó')
      assert.ok(!escrituras().some(w => ['organization_members', 'team_admins'].includes(w.tabla)), 'sin rol de administración'); const creada = db.members.find(x => x.email === 'nora@ejemplo.test'); assert.ok(creada && !db.organization_members.some(o => o.person_id === creada.id) && !db.team_admins.some(o => o.member_id === creada.id)) })
    await prueba('CREAR PERSONA falla CERRADA sin la columna created_by_member_id (migración 061): 503 con mensaje claro y NO escribe nada; con un correo que ya existe (no crea a nadie) sigue funcionando', async () => {
      mundo(); estado.sinColumna = ['members', 'created_by_member_id']; const antes = db.members.length
      const r = await nueva('ana@ejemplo.test', { nombre: 'Nora', email: 'nora@ejemplo.test' }); assert.equal(r.status, 503); assert.ok(/Por ahora no se pueden crear personas nuevas/.test(r.body.error), r.body.error); NO_ESCRIBIO(); assert.equal(db.members.length, antes)
      assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Otro', email: 'zoe@ejemplo.test' })).status, 200, 'agregar a alguien que ya existe no necesita la columna'); estado.sinColumna = null
      const ok = await nueva('ana@ejemplo.test', { nombre: 'Nora', email: 'nora@ejemplo.test' }); assert.equal(ok.status, 200, 'con la columna sí') })
    await prueba('TOPE DIARIO: un líder crea hasta 20 personas nuevas en 24 h (se cuenta por created_by_member_id y created_at); la 21 recibe 429 amable y no escribe; las de hace más de 24 h, las de otro líder y agregar existentes no cuentan; el tope de 100 por equipo sigue', async () => {
      mundo(); const ahora = Date.now(), hace = h => new Date(ahora - h * 3600 * 1000).toISOString()
      for (let i = 0; i < 19; i++) db.members.push({ id: U(700 + i), nombre: 'N' + i, apellido: '', email: `n${i}@ejemplo.test`, organization_id: ORG, created_by_member_id: M.ana, created_at: hace(2) })
      for (let i = 0; i < 5; i++) db.members.push({ id: U(750 + i), nombre: 'V' + i, apellido: '', email: `v${i}@ejemplo.test`, organization_id: ORG, created_by_member_id: M.ana, created_at: hace(25) })
      for (let i = 0; i < 5; i++) db.members.push({ id: U(770 + i), nombre: 'O' + i, apellido: '', email: `o${i}@ejemplo.test`, organization_id: ORG, created_by_member_id: M.beto, created_at: hace(1) })
      assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Veinte', email: 'veinte@ejemplo.test' })).status, 200, 'la número 20 sí')
      db.members.find(m => m.email === 'veinte@ejemplo.test').created_at = hace(0.1); estado.escrituras.length = 0
      const r = await nueva('ana@ejemplo.test', { nombre: 'Veintiuna', email: 'veintiuna@ejemplo.test' }); assert.equal(r.status, 429); assert.ok(/Hoy ya creaste varias personas nuevas/.test(r.body.error)); NO_ESCRIBIO(); assert.ok(!db.members.some(m => m.email === 'veintiuna@ejemplo.test'))
      assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Zoe', email: 'zoe@ejemplo.test' })).status, 200, 'agregar a alguien que ya existe no cuenta para el tope')
      const E = require(path.join(RAIZ, 'lib/lider/personaNueva.ts')); assert.equal(E.MAX_CREADAS_POR_DIA, 20)
      for (const x of db.members.filter(m => m.created_by_member_id === M.ana && m.created_at === hace(2))) x.created_at = hace(30); assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Pasadas24', email: 'pasadas24@ejemplo.test' })).status, 200, 'al pasar las 24 h vuelve a poder') })
    await prueba('CREAR PERSONA con un correo que YA existe en la organización: agrega a esa persona (no duplica ni cambia sus datos); si ya está en el equipo 409; si es de OTRA organización se rechaza sin decir por qué', async () => {
      mundo(); const antes = db.members.length, datosZoe = JSON.stringify(db.members.find(m => m.id === M.zoe)); assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Otro nombre', email: 'ZOE@ejemplo.test' })).status, 200); assert.equal(db.members.length, antes, 'no se duplicó'); assert.equal(JSON.stringify(db.members.find(m => m.id === M.zoe)), datosZoe, 'sus datos no cambian')
      assert.ok(miembrosTA().some(t => t.member_id === M.zoe && t.is_leader === false)); assert.deepEqual(escrituras().map(w => w.tabla), ['team_members']); estado.escrituras.length = 0
      assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Pablo', email: 'pablo@ejemplo.test' })).status, 409); const o = await nueva('ana@ejemplo.test', { nombre: 'Fer', email: 'fer@ejemplo.test' }); assert.equal(o.status, 409); assert.equal(o.body.error, 'No se pudo agregar a esa persona. Pide a quien administra que la agregue.'); NO_ESCRIBIO() })
    await prueba('CREAR PERSONA: validación de campos (nombre 1–60 y correo válido) y escalada (no acepta rol, líder, organización ni datos de más; solo en el equipo propio)', async () => {
      mundo(); for (const c of [{ nombre: '', email: 'a@x.cl' }, { nombre: 'x'.repeat(61), email: 'a@x.cl' }, { nombre: 'Ana', email: 'sin-arroba' }, { nombre: 'Ana', email: 'a@x' }, { nombre: '<b>', email: 'a@x.cl' }, { nombre: 'Ana', email: 'a@x.cl', telefono: 'x'.repeat(31) }, { nombre: 5, email: 'a@x.cl' }, { nombre: 'Ana' }]) assert.equal((await nueva('ana@ejemplo.test', c)).status, 400, JSON.stringify(c).slice(0, 50))
      for (const c of [{ is_leader: true }, { rol: 'admin' }, { role: 'owner' }, { organization_id: ORG2 }, { team_id: TB }, { persona: M.zoe }, { posiciones: [PA1] }]) assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Ana', email: 'a@x.cl', ...c })).status, 400, JSON.stringify(c)); NO_ESCRIBIO()
      for (const f of [{ accion: 'agregar', equipo: TA, persona: M.zoe, nombre: 'X' }, { accion: 'quitar', integrante: U(53), email: 'x@x.cl' }]) assert.equal((await post('equipo', 'ana@ejemplo.test', f)).status, 400, 'los datos de una persona solo viajan en «crear»'); NO_ESCRIBIO()
      assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'crear', equipo: TB, nombre: 'Ana', email: 'a@x.cl' })).status, 403, 'otro equipo'); assert.equal((await post('equipo', 'ana@ejemplo.test', { accion: 'crear', equipo: TX, nombre: 'Ana', email: 'a@x.cl' })).status, 403, 'otra organización')
      assert.equal((await post('equipo', 'cami@ejemplo.test', { accion: 'crear', equipo: TA, nombre: 'Ana', email: 'a@x.cl' })).status, 403); assert.equal((await post('equipo', null, { accion: 'crear', equipo: TA, nombre: 'Ana', email: 'a@x.cl' })).status, 401); NO_ESCRIBIO()
      db.teams.find(t => t.id === TA).archived_at = '2026-06-01'; assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Ana', email: 'a@x.cl' })).status, 403, 'equipo archivado'); NO_ESCRIBIO()
      mundo(); const faltan100 = 100 - miembrosTA().length; for (let i = 0; i < faltan100; i++) db.team_members.push({ id: U(400 + i), member_id: U(900 + i), team_id: TA, organization_id: ORG, is_leader: false }); assert.equal((await nueva('ana@ejemplo.test', { nombre: 'Una más', email: 'u@x.cl' })).status, 409, 'máximo de personas'); NO_ESCRIBIO() })
    await prueba('CREAR PERSONA: la ruta no envía correos ni notificaciones, y la migración 061 es solo aditiva (con rollback y marcada NO EJECUTAR)', async () => {
      const c = fuente('app/api/lider/equipo/route.ts').replace(/\/\/.*$/gm, ''); assert.ok(/created_by_member_id: a\.memberId/.test(c) && /rechazo\(503, E\.creacionNoDisponible\)/.test(c) && /rechazo\(429, E\.topeDiarioPersonas\)/.test(c))
      assert.ok(!/send|notify|resend|nodemailer|push|fetch\(/i.test(c.replace(/sendBeacon/g, '')), 'la ruta no envía nada'); const mig = fuente('migrations/061-members-created-by.sql'); assert.ok(/EJECUTADA por Claudia el 2026-12-10/.test(mig) && /add column if not exists created_by_member_id/.test(mig) && /drop column if exists created_by_member_id/.test(mig)) })
    const aj = (email, c) => post('equipo-ajustes', email, { equipo: TA, ...c })
    await prueba('AJUSTES DEL EQUIPO: el líder cambia nombre (1–40, sin repetir el de otro equipo, sin mayúsculas) y color (solo la paleta) de SU equipo; escribe solo teams.name y teams.color', async () => {
      mundo(); assert.equal((await aj('ana@ejemplo.test', { nombre: '  Alabanza Viva ', color: 'violeta' })).status, 200); assert.deepEqual(escrituras().map(w => [w.tabla, w.op, w.filas]), [['teams', 'update', [TA]]]); assert.deepEqual(llaves(escrituras()[0].valor), ['color', 'name']); revisarEscrituras(); const t = db.teams.find(x => x.id === TA); assert.equal(t.name, 'Alabanza Viva'); assert.equal(t.color, 'violeta')
      estado.escrituras.length = 0; assert.equal((await aj('ana@ejemplo.test', { nombre: 'PRODUCCIÓN' })).status, 409, 'repite el de otro equipo (sin mayúsculas)'); assert.equal((await aj('ana@ejemplo.test', { nombre: 'producción ' })).status, 409); for (const nombre of ['', '   ', 'x'.repeat(41), 7]) assert.equal((await aj('ana@ejemplo.test', { nombre })).status, 400, JSON.stringify(nombre))
      for (const color of ['rojo', '#ff0000', '', null, 5, 'COBALTO']) assert.equal((await aj('ana@ejemplo.test', { color })).status, 400, JSON.stringify(color)); assert.equal((await aj('ana@ejemplo.test', {})).status, 400, 'sin nada que cambiar'); NO_ESCRIBIO()
      assert.equal((await aj('ana@ejemplo.test', { nombre: 'alabanza viva' })).status, 200, 'el propio nombre con otras mayúsculas'); assert.equal((await aj('ana@ejemplo.test', { color: 'cobalto' })).status, 200) })
    await prueba('AJUSTES DEL EQUIPO: otro equipo, otra organización, equipo archivado, sin rol y sin sesión no pueden; no aceptan biblioteca, archivado, líder ni organización; el nombre de un equipo archivado no bloquea', async () => {
      mundo(); for (const [eq] of [[TB], [TX], [NOEXISTE]]) assert.equal((await post('equipo-ajustes', 'ana@ejemplo.test', { equipo: eq, nombre: 'Hackeado' })).status, 403); assert.equal((await aj('cami@ejemplo.test', { nombre: 'X' })).status, 403); assert.equal((await aj(null, { nombre: 'X' })).status, 401); NO_ESCRIBIO()
      for (const c of [{ library_access: true }, { archived_at: '2026-01-01' }, { is_leader: true }, { organization_id: ORG2 }, { sort_order: 0 }, { id: TB }]) assert.equal((await aj('ana@ejemplo.test', { nombre: 'Nuevo', ...c })).status, 400, JSON.stringify(c)); NO_ESCRIBIO()
      db.teams.find(t => t.id === TB).archived_at = '2026-01-01'; assert.equal((await aj('ana@ejemplo.test', { nombre: 'Producción' })).status, 200, 'un equipo archivado no bloquea el nombre'); estado.escrituras.length = 0
      db.teams.find(t => t.id === TA).archived_at = '2026-06-01'; assert.equal((await aj('ana@ejemplo.test', { nombre: 'Otro' })).status, 403, 'equipo archivado'); NO_ESCRIBIO(); assert.equal((await aj('dani@ejemplo.test', { nombre: 'Otro' })).status, 403, 'ni siquiera quien administra por esta ruta') })
    await prueba('EQUIPO ARCHIVADO: el líder no escribe nada en él por ninguna ruta (asignar, cupos, equipo, herramientas, horario, notas, posiciones): 403 y sin escrituras', async () => {
      mundo(); db.teams.find(t => t.id === TA).archived_at = '2026-06-01'
      const casos = [['asignar', { servicio: S1, posicion: PA1, slot: 1, persona: M.cami }], ['cupos', { servicio: S1, posicion: PA1, cupos: 2 }], ['equipo', { accion: 'agregar', equipo: TA, persona: M.fer }], ['equipo', { accion: 'posiciones', integrante: U(52), posiciones: [] }], ['equipo', { accion: 'quitar', integrante: U(53) }],
        ['herramientas', { accion: 'agregar', equipo: TA, tipo: 'notes' }], ['herramientas', { accion: 'quitar', equipo: TA, tipo: 'checklist' }], ['horario', { servicio: S1, herramienta: T_SCHED_A, accion: 'crear', hora: '10:00', texto: 'x' }], ['notas', { servicio: S1, herramienta: T_NOTES_A, texto: 'x' }]]
      for (const [ruta, c] of casos) assert.equal((await post(ruta, 'ana@ejemplo.test', c)).status, 403, ruta + ' ' + JSON.stringify(c).slice(0, 40)); NO_ESCRIBIO() })
    console.log('Server-Timing')
    mundo()
    await prueba('asignar (autenticado) lleva Server-Timing con tramos genéricos (sesion, validacion, escritura, total) y sin ids ni datos; el resto de la respuesta no cambia', async () => {
      const r = await post('asignar', 'ana@ejemplo.test', { servicio: S1, posicion: PA1, slot: 1, persona: M.cami }); assert.equal(r.status, 200); assert.deepEqual(r.body, { ok: true })
      const h = r.headers['Server-Timing']; assert.ok(h, 'trae la cabecera'); assert.ok(/^sesion;dur=\d+(\.\d)?, validacion;dur=\d+(\.\d)?, escritura;dur=\d+(\.\d)?, total;dur=\d+(\.\d)?$/.test(h), h)
      assert.ok(!new RegExp([S1, PA1, M.cami, 'Cami', '@'].join('|')).test(h), 'sin ids ni datos'); assert.equal(r.headers['Cache-Control'], 'no-store') })
    await prueba('sin sesión (401), sin rol (403): SIN Server-Timing; y con LIDER_SERVER_TIMING=0 no sale en ninguna', async () => {
      assert.equal((await post('asignar', null, { servicio: S1, posicion: PA1, slot: 1, persona: null })).headers['Server-Timing'], undefined)
      assert.equal((await post('asignar', 'cami@ejemplo.test', { servicio: S1, posicion: PA1, slot: 1, persona: null })).headers['Server-Timing'], undefined)
      process.env.LIDER_SERVER_TIMING = '0'
      try { const r = await post('asignar', 'ana@ejemplo.test', { servicio: S1, posicion: PA1, slot: 1, persona: null }); assert.equal(r.status, 200); assert.equal(r.headers['Server-Timing'], undefined) } finally { delete process.env.LIDER_SERVER_TIMING } })
    await prueba('la ruta de lectura del servicio lo lleva solo tras validar la sesión (sesion, lectura, total) y lo cierra antes de responder', async () => {
      const c = fuente('app/api/lider/servicio/route.ts').replace(/\/\/.*$/gm, '')
      assert.ok(c.indexOf("t.tramo('sesion')") < c.indexOf('requireLiderDeLaSesion()') && c.indexOf('finSesion()') < c.indexOf('if (!a.ok)') && c.indexOf("t.tramo('lectura')") > c.indexOf('if (!a.ok)'), 'el tramo de sesión envuelve la validación; la lectura empieza después')
      assert.ok(c.includes('...t.cabeceras()') && c.split('t.cabeceras()').length === 2, 'solo la respuesta de éxito la lleva') })
    console.log('código')
    await prueba('ninguna ruta del líder toca roles ni tablas fuera de su alcance; todas usan no-store, la sesión y el recorte por equipo', async () => {
      for (const n of ['asignar', 'cupos', 'horario', 'notas', 'equipo', 'herramientas', 'posiciones', 'equipo-ajustes']) {
        const c = fuente(`app/api/lider/${n}/route.ts`).replace(/\/\/.*$/gm, '')
        assert.ok(/lib\/lider\/escritura/.test(c), n); assert.ok(!(n === 'equipo' ? /organization_members|team_admins|from\('members'\)\.(delete|upsert)|\.rpc\(/ : /organization_members|team_admins|from\('members'\)\.(insert|update|delete|upsert)|\.rpc\(/).test(c), n)      // solo «equipo» crea personas (members insert, y update de created_by_member_id): sin borrar ni upsert; assert.ok(!/is_leader\s*:\s*(true|b\.|body)/.test(c), n)
        assert.ok(/CAMPOS/.test(c), `${n}: lista de campos`)
      }
      const h = fuente('lib/lider/escritura.ts').replace(/\/\/.*$/gm, ''); assert.ok(/NO_STORE/.test(h) && /requireLiderDeLaSesion/.test(h) && /equiposLiderados/.test(h))
    })
  } finally { soltarReloj(); console.info = infoOriginal }
  terminar()
})
