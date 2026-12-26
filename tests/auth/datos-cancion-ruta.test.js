// /api/admin/canciones/datos (POST): la hoja «Datos» del teléfono. Permisos por la organización de la CANCIÓN, solo lo que cambió, aviso si otra persona guardó antes, la pregunta del tono (transportar o corregir sin que cambie lo que suena), y un fallo a mitad que se deshace.
// Letra inventada; sin red ni base. Correr: `node tests/auth/datos-cancion-ruta.test.js`
const { assert, db, ID, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ, from } = require('../portal/_banco')
const path = require('path')
let updates = 0; const falla = { desde: 0, hasta: 0 }           // qué escrituras (updates, contados desde 1) fallan
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => ({ from: t => { const a = from(t), up = a.update; a.update = v => { updates++; if (updates >= falla.desde && updates <= falla.hasta) return { eq: () => ({ select: () => Promise.resolve({ data: null, error: { message: 'boom' } }) }) }; return up.call(a, v) }; return a } }) }
const ORG = '00000000-0000-0000-0000-000000000001', sesion = {}, respuesta = status => ({ status, body: { error: 'No autorizado' } })
stubs['@/lib/auth/authorize'] = {
  requireLibraryEditor: async org => !sesion.email ? { ok: false, response: respuesta(401) } : sesion.rol === 'admin' && org === sesion.org ? { ok: true } : { ok: false, response: respuesta(403) },
  requireLibraryEditorDeLaSesion: async () => !sesion.email ? { ok: false, response: respuesta(401) } : sesion.rol === 'admin' ? { ok: true, organizationId: sesion.org } : { ok: false, response: respuesta(403) },
}
const { POST } = require(resolver(path.join(RAIZ, 'app/api/admin/canciones/datos/route'))), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), M = require(path.join(RAIZ, 'lib/acordes.ts')), S = require(path.join(RAIZ, 'lib/admin/datosCancion.ts')), T = require(path.join(RAIZ, 'lib/textos/datosCancion.ts')).TEXTOS_DATOS
const G = require(path.join(RAIZ, 'lib/admin/guardarAcordes.ts'))
const TEXTO = 'VERSO 1:\nuna línea de prueba\n\nCORO:\notra línea inventada', A = (g, cal = '', x = {}) => ({ g, cal, ...x })
const secs = () => E.aSecciones({ texto: TEXTO, anclas: [{ at: 9, acorde: A(1) }, { at: 13, acorde: A(5, '', { bajo: { g: 7 } }) }, { at: 36, acorde: A(6, 'm7') }], interludios: [{ at: 28, items: [{ acorde: A(7, '', { alt: 'b' }) }, { texto: '|' }] }] })
const post = c => { updates = 0; return POST({ json: async () => c, headers: { get: () => null } }) }
const preparar = (o = {}) => {
  mundo(); estado.fallan.clear(); Object.assign(sesion, { rol: 'admin', org: ORG, email: true }); Object.assign(falla, { desde: 0, hasta: 0 })
  const s = db.songs[0]; for (const k of S.CAMPOS_DATOS) if (!(k in s)) s[k] = null; Object.assign(s, { nombre: 'Canción de prueba', artista: 'Grupo inventado', tono_original: 'G', bpm: 72, compas: '4/4', letra: TEXTO, default_arrangement: null, publicada: true, ...o })
  db.song_text_backups = []; db.song_sections = []; db.song_section_variants = []
  secs().forEach((x, i) => { db.song_sections.push({ id: 'sec' + i, song_id: s.id, code: x.codigo, name: x.nombre, sort_order: i }); db.song_section_variants.push({ id: 'var' + i, section_id: 'sec' + i, label: 'Principal', lines: x.lineas, is_default: true, formato: 2 }) })
  estado.escrituras.length = 0; return s
}
const antes = s => Object.fromEntries(S.CAMPOS_DATOS.map(k => [k, s[k] ?? null])), cuerpo = (s, cambios, o = {}) => ({ songId: s.id, antes: antes(s), cambios, ...o })
const vivas = () => db.song_section_variants.filter(v => v.label === 'Principal' && v.is_default).sort((a, b) => a.section_id.localeCompare(b.section_id))
const suena = tono => vivas().flatMap(v => v.lines.flatMap(l => (l.kind === 'bars' ? l.items : l.segments).filter(x => x.acorde).map(x => M.aLetra(x.acorde, tono))))
const foto = () => JSON.stringify([db.songs[0], db.song_sections, vivas()]), sinEscribir = () => assert.equal(estado.escrituras.length, 0, JSON.stringify(estado.escrituras).slice(0, 200))

correr(async () => {
  await prueba('permisos: sin sesión 401; sin rol, otra organización o canción que no existe, el mismo 403; no se escribe', async () => {
    const s = preparar(), c = cuerpo(s, { bpm: 80 }), ajena = db.songs.find(x => x.organization_id === ID.ORG2); assert.ok(ajena)
    sesion.email = false; assert.equal((await post(c)).status, 401); sesion.email = true
    for (const f of [() => { sesion.rol = 'miembro' }, () => { sesion.rol = 'admin'; sesion.org = ID.ORG2 }]) { f(); assert.equal((await post(c)).status, 403) }
    sesion.org = ORG; for (const id of [ajena.id, '99999999-9999-4999-8999-999999999999']) { const r = await post({ ...c, songId: id }); assert.equal(r.status, 403); assert.deepEqual(r.body, { error: 'No autorizado' }) } sinEscribir() })
  await prueba('valida: ni la letra, ni `publicada`, ni la organización, ni valores raros pasan; el título no puede quedar vacío', async () => {
    const s = preparar(); for (const c of [{ letra: 'x' }, { publicada: false }, { organization_id: ORG }, { bpm: '80' }, { bpm: 0 }, { tono_original: 'H' }, { nombre: ' ' }, { nombre: null }, { artista: 'x'.repeat(4001) }]) assert.equal((await post(cuerpo(s, c))).status, 400, JSON.stringify(c).slice(0, 60))
    assert.equal((await post({ ...cuerpo(s, { bpm: 80 }), otra: 1 })).status, 400); assert.equal((await post({ songId: s.id, antes: {}, cambios: {} })).status, 400); assert.equal((await post(cuerpo(s, { tono_original: 'A' }, { acordes: 'otra' }))).status, 400); sinEscribir() })
  await prueba('guarda SOLO los campos que cambiaron, en un solo update; sin cambios no escribe nada', async () => {
    const s = preparar(); assert.equal((await post(cuerpo(s, { bpm: 80, artista: 'Otro grupo' }))).status, 200)
    assert.deepEqual(estado.escrituras.map(e => [e.tabla, e.op, e.valor]), [['songs', 'update', { bpm: 80, artista: 'Otro grupo' }]]); estado.escrituras.length = 0
    assert.equal((await post(cuerpo(db.songs[0], {}))).status, 200); sinEscribir() })
  await prueba('si otra persona guardó antes: 409 con lo guardado ahora y sin escribir; vacío y null no cuentan como cambio; reintentar algo que ya quedó guardado no es un conflicto', async () => {
    const s = preparar(), c = cuerpo(s, { bpm: 80 }); s.artista = 'Cambio ajeno'; const r = await post(c); assert.equal(r.status, 409); assert.equal(r.body.campo, 'datos'); assert.equal(r.body.actual.artista, 'Cambio ajeno'); assert.ok(!('letra' in r.body.actual)); sinEscribir()
    const s2 = preparar({ autor: '' }), c2 = cuerpo(s2, { bpm: 80 }); c2.antes.autor = null; assert.equal((await post(c2)).status, 200); estado.escrituras.length = 0; assert.equal((await post(c2)).status, 200, 'el mismo envío otra vez'); sinEscribir() })
  await prueba('cambiar el tono con acordes sin decir qué hacer: pregunta (409) y no escribe; sin tono: 400; a un tono con la misma tónica (G → Em) no hay nada que preguntar', async () => {
    const s = preparar(); let r = await post(cuerpo(s, { tono_original: 'A' })); assert.equal(r.status, 409); assert.equal(r.body.campo, 'acordes'); r = await post(cuerpo(s, { tono_original: null })); assert.equal(r.status, 400); assert.equal(r.body.error, T.faltaTono); sinEscribir()
    const v = JSON.stringify(vivas()); assert.equal((await post(cuerpo(s, { tono_original: 'Em' }))).status, 200); assert.equal(JSON.stringify(vivas()), v)
    const t = preparar(); db.song_sections = []; db.song_section_variants = []; assert.equal((await post(cuerpo(t, { tono_original: 'A' }))).status, 200, 'sin acordes no se pregunta') })
  await prueba('transportar: solo cambia el tono; los acordes guardados no se tocan y suenan en el tono nuevo', async () => {
    const s = preparar(), v = JSON.stringify(vivas()); assert.deepEqual(suena('G'), ['G', 'D/F#', 'F', 'Em7']); assert.equal((await post(cuerpo(s, { tono_original: 'A', bpm: 70 }, { acordes: 'transportar' }))).status, 200)
    assert.equal(JSON.stringify(vivas()), v); assert.deepEqual(suena('A'), ['A', 'E/G#', 'G', 'F#m7']); assert.equal(db.songs[0].tono_original, 'A'); assert.equal(db.songs[0].bpm, 70); assert.equal(db.song_text_backups.length, 1, 'queda respaldo del tono anterior') })
  await prueba('corregir: el tono cambia y TODO suena igual; misma letra, mismas secciones, las variantes de antes quedan como respaldo, nada se borra ni se publica', async () => {
    const s = preparar({ publicada: false }), txt = v => JSON.stringify(v.map(x => x.lines.map(l => l.segments?.map(g => g.text)))), t0 = txt(vivas()), sec = JSON.stringify(db.song_sections)
    assert.equal((await post(cuerpo(s, { tono_original: 'D', compas: '6/8' }, { acordes: 'corregir' }))).status, 200); assert.deepEqual(suena('D'), ['G', 'D/F#', 'F', 'Em7']); assert.equal(txt(vivas()), t0); assert.equal(JSON.stringify(db.song_sections), sec)
    assert.equal(db.songs[0].letra, TEXTO); assert.equal(db.songs[0].publicada, false); assert.equal(db.songs[0].compas, '6/8'); assert.equal(db.song_section_variants.filter(v => /^Respaldo/.test(v.label)).length, 2); assert.ok(!estado.escrituras.some(e => e.op === 'delete')) })
  await prueba('de mayor a menor: «transportar» se rechaza sin escribir; «corregir» deja sonando lo mismo; al relativo menor no se mueve nada', async () => {
    let s = preparar(); const r = await post(cuerpo(s, { tono_original: 'Gm' }, { acordes: 'transportar' })); assert.equal(r.status, 400); assert.equal(r.body.error, T.noTransporta); sinEscribir()
    s = preparar(); assert.equal((await post(cuerpo(s, { tono_original: 'Gm' }, { acordes: 'corregir' }))).status, 200); assert.deepEqual(suena('Gm'), ['G', 'D/Gb', 'F', 'Em7'], 'las mismas notas (F# se escribe Gb en un tono con bemoles)')
    s = preparar(); const v = JSON.stringify(vivas()); assert.equal((await post(cuerpo(s, { tono_original: 'Em' }, { acordes: 'corregir' }))).status, 200); assert.equal(JSON.stringify(vivas()), v); assert.deepEqual(suena('Em'), ['G', 'D/F#', 'F', 'Em7'])
  })
  await prueba('corregir con acordes que no se pueden traducir con seguridad (formato antiguo, dos versiones vivas o un guardado a medias): 400 y no escribe', async () => {
    for (const f of [v => { v.formato = 1 }, v => db.song_section_variants.push({ ...v, id: 'otra', label: 'Traducción', is_default: false }), v => { v.label = 'Nuevo · x'; v.is_default = false }]) { const s = preparar(); f(db.song_section_variants[0]); const r = await post(cuerpo(s, { tono_original: 'D' }, { acordes: 'corregir' })); assert.equal(r.status, 400); assert.equal(r.body.error, T.noLegibles); sinEscribir() } })
  await prueba('si «corregir» falla en CUALQUIER paso, lo escrito se deshace: la canción queda como estaba, lo dice, y reintentar funciona', async () => {
    const total = (() => { let n = 0; const s = preparar(); n = S.planificarDatos({ song: s, secciones: db.song_sections.map(x => ({ ...x, variantes: db.song_section_variants.filter(v => v.section_id === x.id) })) }, cuerpo(s, { tono_original: 'D' }, { acordes: 'corregir' }), new Date(), () => 'x'.repeat(8)).ops.filter(o => o.tipo === 'update').length; return n })(); assert.equal(total, 5)
    for (let k = 1; k <= total; k++) { const s = preparar(), f0 = foto(), c = cuerpo(s, { tono_original: 'D' }, { acordes: 'corregir' }); Object.assign(falla, { desde: k, hasta: k }); const r = await post(c); assert.equal(r.status, 500, 'paso ' + k); assert.equal(r.body.parcial, false); assert.equal(r.body.error, T.errorNadaCambio); assert.equal(foto(), f0, 'paso ' + k)
      Object.assign(falla, { desde: 0, hasta: 0 }); assert.equal((await post(c)).status, 200, 'reintento tras el paso ' + k); assert.deepEqual(suena('D'), ['G', 'D/F#', 'F', 'Em7']); assert.equal(vivas().length, 2, 'sin duplicar') } })
  await prueba('si tampoco se puede deshacer, no dice que nada cambió', async () => { const s = preparar(); Object.assign(falla, { desde: 3, hasta: 99 }); const r = await post(cuerpo(s, { tono_original: 'D' }, { acordes: 'corregir' })); assert.equal(r.status, 500); assert.equal(r.body.parcial, true); assert.equal(r.body.error, T.errorAMedias) })
  terminar()
})
