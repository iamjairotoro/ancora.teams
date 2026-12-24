// El setlist del LÍDER de Alabanza (/api/lider/setlist): la ruta REAL con la autorización real y las siete personas, sobre una base simulada. Lo central: solo canciones, dos personas a la vez sin pisarse, servicio pasado cerrado y sin avisos.
const { assert, db, ID, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
const real = n => require(resolver(path.join(RAIZ, n))), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ORG2 = U(900), ARCH = U(23), T2 = U(901), FUT = U(500), PAS = U(501), FAJ = U(502), C1 = U(700), C2 = U(701), CMEN = U(702), BORR = U(703), ARCHC = U(704), CAJ = U(705)
const B1 = U(801), B2 = U(802), B3 = U(803), B4 = U(804), BP = U(805), BA = U(806), VOZ = U(601), BAJO = U(602), LUCES = U(603), NUEVO = U(850)
const QUIEN = { alabanza: 'lider.alabanza@ejemplo.test', otro: 'lider.otro@ejemplo.test', archivado: 'lider.archivado@ejemplo.test', voluntario: 'voluntario@ejemplo.test', admin: 'admin@ejemplo.test', ajeno: 'lider.ajeno@ejemplo.test', nadie: null }
let sesion = null, alEscribir = null, red = 0
global.fetch = async () => { red++; throw Error('sin red') }      // ni correos, ni push, ni nada
const base = stubs['@/lib/supabase/admin'].createAdminSupabase
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => ({ from: t => { const q = base().from(t); if (t !== 'service_blocks') return q
  for (const op of ['update', 'delete']) { const f = q[op]; q[op] = v => { const x = f(v), then = x.then.bind(x); x.then = (a, b) => { const g = alEscribir; const r = g && g(op, v); return r === 'perdida' ? then(() => a({ data: null, error: { message: 'se perdió' } }), b) : r === 'falla' ? Promise.resolve({ data: null, error: { message: 'falló' } }).then(a, b) : then(a, b) }; return x } }
  q.insert = v => { if (db.service_blocks.some(f => f.id === v.id)) return Promise.resolve({ data: null, error: { code: '23505', message: 'dup' } }); db.service_blocks.push({ ...v }); estado.escrituras.push({ tabla: t, op: 'insert', valor: v }); return Promise.resolve({ data: null, error: null }) }
  return q } }) }
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => ({ data: { user: sesion ? { email: sesion } : null } }) }, rpc: async (f, a) => ({ data: f === 'is_any_team_leader' ? db.team_members.some(t => t.is_leader && t.organization_id === a.p_organization_id && (db.members.find(m => m.id === t.member_id) || {}).email === a.p_email) : db.organization_members.some(o => o.organization_id === a.p_organization_id && ['owner', 'admin'].includes(o.role) && (db.members.find(m => m.id === o.person_id) || {}).email === a.p_email) }) }) }
const Ruta = real('app/api/lider/setlist/route'); console.info = () => {}
const blk = (id, sv, orden, tipo, titulo, song, x = {}) => ({ id, service_id: sv, orden, tipo, titulo, song_id: song, tono: null, lead_id: null, notas: null, duracion_min: 300, ...x })
const M = k => U({ alabanza: 1001, otro: 1002, archivado: 1003, voluntario: 1004, admin: 1005, ajeno: 1006 }[k])
function preparar() {
  mundo(); estado.fallan.clear(); estado.escrituras.length = 0; sesion = null; alEscribir = null; red = 0
  db.teams.forEach(t => { t.library_access = t.id === ID.TA || t.id === ARCH }); db.teams.push({ id: T2, name: 'Alabanza', organization_id: ORG2, archived_at: null, library_access: true })
  const p = (k, org, team, lider) => { db.members.push({ id: M(k), nombre: k, apellido: 'Prueba', email: QUIEN[k], organization_id: org }); if (team) db.team_members.push({ id: 'tm-' + k, member_id: M(k), team_id: team, is_leader: lider, organization_id: org }) }
  p('alabanza', ID.ORG, ID.TA, true); p('otro', ID.ORG, ID.TT, true); p('archivado', ID.ORG, ARCH, true); p('voluntario', ID.ORG, ID.TA, false); p('admin', ID.ORG, null, false); p('ajeno', ORG2, T2, true)
  if (!db.teams.some(t => t.id === ARCH)) db.teams.push({ id: ARCH, name: 'Alabanza vieja', organization_id: ID.ORG, archived_at: '2026-01-01', library_access: true })
  db.organization_members.push({ person_id: M('admin'), organization_id: ID.ORG, role: 'admin' })
  db.services.push({ id: FUT, fecha: '2099-05-05', organization_id: ID.ORG }, { id: PAS, fecha: '2020-05-05', organization_id: ID.ORG }, { id: FAJ, fecha: '2099-05-05', organization_id: ORG2 })
  const s = (id, nombre, tono, org = ID.ORG, x = {}) => ({ id, nombre, artista: 'Grupo Ejemplo', tono_original: tono, organization_id: org, publicada: true, archived_at: null, duracion_min: 240, letra: 'LETRA_QUE_NO_SALE', ...x })
  db.songs.push(s(C1, 'Inventada uno', 'G'), s(C2, 'Inventada dos', 'A'), s(CMEN, 'Inventada menor', 'Am'), s(BORR, 'Borrador', 'C', ID.ORG, { publicada: false }), s(ARCHC, 'Archivada', 'C', ID.ORG, { archived_at: '2026-01-01' }), s(CAJ, 'De otra', 'C', ORG2))
  db.team_positions.push({ id: VOZ, name: 'Voz', team_id: ID.TA }, { id: BAJO, name: 'Bajo', team_id: ID.TA }, { id: LUCES, name: 'Luces', team_id: ID.TT })
  const as = (m, pos) => ({ id: 'as' + pos, service_id: FUT, member_id: m, team_position_id: pos, slot_index: 1 }); db.banda_assignments.push(as(M('voluntario'), VOZ), as(M('alabanza'), BAJO), as(M('otro'), LUCES), as(null, VOZ))
  db.service_blocks = [blk(B1, FUT, 1, 'bloque', 'Bienvenida', null), blk(B2, FUT, 2, 'cancion', 'Inventada uno', C1, { tono: 'A', lead_id: M('otro'), notas: 'dos veces' }), blk(B3, FUT, 3, 'bloque', 'Prédica', null), blk(B4, FUT, 4, 'cancion', 'Inventada dos', C2), blk(BP, PAS, 1, 'cancion', 'Inventada uno', C1), blk(BA, FAJ, 1, 'cancion', 'De otra', CAJ)]
}
const pedir = async (quien, cuerpo) => { sesion = QUIEN[quien]; const r = await Ruta.POST({ json: async () => cuerpo }); return r }
const ver = async (quien, sv = FUT) => { sesion = QUIEN[quien]; return Ruta.GET({ nextUrl: new URL('https://x.test/?servicio=' + (sv ?? '')) }) }
const foto = () => JSON.stringify(db.service_blocks), orden = (sv = FUT) => db.service_blocks.filter(b => b.service_id === sv).sort((a, b) => a.orden - b.orden).map(b => b.id)
const D = (cancion, tono = null, lidera = null, nota = null) => ({ cancion, tono, lidera, nota }), A2 = () => D(C1, 'A', M('otro'), 'dos veces'), de = id => db.service_blocks.find(b => b.id === id)
const TODO = () => [{ accion: 'agregar', bloque: NUEVO, datos: D(C2) }, { accion: 'editar', bloque: B2, antes: A2(), datos: D(C1, 'B', M('otro'), 'dos veces') }, { accion: 'quitar', bloque: B2, antes: A2() }, { accion: 'ordenar', base: [B1, B2, B3, B4], ids: [B2, B1, B3, B4] }]
const TABLAS = () => { const o = { ...db }; delete o.service_blocks; return JSON.stringify(o) }

correr(async () => {
  for (const quien of ['alabanza', 'admin']) await prueba(`${quien}: ve el orden, agrega, cambia, ordena y quita; solo cambia service_blocks y no sale nada a la red`, async () => {
    preparar(); const resto = TABLAS(); let r = await ver(quien); assert.equal(r.status, 200); assert.equal(r.headers['Cache-Control'], 'no-store')
    assert.deepEqual(r.body.bloques.map(b => [b.id, b.tipo]), [[B1, 'bloque'], [B2, 'cancion'], [B3, 'bloque'], [B4, 'cancion']]); assert.ok(!JSON.stringify(r.body).includes('LETRA_QUE_NO_SALE') && !JSON.stringify(r.body).includes('@'), 'ni letra ni correos')
    for (const x of TODO().slice(0, 2)) { r = await pedir(quien, { servicio: FUT, ...x }); assert.equal(r.status, 200, x.accion + JSON.stringify(r.body)) }
    assert.deepEqual([de(NUEVO).orden, de(NUEVO).titulo, de(NUEVO).tipo, de(NUEVO).service_id, de(B2).tono], [5, 'Inventada dos', 'cancion', FUT, 'B'])
    r = await pedir(quien, { servicio: FUT, accion: 'ordenar', base: [B1, B2, B3, B4, NUEVO], ids: [NUEVO, B1, B3, B2, B4] }); assert.equal(r.status, 200); assert.deepEqual(orden(), [NUEVO, B1, B3, B2, B4]); assert.deepEqual(db.service_blocks.filter(b => b.service_id === FUT).map(b => b.orden).sort(), [1, 2, 3, 4, 5])
    r = await pedir(quien, { servicio: FUT, accion: 'quitar', bloque: NUEVO, antes: D(C2) }); assert.equal(r.status, 200); assert.deepEqual(orden(), [B1, B3, B2, B4])
    assert.equal(TABLAS(), resto, 'nada más cambió'); assert.equal(red, 0); assert.ok(estado.escrituras.every(e => e.tabla === 'service_blocks'))
  })
  for (const [quien, espera] of [['otro', 403], ['archivado', 403], ['voluntario', 403], ['ajeno', 403], ['nadie', 401]]) await prueba(`${quien}: el servidor lo rechaza (${espera}) en todo y no cambia nada`, async () => {
    preparar(); const h = foto(); for (const x of [null, ...TODO()]) { const r = x ? await pedir(quien, { servicio: FUT, ...x }) : await ver(quien); assert.equal(r.status, espera); assert.deepEqual(Object.keys(r.body), ['error']) } assert.equal(foto(), h)
  })
  await prueba('un servicio de otra organización, uno que no existe o un id mal escrito: el mismo 403', async () => {
    preparar(); const h = foto(); for (const sv of [FAJ, U(999), 'x', '', null]) { assert.equal((await ver('alabanza', sv)).status, 403); assert.equal((await pedir('alabanza', { servicio: sv, ...TODO()[0] })).status, 403) }
    assert.equal((await ver('nadie', 'x')).status, 401); assert.equal((await pedir('nadie', { servicio: U(999) })).status, 401)
    for (const x of [{ accion: 'editar', bloque: BA, antes: D(CAJ), datos: D(C1) }, { accion: 'editar', bloque: BP, antes: D(C1), datos: D(C2) }]) assert.equal((await pedir('alabanza', { servicio: FUT, ...x })).status, 409, 'un bloque de otro servicio no se toca')
    assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'quitar', bloque: BA, antes: D(CAJ) })).status, 200); assert.equal(foto(), h)
  })
  await prueba('los demás bloques: no se editan, no se quitan y no cambian de orden entre ellos; una canción sí pasa por encima', async () => {
    preparar(); const h = foto(); for (const x of [{ accion: 'editar', bloque: B3, antes: D(null), datos: D(C1) }, { accion: 'editar', bloque: B3, antes: D(null), datos: D(null, null, null, 'x') }, { accion: 'quitar', bloque: B3, antes: D(null) }, { accion: 'ordenar', base: [B1, B2, B3, B4], ids: [B3, B2, B1, B4] }]) { const r = await pedir('alabanza', { servicio: FUT, ...x }); assert.equal(r.status, 403, JSON.stringify(x)) } assert.equal(foto(), h)
    assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'ordenar', base: [B1, B2, B3, B4], ids: [B4, B1, B3, B2] })).status, 200); assert.deepEqual(orden(), [B4, B1, B3, B2])
    assert.equal((await pedir('admin', { servicio: FUT, accion: 'ordenar', base: [B4, B1, B3, B2], ids: [B3, B4, B1, B2] })).status, 200, 'el administrador mueve cualquiera'); assert.deepEqual(orden(), [B3, B4, B1, B2])
  })
  await prueba('servicio pasado: el líder lo ve cerrado y se rechaza todo; el administrador sigue como hoy', async () => {
    preparar(); let r = await ver('alabanza', PAS); assert.equal(r.status, 200); assert.equal(r.body.cerrado, true); assert.equal((await ver('alabanza')).body.cerrado, false); const h = foto()
    for (const x of [{ accion: 'agregar', bloque: NUEVO, datos: D(C2) }, { accion: 'editar', bloque: BP, antes: D(C1), datos: D(C2) }, { accion: 'quitar', bloque: BP, antes: D(C1) }, { accion: 'ordenar', base: [BP], ids: [BP] }]) { r = await pedir('alabanza', { servicio: PAS, ...x }); assert.equal(r.status, 409); assert.match(r.body.error, /ya pasó/) } assert.equal(foto(), h)
    assert.equal((await pedir('admin', { servicio: PAS, accion: 'ordenar', base: [BP], ids: [BP] })).status, 200)
  })
  await prueba('quien dirige: solo personas de Alabanza de ese servicio; quien ya estaba no se borra', async () => {
    preparar(); let r = await ver('alabanza'); assert.deepEqual(r.body.personas.map(p => p.id).sort(), [M('alabanza'), M('voluntario')].sort()); assert.deepEqual(r.body.dirigen.map(p => p.id), [M('otro')], 'la persona de otro equipo que ya dirige se ve con su nombre')
    assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'editar', bloque: B2, antes: A2(), datos: D(C1, 'B', M('otro'), 'dos veces') })).status, 200); assert.equal(de(B2).lead_id, M('otro'), 'se conserva')
    for (const m of [M('otro'), M('admin'), M('ajeno'), U(999)]) { r = await pedir('alabanza', { servicio: FUT, accion: 'editar', bloque: B4, antes: D(C2), datos: D(C2, null, m) }); assert.equal(r.status, 409, m); assert.equal(de(B4).lead_id, null); assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'agregar', bloque: NUEVO, datos: D(C2, null, m) })).status, 409) }
    assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'editar', bloque: B4, antes: D(C2), datos: D(C2, null, M('voluntario'), 'entra suave') })).status, 200); assert.deepEqual([de(B4).lead_id, de(B4).notas], [M('voluntario'), 'entra suave'])
    assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'editar', bloque: B4, antes: D(C2, null, M('voluntario'), 'entra suave'), datos: D(C2) })).status, 200); assert.deepEqual([de(B4).lead_id, de(B4).notas], [null, null], 'se puede dejar sin asignar')
    const inv = (team, status) => db.invitations.push({ id: 'x' + team, service_id: FUT, member_id: M('voluntario'), team_id: team, status }); inv(ID.TT, 'declinado'); assert.ok((await ver('alabanza')).body.personas.some(p => p.id === M('voluntario')), 'declinó en otro equipo'); inv(ID.TA, 'declinado'); assert.ok(!(await ver('alabanza')).body.personas.some(p => p.id === M('voluntario')), 'quien declinó en Alabanza no se ofrece')
  })
  await prueba('canciones: de la organización, publicadas y activas; cambiarla cambia el título; una lista sin borradores ni archivadas', async () => {
    preparar(); const ids = (await ver('alabanza')).body.canciones.map(c => c.id); assert.ok(ids.includes(C1) && ids.includes(CMEN) && ![BORR, ARCHC, CAJ].some(x => ids.includes(x)))
    for (const c of [BORR, ARCHC, CAJ, U(999)]) { assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'agregar', bloque: NUEVO, datos: D(c) })).status, 409); assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'editar', bloque: B4, antes: D(C2), datos: D(c) })).status, 409) }
    assert.equal((await pedir('alabanza', { servicio: FUT, accion: 'editar', bloque: B4, antes: D(C2), datos: D(CMEN, 'Bm') })).status, 200); assert.deepEqual([de(B4).song_id, de(B4).titulo, de(B4).tono], [CMEN, 'Inventada menor', 'Bm'])
  })
  await prueba('dos personas a la vez en la misma canción: la segunda no pisa (409) y no se pierde lo primero; en canciones distintas entran las dos', async () => {
    preparar(); const una = { servicio: FUT, accion: 'editar', bloque: B2, antes: A2() }
    assert.equal((await pedir('admin', { ...una, datos: D(C1, 'B', M('otro'), 'dos veces') })).status, 200); let r = await pedir('alabanza', { ...una, datos: D(C1, 'C', M('otro'), 'dos veces') }); assert.equal(r.status, 409); assert.equal(r.body.conflicto, true); assert.equal(de(B2).tono, 'B')
    r = await pedir('alabanza', { ...una, accion: 'quitar' }); assert.equal(r.status, 409, 'tampoco se quita lo que otra persona acaba de cambiar'); assert.ok(de(B2))
    preparar(); alEscribir = op => { if (op === 'update') { alEscribir = null; de(B2).notas = 'otra persona' } }; r = await pedir('alabanza', { ...una, datos: D(C1, 'C', M('otro'), 'dos veces') }); assert.equal(r.status, 409, 'aunque cambie justo entre leer y guardar'); assert.deepEqual([de(B2).tono, de(B2).notas], ['A', 'otra persona'])
    preparar(); const [x, y] = await Promise.all([pedir('alabanza', { ...una, datos: D(C1, 'C', M('otro'), 'dos veces') }), pedir('alabanza', { servicio: FUT, accion: 'editar', bloque: B4, antes: D(C2), datos: D(C2, 'D') })]); assert.deepEqual([x.status, y.status, de(B2).tono, de(B4).tono], [200, 200, 'C', 'D'])
    preparar(); db.service_blocks = db.service_blocks.filter(b => b.id !== B2); assert.equal((await pedir('alabanza', { ...una, datos: D(C2) })).status, 409, 'ya la quitaron'); assert.equal((await pedir('alabanza', { ...una, accion: 'quitar' })).status, 200)
  })
  await prueba('dos personas ordenando a la vez: gana una, la otra recibe 409 y el orden nunca queda mezclado', async () => {
    const b = [B1, B2, B3, B4]
    preparar(); assert.equal((await pedir('admin', { servicio: FUT, accion: 'ordenar', base: b, ids: [B2, B1, B3, B4] })).status, 200); let r = await pedir('alabanza', { servicio: FUT, accion: 'ordenar', base: b, ids: [B4, B1, B2, B3] }); assert.equal(r.status, 409); assert.deepEqual(orden(), [B2, B1, B3, B4])
    r = await pedir('alabanza', { servicio: FUT, accion: 'agregar', bloque: NUEVO, datos: D(C2) }); r = await pedir('alabanza', { servicio: FUT, accion: 'ordenar', base: [B2, B1, B3, B4], ids: [B4, B2, B1, B3] }); assert.equal(r.status, 409, 'alguien agregó una canción'); assert.ok(de(NUEVO))
    for (let n = 0; n < 3; n++) { preparar(); let k = 0; alEscribir = op => { if (op === 'update' && k++ === n) { const t = de(B1).orden; de(B1).orden = de(B4).orden; de(B4).orden = t } }; const dos = [B4, B2, B1, B3]; r = await pedir('alabanza', { servicio: FUT, accion: 'ordenar', base: b, ids: dos }); assert.ok([200, 409].includes(r.status)); assert.equal(new Set(db.service_blocks.filter(x => x.service_id === FUT).map(x => x.orden)).size, 4, 'sin dos en el mismo lugar, corte ' + n) }
    preparar(); const h = await Promise.all([pedir('alabanza', { servicio: FUT, accion: 'ordenar', base: b, ids: [B4, B1, B2, B3] }), pedir('alabanza', { servicio: FUT, accion: 'ordenar', base: b, ids: [B1, B3, B4, B2] })]); const fin = orden().join(); assert.ok([[B4, B1, B2, B3], [B1, B3, B4, B2], b].some(o => o.join() === fin), 'uno de los dos o el original: ' + h.map(x => x.status)); assert.ok(h.filter(x => x.status === 200).length <= 1)
  })
  await prueba('si el guardado del orden falla a mitad, vuelve a como estaba y se puede reintentar', async () => {
    for (const modo of ['falla', 'perdida']) for (let n = 0; n < 4; n++) { preparar(); let k = 0; alEscribir = op => (op === 'update' && k++ === n ? modo : null); const c = { servicio: FUT, accion: 'ordenar', base: [B1, B2, B3, B4], ids: [B4, B1, B2, B3] }; let r = await pedir('alabanza', c); assert.equal(r.status, 500); assert.deepEqual(orden(), [B1, B2, B3, B4], modo + n); alEscribir = null; r = await pedir('alabanza', c); assert.equal(r.status, 200); assert.deepEqual(orden(), [B4, B1, B2, B3]) }
  })
  await prueba('dos elementos con el mismo número (existe en la base): se puede ordenar y quedan numerados', async () => {
    preparar(); de(B3).orden = 2; for (const b of [[B1, B2, B3, B4], [B1, B3, B2, B4]]) { de(B1).orden = 1; de(B2).orden = 2; de(B3).orden = 2; de(B4).orden = 4; const r = await pedir('alabanza', { servicio: FUT, accion: 'ordenar', base: b, ids: [B4, ...b.slice(0, 3)] }); assert.equal(r.status, 200); assert.deepEqual(orden(), [B4, ...b.slice(0, 3)]) }
  })
  // ── una canción nueva y el bloque «Canciones» de las plantillas ──
  const conBloque = (xs) => { preparar(); db.service_blocks = [...xs.map((x, i) => blk(x[0], FUT, x[2] ?? i + 1, x[1] === 'c' ? 'cancion' : 'bloque', x[1] === 'c' ? 'Inventada uno' : x[1], x[1] === 'c' ? C1 : null)), blk(BP, PAS, 3, 'cancion', 'x', C1)] }, X = n => U(860 + n)
  const nueva = { servicio: FUT, accion: 'agregar', bloque: NUEVO, datos: D(C2) }, uno = () => new Set(db.service_blocks.filter(b => b.service_id === FUT).map(b => b.orden)).size === orden().length
  await prueba('una canción nueva entra justo después de «Canciones» o de la última que ya lo sigue; el bloque se queda igual', async () => {
    for (const [caso, xs, lugar] of [['recién aplicada', [[X(1), 'MC'], [X(2), 'Canciones'], [X(3), 'Prédica'], [X(4), 'Cierre']], 2], ['ya hay dos', [[X(1), 'Canciones'], [X(2), 'c'], [X(3), 'c'], [X(4), 'Prédica'], [X(5), 'c']], 3], ['es el último', [[X(1), 'MC'], [X(2), 'Canciones']], 2],
      ['dos bloques «Canciones»: el primero', [[X(1), 'Canciones'], [X(2), 'Prédica'], [X(3), 'Canciones']], 1], ['números salteados', [[X(1), 'Canciones', 2], [X(2), 'Prédica', 9], [X(3), 'Cierre', 9]], 1], ['sin el bloque: al final', [[X(1), 'c'], [X(2), 'Prédica']], 2], ['orden vacío', [], 0]]) {
      conBloque(xs); const antes = db.service_blocks.map(b => ({ ...b, orden: 0 })), ids = orden(), otro = de(BP).orden; const r = await pedir('alabanza', nueva); assert.equal(r.status, 200, caso)
      assert.deepEqual(orden(), [...ids.slice(0, lugar), NUEVO, ...ids.slice(lugar)], caso); assert.ok(uno(), caso + ': sin números repetidos'); assert.deepEqual(db.service_blocks.filter(b => b.id !== NUEVO).map(b => ({ ...b, orden: 0 })), antes, caso + ': lo demás no cambia'); assert.equal(de(BP).orden, otro)
      const h = foto(); assert.equal((await pedir('alabanza', nueva)).status, 200); assert.equal(foto(), h, caso + ': repetir no cambia nada')
    }
  })
  await prueba('si algo falla o cambia al abrir el lugar, no se agrega y el orden queda como estaba', async () => {
    const xs = [[X(1), 'Canciones'], [X(2), 'Prédica'], [X(3), 'Ofrenda'], [X(4), 'Cierre']]
    for (const modo of ['falla', 'perdida']) for (let n = 0; n < 3; n++) { conBloque(xs); let k = 0; alEscribir = op => (op === 'update' && k++ === n ? modo : null); const h = orden(); assert.equal((await pedir('alabanza', nueva)).status, 500, modo + n); assert.deepEqual(orden(), h); assert.ok(!de(NUEVO)); alEscribir = null; assert.equal((await pedir('alabanza', nueva)).status, 200); assert.deepEqual(orden(), [X(1), NUEVO, X(2), X(3), X(4)]) }
    conBloque(xs); let k = 0; alEscribir = op => { if (op === 'update' && k++ === 0) { de(X(2)).orden = 4; de(X(4)).orden = 2 } }; const r = await pedir('alabanza', nueva); assert.equal(r.status, 409); assert.ok(r.body.conflicto && !de(NUEVO)); assert.deepEqual(orden(), [X(1), X(4), X(3), X(2)], 'queda lo que puso la otra persona')
  })
  await prueba('repetir el mismo pedido no duplica la canción', async () => {
    preparar(); const c = { servicio: FUT, accion: 'agregar', bloque: NUEVO, datos: D(C2, 'B') }; const r = await Promise.all([pedir('alabanza', c), pedir('alabanza', c)]); assert.deepEqual(r.map(x => x.status), [200, 200]); assert.equal((await pedir('alabanza', c)).status, 200); assert.equal(db.service_blocks.filter(b => b.id === NUEVO).length, 1)
    assert.equal((await pedir('alabanza', { ...c, datos: D(C1) })).status, 409, 'el mismo id con otra canción: se vuelve a leer'); assert.equal(de(NUEVO).song_id, C2)
    assert.equal((await pedir('alabanza', { ...c, bloque: BA })).status, 500, 'un id de otro servicio no cuenta como agregado'); assert.equal(de(BA).service_id, FAJ)
  })
  await prueba('campos de más, valores raros y acciones que no existen: 400 y nada cambia', async () => {
    preparar(); const h = foto(), e = { accion: 'editar', bloque: B4, antes: D(C2) }
    for (const x of [{}, { accion: 'constructor' }, { accion: 'vaciar' }, { ...e, datos: { ...D(C2), orden: 1 } }, { ...e, datos: { ...D(C2), titulo: 'x' } }, { ...e, datos: D(C2, 'H') }, { ...e, datos: D(C2, 5) }, { ...e, datos: D('x') }, { ...e, datos: D(null) }, { ...e, datos: D(C2, null, null, 'x'.repeat(2001)) }, { ...e, datos: null }, { ...e, datos: D(C2, 'D'), fecha: '2099-01-01' }, { ...e, antes: undefined, datos: D(C2) }, { accion: 'agregar', bloque: 'x', datos: D(C2) }, { accion: 'agregar', bloque: NUEVO, datos: D(null) }, { accion: 'ordenar', base: [B1, B2], ids: [B1, B1] }, { accion: 'ordenar', base: [B1], ids: [B2] }, { accion: 'ordenar', base: 'x', ids: [] }]) assert.equal((await pedir('alabanza', { servicio: FUT, ...x })).status, 400, JSON.stringify(x)); assert.equal(foto(), h)
    assert.equal((await pedir('alabanza', null)).status, 403)
  })
  await prueba('si no se puede leer la base, se cierra y no se escribe', async () => {
    for (const t of ['teams', 'invitations', 'service_blocks', 'songs', 'banda_assignments', 'members', 'services']) { preparar(); estado.fallan.add(t); const h = foto(), r = await ver('alabanza'); assert.ok([403, 500, 503].includes(r.status), t); if (['service_blocks', 'songs'].includes(t)) assert.ok((await pedir('alabanza', { servicio: FUT, ...TODO()[0] })).status >= 500, t); assert.equal(foto(), h) }
  })
  await prueba('el botón «Orden del servicio»: el servidor lo da solo a quien lidera Alabanza y si el servicio tiene esa herramienta', async () => {
    const Sv = real('app/api/lider/servicio/route'), marca = async q => { sesion = QUIEN[q]; const r = await Sv.GET({ nextUrl: new URL('https://x.test/?id=' + FUT) }); assert.ok(!JSON.stringify(r.body).includes('library_access')); return r.status === 200 ? r.body.setlist : r.status }
    preparar(); db.team_tools = [{ id: U(980), team_id: ID.TT, tool_type: 'setlist', sort_order: 0 }]; assert.equal(await marca('alabanza'), true); assert.equal(await marca('otro'), false); assert.equal(await marca('voluntario'), 403); assert.equal(await marca('ajeno'), 403)
    db.team_tools = []; assert.equal(await marca('alabanza'), false)
  })
  await prueba('la pantalla: guarda lo que ve, no escribe si no cambió nada y conserva a quien ya dirige', async () => {
    const t = leer('components/lider-movil/SetlistLider.tsx'); for (const x of ["(nuevos.tono || '') === tonoVisto(antes.tono)) return", 'if (!r.ok && !r.actual) return r.error', 'datos.dirigen.filter(d => d.id === b.lead_id', 'onMover={cerrado ? undefined', 'onEditar={cerrado ? undefined', 'onAnadir={cerrado ? undefined', 'soloCanciones ocupado']) assert.ok(t.includes(x), x); assert.ok(!/supabase|service-blocks/.test(t))
  })
  await prueba('el código no envía avisos ni correos', async () => { for (const f of ['lib/lider/setlist.ts', 'app/api/lider/setlist/route.ts']) assert.ok(!/fetch\(|push|sendMail|resend|notify|correo'/i.test(leer(f).replace(/\/\/[^\n]*/g, '')), f) })
  terminar()
})
