// «Reemplazar letra» (etapa 6, parte B): lo leído de un texto pegado ocupa el lugar de toda la letra y las partes de una canción que ya tenía, también si su letra y sus partes no se corresponden.
// Recorre la ruta real con el guardado real del teléfono. Datos inventados; sin red. Correr: `node tests/auth/reemplazar-letra.test.js`
const { assert, db, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ, from } = require('../portal/_banco')
const path = require('path')
let fallarEn = null, rol = true                                                  // fallarEn: la escritura número N falla (guardado a medias)
let n = 0
const cortada = t => { const q = from(t), eq = q.eq.bind(q); q.eq = (c, v) => { if (c !== 'default_arrangement') return eq(c, v); if (JSON.stringify(db.songs[0].default_arrangement) !== v) eq('id', 'ninguna'); return q }      // jsonb: se compara por contenido
  for (const m of ['insert', 'update']) { const o = q[m].bind(q); q[m] = v => { n++; if (fallarEn && n === fallarEn) { const mala = { eq: () => mala, is: () => mala, select: () => mala, then: (a, b) => Promise.resolve({ data: null, error: { message: 'corte' } }).then(a, b) }; return mala } return o(v) } } return q }
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => ({ from: cortada }) }
const ORG = '00000000-0000-0000-0000-000000000001', si = async () => (rol ? { ok: true, email: 'a@b.test', organizationId: ORG } : { ok: false, response: { status: 403, body: {} } })
stubs['@/lib/auth/authorize'] = { requireLibraryEditor: si, requireLibraryEditorDeLaSesion: si }
const { GET, POST } = require(resolver(path.join(RAIZ, 'app/api/admin/canciones/acordes/route')))
const lib = x => require(path.join(RAIZ, 'lib', x + '.ts')), H = lib('importar/htmlPegado'), G = lib('importar/pegado'), C = lib('importar/cancionPdf'), R = lib('importar/reemplazar'), B = lib('importar/borradorImportar'), O = lib('ordenPartes'), D = lib('importar/datosPdf'), N = lib('nuevaCancion'), A = lib('portal/acordesCancion')
const U = i => `aaaaaaaa-0000-4000-8000-${String(i).padStart(12, '0')}`, clon = x => JSON.parse(JSON.stringify(x))

// la canción dañada: la letra dice dos partes; las secciones guardadas son cuatro, con otra letra, y hay un orden propio
const VIEJAS = [['V1', 'VERSO 1', 'barco de papel azul', 'G'], ['PC', 'PRE CORO', 'sube la marea ahora', 'D'], ['C', 'CORO', 'faro que no duerme', 'C'], ['P', 'PUENTE', 'redes en el muelle', 'Em']]
const LETRA_VIEJA = 'VERSO 1:\nesta letra ya no es la de sus partes\n\nCORO:\nni esta otra tampoco', ORDEN = [1, 3, 3, 4].map(i => ({ sectionId: U(i), label: VIEJAS[i - 1][0], repeat: 1 }))
function preparar({ orden = ORDEN, letra = LETRA_VIEJA } = {}) {
  mundo(); estado.fallan.clear(); estado.escrituras.length = 0; fallarEn = null; n = 0; rol = true
  const s = db.songs[0]; Object.assign(s, { nombre: 'Canción inventada', tono_original: 'G', bpm: 72, compas: null, artista: null, letra, default_arrangement: clon(orden), organization_id: ORG, publicada: true }); db.song_text_backups = []
  db.song_sections = VIEJAS.map(([code, name], i) => ({ id: U(i + 1), song_id: s.id, code, name, sort_order: i }))
  db.song_section_variants = VIEJAS.map(([, , text, chord], i) => ({ id: U(i + 11), section_id: U(i + 1), label: 'Principal', is_default: true, formato: 1, lines: [{ kind: 'lyric', segments: [{ text, chord }] }] }))
  return s.id
}
const NUEVA = 'Tono: A\nTempo: 90\n\nVerso 1\nA         E\nluna sobre el tejado\n\nCoro\nD        A\ncanta la ventana abierta\n\nVerso 2\nA        E\notra noche en la azotea\n\nCoro\n'
/** Lo que hace la pantalla: leer lo pegado, revisar y guardar. */
function importar(id, usar = [], visto) {
  const leida = G.interpretarPegado(H.lineasDelPortapapeles(NUEVA, '')), datos = R.datosElegidos(N.datosDesdeCancion(db.songs[0]), leida, usar), x = { v: 1, id, nueva: false, creada: false, leida, datos, usar, agregadas: [], sinRepetir: [], revision: null, intento: null, en: 1, visto }
  const { doc, propia, originales } = C.aDocumento(leida, datos.tono, x), d = O.sinVacias(O.desdeClaves(doc, propia))
  return { ...x, revision: { doc: d, tono: datos.tono, propia: O.aClaves(d), originales, revisadas: [] } }
}
const cargar = async id => (await GET({ url: `http://x/api/admin/canciones/acordes?id=${id}`, headers: { get: () => null } })).body.cancion
const enviados = []
const pedir = async (ruta, cuerpo) => {
  if (!ruta.startsWith('/api/admin/canciones/acordes')) { enviados.push(clon(cuerpo)); Object.assign(db.songs[0], cuerpo.cambios); return { status: 200, cuerpo: {} } }
  const r = await (cuerpo ? POST({ json: async () => clon(cuerpo), headers: { get: () => null } }) : GET({ url: `http://x${ruta}`, headers: { get: () => null } })); return { status: r.status, cuerpo: r.body }
}
const guardar = async (x, publicar = true, p = pedir) => { const antes = { ...db.songs[0] }; const r = await R.guardarReemplazo(x, x.revision, publicar, x.antes || antes, { pedir: p, anotar: c => Object.assign(x, c) }); return r }
const activas = () => db.song_sections.filter(s => !s.code.startsWith('__')).sort((a, b) => a.sort_order - b.sort_order)
const vivas = s => db.song_section_variants.filter(v => v.section_id === s.id && v.is_default), textoDe = v => v.lines.filter(l => l.segments).map(l => l.segments.map(x => x.text).join('')).join('|')
const comprobarNueva = () => {
  const act = activas(); assert.deepEqual(act.map(s => s.name), ['VERSO 1', 'CORO', 'VERSO 2'])
  assert.deepEqual(act.map(s => vivas(s).map(textoDe)), [['luna sobre el tejado'], ['canta la ventana abierta'], ['otra noche en la azotea']])
  assert.deepEqual((db.songs[0].default_arrangement || []).map(x => act.findIndex(s => s.id === x.sectionId)), [0, 1, 2, 1], 'el orden de lo pegado, con el coro repetido')
}

correr(async () => {
  await prueba('una canción cuya letra y partes no se corresponden queda entera con lo nuevo: ni letra, ni acordes, ni orden de antes', async () => {
    const id = preparar(), c = await cargar(id); assert.equal(R.vistoDe(c).partes, 4); assert.equal(R.vistoDe(c).lineas, 2)
    const x = importar(id, [], R.vistoDe(c)), r = await guardar(x); assert.equal(r.ok, true, JSON.stringify(r)); comprobarNueva()
    const c2 = await cargar(id); assert.equal(c2.origen, 'formato2'); assert.equal(c2.guardadas, null, 'la letra y las partes vuelven a corresponderse')
  })
  await prueba('la versión anterior queda entera en respaldo: letra, tono, cada parte con sus acordes, y con qué orden estaba', async () => {
    const id = preparar(), lineas = clon(db.song_section_variants.map(v => v.lines)); await guardar(importar(id, [], R.vistoDe(await cargar(id))))
    assert.equal(db.song_text_backups.length, 1); const b = db.song_text_backups[0]; assert.equal(b.letra, LETRA_VIEJA); assert.equal(b.tono_original, 'G')
    const m = JSON.parse(b.motivo.replace('reemplazar-letra ', '')); assert.deepEqual(m.partes, VIEJAS.map(([c, nm], i) => ({ s: U(i + 1), v: U(i + 11), c, n: nm }))); assert.deepEqual(m.orden, ORDEN)
    VIEJAS.forEach((v, i) => { const s = db.song_sections.find(y => y.id === U(i + 1)), w = db.song_section_variants.find(y => y.id === U(i + 11)); assert.equal(s.code, '__' + v[0]); assert.equal(s.name, v[1]); assert.deepEqual(w.lines, lineas[i]); assert.equal(w.is_default, false); assert.ok(w.label.startsWith('Respaldo') && w.label.endsWith(m.intento), w.label) })
  })
  await prueba('con la misma letra y otros acordes también hay respaldo', async () => {
    const id = preparar({ letra: importar(U(0)).revision.doc.texto }); await guardar(importar(id, [], R.vistoDe(await cargar(id)))); assert.equal(db.song_text_backups.length, 1)
  })
  await prueba('no toca título, tono, tempo ni nada que la persona no eligió; lo elegido sí, y el tono va con los acordes nuevos', async () => {
    const id = preparar(); enviados.length = 0; const antes = { ...db.songs[0] }; await guardar(importar(id, [], R.vistoDe(await cargar(id))))
    assert.equal(enviados.length, 0); for (const k of Object.keys(antes)) if (!['letra', 'default_arrangement'].includes(k)) assert.deepEqual(db.songs[0][k], antes[k], k)
    const id2 = preparar(); await guardar(importar(id2, ['tono', 'bpm'], R.vistoDe(await cargar(id2)))); assert.equal(db.songs[0].tono_original, 'A'); assert.equal(Number(db.songs[0].bpm), 90)
    assert.deepEqual(Object.keys(enviados[0].cambios), ['bpm'], 'el tono no se cambia aparte: transportaría los acordes que se van'); comprobarNueva()
  })
  await prueba('lo que está vacío también se pregunta: no se completa solo', () => {
    preparar(); const l = G.interpretarPegado(H.lineasDelPortapapeles(NUEVA, '')), a = { ...N.datosDesdeCancion(db.songs[0]), bpm: '' }, c = D.compararDatos(a, l)
    assert.ok(c.completa.includes('bpm')); assert.ok(R.distintosDe(c.completa, c.distinto).includes('bpm')); assert.equal(R.datosElegidos(a, l, []).bpm, ''); assert.equal(Number(R.datosElegidos(a, l, ['bpm']).bpm), 90)
  })
  await prueba('si alguien cambió la canción (la letra o el orden) mientras se revisaba, no se pisa: 409, nada escrito, y al confirmar otra vez sí', async () => {
    for (const otra of [() => { db.songs[0].letra += '\notra línea' }, () => { db.songs[0].default_arrangement = [ORDEN[0]] }]) {
      const id = preparar(), x = importar(id, ['bpm'], R.vistoDe(await cargar(id))); otra(); enviados.length = 0; const foto = clon([db.songs, db.song_sections, db.song_section_variants, db.song_text_backups])
      const r = await guardar(x); assert.equal(r.status, 409); assert.equal(r.cuerpo.campo, 'base'); assert.deepEqual([db.songs, db.song_sections, db.song_section_variants, db.song_text_backups], foto); assert.equal(enviados.length, 0, 'tampoco los datos')
      assert.equal((await guardar(x)).ok, true); comprobarNueva()
    }
  })
  await prueba('cortado en cualquier escritura: se avisa, y al reintentar queda igual, sin partes de más y con la versión anterior en respaldo', async () => {
    let cortes = 0
    for (let k = 1; k < 40; k++) {
      const id = preparar(), x = importar(id, [], R.vistoDe(await cargar(id))); n = 0; fallarEn = k
      const r = await guardar(x); if (r.ok) break
      cortes++; fallarEn = null; const r2 = await guardar(x); assert.equal(r2.ok, true, `corte ${k}: ${JSON.stringify(r2)}`); comprobarNueva()
      const b = db.song_text_backups[0]; assert.equal(b.letra, LETRA_VIEJA, 'corte ' + k); assert.deepEqual(JSON.parse(b.motivo.slice(17)).orden, ORDEN)
      VIEJAS.forEach((v, i) => assert.equal(textoDe(db.song_section_variants.find(y => y.id === U(i + 11))), v[2]))
    }
    assert.ok(cortes >= 15, `cortes probados: ${cortes}`)
  })
  await prueba('si se guardó pero la respuesta se perdió, reintentar no escribe nada más', async () => {
    const id = preparar(), x = importar(id, [], R.vistoDe(await cargar(id))); let perder = true
    const r = await guardar(x, true, async (u, c) => { const q = await pedir(u, c); if (c && perder) { perder = false; return { status: 0, cuerpo: null } } return q }); assert.equal(r.status, 0)
    const foto = clon([db.songs, db.song_sections, db.song_section_variants, db.song_text_backups]); assert.equal((await guardar(x)).ok, true); assert.deepEqual([db.songs, db.song_sections, db.song_section_variants, db.song_text_backups], foto)
  })
  await prueba('los datos que un intento ya guardó no se repiten al reintentar', async () => {
    const id = preparar(), x = importar(id, ['bpm'], R.vistoDe(await cargar(id))); x.antes = { ...db.songs[0] }; enviados.length = 0; n = 0; fallarEn = 1
    assert.equal((await guardar(x)).ok, false); fallarEn = null; assert.equal((await guardar(x)).ok, true); assert.equal(enviados.length, 1)
  })
  await prueba('un borrador sigue en borrador si se guarda así; una canción publicada sigue publicada', async () => {
    const id = preparar(); db.songs[0].publicada = false; await guardar(importar(id, [], R.vistoDe(await cargar(id))), false); assert.equal(db.songs[0].publicada, false)
    const id2 = preparar(); await guardar(importar(id2, [], R.vistoDe(await cargar(id2)))); assert.equal(db.songs[0].publicada, true)
  })
  await prueba('el servidor exige permiso y un cuerpo completo; «importar» sigue sin poder pisar una canción con letra', async () => {
    const id = preparar(), v = R.vistoDe(await cargar(id)), x = importar(id, [], v), b = R.cuerpoDeReemplazo(x, x.revision, true, v), post = c => pedir('/api/admin/canciones/acordes', c)
    for (const malo of [{ baseOrden: undefined }, { reemplazar: 'si' }, { reemplazar: false }, { quitadas: [] }, { importar: true }, { secciones: [], letra: '', estructura: [] }]) assert.equal((await post({ ...b, ...malo })).status, 400, JSON.stringify(malo).slice(0, 60))
    rol = false; assert.equal((await post(b)).status, 403); rol = true
    const { reemplazar, baseOrden, ...imp } = b; assert.equal((await post({ ...imp, importar: true })).status, 409); assert.equal(db.song_text_backups.length, 0)
  })
  await prueba('un reemplazo a medias y una importación a medias de la misma canción no se confunden', () => {
    const m = {}, a = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v }, removeItem: k => { delete m[k] } }, id = preparar(), x = importar(id, [], { huella: 'a', orden: 'b', partes: 1, lineas: 1 }), { visto, ...sin } = x
    B.guardarImportacion(a, 'u', x); assert.equal(B.leerImportacion(a, 'u', id), null); assert.equal(B.leerImportacion(a, 'u', id, true).visto.huella, 'a')
    B.borrarImportacion(a, 'u', B.lugarDe(x)); assert.equal(B.leerImportacion(a, 'u', id, true), null); B.guardarImportacion(a, 'u', sin); assert.equal(B.leerImportacion(a, 'u', id, true), null); assert.equal(B.leerImportacion(a, 'u', id).id, id)
  })
  terminar()
})
