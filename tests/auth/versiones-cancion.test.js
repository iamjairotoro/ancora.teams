// «Volver a la versión anterior» (menú ⋯ de la ficha en teléfono): cada guardado deja una versión completa y se puede volver a cualquiera; volver también se puede deshacer y nada se borra.
// Recorre las rutas reales sobre una base en memoria. Datos inventados; sin red. Correr: `node tests/auth/versiones-cancion.test.js`
const { assert, db, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ, from } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
let fallarEn = null, n = 0, quien = 'persona-a@prueba.test', rol = 'si'
const cortada = t => { const q = from(t), eq = q.eq.bind(q); q.eq = (c, v) => { if (c !== 'default_arrangement') return eq(c, v); if (JSON.stringify(db.songs[0].default_arrangement) !== v) eq('id', 'ninguna'); return q }
  for (const m of ['insert', 'update']) { const o = q[m].bind(q); q[m] = v => { n++; if (fallarEn && n === fallarEn) { const mala = { eq: () => mala, is: () => mala, select: () => mala, then: (a, b) => Promise.resolve({ data: null, error: { message: 'corte' } }).then(a, b) }; return mala } return o(m === 'insert' && t === 'song_text_backups' ? { created_at: reloj(), ...v } : v) } } return q }
let tic = 0; const reloj = () => new Date(Date.UTC(2026, 11, 1) + ++tic * 60000).toISOString()
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => ({ from: cortada }) }
const ORG = '00000000-0000-0000-0000-000000000001', PA = 'bbbbbbbb-0000-4000-8000-000000000001', PB = 'bbbbbbbb-0000-4000-8000-000000000002', AJENA = 'bbbbbbbb-0000-4000-8000-000000000003'
const auth = async org => (rol === 'si' ? { ok: true, email: quien, organizationId: org || ORG } : { ok: false, response: { status: rol, body: {} } })
stubs['@/lib/auth/authorize'] = { requireLibraryEditor: auth, requireLibraryEditorDeLaSesion: () => auth() }
stubs['@/lib/findMemberByEmail'] = { findMemberByEmail: async e => { const m = db.members.find(x => x.email === e); return m ? { status: 'found', id: m.id } : { status: 'not-found' } } }
const A = require(resolver(path.join(RAIZ, 'app/api/admin/canciones/acordes/route'))), V = require(resolver(path.join(RAIZ, 'app/api/admin/canciones/versiones/route'))), D = require(resolver(path.join(RAIZ, 'app/api/admin/canciones/datos/route')))
const lib = x => require(path.join(RAIZ, 'lib', x + '.ts')), E = lib('editorAcordes'), P = lib('portal/acordesCancion'), LV = lib('admin/versiones'), G = lib('admin/guardarAcordes')
const clon = x => JSON.parse(JSON.stringify(x)), req = (u, cuerpo) => ({ url: 'http://x' + u, json: async () => clon(cuerpo), headers: { get: () => null } })
const g = (n1, cal = '') => ({ g: n1, cal }), L1 = 'VERSO 1:\nbarco de papel azul\n\nCORO:\nfaro que no duerme', L2 = 'VERSO 1:\nluna sobre el tejado\n\nPUENTE:\nredes en el muelle\n\nCORO:\nfaro que no duerme'
function preparar() {
  mundo(); estado.fallan.clear(); estado.escrituras.length = 0; fallarEn = null; n = 0; rol = 'si'; quien = 'persona-a@prueba.test'
  const s = db.songs[0]; Object.assign(s, { nombre: 'Canción inventada', tono_original: null, letra: null, default_arrangement: null, organization_id: ORG, publicada: true }); db.song_text_backups = []; db.song_sections = []; db.song_section_variants = []
  db.members.push({ id: PA, email: 'persona-a@prueba.test', nombre: 'Persona A', organization_id: ORG }, { id: PB, email: 'persona-b@prueba.test', nombre: 'Persona B', organization_id: ORG }, { id: AJENA, email: 'ajena@prueba.test', nombre: 'Persona ajena', organization_id: 'otra' })
  return s.id
}
const cargar = async id => (await A.GET(req('/api?id=' + id))).body
const versiones = async id => (await V.GET(req('/api?id=' + id))).body
/** Guarda con la ruta del editor. `anclas`: [[texto, grado]]; las partes que ya existen van con su identidad. */
async function guardar(id, letra, anclas, tono = 'G', extra = {}) {
  const c = (await cargar(id)).cancion, usadas = new Set(), secs = E.aSecciones({ texto: letra, anclas: anclas.map(([t, x]) => ({ at: letra.indexOf(t), acorde: g(x) })), interludios: [] })
  const filas = db.song_sections.filter(s => !s.code.startsWith('__'))
  const secciones = secs.map(s => { const f = filas.find(x => x.name === s.nombre && !usadas.has(x.id)); if (f) usadas.add(f.id); return f ? { ...s, id: f.id } : s }), quitadas = filas.filter(f => !usadas.has(f.id)).map(f => f.id)
  const r = await A.POST(req('/api', { songId: id, tono, letra, secciones, quitadas, base: c.huella, confirmarArreglo: true, ...extra })); assert.equal(r.status, 200, JSON.stringify(r.body)); return r
}
const volver = (id, x, l) => V.POST(req('/api', { songId: id, version: x.id, base: l.huella, baseOrden: l.orden }))
/** Lo que ve el músico y todo lo que define a la canción (sin los respaldos). */
const comoSeVe = async id => { const e = await G.leerEstado({ from }, id), act = G.activas(e); return clon({ letra: e.song.letra, tono: e.song.tono_original, orden: e.song.default_arrangement, partes: act.map(s => [s.id, s.code, s.name, s.sort_order, s.variantes.filter(v => v.is_default).map(v => [v.id, v.label, v.lines])]), hoja: P.armarHojaAcordes({ tono: e.song.tono_original, arreglo: e.song.default_arrangement, secciones: e.secciones, variantes: e.secciones.flatMap(s => s.variantes) }) }) }

correr(async () => {
  await prueba('sin guardados anteriores no hay versión; después de un cambio hay una, con la fecha, quién la cambió y la letra tal como estaba', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1], ['faro', 4]]); assert.equal((await cargar(id)).hayVersiones, false); assert.deepEqual((await versiones(id)).versiones, [], 'la canción vacía de antes no cuenta')
    quien = 'persona-b@prueba.test'; await guardar(id, L2, [['luna', 1], ['redes', 5], ['faro', 4]]); assert.equal((await cargar(id)).hayVersiones, true)
    const l = await versiones(id); assert.equal(l.versiones.length, 1); assert.equal(l.guardadas, 1); const x = l.versiones[0]; assert.equal(x.por, 'Persona B'); assert.equal(x.tono, 'G'); assert.ok(!isNaN(Date.parse(x.fecha)))
    assert.deepEqual(x.partes, [{ nombre: 'VERSO 1', lineas: ['barco de papel azul'] }, { nombre: 'CORO', lineas: ['faro que no duerme'] }]); assert.deepEqual(x.distinto, ['letra', 'acordes', 'partes', 'orden'].filter(k => x.distinto.includes(k))); assert.ok(x.distinto.includes('letra') && x.distinto.includes('partes') && !x.distinto.includes('tono'))
    assert.ok(!JSON.stringify(l).includes('@') && !JSON.stringify(l).includes(PB), 'ni correos ni identificadores de personas')
  })
  await prueba('volver restaura juntos letra, tono, acordes, partes y orden; y volver otra vez deshace: queda idéntico a antes', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1], ['faro', 4]]); const a = db.song_sections.map(s => s.id); db.songs[0].default_arrangement = [a[0], a[1], a[1]].map((sectionId, i) => ({ sectionId, label: ['V1', 'C', 'C'][i], repeat: 1 }))
    const uno = await comoSeVe(id); await guardar(id, L2, [['luna', 2], ['redes', 5], ['faro', 1]], 'D'); const dos = await comoSeVe(id); assert.notDeepEqual(uno, dos)
    let l = await versiones(id), r = await volver(id, l.versiones[0], l); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(await comoSeVe(id), uno)
    l = await versiones(id); assert.equal(l.versiones.length, 2, 'la que había quedó guardada'); r = await volver(id, l.versiones[0], l); assert.equal(r.status, 200); assert.deepEqual(await comoSeVe(id), dos)
    assert.ok(!estado.escrituras.some(e => e.op === 'delete'))
  })
  await prueba('solo cambian los acordes, o solo el orden: también queda la versión anterior y se puede volver', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1], ['faro', 4]]); const uno = await comoSeVe(id); await guardar(id, L1, [['barco', 6], ['faro', 4]])
    let l = await versiones(id); assert.deepEqual(l.versiones[0].distinto, ['acordes']); await volver(id, l.versiones[0], l); assert.deepEqual(await comoSeVe(id), uno)
    const c = (await cargar(id)).cancion, cuenta = db.song_text_backups.length; await guardar(id, L1, [['barco', 1], ['faro', 4]], 'G', { baseOrden: c.ordenHuella, estructura: [0, 1, 1].map(indice => ({ indice, repeat: 1 })) })
    assert.ok(db.songs[0].default_arrangement, 'el orden propio quedó'); assert.equal(db.song_text_backups.length, cuenta + 1, 'el orden de antes, también'); l = await versiones(id); assert.deepEqual(l.versiones[0].distinto, ['orden']); await volver(id, l.versiones[0], l); assert.deepEqual(await comoSeVe(id), uno)
  })
  await prueba('cambiar el tono desde «Datos» también deja una versión', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1]]); const uno = await comoSeVe(id); const r = await D.POST(req('/api', { songId: id, antes: Object.fromEntries(lib('admin/datosCancion').CAMPOS_DATOS.map(k => [k, db.songs[0][k] ?? null])), cambios: { tono_original: 'A' }, acordes: 'transportar' })); assert.equal(r.status, 200, JSON.stringify(r.body))
    const l = await versiones(id); assert.deepEqual(l.versiones[0].distinto, ['tono']); assert.equal(l.versiones[0].por, 'Persona A'); await volver(id, l.versiones[0], l); assert.deepEqual(await comoSeVe(id), uno)
  })
  await prueba('si otra persona guardó después de que se abrió la lista: 409 y nada escrito (la letra o solo el orden)', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1]]); await guardar(id, L2, [['luna', 1]]); const l = await versiones(id); await guardar(id, L2 + ' hoy', [['luna', 1]])
    let foto = clon([db.songs, db.song_sections, db.song_section_variants, db.song_text_backups]), r = await volver(id, l.versiones[0], l); assert.equal(r.status, 409); assert.equal(r.body.campo, 'base'); assert.deepEqual([db.songs, db.song_sections, db.song_section_variants, db.song_text_backups], foto)
    db.songs[0].default_arrangement = [{ sectionId: db.song_sections[0].id, label: 'V1', repeat: 2 }]; const l2 = await versiones(id); db.songs[0].default_arrangement = null; assert.equal((await volver(id, l2.versiones[0], l2)).status, 409, 'cambió solo el orden')
  })
  await prueba('cortado en cualquier escritura: o la canción queda como estaba, o se avisa; al reintentar termina igual y ninguna versión se pierde', async () => {
    let cortes = 0
    for (let k = 1; k < 40; k++) {
      const id = preparar(); await guardar(id, L1, [['barco', 1], ['faro', 4]]); const uno = await comoSeVe(id); await guardar(id, L2, [['luna', 2], ['redes', 5]], 'D'); const dos = await comoSeVe(id), l = await versiones(id), filas = db.song_section_variants.length
      n = 0; fallarEn = k; const r = await volver(id, l.versiones[0], l); if (r.status === 200) break
      cortes++; fallarEn = null; assert.equal(r.status, 500); assert.equal(r.body.parcial, false); assert.deepEqual(await comoSeVe(id), dos, 'corte ' + k + ': sigue como estaba')
      const l2 = await versiones(id); assert.equal(l2.versiones.length, 1, 'el intento cortado no sale como otra versión'); assert.equal((await volver(id, l2.versiones[0], l2)).status, 200); assert.deepEqual(await comoSeVe(id), uno); assert.equal(db.song_section_variants.length, filas)
    }
    assert.ok(cortes >= 6, 'cortes: ' + cortes)
  })
  await prueba('repetir un «volver» que ya quedó no escribe nada más', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1]]); await guardar(id, L2, [['luna', 1]]); const l = await versiones(id); await volver(id, l.versiones[0], l); const foto = clon(db.song_text_backups), r = await volver(id, l.versiones[0], l); assert.equal(r.status, 200); assert.deepEqual(db.song_text_backups, foto)
  })
  await prueba('las versiones viejas sin la foto completa, dañadas o de otra canción no se ofrecen ni se aceptan; la primera forma de «Reemplazar letra» sí', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1], ['faro', 4]]); const uno = await comoSeVe(id), partes = db.song_sections.map(s => s.id); await guardar(id, L2, [['luna', 1]]); const b = db.song_text_backups[db.song_text_backups.length - 1], bueno = JSON.parse(b.motivo.slice(b.motivo.indexOf('{')))
    const X = 'cccccccc-0000-4000-8000-000000000001'
    for (const m of ['editor-acordes', null, 'editor-acordes {', 'otra-cosa ' + JSON.stringify(bueno), 'editor-acordes ' + JSON.stringify({ ...bueno, partes: [{ ...bueno.partes[0], v: X }] }), 'editor-acordes ' + JSON.stringify({ ...bueno, partes: [{ ...bueno.partes[0], s: X }] }), 'editor-acordes ' + JSON.stringify({ ...bueno, partes: [bueno.partes[0], bueno.partes[0]] }), 'editor-acordes ' + JSON.stringify({ ...bueno, orden: 'x' })]) {
      const real = b.motivo; b.motivo = m; const l = await versiones(id); assert.equal(l.versiones.length, 0, String(m)); assert.equal((await cargar(id)).hayVersiones, false); const r = await volver(id, b, l); assert.equal(r.status, 409); assert.equal(r.body.campo, 'version'); b.motivo = real }
    b.motivo = 'reemplazar-letra ' + JSON.stringify({ intento: bueno.intento, partes, orden: null }); const l = await versiones(id); assert.equal(l.versiones.length, 1); assert.equal(l.versiones[0].por, null, 'no se sabe quién'); assert.equal((await volver(id, l.versiones[0], l)).status, 200); assert.deepEqual(await comoSeVe(id), uno)
    b.song_id = X; const l2 = await versiones(id); assert.equal((await volver(id, b, l2)).status, 409, 'un respaldo de otra canción')
  })
  await prueba('el nombre de una persona de otra organización no sale', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1]]); quien = 'ajena@prueba.test'; await guardar(id, L2, [['luna', 1]]); const l = await versiones(id); assert.equal(l.versiones[0].por, null); assert.ok(!JSON.stringify(l).includes('ajena'))
  })
  await prueba('sin permiso no se lee ni se escribe; un cuerpo mal formado, 400', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1]]); await guardar(id, L2, [['luna', 1]]); const l = await versiones(id); estado.escrituras.length = 0
    for (const s of [401, 403]) { rol = s; assert.equal((await V.GET(req('/api?id=' + id))).status, s); assert.equal((await volver(id, l.versiones[0], l)).status, s) } rol = 'si'
    for (const c of [null, {}, { songId: id }, { songId: 'x', version: l.versiones[0].id, base: 'a', baseOrden: 'b' }, { songId: id, version: 5, base: 'a', baseOrden: 'b' }, { songId: id, version: l.versiones[0].id, base: 'a' }, { songId: id, version: l.versiones[0].id, base: l.huella, baseOrden: 'z'.repeat(300) }]) assert.equal((await V.POST(req('/api', c))).status, 400, JSON.stringify(c))
    assert.equal((await V.GET(req('/api?id=no'))).status, 400); assert.equal(estado.escrituras.length, 0)
  })
  await prueba('se muestran las 20 más nuevas y se dice cuántas hay; en la base siguen todas', async () => {
    const id = preparar(); for (let i = 1; i <= 24; i++) await guardar(id, L1 + ' ' + 'na '.repeat(i).trim(), [['barco', 1]]); const l = await versiones(id); assert.equal(l.versiones.length, LV.VERSIONES_VISIBLES); assert.equal(l.guardadas, 23); assert.equal(db.song_text_backups.length, 23)
    assert.ok(l.versiones.every((x, i) => !i || x.fecha <= l.versiones[i - 1].fecha), 'de la más nueva a la más antigua')
  })
  await prueba('todo lo que escribe «volver» cabe en la función de la base (069): mismas tablas y columnas, sin SQL nuevo', async () => {
    const id = preparar(); await guardar(id, L1, [['barco', 1], ['faro', 4]]); await guardar(id, L2, [['luna', 2]], 'D'); const e = await G.leerEstado({ from }, id), ops = LV.planVolver(e, db.song_text_backups[0], new Date(), () => 'dddddddd-0000-4000-8000-000000000001', PA)
    const sql = fs.readFileSync(path.join(RAIZ, 'migrations/069-guardar-cancion-todo-o-nada.sql'), 'utf8'), mapa = k => JSON.parse(new RegExp(`${k}\\s+constant jsonb := '([^']+)'`).exec(sql)[1]), ins = mapa('c_insertar'), cam = mapa('c_cambiar')
    assert.ok(ops.length > 5); for (const o of ops) { const cols = (o.tipo === 'insert' ? ins : cam)[o.tabla]; assert.ok(cols, o.tabla); for (const k of Object.keys(o.valores)) assert.ok(cols.includes(k), o.tabla + '.' + k) }
  })
  await prueba('la pantalla: solo en teléfono, solo si hay una versión, y confirma viendo la letra', () => {
    const p = fs.readFileSync(path.join(RAIZ, 'components/canciones/CancionesPanel.tsx'), 'utf8'), h = fs.readFileSync(path.join(RAIZ, 'components/canciones/VersionesHoja.tsx'), 'utf8')
    assert.match(p, /ficha\.hayVersiones \?/); assert.match(p, /telefono && versionesHoja && selectedSong/); assert.match(h, /base: datos\.huella, baseOrden: datos\.orden/); assert.match(h, /T\.por\(x\.por\) : T\.sinPor/)
  })
  terminar()
})
