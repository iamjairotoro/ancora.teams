// Encargado por ítem (checklist del líder, teléfono), lado SERVIDOR: solo se puede asignar a alguien de la posición DEL ÍTEM ese día (confirmado o pendiente, no declinado) y de este equipo; todo o nada en lote;
// asignar no manda nada a nadie; si la persona sale de la nómina el ítem se ve «Sin asignar». Correr: `node tests/portal/checklist-encargado.test.js`
const { assert, db, ID, S, estado, mundo, prueba, terminar, correr, from, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const E = require(resolver(path.join(RAIZ, 'lib/checklist/encargado')))
const SV = require(resolver(path.join(RAIZ, 'lib/portal/checklistServidor')))
const L = require(resolver(path.join(RAIZ, 'lib/admin/checklistLider')))
const U = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`
const { ME, O1, O2, TA, TT, P1 } = ID, G33 = U(33), TOOL_A = U(210), CL_A = U(220), CL_T = U(221), TOOL_T = U(211)
const { MSG } = require(resolver(path.join(RAIZ, 'lib/textos/mensajes')))
const admin = { from }
const autorizar = async () => ({ ok: true, memberId: ME, esAdmin: false })
const it = id => db.service_checklist_items.find(i => i.id === id)
const I1 = U(301), I2 = U(302), I3 = U(303), I4 = U(304), IT = U(305)      // I1/I2: posición Voz 2 · I3: Guitarra acústica · I4: «General» · IT: otro equipo

function escenario() {
  mundo()
  db.team_tools = [{ id: TOOL_A, team_id: TA, tool_type: 'checklist', label: 'Montaje', sort_order: 1 }, { id: TOOL_T, team_id: TT, tool_type: 'checklist', label: 'Técnica', sort_order: 1 }]
  db.service_checklists = [{ id: CL_A, service_id: S(1), team_id: TA, team_tool_id: TOOL_A }, { id: CL_T, service_id: S(1), team_id: TT, team_tool_id: TOOL_T }]
  db.service_checklist_groups = [{ id: U(230), service_checklist_id: CL_A, team_position_id: P1, titulo: 'Antes', sort_order: 1 }, { id: U(231), service_checklist_id: CL_A, team_position_id: G33, titulo: 'Guitarra', sort_order: 1 }, { id: U(232), service_checklist_id: CL_A, team_position_id: null, titulo: 'General', sort_order: 1 }]
  const mk = (id, cl, grupo, pos, texto, n) => ({ id, service_checklist_id: cl, group_id: grupo, team_position_id: pos, texto, checked: false, checked_by_member_id: null, checked_at: null, assigned_member_id: null, sort_order: n })
  db.service_checklist_items = [mk(I1, CL_A, U(230), P1, 'Cables de la voz', 1), mk(I2, CL_A, U(230), P1, 'Probar micrófono', 2), mk(I3, CL_A, U(231), G33, 'Afinar guitarra', 3), mk(I4, CL_A, U(232), null, 'Cerrar la bodega', 4), mk(IT, CL_T, null, ID.P2, 'Encender el teclado', 5)]
  db.members.find(m => m.id === O1).nombre = 'Beto'; db.members.find(m => m.id === O2).nombre = 'Cami'
}
const asignar = (e, a = autorizar) => L.ejecutarComoLider(admin, a, e)
const GEN = { error: 'No autorizado' }
const vistaItem = async id => { const r = await L.ejecutarComoLider(admin, autorizar, { accion: 'leer', servicio: S(1), herramienta: TOOL_A }); return { r, item: r.body.posiciones.flatMap(p => p.grupos.flatMap(g => g.items)).find(i => i.id === id) } }

correr(async () => {
  await prueba('asignar a un confirmado de la posición del ítem: se guarda, la vista muestra el encargado y la hoja recibe la lista de elegibles de ESA posición (con quién está pendiente)', async () => {
    escenario(); estado.escrituras.length = 0; Object.assign(it(I1), { checked: true, checked_by_member_id: ME, checked_at: '2099-01-04T13:30:00Z' })
    const r = await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 }); assert.equal(r.status, 200); assert.equal(it(I1).assigned_member_id, O1); assert.deepEqual([it(I1).checked, it(I1).checked_by_member_id, it(I1).checked_at, it(I1).texto], [true, ME, '2099-01-04T13:30:00Z', 'Cables de la voz'], 'asignar no toca la marca ni el texto')
    const { r: v, item } = await vistaItem(I1); assert.deepEqual(item.encargado, { id: O1, nombre: 'Beto Prueba', yo: false })
    const voz = v.body.posiciones.find(p => p.positionId === P1); assert.deepEqual(voz.elegibles.map(x => x.id).sort(), [ME, O1].sort()); assert.ok(voz.elegibles.every(x => x.pendiente === false))
    assert.deepEqual(v.body.posiciones.find(p => p.positionId === null)?.elegibles ?? [], [], '«General» no ofrece a nadie')
    assert.ok(estado.escrituras.every(w => w.tabla === 'service_checklist_items' && w.op === 'update'), 'solo se escribió en el ítem') })
  await prueba('«Sin asignar» (memberId null) siempre se puede, también en «General»; reasignar cambia de persona (una sola por ítem)', async () => {
    escenario(); await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 }); assert.equal((await asignar({ accion: 'asignar-item', itemId: I1, memberId: ME })).status, 200); assert.equal(it(I1).assigned_member_id, ME)
    assert.equal((await asignar({ accion: 'asignar-item', itemId: I1, memberId: null })).status, 200); assert.equal(it(I1).assigned_member_id, null); assert.equal((await asignar({ accion: 'asignar-item', itemId: I4, memberId: null })).status, 200) })
  await prueba('RECHAZA (400 «No se pudo guardar», sin escribir nada): persona de OTRA posición, persona de otro equipo, persona sin convocar a ese servicio, un ítem de «General», un id que no es de nadie', async () => {
    escenario(); const antes = JSON.stringify(db.service_checklist_items); estado.escrituras.length = 0
    for (const [e, por] of [[{ itemId: I1, memberId: O2 }, 'otra posición/otro equipo'], [{ itemId: I3, memberId: O1 }, 'persona de Voz 2 en un ítem de Guitarra'], [{ itemId: I4, memberId: ME }, '«General» no tiene encargado'], [{ itemId: I1, memberId: U(999) }, 'no existe'], [{ itemId: I1, memberId: 'x' }, 'id mal formado'], [{ itemId: I1, memberId: 5 }, 'tipo']]) {
      const r = await asignar({ accion: 'asignar-item', ...e }); assert.equal(r.status, 400, por); assert.deepEqual(r.body, { error: MSG.noSePudoGuardar }, por) }
    assert.equal(JSON.stringify(db.service_checklist_items), antes); assert.equal(estado.escrituras.filter(w => w.tabla === 'service_checklist_items' && w.op !== undefined && w.op !== 'select').length, 0, 'ni una escritura') })
  await prueba('persona ya quitada de la nómina o que declinó: no se puede asignar; pendiente de responder SÍ (el líder arma antes de que todos respondan)', async () => {
    escenario(); const baja = db.banda_assignments.filter(b => b.service_id === S(1) && b.member_id === O1 && b.team_position_id === P1); const guarda = [...db.banda_assignments]
    db.banda_assignments = db.banda_assignments.filter(b => !baja.includes(b)); assert.equal((await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 })).status, 400, 'quitada de la nómina'); db.banda_assignments = guarda
    const inv = db.invitations.find(i => i.service_id === S(1) && i.member_id === O1 && i.team_id === TA)
    inv.status = 'declinado'; assert.equal((await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 })).status, 400, 'declinó'); assert.equal(it(I1).assigned_member_id, null)
    inv.status = 'pendiente'; assert.equal((await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 })).status, 200, 'pendiente'); const { r } = await vistaItem(I1); assert.equal(r.body.posiciones.find(p => p.positionId === P1).elegibles.find(x => x.id === O1).pendiente, true) })
  await prueba('lote: todo o nada (un ítem de otra posición tumba el lote entero); ítems de DOS equipos = 403 genérico; el lote bueno asigna a todos con UNA sentencia', async () => {
    escenario(); const antes = JSON.stringify(db.service_checklist_items)
    assert.equal((await asignar({ accion: 'asignar-items', itemIds: [I1, I2, I3], memberId: O1 })).status, 400); assert.equal(JSON.stringify(db.service_checklist_items), antes, 'no cambió nada')
    const r403 = await asignar({ accion: 'asignar-items', itemIds: [I1, IT], memberId: O1 }); assert.deepEqual([r403.status, r403.body], [403, GEN]); assert.equal(JSON.stringify(db.service_checklist_items), antes)
    for (const malo of [[], [I1, I1], ['x'], 'no-lista']) assert.equal((await asignar({ accion: 'asignar-items', itemIds: malo, memberId: O1 })).status, Array.isArray(malo) && malo[0] === I1 ? 400 : 403, JSON.stringify(malo))
    estado.escrituras.length = 0; const ok = await asignar({ accion: 'asignar-items', itemIds: [I1, I2], memberId: O1 }); assert.equal(ok.status, 200); assert.equal(it(I1).assigned_member_id, O1); assert.equal(it(I2).assigned_member_id, O1)
    assert.equal(estado.escrituras.filter(w => w.op === 'update').length, 1, 'una sola sentencia'); assert.equal((await asignar({ accion: 'asignar-items', itemIds: [I1, I2], memberId: null })).status, 200); assert.equal(it(I2).assigned_member_id, null) })
  await prueba('un ítem de OTRO equipo (aunque la persona sea elegible allí) no se asigna desde el equipo A: el servidor saca el equipo del ítem y el autorizador decide; sin permiso, 403 y nada cambia', async () => {
    escenario(); const antes = JSON.stringify(db.service_checklist_items); const soloB = async (t) => (t === TT ? { ok: true, memberId: ME } : { ok: false, status: 403 })
    const r = await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 }, soloB); assert.deepEqual([r.status, r.body], [403, GEN]); assert.equal(JSON.stringify(db.service_checklist_items), antes) })
  await prueba('si la persona sale de la nómina, el ítem se ve «Sin asignar» (el dato guardado no se toca); si vuelve, reaparece; otros datos (texto, marca) intactos', async () => {
    escenario(); await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 }); Object.assign(it(I1), { checked: true, checked_by_member_id: ME, checked_at: '2099-01-04T13:30:00Z' })
    const guarda = [...db.banda_assignments]; db.banda_assignments = db.banda_assignments.filter(b => !(b.service_id === S(1) && b.member_id === O1))
    let { item } = await vistaItem(I1); assert.equal(item.encargado, null); assert.equal(item.texto, 'Cables de la voz'); assert.equal(item.checked, true); assert.equal(it(I1).assigned_member_id, O1, 'la columna sigue igual')
    db.banda_assignments = guarda; ({ item } = await vistaItem(I1)); assert.equal(item.encargado.id, O1) })
  await prueba('asignar NO notifica: ni envío de correo, ni push, ni tabla de avisos; el código nuevo no los menciona', async () => {
    const src = fs.readFileSync(path.join(RAIZ, 'lib/admin/checklistLider.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
    const bloque = src.slice(src.indexOf("case 'asignar-item': case 'asignar-items': {"), src.indexOf("case 'duplicar-item': {")); assert.ok(bloque.length > 300)
    assert.ok(!/push|correo|mail|notific|resend|webpush|fetch\(|sendgrid/i.test(bloque), 'el bloque de asignar no avisa a nadie'); assert.ok(!/from\('(notifications|push_subscriptions|emails|outbox)'/.test(src))
    escenario(); estado.escrituras.length = 0; await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 }); assert.deepEqual([...new Set(estado.escrituras.map(w => w.tabla))], ['service_checklist_items']) })
  await prueba('hoja «Editar ítem»: campo «Encargado» con fichas de 44 px (Sin asignar + las personas elegibles de ESA posición, el pendiente señalado), una sola persona por ítem, con la acción del servidor de siempre; «General» no lo muestra', async () => {
    const sinCom = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
    const h = sinCom(leer('components/servicio-movil/HojaItemChecklist.tsx')), c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), css = leer('components/servicio-movil/hoja-item-checklist.module.css'), T = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))).TEXTOS_CHECKLIST
    assert.deepEqual([T.encargado, T.sinAsignar], ['Encargado', 'Sin asignar'])
    assert.ok(/\{encargado && \(/.test(h) && /aria-pressed=\{encargado\.actual === null\}/.test(h) && /encargado\.opciones\.map\(o =>/.test(h) && /onAsignar\(null\)/.test(h) && /onAsignar\(o\.id\)/.test(h) && /o\.pendiente \? `\$\{o\.nombre\} · \$\{T\.pendienteCorto\}`/.test(h), 'fichas: Sin asignar + elegibles, pendiente señalado')
    assert.ok(/\.chip\{[^}]*min-height:max\(44px, 2\.75rem\)/.test(css), 'fichas de 44 px')
    assert.ok(/encargado=\{sitio && sitio\.p\.positionId \? \{ actual: it!\.encargado\?\.id \?\? null, opciones: sitio\.p\.elegibles \?\? \[\] \} : null\}/.test(c) && /accion: 'asignar-item', itemId: it!\.id, memberId: id/.test(c), 'solo las elegibles de la posición del ítem; «General» (sin posición) no muestra el campo; usa la acción del servidor') })
  await prueba('fila del ítem: «Encargado: X» en una línea pequeña bajo el texto, junto a «Marcado por X · hora» si está marcado; sin encargado ni marca la fila no lleva nada; en la fila normal y en la de «Seleccionar varios»', async () => {
    const sinCom = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), c = sinCom(fs.readFileSync(path.join(RAIZ, 'components/servicio-movil/ChecklistLider.tsx'), 'utf8')), css = fs.readFileSync(path.join(RAIZ, 'components/servicio-movil/checklist-lider.module.css'), 'utf8')
    const T = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))); assert.equal(T.encargadoLinea('Beto Prueba', false), 'Encargado: Beto Prueba'); assert.equal(T.encargadoLinea('Beto Prueba', true), 'Encargado: tú')
    assert.ok(/i\.encargado \? encargadoLinea\(i\.encargado\.nombre, i\.encargado\.yo\) : null, i\.checked && i\.marca \?/.test(c) && /\.filter\(Boolean\)[\s\S]*?partes\.length \? partes\.join\(' · '\) : null/.test(c), 'encargado y marca en una línea; null si no hay ninguno')
    assert.equal((c.match(/\{subLinea\(i\) && <small>\{subLinea\(i\)\}<\/small>\}/g) || []).length, 2, 'fila normal y de selección'); assert.ok(/\.itemTexto small\{/.test(css), 'línea pequeña de siempre (sin estilo nuevo que ensucie)') })
  await prueba('«Asignar a…» (lote): solo aparece quien sirve para TODAS las posiciones elegidas; con un ítem de «General» nadie; se avisa por qué; «Sin asignar» siempre', async () => {
    const A = { id: 'a', nombre: 'Ana', pendiente: false }, B = { id: 'b', nombre: 'Beto', pendiente: false }, Bp = { ...B, pendiente: true }, C = { id: 'c', nombre: 'Cami', pendiente: false }
    assert.deepEqual(E.elegiblesComunes([[A, B]]).map(x => x.id), ['a', 'b'], 'una posición: todas sus personas'); assert.deepEqual(E.elegiblesComunes([[A, B], [A, B]]).map(x => x.id), ['a', 'b'])
    assert.deepEqual(E.elegiblesComunes([[A, B], [B, C]]).map(x => x.id), ['b'], 'dos posiciones: la intersección'); assert.deepEqual(E.elegiblesComunes([[A], [C]]), [], 'sin nadie en común')
    assert.deepEqual(E.elegiblesComunes([[A, B], null]), [], '«General»: nadie'); assert.deepEqual(E.elegiblesComunes([]), []); assert.equal(E.elegiblesComunes([[A, Bp], [Bp]]).find(x => x.id === 'b').pendiente, true, 'pendiente si lo es en alguna')
    assert.equal(E.avisoDelLote(['p1', 'p1']), null); assert.equal(E.avisoDelLote(['p1', 'p2']), 'varias'); assert.equal(E.avisoDelLote(['p1', null]), 'general')
    const sinCom = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), c = sinCom(fs.readFileSync(path.join(RAIZ, 'components/servicio-movil/ChecklistLider.tsx'), 'utf8')), TT = require(resolver(path.join(RAIZ, 'lib/textos/checklist')))
    assert.equal(TT.TEXTOS_CHECKLIST.asignarA, 'Asignar a…'); assert.equal(TT.asignarItemsA(1), 'Asignar 1 ítem a…'); assert.equal(TT.asignarItemsA(3), 'Asignar 3 ítems a…')
    assert.ok(/T\.asignarA\}<\/button>/.test(c) && /setAsignarHoja\(true\)/.test(c) && /elegiblesComunes\(pos\.map\(p => \(p && p\.positionId \? p\.elegibles \?\? \[\] : null\)\)\)/.test(c), 'botón en la barra y hoja con la intersección')
    assert.ok(/accion: 'asignar-items', itemIds: elegidos\.map\(i => i\.id\), memberId: c \|\| null/.test(c) && /\{ clave: '', nombre: T\.sinAsignar, sub: '' \}/.test(c) && /seleccion !== null && !moverHoja && !asignarHoja/.test(c), 'una sola petición con los ids elegidos; Sin asignar; la barra se esconde con la hoja') })
  await prueba('voluntario (portal): ve «Asignado a ti» o «Asignado a Beto» (solo nombre de pila, sin ids de personas), también en lo ya marcado; QUIÉN puede marcar no cambia (un ítem asignado a otro lo puede marcar cualquiera de la posición; nada de otras posiciones ni «General»); si el encargado salió de la nómina no se muestra', async () => {
    escenario(); await asignar({ accion: 'asignar-item', itemId: I1, memberId: ME }); await asignar({ accion: 'asignar-item', itemId: I2, memberId: O1 })
    const leer = async () => (await SV.leerChecklistMusico(admin, ME, S(1), TOOL_A)).body, items = b => b.posiciones.flatMap(p => p.grupos.flatMap(g => g.items))
    let b = await leer(); assert.deepEqual(items(b).find(i => i.id === I1).encargado, { yo: true, nombre: null }); assert.deepEqual(items(b).find(i => i.id === I2).encargado, { yo: false, nombre: 'Beto' })
    const txt = JSON.stringify(b); assert.ok(!txt.includes(O1) && !txt.includes('Prueba'), 'ni ids ni apellidos de otras personas'); assert.ok(!txt.includes('Afinar guitarra') && !txt.includes('Cerrar la bodega'), 'nada de otras posiciones ni «General»')
    const marcar = id => SV.marcarItemMusico(admin, ME, id, true)
    assert.equal((await marcar(I2)).status, 200, 'asignado a otro: lo puede marcar igual (los permisos no cambiaron)'); assert.ok(it(I2).checked); assert.equal(it(I2).assigned_member_id, O1, 'marcar no toca el encargado')
    for (const x of [I3, I4]) assert.equal((await marcar(x)).status, 403, 'sigue sin poder marcar lo de otras posiciones o «General»')
    b = await leer(); assert.deepEqual(items(b).find(i => i.id === I2).encargado, { yo: false, nombre: 'Beto' }); assert.equal(items(b).find(i => i.id === I2).marca.hora !== undefined, true)
    db.banda_assignments = db.banda_assignments.filter(x => !(x.service_id === S(1) && x.member_id === O1)); b = await leer(); assert.equal(items(b).find(i => i.id === I2).encargado, null, 'salió de la nómina: sin encargado')
    const sinCom = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), ui = sinCom(fs.readFileSync(path.join(RAIZ, 'app/portal/_components/servicio/ChecklistServicio.tsx'), 'utf8')), TT = require(resolver(path.join(RAIZ, 'lib/textos/checklist')))
    assert.deepEqual([TT.asignadoA(null, true), TT.asignadoA('Beto', false)], ['Asignado a ti', 'Asignado a Beto']); assert.ok(/i\.encargado \? asignadoA\(i\.encargado\.nombre, i\.encargado\.yo\) : null/.test(ui) && /subLinea\(i\) && <small>/.test(ui), 'la línea del portal') })
  await prueba('casos borde: «Duplicar» conserva el encargado (y no la marca); mover un ítem a otro bloque de la misma posición, uno o varios, conserva el encargado', async () => {
    escenario(); db.service_checklist_groups.push({ id: U(240), service_checklist_id: CL_A, team_position_id: P1, titulo: 'Después', sort_order: 2 }); await asignar({ accion: 'asignar-item', itemId: I1, memberId: O1 }); Object.assign(it(I1), { checked: true, checked_by_member_id: ME, checked_at: '2099-01-04T13:30:00Z' })
    assert.equal((await asignar({ accion: 'duplicar-item', itemId: I1 })).status, 200); const copia = db.service_checklist_items.find(i => i.texto === 'Cables de la voz' && i.id !== I1)
    assert.deepEqual([copia.assigned_member_id, copia.checked, copia.checked_by_member_id ?? null], [O1, false, null], 'la copia: mismo encargado, sin marca'); assert.equal(it(I1).assigned_member_id, O1)
    assert.equal((await asignar({ accion: 'mover-item', itemId: I1, grupoId: U(240) })).status, 200); assert.deepEqual([it(I1).group_id, it(I1).assigned_member_id], [U(240), O1], 'mover-item conserva el encargado')
    await asignar({ accion: 'asignar-items', itemIds: [I1, I2], memberId: ME }); assert.equal((await asignar({ accion: 'mover-items', itemIds: [I1, I2], grupoId: U(230) })).status, 200); assert.deepEqual([it(I1).assigned_member_id, it(I2).assigned_member_id], [ME, ME], 'mover-items también')
    const { item } = await vistaItem(I1); assert.equal(item.encargado.id, ME, 'y la vista lo sigue mostrando') })
  terminar()
})
