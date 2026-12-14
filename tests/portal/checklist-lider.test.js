// Checklist por posición, lado del LÍDER (servidor): quién puede qué, armar desde cero, grupos, ítems, mover, marcar, estados. Contra la «base» simulada del banco. Correr: `node tests/portal/checklist-lider.test.js`
const { assert, db, ID, S, mundo, prueba, terminar, correr, from, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const L = require(resolver(path.join(RAIZ, 'lib/admin/checklistLider'))), SV = require(resolver(path.join(RAIZ, 'lib/portal/checklistServidor')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), sinCom = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const U = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`
const admin = { from }
const { ME, O1, TA, TT, P1, P2 } = ID, G33 = U(33), TOOL_A = U(210), TOOL_T = U(211), TOOL_S = U(212), CL_A = U(220), CL_T = U(221), ORG = ID.ORG
const equipos = new Set()
const autorizar = async (teamId) => (equipos.has(teamId) ? { ok: true, memberId: O1 } : { ok: false, status: 403 })      // quien llama es O1 (líder)
const llamar = e => L.ejecutarComoLider(admin, autorizar, e)
const items = () => db.service_checklist_items, it = id => items().find(i => i.id === id)

function escenario(lideraA = true) {
  mundo(); equipos.clear(); if (lideraA) equipos.add(TA)
  db.team_tools = [{ id: TOOL_A, team_id: TA, tool_type: 'checklist', label: 'Montaje', sort_order: 1 }, { id: TOOL_T, team_id: TT, tool_type: 'checklist', label: 'Técnica', sort_order: 1 }, { id: TOOL_S, team_id: TA, tool_type: 'setlist', label: null, sort_order: 2 }]
  db.service_checklists = [{ id: CL_A, service_id: S(1), team_id: TA, team_tool_id: TOOL_A }, { id: CL_T, service_id: S(1), team_id: TT, team_tool_id: TOOL_T }]
  db.service_checklist_groups = [{ id: U(230), service_checklist_id: CL_A, team_position_id: P1, titulo: 'Antes del servicio', sort_order: 1 }, { id: U(231), service_checklist_id: CL_A, team_position_id: G33, titulo: 'Guitarra', sort_order: 1 }, { id: U(232), service_checklist_id: CL_A, team_position_id: null, titulo: 'Varios', sort_order: 1 }, { id: U(233), service_checklist_id: CL_T, team_position_id: P2, titulo: 'Antes', sort_order: 1 }]
  const mk = (n, cl, g, pos, texto, extra = {}) => ({ id: U(300 + n), service_checklist_id: cl, group_id: g, team_position_id: pos, texto, checked: false, checked_by_member_id: null, checked_at: null, sort_order: n, ...extra })
  db.service_checklist_items = [mk(1, CL_A, U(230), P1, 'Cables de la voz'), mk(2, CL_A, U(230), P1, 'Probar micrófono', { checked: true, checked_by_member_id: O1, checked_at: '2099-01-04T13:30:00Z' }), mk(3, CL_A, U(231), G33, 'Afinar guitarra'), mk(4, CL_A, U(232), null, 'Cerrar la bodega'), mk(5, CL_T, U(233), P2, 'Encender el teclado')]
  db.members.find(m => m.id === O1).apellido = 'Prueba'
}
let nUuid = 500
const uuidear = () => { for (const t of ['service_checklist_groups', 'service_checklist_items', 'service_checklists']) for (const f of db[t]) if (!/^[0-9a-f]{8}-/.test(f.id)) f.id = U(nUuid++) }      // el banco numera lo que inserta («n1-0»); la base real pone uuid
const textos = r => JSON.stringify(r.body)
const nombresPos = r => r.body.posiciones.map(p => p.nombre)
const pos = (r, id) => r.body.posiciones.find(p => p.positionId === id)

correr(async () => {
  await prueba('leer como líder: ve TODAS las posiciones del equipo con su estado, sus ítems (también los de una posición sin persona) y «General»; solo su equipo', async () => {
    escenario(); const r = await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }); assert.equal(r.status, 200)
    assert.ok(nombresPos(r).includes('Voz 2') && nombresPos(r).includes('Guitarra acústica') && nombresPos(r).includes('General')); assert.equal(pos(r, P1).estado, 'confirmada'); assert.equal(pos(r, G33).estado, 'sin-persona', 'nadie en Guitarra: aviso ámbar'); assert.equal(r.body.total, 4)
    assert.ok(textos(r).includes('Afinar guitarra') && textos(r).includes('Cerrar la bodega') && !textos(r).includes('Encender el teclado'), 've todo lo de su equipo y nada de otro'); assert.ok(pos(r, P1).confirmadas.length >= 1)
    const m = pos(r, P1).grupos.flatMap(g => g.items).find(i => i.checked); assert.equal(m.marca.yo, true, 'la marca del propio líder se reconoce'); assert.equal(typeof m.marca.hora, 'string') })
  await prueba('un líder NO toca el checklist de otro equipo: leer, marcar, crear, mover, borrar → 403 sin cambiar nada; ids de otro equipo se tratan igual que uno inexistente', async () => {
    escenario(); const antes = JSON.stringify([db.service_checklist_items, db.service_checklist_groups, db.service_checklists])
    const ajeno = { status: 403, body: { error: 'No autorizado' } }
    for (const e of [{ accion: 'leer', servicio: S(1), herramienta: TOOL_T }, { accion: 'marcar', itemId: U(305), checked: true }, { accion: 'editar-item', itemId: U(305), texto: 'x' }, { accion: 'eliminar-item', itemId: U(305) }, { accion: 'mover-item', itemId: U(305), grupoId: null }, { accion: 'crear-item', checklistId: CL_T, grupoId: null, positionId: P2, texto: 'x' }, { accion: 'crear-grupo', checklistId: CL_T, positionId: P2, titulo: 'x' }, { accion: 'renombrar-grupo', grupoId: U(233), titulo: 'x' }, { accion: 'eliminar-grupo', grupoId: U(233) }, { accion: 'crear-checklist', servicio: S(1), herramienta: TOOL_T }]) {
      const r = await llamar(e); assert.deepEqual([r.status, r.body], [ajeno.status, ajeno.body], e.accion) }
    assert.equal(JSON.stringify([db.service_checklist_items, db.service_checklist_groups, db.service_checklists]), antes, 'nada cambió')
    for (const e of [{ accion: 'marcar', itemId: U(399), checked: true }, { accion: 'leer', servicio: S(1), herramienta: U(999) }, { accion: 'borrar-todo' }, null]) { const r = await llamar(e); assert.deepEqual([r.status, r.body], [403, ajeno.body], 'inexistente o desconocido: igual de genérico') }
    const h = await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_S }); assert.equal(h.status, 403, 'una herramienta que no es checklist') })
  await prueba('el admin (autorizado en los dos equipos) sí puede; mezclar recursos de otro checklist o posiciones de otro equipo se rechaza (400) aunque el líder sea de uno de ellos', async () => {
    escenario(); equipos.add(TT); assert.equal((await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_T })).status, 200); equipos.delete(TT)
    const antes = JSON.stringify([db.service_checklist_items, db.service_checklist_groups])
    for (const e of [{ accion: 'crear-item', checklistId: CL_A, grupoId: U(233), texto: 'x' }, { accion: 'mover-item', itemId: U(301), grupoId: U(233) }, { accion: 'crear-grupo', checklistId: CL_A, positionId: P2, titulo: 'x' }, { accion: 'crear-item', checklistId: CL_A, grupoId: null, positionId: P2, texto: 'x' }, { accion: 'crear-item', checklistId: CL_A, grupoId: 'no-es-id', texto: 'x' }]) assert.equal((await llamar(e)).status, 400, JSON.stringify(e))
    assert.equal(JSON.stringify([db.service_checklist_items, db.service_checklist_groups]), antes) })
  await prueba('armar DESDE CERO: un equipo sin checklist en este servicio lo crea (una sola vez), queda vacío y listo para añadir ítems; no sirve con un servicio de otra organización', async () => {
    escenario(); db.service_checklists = db.service_checklists.filter(c => c.id !== CL_A); db.service_checklist_groups = db.service_checklist_groups.filter(g => g.service_checklist_id !== CL_A); db.service_checklist_items = db.service_checklist_items.filter(i => i.service_checklist_id !== CL_A)
    const vacio = await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }); assert.equal(vacio.body.sinChecklist, true); assert.equal(vacio.body.checklistId, null)
    const c = await llamar({ accion: 'crear-checklist', servicio: S(1), herramienta: TOOL_A }); assert.equal(c.status, 200); assert.equal(c.body.sinChecklist, false); assert.equal(c.body.total, 0)
    const fila = db.service_checklists.filter(x => x.service_id === S(1) && x.team_tool_id === TOOL_A); assert.equal(fila.length, 1); assert.equal(fila[0].team_id, TA)
    await llamar({ accion: 'crear-checklist', servicio: S(1), herramienta: TOOL_A }); assert.equal(db.service_checklists.filter(x => x.team_tool_id === TOOL_A).length, 1, 'idempotente: no duplica')
    assert.equal((await llamar({ accion: 'crear-checklist', servicio: ID.AJ.service, herramienta: TOOL_A })).status, 403, 'servicio de otra organización') })
  await prueba('armar: «Nueva sección» en una posición, «Añadir ítem» dentro de la sección, suelto en la posición y en «General»; textos vacíos o largos se rechazan', async () => {
    escenario(); const g = await llamar({ accion: 'crear-grupo', checklistId: CL_A, positionId: G33, titulo: '  Al   terminar ' }); assert.equal(g.status, 200)
    uuidear(); const nuevo = db.service_checklist_groups.find(x => x.titulo === 'Al terminar'); assert.ok(nuevo && nuevo.team_position_id === G33 && nuevo.service_checklist_id === CL_A, 'título limpio, en esa posición'); assert.ok(nuevo.sort_order >= 2)
    const a = await llamar({ accion: 'crear-item', checklistId: CL_A, grupoId: nuevo.id, texto: 'Guardar las cuerdas' }); const i1 = items().find(i => i.texto === 'Guardar las cuerdas'); assert.deepEqual([i1.group_id, i1.team_position_id, i1.checked], [nuevo.id, G33, false], 'la posición sale del grupo'); assert.ok(textos(a).includes('Guardar las cuerdas'))
    await llamar({ accion: 'crear-item', checklistId: CL_A, grupoId: null, positionId: P1, texto: 'Suelto en Voz' }); const i2 = items().find(i => i.texto === 'Suelto en Voz'); assert.deepEqual([i2.group_id, i2.team_position_id], [null, P1])
    await llamar({ accion: 'crear-item', checklistId: CL_A, grupoId: null, positionId: null, texto: 'Para el líder' }); const i3 = items().find(i => i.texto === 'Para el líder'); assert.deepEqual([i3.group_id, i3.team_position_id], [null, null], '«General»')
    const antes = items().length; for (const texto of ['', '   ', 'x'.repeat(L.MAX_TEXTO + 1), 5, null]) assert.equal((await llamar({ accion: 'crear-item', checklistId: CL_A, grupoId: null, positionId: null, texto })).status, 400); assert.equal((await llamar({ accion: 'crear-grupo', checklistId: CL_A, positionId: null, titulo: 'x'.repeat(L.MAX_TITULO + 1) })).status, 400); assert.equal(items().length, antes) })
  await prueba('grupos: renombrar; eliminar una sección con ítems NO borra los ítems (quedan sueltos en su posición y el líder los sigue viendo)', async () => {
    escenario(); await llamar({ accion: 'renombrar-grupo', grupoId: U(230), titulo: 'Antes de las 9:30' }); assert.equal(db.service_checklist_groups.find(g => g.id === U(230)).titulo, 'Antes de las 9:30'); assert.equal((await llamar({ accion: 'renombrar-grupo', grupoId: U(230), titulo: ' ' })).status, 400)
    const r = await llamar({ accion: 'eliminar-grupo', grupoId: U(230) }); assert.equal(r.status, 200); assert.ok(!db.service_checklist_groups.some(g => g.id === U(230)))
    assert.ok(items().some(i => i.id === U(301)) && items().some(i => i.id === U(302)), 'los ítems siguen en la base'); const voz = pos(r, P1).grupos.flatMap(g => g.items).map(i => i.texto); assert.deepEqual(voz.sort(), ['Cables de la voz', 'Probar micrófono'], 'y el líder los ve en su posición (sin sección)') })
  await prueba('mover ítem: a un grupo de OTRA posición (cambia de posición), a «General» o dentro de la misma; lo marcado conserva quién y cuándo; el músico de la posición anterior deja de verlo', async () => {
    escenario(); const guardada = { checked: it(U(302)).checked, por: it(U(302)).checked_by_member_id, hora: it(U(302)).checked_at }
    const antes = await SV.leerChecklistMusico(admin, ME, S(1), TOOL_A); assert.ok(JSON.stringify(antes.body).includes('Probar micrófono'), 'antes lo ve la persona de Voz 2')
    const r = await llamar({ accion: 'mover-item', itemId: U(302), grupoId: U(231) }); assert.equal(r.status, 200); assert.deepEqual([it(U(302)).group_id, it(U(302)).team_position_id], [U(231), G33])
    assert.deepEqual({ checked: it(U(302)).checked, por: it(U(302)).checked_by_member_id, hora: it(U(302)).checked_at }, guardada, 'lo marcado conserva su marca'); assert.ok(pos(r, G33).grupos.flatMap(g => g.items).some(i => i.id === U(302) && i.checked))
    const despues = await SV.leerChecklistMusico(admin, ME, S(1), TOOL_A); assert.ok(!JSON.stringify(despues.body).includes('Probar micrófono'), 'la persona de la posición anterior deja de verlo')
    await llamar({ accion: 'mover-item', itemId: U(301), grupoId: null }); assert.deepEqual([it(U(301)).group_id, it(U(301)).team_position_id], [null, null], '«General»'); assert.ok(!JSON.stringify((await SV.leerChecklistMusico(admin, ME, S(1), TOOL_A)).body).includes('Cables de la voz'))
    await llamar({ accion: 'mover-item', itemId: U(301), grupoId: U(230) }); assert.equal(it(U(301)).team_position_id, P1, 'vuelve a Voz 2: la persona lo ve de nuevo'); assert.ok(JSON.stringify((await SV.leerChecklistMusico(admin, ME, S(1), TOOL_A)).body).includes('Cables de la voz')) })
  await prueba('editar y eliminar ítems; el líder marca y desmarca CUALQUIER ítem (también «General») y queda quién y cuándo', async () => {
    escenario(); await llamar({ accion: 'editar-item', itemId: U(301), texto: ' Cables  nuevos ' }); assert.equal(it(U(301)).texto, 'Cables nuevos'); assert.equal((await llamar({ accion: 'editar-item', itemId: U(301), texto: '' })).status, 400)
    for (const id of [U(301), U(303), U(304)]) { const r = await llamar({ accion: 'marcar', itemId: id, checked: true }); assert.equal(r.status, 200); assert.deepEqual([it(id).checked, it(id).checked_by_member_id], [true, O1]); assert.ok(!Number.isNaN(Date.parse(it(id).checked_at))) }
    await llamar({ accion: 'marcar', itemId: U(304), checked: false }); assert.deepEqual([it(U(304)).checked, it(U(304)).checked_by_member_id, it(U(304)).checked_at], [false, null, null]); assert.equal((await llamar({ accion: 'marcar', itemId: U(304), checked: 'si' })).status, 400)
    const e = await llamar({ accion: 'eliminar-item', itemId: U(303) }); assert.equal(e.status, 200); assert.ok(!items().some(i => i.id === U(303))); assert.ok(!textos(e).includes('Afinar guitarra')) })
  await prueba('estados: «Sin persona este domingo» (nadie o declinó), «Pendiente de confirmar» (solo convocados sin responder) y confirmada; una posición sin cupo y sin nadie no aparece', async () => {
    escenario(); const inv = (m) => db.invitations.find(i => i.service_id === S(1) && i.member_id === m && i.team_id === TA)
    assert.equal(pos(await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }), P1).estado, 'confirmada')
    inv(ME).status = 'pendiente'; inv(O1).status = 'pendiente'; const p = pos(await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }), P1); assert.equal(p.estado, 'pendiente'); assert.equal(p.pendientes.length, 2, 'con nombres, para el líder')
    inv(ME).status = 'declinado'; inv(O1).status = 'declinado'; assert.equal(pos(await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }), P1).estado, 'sin-persona')
    db.service_position_slots.push({ service_id: S(1), team_position_id: G33, slots_needed: 0 }); const sin = await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }); assert.ok(!nombresPos(sin).includes('Guitarra acústica'), 'sin cupo y sin nadie: la posición no aparece'); assert.ok(pos(sin, null).grupos.flatMap(g => g.items).some(i => i.texto === 'Afinar guitarra'), 'sus ítems pasan a «General»: no se pierden') })
  await prueba('un líder de OTRO equipo no puede ni ver la vista de este (ni con su propio id de herramienta ni con el de este)', async () => {
    escenario(false); equipos.add(TT); assert.equal((await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A })).status, 403); assert.equal((await llamar({ accion: 'marcar', itemId: U(301), checked: true })).status, 403); assert.equal(it(U(301)).checked, false) })
  await prueba('la ruta autoriza con requireTeamAccess sobre el equipo del recurso, saca la persona de la sesión, usa la llave de servicio y no abre tablas', async () => {
    const c = sinCom(leer('app/api/admin/checklist/route.ts')); assert.ok(/requireTeamAccess\(teamId, orgId\)/.test(c) && /findMemberByEmail\(a\.email, admin\)/.test(c) && /createAdminSupabase\(\)/.test(c) && /ejecutarComoLider\(admin, autorizador\(admin\), entrada\)/.test(c)); assert.ok(!/ANON_KEY|createBrowserClient/.test(c))
    const m = sinCom(leer('lib/admin/checklistLider.ts')); assert.ok(!/ANON_KEY|createClient|createBrowserClient/.test(m)); assert.ok(/case 'leer': case 'crear-checklist'/.test(m)); assert.ok(!/e\.teamId|e\.team_id|e\.organizationId|e\.orgId/.test(m), 'el equipo y la organización NUNCA salen del cuerpo de la petición') })
  await prueba('pantalla del líder (solo teléfono): PantallaHerramienta dibuja ChecklistLider en lugar de ChecklistTool; escritorio y tablet siguen con ChecklistTool (los ítems de allí caen en «General»); acciones por /api/admin/checklist, sin escrituras directas', async () => {
    const ph = sinCom(leer('components/servicio-movil/PantallaHerramienta.tsx')); assert.ok(/<ChecklistLider servicioId=\{servicio\.id\} herramientaId=\{tool\.id\}/.test(ph) && !/ChecklistTool/.test(ph))
    assert.ok(/ChecklistTool/.test(sinCom(leer('components/AdminServiceView.tsx'))), 'escritorio: sin cambios'); assert.ok(!/ChecklistLider/.test(sinCom(leer('components/AdminServiceView.tsx'))))
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')); assert.ok(!/supabase/i.test(c), 'sin acceso directo a la base'); assert.ok(/fetch\(`\/api\/admin\/checklist\?servicio=/.test(c) && /fetch\('\/api\/admin\/checklist', \{ method: 'POST'/.test(c))
    assert.ok(!/setInterval|EventSource|WebSocket|\.channel\(|postgres_changes/.test(c), 'sin sondeo ni tiempo real'); assert.ok(/addEventListener\('visibilitychange', alVolver\)/.test(c))
    for (const a of ['crear-checklist', 'crear-grupo', 'renombrar-grupo', 'eliminar-grupo', 'crear-item', 'editar-item', 'mover-item', 'eliminar-item', 'marcar']) assert.ok(c.includes(`'${a}'`), a)
    assert.ok(/T\.anadirItem/.test(c) && /nuevoBloqueEn\(p\.nombre\)/.test(c) && /T\.sinPersona/.test(c) && /T\.pendiente/.test(c) && /T\.moverAOtroGrupo/.test(c) && /pasaraA\(d\.posNombre\)/.test(c), 'los botones del mockup')
    assert.ok(/i\.checked && !\(await confirmar\(confirmarEliminarMarcado/.test(c), 'confirma solo si estaba marcado'); assert.ok(/g\.items\.length > 0 && !\(await confirmar\(confirmarEliminarSeccion/.test(c))
    const t = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))); assert.equal(t.pasaraA('Luces'), 'Pasará a Luces'); assert.equal(t.confirmarEliminarMarcado, 'Este ítem ya está marcado. Si lo eliminas, se pierde quién y cuándo lo marcó.')
    assert.equal(t.confirmarEliminarSeccion('Al terminar', 2), 'Se eliminarán 2 ítems junto con el bloque «Al terminar». ¿Eliminar el bloque?'); assert.equal(t.confirmarEliminarSeccion('Al terminar', 1), 'Se eliminará 1 ítem junto con el bloque «Al terminar». ¿Eliminar el bloque?'); assert.ok(!/al instante|en vivo|tiempo real/i.test(c + sinCom(leer('lib/textos/checklist.ts')))) })
  await prueba('palabra «bloque» en el teléfono: ningún texto del checklist del líder dice «sección»', async () => {
    const t = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))); const todo = Object.values(t.TEXTOS_CHECKLIST).join(' ') + t.confirmarEliminarSeccion('X', 2) + t.confirmarEliminarSeccion('X', 1) + t.añadeA('X')
    assert.ok(!/secci[oó]n|secciones/i.test(todo), 'quedó la palabra «sección»'); assert.equal(t.TEXTOS_CHECKLIST.nuevaSeccion, 'Nuevo bloque'); assert.equal(t.TEXTOS_CHECKLIST.eliminarSeccion, 'Eliminar bloque'); assert.equal(t.TEXTOS_CHECKLIST.sinSeccion, 'Sin bloque') })
  await prueba('«Añadir ítem» va al bloque donde se toca (no al último): queda al final de ESE bloque, con la posición del bloque; el otro bloque no cambia', async () => {
    escenario(); await llamar({ accion: 'crear-grupo', checklistId: CL_A, positionId: P1, titulo: 'Al terminar' }); uuidear()
    const primero = U(230), segundo = db.service_checklist_groups.find(g => g.titulo === 'Al terminar').id
    const r = await llamar({ accion: 'crear-item', checklistId: CL_A, grupoId: primero, texto: '  Cambiar   baterías ' }); assert.equal(r.status, 200); uuidear()
    const nuevo = items().find(i => i.texto === 'Cambiar baterías'); assert.deepEqual([nuevo.group_id, nuevo.team_position_id, nuevo.checked], [primero, P1, false])
    const v = pos(r, P1), gp = v.grupos.find(g => g.id === primero), gs = v.grupos.find(g => g.id === segundo)
    assert.equal(gp.items[gp.items.length - 1].texto, 'Cambiar baterías', 'al final del bloque donde se tocó'); assert.equal(gs.items.length, 0, 'el último bloque no recibió nada')
    assert.equal((await llamar({ accion: 'crear-item', checklistId: CL_A, grupoId: primero, texto: ' \n\t ' })).status, 400, 'solo espacios no vale') })
  await prueba('pantalla: cada bloque tiene su «Añadir ítem» (visible sin modo editar) que manda SU grupo; ya no existe el destino «último bloque»', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx'))
    assert.ok(/setAgregando\(\{ clave, tipo: 'item', grupoId: g\.id \}\)/.test(c), 'el botón del bloque guarda su grupo'); assert.ok(/destinoDeAlta\(agregando\.clave, agregando\.grupoId \?\? null\)/.test(c))
    assert.ok(!/reverse\(\)/.test(c), 'sin «último bloque»'); assert.ok(/disabled=\{ocupado \|\| !texto\.trim\(\)\}/.test(c), 'texto obligatorio: sin texto no se guarda') })
  await prueba('editar el texto de un ítem YA marcado: cambia solo el texto; sigue marcado y conserva quién y cuándo; sin texto o con solo espacios se rechaza y no cambia nada', async () => {
    escenario(); const antes = { ...it(U(302)) }; assert.equal(antes.checked, true)
    const r = await llamar({ accion: 'editar-item', itemId: U(302), texto: '  Probar   el micrófono inalámbrico ' }); assert.equal(r.status, 200)
    const d = it(U(302)); assert.equal(d.texto, 'Probar el micrófono inalámbrico'); assert.deepEqual([d.checked, d.checked_by_member_id, d.checked_at, d.group_id, d.team_position_id, d.sort_order], [antes.checked, antes.checked_by_member_id, antes.checked_at, antes.group_id, antes.team_position_id, antes.sort_order], 'nada más cambió')
    const v = pos(r, P1).grupos.flatMap(g => g.items).find(i => i.id === U(302)); assert.equal(v.checked, true); assert.equal(v.marca.hora, '2099-01-04T13:30:00Z'); assert.ok(v.marca.yo, 'quién marcó se conserva')
    for (const texto of ['', '   ', null]) assert.equal((await llamar({ accion: 'editar-item', itemId: U(302), texto })).status, 400); assert.equal(it(U(302)).texto, 'Probar el micrófono inalámbrico') })
  await prueba('pantalla: la hoja «Editar ítem» (HojaBase) se abre desde «Editar texto» y tocando el ítem; guarda por editar-item sin tocar la marca; muestra «Marcado por X · hora»; ya no hay edición en línea de ítems', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), h = sinCom(leer('components/servicio-movil/HojaItemChecklist.tsx'))
    assert.ok(/setHojaItem\(i\.id\)/.test(c) && /<HojaItemChecklist/.test(c) && /accion\(\{ accion: 'editar-item', itemId: it!\.id, texto: t \}\)/.test(c)); assert.ok(!/itemEdita/.test(c))
    assert.ok(/import HojaBase from '\.\.\/admin-movil\/HojaBase'/.test(h) && /marcadoPorBanner\(marca\.quien \|\| '—', marca\.hora\)/.test(h) && /disabled=\{guardando \|\| ocupado \|\| !valor\.trim\(\)\}/.test(h)); assert.ok(!/supabase|fetch\(/i.test(h), 'la hoja no escribe nada directo')
    const t = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))); assert.equal(t.marcadoPorBanner('Ana', '10:32'), 'Marcado por Ana · 10:32') })
  await prueba('desmarcar un ítem ya hecho (desde la hoja): vuelve a pendiente y se borran quién y cuándo; el texto, el bloque y el orden no cambian; también lo puede hacer quien no tiene ficha de persona; marcar sí exige persona', async () => {
    escenario(); const antes = { ...it(U(302)) }
    const r = await llamar({ accion: 'marcar', itemId: U(302), checked: false }); assert.equal(r.status, 200)
    const d = it(U(302)); assert.deepEqual([d.checked, d.checked_by_member_id, d.checked_at], [false, null, null]); assert.deepEqual([d.texto, d.group_id, d.team_position_id, d.sort_order], [antes.texto, antes.group_id, antes.team_position_id, antes.sort_order])
    const v = pos(r, P1).grupos.flatMap(g => g.items).find(i => i.id === U(302)); assert.deepEqual([v.checked, v.marca], [false, null])
    const sinFicha = (id) => L.ejecutarComoLider(admin, async () => ({ ok: true, memberId: null }), id)
    assert.equal((await sinFicha({ accion: 'marcar', itemId: U(301), checked: true })).status, 403, 'marcar sin persona: no'); assert.equal(it(U(301)).checked, false)
    await llamar({ accion: 'marcar', itemId: U(301), checked: true }); assert.equal(it(U(301)).checked_by_member_id, O1)
    assert.equal((await sinFicha({ accion: 'marcar', itemId: U(301), checked: false })).status, 200); assert.deepEqual([it(U(301)).checked, it(U(301)).checked_by_member_id, it(U(301)).checked_at], [false, null, null])
    assert.equal((await llamar({ accion: 'marcar', itemId: U(301), checked: 'no' })).status, 400) })
  await prueba('pantalla: la hoja trae «Desmarcar» (solo si está marcado) y desmarca por la acción marcar con checked=false', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), h = sinCom(leer('components/servicio-movil/HojaItemChecklist.tsx'))
    assert.ok(/onDesmarcar=\{\(\) => accion\(\{ accion: 'marcar', itemId: it!\.id, checked: false \}\)\}/.test(c)); assert.ok(/\{marca && <div className=\{ui\.marca\}>[\s\S]*?T\.desmarcar/.test(h), 'solo dentro del aviso de marcado'); assert.equal(require(resolver(path.join(RAIZ, 'lib/textos/checklist'))).TEXTOS_CHECKLIST.desmarcar, 'Desmarcar') })
  const ordenDe = (r, posId, grupoId) => pos(r, posId).grupos.find(g => g.id === grupoId).items.map(i => i.id)
  await prueba('ordenar ítems de un bloque: el cliente manda el orden COMPLETO; se guarda con huecos de 10 y la vista lo respeta; el marcado no cambia', async () => {
    escenario(); const antes = { ...it(U(302)) }
    const r = await llamar({ accion: 'ordenar-items', checklistId: CL_A, positionId: P1, grupoId: U(230), ids: [U(302), U(301)] }); assert.equal(r.status, 200)
    assert.deepEqual(ordenDe(r, P1, U(230)), [U(302), U(301)]); assert.deepEqual([it(U(302)).sort_order, it(U(301)).sort_order], [10, 20], 'huecos de 10')
    assert.deepEqual([it(U(302)).checked, it(U(302)).checked_by_member_id, it(U(302)).checked_at, it(U(302)).texto], [antes.checked, antes.checked_by_member_id, antes.checked_at, antes.texto])
    assert.equal(it(U(303)).sort_order, 3, 'otros bloques no se tocan') })
  await prueba('ordenar con la lista desactualizada (alguien agregó, quitó o movió algo): 409 con la vista fresca y NADA se guarda; ids repetidos, mal formados, vacíos o de más de 500 → 400', async () => {
    escenario(); const antes = JSON.stringify(db.service_checklist_items)
    await llamar({ accion: 'crear-item', checklistId: CL_A, grupoId: U(230), texto: 'Lo agregó otra persona' }); uuidear(); const despues = JSON.stringify(db.service_checklist_items)
    const viejo = await llamar({ accion: 'ordenar-items', checklistId: CL_A, positionId: P1, grupoId: U(230), ids: [U(302), U(301)] })
    assert.equal(viejo.status, 409); assert.equal(viejo.body.conflicto, true); assert.ok(pos(viejo.body.vista ? { body: viejo.body.vista } : viejo, P1).grupos.find(g => g.id === U(230)).items.some(i => i.texto === 'Lo agregó otra persona'), 'trae la vista fresca'); assert.equal(JSON.stringify(db.service_checklist_items), despues, 'no se guardó nada')
    for (const ids of [[U(301), U(305)], [U(301)], [U(301), U(302), U(399)]]) { const r = await llamar({ accion: 'ordenar-items', checklistId: CL_A, positionId: P1, grupoId: U(230), ids }); assert.equal(r.status, 409, JSON.stringify(ids)) }
    assert.equal((await llamar({ accion: 'ordenar-items', checklistId: CL_A, positionId: G33, grupoId: U(230), ids: [U(301), U(302)] })).status, 409, 'el bloque no está en esa posición')
    for (const ids of [[U(301), U(301)], ['x', U(301)], [], 'no', null, Array.from({ length: L.MAX_LOTE + 1 }, (_, i) => U(1000 + i))]) assert.equal((await llamar({ accion: 'ordenar-items', checklistId: CL_A, positionId: P1, grupoId: U(230), ids })).status, 400, JSON.stringify(ids).slice(0, 40))
    assert.equal((await llamar({ accion: 'ordenar-items', checklistId: CL_A, positionId: 'no-uuid', grupoId: U(230), ids: [U(301)] })).status, 400); assert.ok(antes !== despues) })
  await prueba('empates de orden: se desempatan por id (el orden no baila) y reordenar los arregla; ordenar BLOQUES de una posición con la misma regla (orden completo, 409 si cambió)', async () => {
    escenario(); it(U(301)).sort_order = 5; it(U(302)).sort_order = 5; db.service_checklist_items.reverse()      // la base los devuelve en el orden contrario: solo el desempate por id los deja iguales siempre
    const v1 = await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }), v2 = await llamar({ accion: 'leer', servicio: S(1), herramienta: TOOL_A }); assert.deepEqual(ordenDe(v1, P1, U(230)), [U(301), U(302)]); assert.deepEqual(ordenDe(v2, P1, U(230)), ordenDe(v1, P1, U(230)))
    await llamar({ accion: 'crear-grupo', checklistId: CL_A, positionId: P1, titulo: 'Segundo bloque' }); uuidear(); const g2 = db.service_checklist_groups.find(g => g.titulo === 'Segundo bloque').id
    const r = await llamar({ accion: 'ordenar-grupos', checklistId: CL_A, positionId: P1, ids: [g2, U(230)] }); assert.equal(r.status, 200); assert.deepEqual(pos(r, P1).grupos.filter(g => g.id).map(g => g.id), [g2, U(230)]); assert.deepEqual([db.service_checklist_groups.find(g => g.id === g2).sort_order, db.service_checklist_groups.find(g => g.id === U(230)).sort_order], [10, 20])
    const viejo = await llamar({ accion: 'ordenar-grupos', checklistId: CL_A, positionId: P1, ids: [U(230)] }); assert.equal(viejo.status, 409); assert.equal(viejo.body.conflicto, true) })
  await prueba('duplicar un ítem: la copia queda justo después del original, sin marca (aunque el original esté marcado), en el mismo bloque y posición; el orden queda con huecos de 10', async () => {
    escenario(); const r = await llamar({ accion: 'duplicar-item', itemId: U(301) }); assert.equal(r.status, 200)
    const copia = items().find(i => i.texto === 'Cables de la voz' && i.id !== U(301)); assert.deepEqual([copia.group_id, copia.team_position_id, copia.checked], [U(230), P1, false]); assert.ok(copia.checked_by_member_id == null && copia.checked_at == null, 'sin quién ni cuándo')
    assert.equal(ordenDe(r, P1, U(230)).join(), [U(301), copia.id, U(302)].join(), 'la copia va justo después'); assert.equal([U(301), copia.id, U(302)].map(id => it(id).sort_order).join(), '10,20,30')
    const m = await llamar({ accion: 'duplicar-item', itemId: U(302) }); const copia2 = items().find(i => i.texto === 'Probar micrófono' && i.id !== U(302)); assert.equal(copia2.checked, false, 'la copia de un ítem marcado nace sin marcar'); assert.ok(copia2.checked_at == null && copia2.checked_by_member_id == null); assert.equal(it(U(302)).checked, true, 'el original conserva su marca')
    assert.equal(ordenDe(m, P1, U(230)).indexOf(copia2.id), ordenDe(m, P1, U(230)).indexOf(U(302)) + 1) })
  await prueba('mover un ítem a otro bloque: queda AL FINAL del destino y conserva texto y marca', async () => {
    escenario(); const r = await llamar({ accion: 'mover-item', itemId: U(302), grupoId: U(231) }); assert.equal(r.status, 200)
    const orden = ordenDe(r, G33, U(231)); assert.equal(orden[orden.length - 1], U(302), 'al final del bloque de destino'); assert.ok(it(U(302)).sort_order > Math.max(...items().filter(i => i.id !== U(302) && i.service_checklist_id === CL_A).map(i => i.sort_order)))
    assert.deepEqual([it(U(302)).checked, it(U(302)).checked_by_member_id, it(U(302)).texto], [true, O1, 'Probar micrófono']) })
  await prueba('«Marcar todo» de un bloque: marca solo lo pendiente (lo ya marcado conserva quién y cuándo); «Desmarcar todo» limpia todo el bloque y solo ese bloque; marcar exige persona', async () => {
    escenario(); const r = await llamar({ accion: 'marcar-grupo', grupoId: U(230), checked: true }); assert.equal(r.status, 200)
    assert.deepEqual([it(U(301)).checked, it(U(301)).checked_by_member_id], [true, O1]); assert.equal(it(U(302)).checked_at, '2099-01-04T13:30:00Z', 'lo que ya estaba marcado no se pisa'); assert.equal(it(U(303)).checked, false, 'otros bloques no se tocan')
    const d = await llamar({ accion: 'marcar-grupo', grupoId: U(230), checked: false }); assert.equal(d.status, 200); for (const id of [U(301), U(302)]) assert.deepEqual([it(id).checked, it(id).checked_by_member_id, it(id).checked_at], [false, null, null])
    const sinFicha = e => L.ejecutarComoLider(admin, async () => ({ ok: true, memberId: null }), e); assert.equal((await sinFicha({ accion: 'marcar-grupo', grupoId: U(230), checked: true })).status, 403); assert.equal(it(U(301)).checked, false)
    assert.equal((await llamar({ accion: 'marcar-grupo', grupoId: U(230), checked: 'si' })).status, 400) })
  await prueba('las acciones nuevas respetan el equipo: un líder de otro equipo recibe el 403 genérico y no cambia nada (ordenar, duplicar, marcar bloque); y TODA acción de escritura saca su equipo del recurso', async () => {
    escenario(); const antes = JSON.stringify([db.service_checklist_items, db.service_checklist_groups]); const ajeno = { status: 403, body: { error: 'No autorizado' } }
    for (const e of [{ accion: 'ordenar-items', checklistId: CL_T, positionId: P2, grupoId: U(233), ids: [U(305)] }, { accion: 'ordenar-grupos', checklistId: CL_T, positionId: P2, ids: [U(233)] }, { accion: 'duplicar-item', itemId: U(305) }, { accion: 'marcar-grupo', grupoId: U(233), checked: true }]) { const r = await llamar(e); assert.deepEqual([r.status, r.body], [ajeno.status, ajeno.body], e.accion) }
    assert.equal(JSON.stringify([db.service_checklist_items, db.service_checklist_groups]), antes, 'nada cambió')
    const m = sinCom(leer('lib/admin/checklistLider.ts')), sw = m.slice(m.indexOf('async function escribir')), deEscribir = [...sw.matchAll(/case '([a-z-]+)':/g)].map(x => x[1]), deEquipo = m.slice(m.indexOf('export async function equipoDeLaPeticion'), m.indexOf('/** Autoriza (sobre el equipo del recurso)'))
    for (const a of deEscribir.filter(x => x !== 'leer')) assert.ok(deEquipo.includes(`'${a}'`), `${a} no deriva su equipo del recurso`) })
  await prueba('pantalla: el menú del ítem trae Editar, Duplicar, Mover a otro bloque y Eliminar (SIN Subir/Bajar: se arrastra); un 409 aplica la vista fresca y avisa', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), t = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))).TEXTOS_CHECKLIST
    for (const k of ['editarTexto', 'duplicar', 'moverAOtroGrupo']) assert.ok(c.includes(`{T.${k}}`), k); assert.ok(!/\{T\.(subir|bajar)\}/.test(c), 'sin Subir/Bajar en el menú')
    assert.deepEqual([t.editarTexto, t.duplicar, t.moverAOtroGrupo, t.eliminar, t.deshacer], ['Editar', 'Duplicar', 'Mover a otro bloque', 'Eliminar', 'Deshacer'])
    assert.ok(/accion: 'duplicar-item', itemId: i\.id/.test(c) && /accion: 'ordenar-items', checklistId: vista\.checklistId, positionId: p\.positionId, grupoId: g\.id, ids \}\)/.test(c))
    assert.ok(/r\.status === 409/.test(c) && /aplicar\(b\.vista\)/.test(c) && /T\.cambioElBloque/.test(c)); assert.ok(/\{deshacer && <div className=\{ui\.deshacer\} role="status">/.test(c) && /T\.deshacer/.test(c)) })
  await prueba('eliminar un bloque con sus ítems (conItems): se borran el bloque y SOLO sus ítems; los de otros bloques y otros checklists quedan; sin conItems los ítems siguen quedando sueltos (conducta de siempre)', async () => {
    escenario(); const r = await llamar({ accion: 'eliminar-grupo', grupoId: U(230), conItems: true }); assert.equal(r.status, 200)
    assert.ok(!db.service_checklist_groups.some(g => g.id === U(230))); assert.ok(!items().some(i => i.id === U(301) || i.id === U(302)), 'sus ítems se fueron con él'); for (const id of [U(303), U(304), U(305)]) assert.ok(it(id), `el ítem ${id} sigue`)
    assert.ok(!JSON.stringify(r.body).includes('Cables de la voz'), 'la vista fresca ya no los trae')
    escenario(); await llamar({ accion: 'eliminar-grupo', grupoId: U(230) }); assert.ok(it(U(301)) && it(U(302)), 'sin conItems no se borra ningún ítem')
    escenario(); const ajeno = await llamar({ accion: 'eliminar-grupo', grupoId: U(233), conItems: true }); assert.equal(ajeno.status, 403); assert.ok(it(U(305)), 'el bloque de otro equipo no se toca')
    escenario(); assert.equal((await llamar({ accion: 'eliminar-grupo', grupoId: U(230), conItems: 'si' })).status, 200); assert.ok(it(U(301)), 'solo conItems === true borra ítems') })
  await prueba('pantalla: la hoja «Opciones del bloque» trae el nombre (Renombrar), Marcar todo y Eliminar bloque (SIN Subir/Bajar); avisa cuántos ítems se eliminan, elimina con Deshacer (clave «g:») y sube/baja mandando el orden completo de los bloques', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), t = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))).TEXTOS_CHECKLIST
    const hb = sinCom(leer('components/servicio-movil/HojaBloqueChecklist.tsx'))
    for (const k of ['opcionesDelBloque', 'nombreDelBloque', 'marcarTodo', 'desmarcarTodo', 'eliminarSeccion']) assert.ok(hb.includes(`T.${k}`), k)
    assert.ok(/accion: 'renombrar-grupo', grupoId: sb!\.g\.id, titulo: t/.test(c), 'renombrar con la acción de siempre'); assert.ok(/<HojaBloqueChecklist/.test(c) && !/<MenuFlotante titulo=\{T\.accionesDeSeccion\}/.test(c), 'el ⋯ del bloque abre la hoja')
    assert.ok(!/puedeSubir|puedeBajar|onSubir|onBajar/.test(c + hb) && !/T\.(subir|bajar)\b/.test(hb), 'sin Subir/Bajar'); assert.ok(/accion: 'marcar-grupo', grupoId: g\.id, checked: !g\.items\.every\(i => i\.checked\)/.test(c) && /onMarcarTodo=\{\(\) => marcarBloque\(sb!\.g\)\}/.test(c) && /onEliminar=\{\(\) => eliminarGrupo\(sb!\.g\)\}/.test(c))
    assert.ok(/programar\(\[`g:\$\{g\.id\}`\]\)/.test(c) && /accion: 'eliminar-grupo', grupoId: k\.slice\(2\), conItems: true/.test(c) && /g\.items\.length > 0 && !\(await confirmar\(confirmarEliminarSeccion\(g\.titulo \?\? '', g\.items\.length\)/.test(c))
    assert.ok(/accion: 'ordenar-grupos', checklistId: vista\.checklistId, positionId: p\.positionId, ids \}/.test(c)); assert.deepEqual([t.marcarTodo, t.desmarcarTodo, t.eliminarSeccion, t.bloqueEliminado, t.nuevaSeccion], ['Marcar todo', 'Desmarcar todo', 'Eliminar bloque', 'Bloque eliminado', 'Nuevo bloque'])
    assert.ok(/!\(g\.id && oc\.has\(`g:\$\{g\.id\}`\)\)/.test(c) && /!oc\.has\(`i:\$\{i\.id\}`\)/.test(c), 'lo eliminado (con plazo) se esconde: bloques e ítems')
    assert.ok(/nuevoBloqueEn\(p\.nombre\)/.test(c) && /tipo: 'seccion'/.test(c), '«Nuevo bloque en …» sigue al final de cada posición') })
  await prueba('en lote: eliminar, marcar y mover ítems elegidos — cada acción toca SOLO esos ids; marcar no pisa quién y cuándo de lo ya marcado; mover los deja al final del destino en el orden mandado y conserva marcas', async () => {
    escenario(); const e1 = await llamar({ accion: 'eliminar-items', itemIds: [U(301), U(303)] }); assert.equal(e1.status, 200); assert.ok(!it(U(301)) && !it(U(303)), 'los elegidos se fueron'); assert.ok(it(U(302)) && it(U(304)) && it(U(305)), 'los demás quedan (también los de otro checklist)')
    escenario(); const m = await llamar({ accion: 'marcar-items', itemIds: [U(301), U(302), U(303)], checked: true }); assert.equal(m.status, 200)
    assert.deepEqual([it(U(301)).checked, it(U(301)).checked_by_member_id, it(U(303)).checked], [true, O1, true]); assert.equal(it(U(302)).checked_at, '2099-01-04T13:30:00Z', 'lo ya marcado conserva cuándo'); assert.equal(it(U(304)).checked, false, 'los no elegidos no cambian')
    const d = await llamar({ accion: 'marcar-items', itemIds: [U(301), U(302)], checked: false }); assert.equal(d.status, 200); for (const id of [U(301), U(302)]) assert.deepEqual([it(id).checked, it(id).checked_by_member_id, it(id).checked_at], [false, null, null]); assert.equal(it(U(303)).checked, true, 'fuera de la selección no se toca')
    escenario(); const v = await llamar({ accion: 'mover-items', itemIds: [U(302), U(301)], grupoId: U(231) }); assert.equal(v.status, 200)
    for (const id of [U(301), U(302)]) assert.deepEqual([it(id).group_id, it(id).team_position_id], [U(231), G33]); const orden = ordenDe(v, G33, U(231)); assert.deepEqual(orden.slice(-2), [U(302), U(301)], 'al final y en el orden mandado'); assert.equal(it(U(302)).checked, true); assert.equal(it(U(302)).checked_by_member_id, O1)
    const s2 = await llamar({ accion: 'mover-items', itemIds: [U(303)], grupoId: null, positionId: P1 }); assert.equal(s2.status, 200); assert.deepEqual([it(U(303)).group_id, it(U(303)).team_position_id], [null, P1], 'suelto en la posición')
    const sinFicha = e => L.ejecutarComoLider(admin, async () => ({ ok: true, memberId: null }), e); assert.equal((await sinFicha({ accion: 'marcar-items', itemIds: [U(304)], checked: true })).status, 403); assert.equal(it(U(304)).checked, false) })
  await prueba('en lote, lo ajeno se rechaza ENTERO: un ítem de otro checklist o equipo, uno que no existe, ids repetidos, mal formados, vacíos o de más de 500 → nada cambia', async () => {
    escenario(); const antes = JSON.stringify(db.service_checklist_items)
    for (const a of ['eliminar-items', 'marcar-items', 'mover-items']) {
      const extra = a === 'marcar-items' ? { checked: true } : a === 'mover-items' ? { grupoId: U(231) } : {}
      for (const ids of [[U(301), U(305)], [U(305), U(301)], [U(301), U(399)], [U(399)]]) { const r = await llamar({ accion: a, itemIds: ids, ...extra }); assert.deepEqual([r.status, r.body], [403, { error: 'No autorizado' }], `${a} ${JSON.stringify(ids)}`) }
      for (const ids of [[], 'x', null, [U(301), U(301)], [U(301), 'no-uuid'], Array.from({ length: L.MAX_LOTE + 1 }, (_, i) => U(2000 + i))]) { const r = await llamar({ accion: a, itemIds: ids, ...extra }); assert.ok([400, 403].includes(r.status), `${a} ${JSON.stringify(ids).slice(0, 30)}`) } }
    assert.equal((await llamar({ accion: 'marcar-items', itemIds: [U(301)], checked: 'si' })).status, 400); assert.equal((await llamar({ accion: 'mover-items', itemIds: [U(301)], grupoId: U(233) })).status, 400, 'destino de otro checklist')
    assert.equal((await llamar({ accion: 'mover-items', itemIds: [U(301)], grupoId: null, positionId: P2 })).status, 400, 'posición de otro equipo'); assert.equal(JSON.stringify(db.service_checklist_items), antes, 'nada cambió')
    escenario(false); equipos.add(TT); assert.equal((await llamar({ accion: 'eliminar-items', itemIds: [U(301), U(302)] })).status, 403, 'un líder de otro equipo no toca el checklist de A'); assert.ok(it(U(301)) && it(U(302))) })
  await prueba('pantalla: «Seleccionar varios» (menú ⋯) con barra Mover a… / Marcar / Eliminar; Eliminar con aviso, Deshacer y una sola petición; Marcar/Mover mandan los ids elegidos', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), t = require(resolver(path.join(RAIZ, 'lib/textos/checklist')))
    for (const a of ['mover-items', 'marcar-items', 'eliminar-items']) assert.ok(c.includes(`'${a}'`), a)
    assert.ok(/T\.seleccionarVarios/.test(c) && /seleccion !== null/.test(c) && /role="checkbox" aria-checked=\{sel\}/.test(c) && /T\.moverA/.test(c) && /T\.cancelar/.test(c))
    assert.ok(/accion: 'marcar-items', itemIds: elegidos\.map\(i => i\.id\), checked: !elegidos\.every\(i => i\.checked\)/.test(c) && /accion: 'mover-items', itemIds: elegidos\.map\(i => i\.id\)/.test(c), 'marcar/mover mandan los ids elegidos; marcar alterna')
    assert.ok(/confirmar\(confirmarEliminarLote\(/.test(c) && /programar\(elegidos\.map\(i => `i:\$\{i\.id\}`\)\)/.test(c), 'aviso y Deshacer en lote')
    assert.equal(t.seleccionados(1), '1 seleccionado'); assert.equal(t.seleccionados(3), '3 seleccionados'); assert.equal(t.itemsEliminados(2), '2 ítems eliminados'); assert.equal(t.itemsEliminados(1), 'Ítem eliminado')
    assert.equal(t.confirmarEliminarLote(3, 0), 'Se eliminarán 3 ítems. ¿Eliminarlos?'); assert.equal(t.confirmarEliminarLote(2, 1), 'Se eliminarán 2 ítems, 1 ya marcado: se pierde quién y cuándo lo marcó. ¿Eliminarlos?'); assert.equal(t.confirmarEliminarLote(1, 0), 'Se eliminará 1 ítem. ¿Eliminarlo?') })
  await prueba('diseño (teléfono): cada posición es UNA tarjeta; el bloque lleva título en MAYÚSCULAS con su cuenta y ⋯; los ítems van juntos en una caja con «Añadir ítem» como última fila; casilla de 26 px en área de 44 px; marcado = «Marcado por X · hora»', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), css = sinCom(leer('components/servicio-movil/checklist-lider.module.css'))
    assert.ok(/<section key=\{clave\} data-pos=\{clave\} className=\{ui\.posicion\}>/.test(c) && /\.posicion\{[^}]*border-radius:1\.5rem[^}]*background:var\(--anc-panel\)/.test(css), 'una tarjeta por posición')
    assert.ok(/<h3 className=\{ui\.grupoTitulo\}[^>]*>\{g\.titulo \?\? T\.sinSeccion\}<span className=\{ui\.cuentaG\}> · \{/.test(c) && /\.grupoTitulo\{[^}]*text-transform:uppercase/.test(css) && /\.grupoTitulo\{[^}]*letter-spacing:\.06em/.test(css), 'título en mayúsculas con la cuenta al lado')
    assert.ok(/<div className=\{ui\.caja\}>\s*<ul className=\{ui\.items\}>/.test(c), 'la caja contiene la lista'); assert.ok(/<\/ul>\s*\{agregando[\s\S]*?<button type="button" className=\{ui\.anadir\}[\s\S]*?<\/div>\s*\)\}\)\}/.test(c) || /<\/ul>\s*\{agregando/.test(c), '«Añadir ítem» dentro de la misma caja, tras la lista')
    assert.ok(/\.caja\{[^}]*background:var\(--anc-sunk\)[^}]*overflow:hidden/.test(css) && /\.items > li \+ li\{ border-top:1px solid var\(--anc-rule\)/.test(css) && /\.anadir\{[^}]*border-top:1px solid[^}]*background:var\(--anc-sunk\)/.test(css), 'caja gris, línea fina entre ítems, fila de añadir con borde superior')
    assert.ok(/\.circulo\{[^}]*width:1\.625rem;\s*height:1\.625rem/.test(css) && /\.marca\{[^}]*width:max\(44px, 2\.75rem\);\s*height:max\(44px, 2\.75rem\)/.test(css), 'casilla 26 px dentro de 44 px')
    assert.equal((c.match(/marcadoPorBanner\(i\.marca\.nombre/g) || []).length, 1, 'se arma en un solo lugar (subLinea)'); assert.equal((c.match(/\{subLinea\(i\) && <small>\{subLinea\(i\)\}<\/small>\}/g) || []).length, 2, 'y se usa en la fila normal y en la de selección'); assert.ok(!/\bmarcadoPor\(/.test(c), '«Marcado por X · hora» bajo el ítem marcado'); assert.ok(/className="anc-rowMore"[^>]*aria-label=\{`\$\{T\.accionesDeSeccion\}/.test(c), '⋯ del bloque (abre la hoja)') })
  await prueba('diseño: la hoja «Editar ítem» trae el texto, el bloque en fichas de 44 px (el actual marcado; elegir otro lo mueve con la acción de siempre), Subir/Bajar (apagados en los extremos), Duplicar y Eliminar de 54 px, y «Listo» como botón principal', async () => {
    const h = sinCom(leer('components/servicio-movil/HojaItemChecklist.tsx')), css = sinCom(leer('components/servicio-movil/hoja-item-checklist.module.css')), c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), t = require(resolver(path.join(RAIZ, 'lib/textos/checklist')))
    assert.equal(t.TEXTOS_CHECKLIST.listo, 'Listo'); assert.ok(/\{T\.listo\}<\/button>/.test(h) && /aria-pressed=\{b\.activo\}/.test(h) && !/puedeSubir|puedeBajar|onSubir|onBajar|T\.(subir|bajar)\b/.test(h), 'Listo, ficha activa, sin Subir/Bajar')
    assert.ok(/\.chip\{[^}]*min-height:max\(44px, 2\.75rem\)/.test(css) && /\.accion\{[^}]*min-height:max\(44px, 3\.375rem\)/.test(css) && /\.guardar\{[^}]*min-height:max\(44px, 3\.375rem\)/.test(css), 'fichas 44 px, botones 54 px')
    assert.ok(/accion: 'mover-item', itemId: it!\.id, grupoId: d\.grupoId/.test(c) && /accion: 'duplicar-item', itemId: it!\.id/.test(c) && !/puedeSubir|puedeBajar/.test(c), 'la hoja usa las acciones de siempre, sin Subir/Bajar')
    assert.ok(/eliminarItem\(sitio\.g\.items\[sitio\.k\]\)/.test(c) && /return true\s*\}/.test(c.slice(c.indexOf('const eliminarItem'), c.indexOf('const deshacerEliminar'))), 'eliminar desde la hoja usa el mismo aviso y Deshacer') })
  await prueba('diseño: «Opciones del bloque» y «Mover a…» son hojas (no menús): nombre + Marcar todo + aviso con «Eliminar bloque» + «Listo»; filas de 64 px con la posición debajo y flecha; la barra de «Seleccionar varios» se esconde mientras la hoja está abierta', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), hm = sinCom(leer('components/servicio-movil/HojaMoverChecklist.tsx')), hb = sinCom(leer('components/servicio-movil/HojaBloqueChecklist.tsx')), css = sinCom(leer('components/servicio-movil/hoja-item-checklist.module.css')), t = require(resolver(path.join(RAIZ, 'lib/textos/checklist')))
    assert.ok(/<HojaMoverChecklist titulo=\{moverItemsA\(mh!\.ids\.length\)\}/.test(c) && !/menu === `mover:/.test(c) && !/menu === 'mover-lote'/.test(c), 'Mover a… es una hoja')
    assert.ok(/ids\.length === 1 && mh!\.desde\) return accion\(\{ accion: 'mover-item'/.test(c) && /return moverSel\(\{ grupoId: d\.grupoId, positionId: d\.positionId \}\)/.test(c), 'un ítem usa mover-item y varios mover-items (por moverSel)')
    assert.ok(/seleccion !== null && !moverHoja && !asignarHoja && \(/.test(c), 'la barra se esconde con la hoja'); assert.ok(/\.destino\{[^}]*min-height:max\(44px, 4rem\)/.test(css) && /\.acciones3\{[^}]*minmax\(0, 1fr\)/.test(css) && /\.accion\{[^}]*min-height:max\(44px, 3\.375rem\)/.test(css), 'filas de 64 px, botones de 54 px')
    assert.ok(/<ChevronRight/.test(hm) && /d\.sub/.test(hm) && /T\.cancelar/.test(hm) && /\{T\.listo\}/.test(hb) && /avisoEliminarBloque\(nItems\)/.test(hb) && /if \(valor\.trim\(\) === titulo\.trim\(\)\) \{ cerrar\(\); return \}/.test(hb), 'flecha, posición, Cancelar, Listo, aviso, sin guardar si no cambió el nombre')
    assert.equal(t.moverItemsA(1), 'Mover 1 ítem a…'); assert.equal(t.moverItemsA(3), 'Mover 3 ítems a…'); assert.deepEqual([0, 1, 4].map(t.avisoEliminarBloque), ['El bloque está vacío.', 'Se elimina también su ítem.', 'Se eliminan también sus 4 ítems.']); assert.equal(t.TEXTOS_CHECKLIST.opcionesDelBloque, 'Opciones del bloque') })
  await prueba('diseño: la barra de «Seleccionar varios» lleva «N seleccionados» y «Cancelar» subrayado arriba y «Mover a…» (principal), «Marcar» y «Eliminar» de 50 px; el aviso «Deshacer» va sobre la navegación', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), css = sinCom(leer('components/servicio-movil/checklist-lider.module.css'))
    assert.ok(/<button type="button" className=\{ui\.barraCancelar\} onClick=\{salirSeleccion\}>\{T\.cancelar\}/.test(c) && /className=\{`\$\{ui\.barraBtn\} \$\{ui\.barraPrim\}`\}[\s\S]*?\{T\.moverA\}/.test(c), 'Cancelar y Mover a… principal')
    assert.equal((c.match(/className=\{ui\.barraBtn\}/g) || []).length, 3, 'Asignar, Marcar y Eliminar'); assert.ok(/\.barraBtn\{[^}]*min-height:max\(44px, 3\.125rem\)/.test(css) && /\.barraPrim\{[^}]*background:var\(--anc-accent\)/.test(css) && /\.barraCancelar\{[^}]*text-decoration:underline/.test(css) && /\.barraCancelar\{[^}]*min-height:max\(44px, 2\.75rem\)/.test(css), '50 px, principal, subrayado, 44 px')
    assert.ok(/\.barraSel\{[^}]*bottom:var\(--portal-nav-total, 0px\)/.test(css) && /\.deshacer\{[^}]*bottom:calc\(var\(--portal-nav-total, 0px\)/.test(css), 'sobre la barra de navegación') })
  terminar()
})
