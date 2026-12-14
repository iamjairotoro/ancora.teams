// El checklist del LÍDER y el acceso por equipo (etapa 1 del líder). Ejercita requireTeamAccess y requireLiderDeLaSesion REALES, con un cliente simulado cuyas funciones de la base (is_team_admin,
// is_team_leader, is_org_admin, is_any_team_leader) tienen la MISMA semántica que las de migrations/002 y 023: el árbol de equipos para is_team_admin, el equipo exacto para is_team_leader, los correos sin
// distinguir mayúsculas y la organización. El hueco de antes era que las pruebas del checklist usaban un autorizador falso. Correr: `npm run test:auth`.
const { assert, db, estado, prueba, terminar, correr, stubs, resolver, RAIZ, from } = require('../portal/_banco')
const path = require('path')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
let sesion = { email: null }
const lc = s => String(s || '').toLowerCase()
const emailDe = id => lc((db.members.find(m => m.id === id) || {}).email)
const cadena = (teamId) => { const out = new Set(); let t = db.teams.find(x => x.id === teamId); while (t && !out.has(t.id)) { out.add(t.id); t = db.teams.find(x => x.id === t.parent_team_id) } return out }
let post059 = false      // false = las funciones de HOY (migrations/023, sin filtro de archivados); true = como quedan tras la migración 059
const activo = id => !(db.teams.find(x => x.id === id) || {}).archived_at
const RPC = {
  is_org_admin: a => db.organization_members.some(o => emailDe(o.person_id) === lc(a.p_email) && o.organization_id === a.p_organization_id && ['owner', 'admin'].includes(o.role)),
  is_team_admin: a => { const ch = cadena(a.p_team_id); return db.team_admins.some(t => emailDe(t.member_id) === lc(a.p_email) && t.organization_id === a.p_organization_id && (t.team_id == null || ch.has(t.team_id))) },
  is_team_leader: a => db.team_members.some(t => emailDe(t.member_id) === lc(a.p_email) && t.organization_id === a.p_organization_id && t.team_id === a.p_team_id && t.is_leader === true && (!post059 || activo(t.team_id))),
  is_any_team_leader: a => db.team_members.some(t => emailDe(t.member_id) === lc(a.p_email) && t.organization_id === a.p_organization_id && t.is_leader === true && (!post059 || activo(t.team_id))),
}
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => ({ data: { user: sesion.email ? { email: sesion.email } : null } }) }, rpc: async (fn, a) => { assert.ok(RPC[fn], `función desconocida ${fn}`); return { data: RPC[fn](a) } } }) }
const { requireTeamAccess, requireLiderDeLaSesion } = require(resolver(path.join(RAIZ, 'lib/auth/authorize')))

const ORG = 'org-1', ORG2 = 'org-2'
const TA = 'team-a', TA1 = 'team-a-hijo', TB = 'team-b', TX = 'team-x-otra-org', TARCH = 'team-archivado'
const mundo = () => {
  estado.escrituras.length = 0
  db.members = [
    { id: 'm-ana', email: 'Ana.LiderA@Ejemplo.test', organization_id: ORG }, { id: 'm-beto', email: 'beto.liderb@ejemplo.test', organization_id: ORG }, { id: 'm-cami', email: 'cami.sinrol@ejemplo.test', organization_id: ORG },
    { id: 'm-dani', email: 'dani.admin@ejemplo.test', organization_id: ORG }, { id: 'm-eli', email: 'eli.exadmin@ejemplo.test', organization_id: ORG }, { id: 'm-fer', email: 'fer.lider-x@ejemplo.test', organization_id: ORG2 },
    { id: 'm-gus', email: 'gus.adminA@ejemplo.test', organization_id: ORG }, { id: 'm-hana', email: 'hana.dos@ejemplo.test', organization_id: ORG }, { id: 'm-hana2', email: 'HANA.DOS@ejemplo.test', organization_id: ORG },
    { id: 'm-ivo', email: 'ivo.soloarchivado@ejemplo.test', organization_id: ORG }, { id: 'm-lia', email: 'lia.activoyarchivado@ejemplo.test', organization_id: ORG },
  ]
  db.teams = [{ id: TA, organization_id: ORG, parent_team_id: null }, { id: TA1, organization_id: ORG, parent_team_id: TA }, { id: TB, organization_id: ORG, parent_team_id: null }, { id: TX, organization_id: ORG2, parent_team_id: null },
    { id: TARCH, organization_id: ORG, parent_team_id: null, archived_at: '2026-01-01' }]
  db.team_members = [
    { member_id: 'm-ana', team_id: TA, organization_id: ORG, is_leader: true }, { member_id: 'm-beto', team_id: TB, organization_id: ORG, is_leader: true }, { member_id: 'm-cami', team_id: TA, organization_id: ORG, is_leader: false },
    { member_id: 'm-fer', team_id: TX, organization_id: ORG2, is_leader: true },
    { member_id: 'm-ivo', team_id: TARCH, organization_id: ORG, is_leader: true }, { member_id: 'm-lia', team_id: TA, organization_id: ORG, is_leader: true }, { member_id: 'm-lia', team_id: TARCH, organization_id: ORG, is_leader: true },
  ]
  db.organization_members = [{ person_id: 'm-dani', organization_id: ORG, role: 'admin' }, { person_id: 'm-eli', organization_id: ORG, role: 'admin' }]
  db.team_admins = [{ member_id: 'm-dani', team_id: null, organization_id: ORG }, { member_id: 'm-gus', team_id: TA, organization_id: ORG }]      // Eli es administradora SIN fila de team_admins; Gus es administrador solo del equipo A
}
const acceso = async (email, team, org = ORG) => { sesion = { email }; return requireTeamAccess(team, org) }
const GENERICO = { status: 403, body: { error: 'No autorizado' } }
const es403 = r => !r.ok && r.response.status === 403 && JSON.stringify(r.response.body) === JSON.stringify(GENERICO.body)

correr(async () => {
  console.log('requireTeamAccess (checklist del líder)')
  mundo()
  await prueba('un líder pasa en SU equipo', async () => { assert.equal((await acceso('ana.lidera@ejemplo.test', TA)).ok, true) })
  await prueba('un líder de otro equipo recibe el 403 genérico (y no puede tocar el checklist de A)', async () => { assert.ok(es403(await acceso('beto.liderb@ejemplo.test', TA))); assert.ok(es403(await acceso('ana.lidera@ejemplo.test', TB))) })
  await prueba('una persona sin rol (aunque esté en el equipo, sin ser líder) recibe el 403 genérico', async () => { assert.ok(es403(await acceso('cami.sinrol@ejemplo.test', TA))) })
  await prueba('un correo que no es de nadie, y uno de otra organización con su propio equipo, reciben el 403 genérico', async () => { assert.ok(es403(await acceso('nadie@ejemplo.test', TA))); assert.ok(es403(await acceso('fer.lider-x@ejemplo.test', TA))); assert.ok(es403(await acceso('fer.lider-x@ejemplo.test', TX, ORG))) })
  await prueba('el administrador pasa en cualquier equipo', async () => { assert.equal((await acceso('dani.admin@ejemplo.test', TA)).ok, true); assert.equal((await acceso('dani.admin@ejemplo.test', TB)).ok, true) })
  await prueba('el administrador de un equipo hereda a los hijos (como siempre); el LÍDER no hereda a los equipos hijos', async () => {
    assert.equal((await acceso('gus.admina@ejemplo.test', TA1)).ok, true, 'is_team_admin sube por el árbol')
    assert.ok(es403(await acceso('ana.lidera@ejemplo.test', TA1)), 'is_team_leader es del equipo exacto')
  })
  await prueba('quien perdió su fila de team_admins y no lidera nada (administradora sin la fila) ya no pasa por requireTeamAccess', async () => { assert.ok(es403(await acceso('eli.exadmin@ejemplo.test', TA))) })
  await prueba('sin sesión: 401', async () => { const r = await acceso(null, TA); assert.equal(r.ok, false); assert.equal(r.response.status, 401) })
  await prueba('el correo se compara sin distinguir mayúsculas', async () => { assert.equal((await acceso('ANA.LIDERA@EJEMPLO.TEST', TA)).ok, true) })
  await prueba('todos los rechazos de un líder o de una persona sin rol son IDÉNTICOS entre sí (no se distingue el motivo)', async () => {
    const a = await acceso('beto.liderb@ejemplo.test', TA), b = await acceso('cami.sinrol@ejemplo.test', TA), c = await acceso('nadie@ejemplo.test', TA)
    assert.deepEqual(a.response, b.response); assert.deepEqual(b.response, c.response)
  })

  console.log('requireLiderDeLaSesion (rutas /api/lider/*)')
  const lider = async email => { sesion = { email }; return requireLiderDeLaSesion() }
  await prueba('un líder: ok, con SUS equipos (no los de otro); la organización sale de la sesión', async () => {
    const r = await lider('ana.lidera@ejemplo.test'); assert.equal(r.ok, true); assert.equal(r.esAdmin, false); assert.equal(r.organizationId, ORG); assert.deepEqual([...r.equiposLiderados], [TA])
    const o = await lider('beto.liderb@ejemplo.test'); assert.deepEqual([...o.equiposLiderados], [TB])
  })
  await prueba('un administrador: ok y esAdmin; una persona sin rol: 403 genérico; sin sesión: 401', async () => {
    const d = await lider('dani.admin@ejemplo.test'); assert.equal(d.ok, true); assert.equal(d.esAdmin, true)
    const c = await lider('cami.sinrol@ejemplo.test'); assert.equal(c.ok, false); assert.equal(c.response.status, 403)
    const n = await lider(null); assert.equal(n.ok, false); assert.equal(n.response.status, 401)
  })
  await prueba('dos personas con el mismo correo (solo cambian las mayúsculas) no se adivinan: 403', async () => { const r = await lider('hana.dos@ejemplo.test'); assert.equal(r.ok, false); assert.equal(r.response.status, 403) })
  await prueba('ninguna de estas comprobaciones escribe en la base', async () => { assert.equal(estado.escrituras.length, 0) })
  console.log('equipos archivados (migración 059): el código se comporta IGUAL con las funciones de hoy y con las de la 059')
  const ARCH_ADMIN = 'dani.admin@ejemplo.test'
  for (const modo of [false, true]) {
    const et = modo ? 'con las funciones de la 059' : 'con las funciones de HOY (sin filtro)'
    await prueba(`${et}: quien lidera SOLO un equipo archivado recibe 403 genérico en requireTeamAccess y en requireLiderDeLaSesion`, async () => {
      post059 = modo; mundo()
      assert.ok(es403(await acceso('ivo.soloarchivado@ejemplo.test', TARCH)), 'requireTeamAccess')
      const r = await lider('ivo.soloarchivado@ejemplo.test'); assert.equal(r.ok, false); assert.equal(r.response.status, 403); assert.deepEqual(r.response.body, GENERICO.body)
      assert.deepEqual(r.response, (await lider('cami.sinrol@ejemplo.test')).response, 'mismo rechazo que una persona sin rol: no se distingue el motivo')
    })
    await prueba(`${et}: quien lidera un equipo activo y uno archivado conserva el activo y pierde el archivado`, async () => {
      post059 = modo; mundo()
      assert.equal((await acceso('lia.activoyarchivado@ejemplo.test', TA)).ok, true); assert.ok(es403(await acceso('lia.activoyarchivado@ejemplo.test', TARCH)))
      const r = await lider('lia.activoyarchivado@ejemplo.test'); assert.equal(r.ok, true); assert.deepEqual([...r.equiposLiderados], [TA])
    })
    await prueba(`${et}: el administrador no cambia (pasa en el equipo archivado por is_team_admin y por requireLiderDeLaSesion); los líderes de equipos activos tampoco`, async () => {
      post059 = modo; mundo()
      assert.equal((await acceso(ARCH_ADMIN, TARCH)).ok, true); const d = await lider(ARCH_ADMIN); assert.equal(d.ok, true); assert.equal(d.esAdmin, true)
      assert.equal((await acceso('ana.lidera@ejemplo.test', TA)).ok, true); assert.deepEqual([...(await lider('ana.lidera@ejemplo.test')).equiposLiderados], [TA])
    })
  }
  await prueba('si falla la lectura de equipos: requireTeamAccess le cierra al líder con 503 (nunca pasa); requireLiderDeLaSesion queda como antes del cambio (la ruta responde su propio error y equipoDeLaPersona bloquea la escritura); el administrador no se afecta', async () => {
    post059 = false; mundo(); estado.fallan.add('teams')
    try {
      const a = await acceso('ana.lidera@ejemplo.test', TA); assert.equal(a.ok, false); assert.equal(a.response.status, 503)
      const l = await lider('ana.lidera@ejemplo.test'); assert.equal(l.ok, true); assert.deepEqual([...l.equiposLiderados], [TA], 'igual que antes de este cambio')
      assert.equal((await acceso(ARCH_ADMIN, TA)).ok, true); assert.equal((await lider(ARCH_ADMIN)).ok, true)
    } finally { estado.fallan.delete('teams') }
  })
  await prueba('la migración 059: «EJECUTADA», filtra archivados en las DOS funciones y su vuelta atrás es EXACTAMENTE la definición de la 023', async () => {
    const fs = require('fs'); const m059 = fs.readFileSync(path.join(RAIZ, 'migrations/059-lideres-de-equipos-archivados.sql'), 'utf8'), m023 = fs.readFileSync(path.join(RAIZ, 'migrations/023-organization-roles.sql'), 'utf8')
    assert.ok(/ESTADO: EJECUTADA por Claudia el 2026-12-12/.test(m059) && !/NO EJECUTAR/.test(m059), 'encabezado «EJECUTADA», sin «NO EJECUTAR»')
    const norm = t => t.replace(/\s+/g, ' ').trim()
    const fn = (t, nombre) => { const i = t.indexOf(`create or replace function ${nombre}(`); assert.ok(i >= 0, nombre); return norm(t.slice(i, t.indexOf('$$;', i) + 3)) }
    const sinComentario = m059.split('\n').filter(l => /^--   /.test(l)).map(l => l.replace(/^--   /, '')).join('\n')
    for (const nombre of ['is_team_leader', 'is_any_team_leader']) {
      assert.equal(fn(sinComentario, nombre), fn(m023, nombre), `la vuelta atrás de ${nombre} es la definición de la 023`)
      const nueva = fn(m059.split('-- VUELTA ATRÁS')[0], nombre); assert.ok(/join teams t on t\.id = tm\.team_id/.test(nueva) && /and t\.archived_at is null/.test(nueva), `${nombre} filtra archivados`)
      assert.equal(norm(nueva.replace(/join teams t on t\.id = tm\.team_id /, '').replace(/ and t\.archived_at is null/, '')), fn(m023, nombre), `${nombre}: fuera del filtro, idéntica a la 023`)
    }
    assert.ok(!/(drop|alter|delete|truncate|insert|update)\s/i.test(m059.split('\n').filter(l => !/^\s*--/.test(l)).join('\n')), 'solo create or replace function')
  })
  post059 = false

  console.log('checklist del líder: TODA acción de escritura, con la autorización REAL (requireTeamAccess)')
  const { ejecutarComoLider } = require(resolver(path.join(RAIZ, 'lib/admin/checklistLider')))
  const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
  const CK = U(1), G1 = U(2), I1 = U(3), I2 = U(4)
  const montar = () => {
    mundo(); db.team_tools = [{ id: U(9), team_id: TA, tool_type: 'checklist', label: 'Montaje', sort_order: 1 }]
    db.service_checklists = [{ id: CK, service_id: U(8), team_id: TA, team_tool_id: U(9) }]
    db.service_checklist_groups = [{ id: G1, service_checklist_id: CK, team_position_id: null, titulo: 'Bloque', sort_order: 1 }]
    db.service_checklist_items = [{ id: I1, service_checklist_id: CK, group_id: G1, team_position_id: null, texto: 'Uno', checked: false, sort_order: 1 }, { id: I2, service_checklist_id: CK, group_id: G1, team_position_id: null, texto: 'Dos', checked: true, checked_by_member_id: 'm-ana', checked_at: '2099-01-01T10:00:00Z', sort_order: 2 }]
    db.services = [{ id: U(8), organization_id: ORG }]
  }
  const autorizador = async (teamId, orgId) => { const a = await requireTeamAccess(teamId, orgId); return a.ok ? { ok: true, memberId: null, esAdmin: false } : { ok: false, status: a.response.status } }
  const ESCRITURAS = [
    { accion: 'crear-item', checklistId: CK, grupoId: G1, texto: 'x' }, { accion: 'crear-grupo', checklistId: CK, positionId: null, titulo: 'x' }, { accion: 'renombrar-grupo', grupoId: G1, titulo: 'x' }, { accion: 'eliminar-grupo', grupoId: G1, conItems: true },
    { accion: 'editar-item', itemId: I1, texto: 'x' }, { accion: 'mover-item', itemId: I1, grupoId: G1 }, { accion: 'eliminar-item', itemId: I1 }, { accion: 'duplicar-item', itemId: I1 }, { accion: 'marcar', itemId: I1, checked: false },
    { accion: 'marcar-grupo', grupoId: G1, checked: false }, { accion: 'ordenar-items', checklistId: CK, positionId: null, grupoId: G1, ids: [I2, I1] }, { accion: 'ordenar-grupos', checklistId: CK, positionId: null, ids: [G1] },
    { accion: 'mover-items', itemIds: [I1, I2], grupoId: G1 }, { accion: 'marcar-items', itemIds: [I1, I2], checked: false }, { accion: 'eliminar-items', itemIds: [I1, I2] }, { accion: 'plantilla-aplicar', checklistId: CK },
    { accion: 'asignar-item', itemId: I1, memberId: U(50) }, { accion: 'asignar-items', itemIds: [I1, I2], memberId: U(50) }, { accion: 'asignar-items', itemIds: [I1, I2], memberId: null },
  ]
  const intentar = async (email, e) => { sesion = { email }; return ejecutarComoLider({ from }, autorizador, e) }
  await prueba('líder de OTRO equipo, voluntario (en el equipo, sin ser líder), correo desconocido, líder de otra organización: 403 genérico en TODA escritura y no cambia nada', async () => {
    montar(); const antes = JSON.stringify([db.service_checklist_items, db.service_checklist_groups]); estado.escrituras.length = 0
    for (const email of ['beto.liderb@ejemplo.test', 'cami.sinrol@ejemplo.test', 'nadie@ejemplo.test', 'fer.lider-x@ejemplo.test', 'ivo.soloarchivado@ejemplo.test']) for (const e of ESCRITURAS) { const r = await intentar(email, e); assert.deepEqual([r.status, r.body], [403, GENERICO.body], `${email} ${e.accion}`) }
    assert.equal(JSON.stringify([db.service_checklist_items, db.service_checklist_groups]), antes, 'nada cambió'); assert.equal(estado.escrituras.length, 0, 'ni una escritura') })
  await prueba('sin sesión: 401 en TODA escritura (también en lectura) y no cambia nada', async () => {
    montar(); const antes = JSON.stringify([db.service_checklist_items, db.service_checklist_groups]); estado.escrituras.length = 0
    for (const e of [...ESCRITURAS, { accion: 'leer', servicio: U(8), herramienta: U(9) }]) { const r = await intentar(null, e); assert.equal(r.status, 401, e.accion) }
    assert.equal(JSON.stringify([db.service_checklist_items, db.service_checklist_groups]), antes); assert.equal(estado.escrituras.length, 0) })
  await prueba('el líder de ESE equipo y el administrador sí pasan (alcance: solo su equipo); un lote con un ítem de otro equipo se rechaza entero aunque quien llama lidere el suyo', async () => {
    montar(); for (const email of ['ana.lidera@ejemplo.test', 'dani.admin@ejemplo.test']) { const r = await intentar(email, { accion: 'editar-item', itemId: I1, texto: 'Cambiado' }); assert.equal(r.status, 200, email); assert.equal(db.service_checklist_items.find(i => i.id === I1).texto, 'Cambiado'); db.service_checklist_items.find(i => i.id === I1).texto = 'Uno' }
    db.team_tools.push({ id: U(19), team_id: TB, tool_type: 'checklist', label: 'B', sort_order: 1 }); db.service_checklists.push({ id: U(11), service_id: U(8), team_id: TB, team_tool_id: U(19) }); db.service_checklist_items.push({ id: U(13), service_checklist_id: U(11), group_id: null, team_position_id: null, texto: 'De B', checked: false, sort_order: 1 })
    const antes = JSON.stringify(db.service_checklist_items); for (const e of [{ accion: 'eliminar-items', itemIds: [I1, U(13)] }, { accion: 'marcar-items', itemIds: [U(13), I1], checked: true }, { accion: 'mover-items', itemIds: [I1, U(13)], grupoId: G1 }, { accion: 'asignar-items', itemIds: [I1, U(13)], memberId: null }]) assert.equal((await intentar('ana.lidera@ejemplo.test', e)).status, 403, e.accion)
    assert.equal((await intentar('ana.lidera@ejemplo.test', { accion: 'editar-item', itemId: U(13), texto: 'x' })).status, 403, 'ni uno suelto del equipo B'); assert.equal((await intentar('ana.lidera@ejemplo.test', { accion: 'asignar-item', itemId: U(13), memberId: null })).status, 403, 'ni asignar uno suelto del equipo B'); assert.equal(JSON.stringify(db.service_checklist_items), antes) })
  await prueba('el voluntario solo MARCA lo suyo por el portal: las rutas del portal no ofrecen ninguna de las acciones de edición, y la ruta de edición exige ser líder o administrador del equipo', async () => {
    const fs = require('fs'), sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
    const marcar = sinCom(fs.readFileSync(path.join(RAIZ, 'app/api/portal/checklist/marcar/route.ts'), 'utf8')), leerR = sinCom(fs.readFileSync(path.join(RAIZ, 'app/api/portal/checklist/route.ts'), 'utf8')), serv = sinCom(fs.readFileSync(path.join(RAIZ, 'lib/portal/checklistServidor.ts'), 'utf8')), adm = sinCom(fs.readFileSync(path.join(RAIZ, 'app/api/admin/checklist/route.ts'), 'utf8'))
    assert.ok(!/export async function (PUT|PATCH|DELETE)/.test(marcar + leerR) && !/export async function POST/.test(leerR), 'el portal: leer (GET) y marcar (POST) y nada más')
    assert.ok(/portal\/checklist\/marcar/.test('portal/checklist/marcar') && /marcarItemMusico\(createAdminSupabase\(\), auth\.identity\.memberId, b\?\.itemId, b\?\.checked\)/.test(marcar), 'solo itemId y checked; la persona sale de la sesión')
    for (const a of ['crear-item', 'editar-item', 'mover-item', 'eliminar-item', 'duplicar-item', 'ordenar-items', 'mover-items', 'eliminar-items', 'asignar-item', 'asignar-items', 'crear-grupo', 'eliminar-grupo', 'plantilla-aplicar']) assert.ok(!serv.includes(`'${a}'`), `el portal no conoce ${a}`)
    assert.ok(/requireTeamAccess\(teamId, orgId\)/.test(adm), 'la ruta de edición exige requireTeamAccess') })
  terminar()
})
