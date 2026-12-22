// Cuántas consultas SEGUIDAS (una espera a la otra) hace leer el checklist del líder, y que las comprobaciones de permiso siguen yendo primero. Cuenta oleadas: consultas que salen en el mismo momento son una. Correr: `node tests/portal/checklist-consultas.test.js`
const { assert, db, ID, S, mundo, estado, prueba, terminar, correr, from, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const L = require(resolver(path.join(RAIZ, 'lib/admin/checklistLider')))
const U = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, { O1, TA, P1, P2 } = ID, TOOL = U(210), TOOL_T = U(211), CL = U(220)
let oleadas, abiertas
// cada consulta tarda un turno del reloj: las que salen juntas quedan en la misma oleada
const admin = { from: tabla => { const q = from(tabla); const then = q.then; q.then = (ok, mal) => { if (abiertas === 0) oleadas.push([]); abiertas++; oleadas[oleadas.length - 1].push(tabla); return new Promise(r => setTimeout(r, 2)).then(() => { abiertas-- ; return new Promise((a, b) => then.call(q, a, b)) }).then(ok, mal) }; return q } }
const autorizar = ok => async () => { oleadas.push(['permiso']); await new Promise(r => setTimeout(r, 2)); return ok ? { ok: true, memberId: O1 } : { ok: false, status: 403 } }
const leer = (extra = {}, ok = true) => { oleadas = []; abiertas = 0; return L.ejecutarComoLider(admin, autorizar(ok), { accion: 'leer', servicio: S(1), herramienta: TOOL, ...extra }) }
const escenario = () => { mundo(); db.team_tools = [{ id: TOOL, team_id: TA, tool_type: 'checklist', sort_order: 1 }, { id: TOOL_T, team_id: ID.TT, tool_type: 'checklist', sort_order: 1 }]; db.service_checklists = [{ id: CL, service_id: S(1), team_id: TA, team_tool_id: TOOL }]; db.service_checklist_groups = []
  db.service_checklist_items = [{ id: U(301), service_checklist_id: CL, group_id: null, team_position_id: P1, texto: 'Cables', checked: true, checked_by_member_id: O1, checked_at: '2099-01-04T13:30:00Z', sort_order: 1 }] }

correr(async () => {
  await prueba('seis oleadas además del permiso: herramienta → equipo → PERMISO → comprobaciones del recurso (juntas) → datos (juntos) → grupos e ítems (juntos) → nombres', async () => {
    escenario(); const r = await leer(); assert.equal(r.status, 200); assert.ok(JSON.stringify(r.body).includes('Cables'))
    assert.deepEqual(oleadas.map(o => o.slice().sort()), [['team_tools'], ['teams'], ['permiso'], ['services', 'team_tools', 'teams'], ['banda_assignments', 'invitations', 'service_checklists', 'service_position_slots', 'team_positions'], ['service_checklist_groups', 'service_checklist_items'], ['members']]) })
  await prueba('sin permiso no se lee NADA más; con un recurso ajeno (servicio de otra organización) tampoco se lee ningún dato del checklist', async () => {
    escenario(); assert.equal((await leer({}, false)).status, 403); assert.deepEqual(oleadas, [['team_tools'], ['teams'], ['permiso']])
    assert.equal((await leer({ servicio: ID.AJ.service })).status, 403); assert.equal(oleadas.length, 4); assert.ok(!oleadas.flat().some(t => /service_checklist|banda|invitations|members/.test(t))) })
  await prueba('la nómina de OTROS equipos del mismo servicio no aparece aunque se lea completa; si falla esa lectura, error y ningún dato', async () => {
    escenario(); const ajeno = db.members.find(m => m.id === ID.O2); ajeno.nombre = 'AjenoDeTecnica'; db.banda_assignments = db.banda_assignments.concat({ id: 'x', service_id: S(1), member_id: ID.O2, team_position_id: P2, slot_index: 1 }, { id: 'y', service_id: S(1), member_id: ID.O2, team_position_id: null, slot_index: 1 })
    const antes = JSON.stringify((await leer()).body); assert.ok(!antes.includes('AjenoDeTecnica')); estado.fallan.add('banda_assignments'); const r = await leer(); estado.fallan.clear(); assert.equal(r.status, 500 <= r.status ? r.status : 0); assert.ok(!JSON.stringify(r.body).includes('Cables')) })
  await prueba('la ruta: quién es y si administra se consultan juntas, DESPUÉS de requireTeamAccess', async () => {
    const t = fs.readFileSync(path.join(RAIZ, 'app/api/admin/checklist/route.ts'), 'utf8'), i = t.indexOf('await requireTeamAccess(teamId, orgId)'), j = t.indexOf("if (!a.ok) return"), k = t.indexOf('await Promise.all([findMemberByEmail(a.email, admin), createServerSupabase().rpc(\'is_org_admin\''); assert.ok(i > 0 && i < j && j < k) })
  terminar()
})
