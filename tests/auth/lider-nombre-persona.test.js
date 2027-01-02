// El líder corrige el NOMBRE de una persona de SU equipo (/api/lider/persona), con las funciones de rol reales sobre una base simulada: líder de su equipo sí; líder de otro equipo, voluntario, equipo archivado, otra organización y
// sin sesión, no; correo, rol, liderazgo y cualquier otro campo se rechazan y nunca se escriben. Datos inventados. Correr: `npm run test:auth`.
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
const R = { persona: real('app/api/lider/persona/route') }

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
const D = real('lib/comunidad/disponible'), N = real('lib/lider/nombrePersona'), leer = f => require('fs').readFileSync(path.join(RAIZ, f), 'utf8')
const CAMI = U(52), RITA = U(54), persona = id => db.members.find(m => m.id === id), foto = () => JSON.stringify(db.members)
const guardar = (email, cuerpo) => llamar('persona', 'POST', email, cuerpo), ver = (email, i) => llamar('persona', 'GET', email, null, `http://x/?integrante=${i}`)
const preparar = () => { mundo(); D.olvidarDisponibilidad(); for (const m of db.members) m.apodo = null; persona(M.cami).apodo = 'Ca' }

correr(async () => {
  await prueba('el líder de SU equipo lee los tres campos por separado y cambia nombre, apellido y apodo; nada más de la persona ni de nadie cambia', async () => {
    preparar(); const r = await ver('ana@ejemplo.test', CAMI); assert.equal(r.status, 200); assert.deepEqual(r.body, { nombre: 'Cami', apellido: 'Prueba', apodo: 'Ca' }, 'sin correo, teléfono ni id')
    const antes = JSON.parse(foto()); assert.equal((await guardar('ana@ejemplo.test', { integrante: CAMI, nombre: '  Camila   Inés ', apellido: 'Nueva', apodo: '' })).status, 200)
    assert.deepEqual(db.members, antes.map(m => (m.id === M.cami ? { ...m, nombre: 'Camila Inés', apellido: 'Nueva', apodo: null } : m)))
    assert.deepEqual(estado.escrituras.map(e => [e.tabla, e.op, Object.keys(e.valor)]), [['members', 'update', ['nombre', 'apellido', 'apodo']]]); assert.ok(!logs.join(' ').includes('Camila'), 'el registro no guarda el nombre') })
  await prueba('se escribe solo lo que vino: cambiar el apellido no pisa el nombre que la persona acaba de cambiar en «Mis datos»', async () => {
    preparar(); persona(M.cami).nombre = 'Otra'; assert.equal((await guardar('ana@ejemplo.test', { integrante: CAMI, apellido: 'Uno' })).status, 200); assert.deepEqual([persona(M.cami).nombre, persona(M.cami).apellido, persona(M.cami).apodo], ['Otra', 'Uno', 'Ca']) })
  await prueba('RECHAZO igual para todos: líder de otro equipo, voluntario, sin rol, equipo archivado, fila de otra organización o que no existe → 403; sin sesión → 401; ni lee ni escribe', async () => {
    const no = async (email, i, st = 403) => { const antes = foto(); const a = await guardar(email, { integrante: i, nombre: 'X' }), b = await ver(email, i); assert.deepEqual([a.status, b.status], [st, st], `${email} ${i}`); assert.ok(!JSON.stringify(b.body).includes('Cami')); assert.equal(foto(), antes); assert.equal(estado.escrituras.length, 0); return JSON.stringify([a.body, b.body]) }
    preparar(); const iguales = new Set([await no('beto@ejemplo.test', CAMI), await no('ana@ejemplo.test', RITA), await no('cami@ejemplo.test', CAMI), await no('pablo@ejemplo.test', CAMI), await no('zoe@ejemplo.test', CAMI), await no('ana@ejemplo.test', NOEXISTE), await no('ana@ejemplo.test', 'x')]); assert.equal(iguales.size, 1)
    await no(null, CAMI, 401); db.team_members.find(t => t.id === CAMI).organization_id = ORG2; await no('ana@ejemplo.test', CAMI)
    preparar(); db.teams.find(t => t.id === TA).archived_at = '2026-01-01'; await no('ana@ejemplo.test', CAMI); await no('dani@ejemplo.test', CAMI) })
  await prueba('correo, teléfono, rol, acceso, liderazgo, equipo o el id de una persona → 400, aunque vengan junto a un nombre válido; nada se escribe', async () => {
    preparar(); const antes = foto(); for (const k of ['email', 'correo', 'telefono', 'role', 'rol', 'is_leader', 'organization_id', 'team_id', 'equipo', 'persona', 'member_id', 'fecha_nacimiento']) assert.equal((await guardar('ana@ejemplo.test', { integrante: CAMI, nombre: 'X', [k]: 'otro@ejemplo.test' })).status, 400, k)
    for (const b of [{}, { nombre: '' }, { nombre: '   ' }, { nombre: 7 }, { nombre: 'a'.repeat(61) }, { nombre: '<b>' }, { apellido: null }, { apodo: 'a'.repeat(31) }]) assert.equal((await guardar('ana@ejemplo.test', { integrante: CAMI, ...b })).status, 400, JSON.stringify(b)); assert.equal(foto(), antes); assert.equal(estado.escrituras.length, 0) })
  await prueba('en pantalla: «Editar nombre» está en la ficha de SU equipo, lee los datos separados (nunca guarda el apodo pegado al apellido) y manda solo lo que cambió', async () => {
    assert.ok(leer('components/lider-movil/HojaPersona.tsx').includes('{TP.editarNombre}')); assert.ok(!leer('components/lider-movil/PersonasEquipoAjeno.tsx').includes('HojaNombrePersona')); const h = leer('components/lider-movil/HojaNombrePersona.tsx'); assert.ok(h.includes('/api/lider/persona?integrante=') && h.includes("enviar('persona', { integrante, ...cambios })")); assert.ok(!/email|telefono/.test(h)); assert.deepEqual(N.cambiosDeNombre({ apodo: ' Pepa ' }), { apodo: 'Pepa' }) })
  terminar()
})
