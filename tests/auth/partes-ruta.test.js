// Etapa 5: las partes de una canción se emparejan por su IDENTIDAD, no por su lugar. Recorre la ruta real /api/admin/canciones/acordes con el cuerpo que arma el propio editor (abrir → editar → guardar).
// Las primeras pruebas reproducen, con letra inventada, el daño de «All Hail King Jesus» (noviembre de 2026): fallan con el código de antes de la etapa 5 y pasan con este. Datos inventados; sin red.
// Correr: `node tests/auth/partes-ruta.test.js` (con SOLO_DANO=1, solo las del daño: así se corren sobre una copia del código anterior).
const { assert, db, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ, from } = require('../portal/_banco')
const path = require('path')
let rpc = null, antesDeLeer = null                                               // la función de la base (o ninguna) y algo que ocurre justo antes de la N-ésima lectura de la canción
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => ({ from: t => { if (t === 'songs' && antesDeLeer) antesDeLeer(); return from(t) }, ...(rpc ? { rpc } : {}) }) }
const ORG = '00000000-0000-0000-0000-000000000001'
stubs['@/lib/auth/authorize'] = { requireLibraryEditor: async () => ({ ok: true, email: 'a@b.test' }), requireLibraryEditorDeLaSesion: async () => ({ ok: true, email: 'a@b.test', organizationId: ORG }) }
const { GET, POST } = require(resolver(path.join(RAIZ, 'app/api/admin/canciones/acordes/route')))
const lib = n => require(path.join(RAIZ, 'lib', n + '.ts')), E = lib('editorAcordes'), X = lib('editorEscritorio'), P = require(path.join(RAIZ, 'lib/portal/acordesCancion.ts'))
const U = i => `aaaaaaaa-0000-4000-8000-${String(i).padStart(12, '0')}`, clon = x => JSON.parse(JSON.stringify(x))
// una canción inventada de cuatro partes, cada una con palabras que solo tiene ella y su acorde
const PARTES = { V1: ['VERSO 1', ['barco de papel azul', 'cruza la bahía lenta'], 'G'], PC: ['PRE CORO', ['sube la marea ahora', 'nadie mira atrás'], 'D'], C: ['CORO', ['faro que no duerme', 'luz sobre la arena'], 'C'], P: ['PUENTE', ['redes en el muelle', 'cuentan otra historia'], 'Em'] }
const bloque = c => `${PARTES[c][0]}:\n${PARTES[c][1].join('\n')}`, TEXTO = Object.keys(PARTES).map(bloque).join('\n\n')
const ARREGLO = [1, 2, 3, 3, 2, 4, 3].map(i => ({ sectionId: U(i), label: Object.keys(PARTES)[i - 1], repeat: 1 }))
/** La canción guardada con las cuatro partes en formato antiguo y un arreglo propio de siete entradas; `letra` puede no corresponder a ellas (así estaba la canción dañada). */
function preparar(letra = TEXTO, arreglo = ARREGLO) {
  mundo(); estado.fallan.clear(); estado.escrituras.length = 0; rpc = null; antesDeLeer = null
  const s = db.songs[0]; Object.assign(s, { tono_original: 'G', letra, default_arrangement: clon(arreglo), organization_id: ORG }); db.song_text_backups = []
  db.song_sections = Object.keys(PARTES).map((code, i) => ({ id: U(i + 1), song_id: s.id, code, name: PARTES[code][0], sort_order: i }))
  db.song_section_variants = Object.values(PARTES).map(([, ls, chord], i) => ({ id: U(i + 11), section_id: U(i + 1), label: 'Original', is_default: true, formato: 1, lines: ls.map((text, k) => ({ kind: 'lyric', segments: [k ? { text } : { text, chord }] })) }))
  return s.id
}
const cargar = async id => (await GET({ url: `http://x/api/admin/canciones/acordes?id=${id}`, headers: { get: () => null } })).body.cancion
const post = c => POST({ json: async () => clon(c), headers: { get: () => null } })
/** Lo que manda el editor de este código después de editar; `antes` = lo que mandaba una pestaña con el código anterior (sin identidad). La persona aceptó el aviso del arreglo. */
const cuerpoDe = (c, doc, id, antes) => { const b = X.cuerpoDeGuardado({ songId: id, tono: c.tono, doc, propios: {}, base: c.huella, guardadas: { secciones: (c.actual || {}).secciones || [], lineas: c.secciones }, confirmarArreglo: true }); if (antes) { delete b.quitadas; b.secciones.forEach(s => delete s.id) } return b }
const quitar = (doc, trozo, por = '') => { const s = doc.texto.indexOf(trozo); assert.ok(s >= 0); return E.aplicarEdicion(doc, { s, e: s + trozo.length, t: por }).doc }
const EDICIONES = {
  'quitar la de en medio': d => quitar(d, bloque('PC') + '\n\n'),
  'insertar una en medio': d => { const k = d.texto.indexOf(bloque('C')); return E.aplicarEdicion(d, { s: k, e: k, t: 'INTERLUDIO:\nolas nuevas sin nombre\n\n' }).doc },
  'mover la última al comienzo': d => { const x = quitar(d, '\n\n' + bloque('P')); return E.aplicarEdicion(x, { s: 0, e: 0, t: bloque('P') + '\n\n' }).doc },
  'cambiar dos de lugar': d => { const x = quitar(d, bloque('PC') + '\n\n'), k = x.texto.indexOf('\n\n' + bloque('P')); return E.aplicarEdicion(x, { s: k, e: k, t: '\n\n' + bloque('PC') }).doc },
}
const viva = sec => db.song_section_variants.find(v => v.section_id === sec.id && v.is_default), letraDe = v => (v ? v.lines.filter(l => l.segments).map(l => l.segments.map(x => x.text).join('')) : [])
/** Cada fila que sigue activa tiene que seguir siendo la MISMA parte: su nombre y su letra. Devuelve las que se cruzaron. */
const cruzadas = () => Object.keys(PARTES).map((c, i) => [c, db.song_sections.find(s => s.id === U(i + 1))]).filter(([c, s]) => !s.code.startsWith('__') && (s.name !== PARTES[c][0] || letraDe(viva(s)).some(l => !PARTES[c][1].includes(l)))).map(([c, s]) => `${c} → ${s.name}`)
const acordeDe = (c, i) => { const v = viva({ id: U(i + 1) }), seg = v.lines[0].segments[0]; return v.formato === 2 ? seg.acorde && seg.acorde.g : seg.chord }
const activas = () => db.song_sections.filter(s => !s.code.startsWith('__')).sort((a, b) => a.sort_order - b.sort_order)
const GRADO = { V1: 1, PC: 5, C: 4, P: 6 }

// con SOLO_DANO cada caso se cuenta aunque falle (para ver cuáles daña el código anterior)
let danos = 0
const dano = process.env.SOLO_DANO ? async (n, f) => { try { await f(); console.log('  ok   ', n) } catch (e) { danos++; console.log('  FALLA', n, '·', JSON.stringify(e.actual ?? e.message)) } } : prueba

correr(async () => {
  for (const antes of [false, true]) {
    const quien = antes ? 'una pestaña con el código anterior' : 'el editor'
    await dano(`DAÑO, ${quien}: la letra guardada no corresponde a las secciones guardadas (así estaba «All Hail King Jesus»); al guardar, ninguna parte toma la letra de otra y el arreglo sigue mostrando el coro donde decía coro`, async () => {
      const letra = ['V1', 'C'].map(bloque).join('\n\n') + '\n\nVERSO 2:\nun verso que solo está en la letra', id = preparar(letra), c = await cargar(id), foto = clon([db.songs, db.song_sections, db.song_section_variants])
      const d = X.documentoDeCarga(c).doc, r = await post(cuerpoDe(c, quitar(d, 'VERSO 2', 'VERSO 3'), id, antes))
      assert.deepEqual(cruzadas(), [], 'partes cruzadas'); assert.ok([200, 409].includes(r.status), String(r.status))
      if (r.status === 409) assert.deepEqual([db.songs, db.song_sections, db.song_section_variants], foto, 'si se rechaza, no se escribe nada')
      if (!process.env.SOLO_DANO) assert.equal(r.status, antes ? 409 : 200, 'sin identidad no se adivina: hay que recargar')
    })
    for (const [n, editar] of Object.entries(EDICIONES)) await dano(`DAÑO, ${quien}: ${n} no cruza la letra ni los acordes de ninguna parte`, async () => {
      const id = preparar(), c = await cargar(id), d = editar(X.documentoDeCarga(c).doc), r = await post(cuerpoDe(c, d, id, antes)); assert.equal(r.status, 200)
      assert.deepEqual(cruzadas(), [], 'partes cruzadas')
      Object.keys(PARTES).forEach((k, i) => { const s = db.song_sections.find(x => x.id === U(i + 1)); if (!s.code.startsWith('__') && !/mover|cambiar/.test(n)) assert.equal(acordeDe(k, i), GRADO[k], 'el acorde de ' + k) })
      assert.equal(activas().map(s => s.name).join(), E.estructura(d.texto).secciones.map(s => s.nombre).join(), 'el orden de las partes es el de la letra')
    })
  }
  if (process.env.SOLO_DANO) return console.log(`${danos} casos con daño`)

  await prueba('una parte quitada queda dada de baja con su respaldo intacto; una nueva se crea con id propio; las que no cambiaron no se tocan', async () => {
    const id = preparar(), c = await cargar(id), b = cuerpoDe(c, EDICIONES['quitar la de en medio'](X.documentoDeCarga(c).doc), id); assert.deepEqual(b.quitadas, [U(2)]); assert.deepEqual(b.secciones.map(s => s.id), [U(1), U(3), U(4)])
    const vieja = clon(db.song_section_variants.find(v => v.section_id === U(2))); assert.equal((await post(b)).status, 200)
    const s = db.song_sections.find(x => x.id === U(2)), v = db.song_section_variants.find(x => x.id === vieja.id); assert.equal(s.code, '__PC'); assert.deepEqual(v.lines, vieja.lines); assert.match(v.label, /^Respaldo · /); assert.equal(db.song_sections.length, 4)
    const c2 = await cargar(id), b2 = cuerpoDe(c2, EDICIONES['insertar una en medio'](X.documentoDeCarga(c2).doc), id), foto = clon(db.song_section_variants.filter(x => x.is_default)); assert.equal(b2.secciones[1].id, undefined); assert.deepEqual(b2.quitadas, [])
    assert.equal((await post(b2)).status, 200); assert.equal(db.song_sections.length, 5); assert.deepEqual(activas().map(x => x.name), ['VERSO 1', 'INTERLUDIO', 'CORO', 'PUENTE'])
    for (const f of foto) assert.deepEqual(db.song_section_variants.find(x => x.id === f.id), f, 'las demás ni se tocan') })
  await prueba('una identidad que no existe, de otra canción, dada de baja, repetida, quitada y puesta a la vez, u olvidada: se rechaza TODO, con la misma respuesta, y no se escribe nada', async () => {
    const id = preparar(); db.song_sections.push({ id: U(90), song_id: db.songs[1].id, code: 'V1', name: 'AJENA', sort_order: 0 }, { id: U(91), song_id: id, code: '__T', name: 'TAG', sort_order: 9 })
    const c = await cargar(id), base = cuerpoDe(c, quitar(X.documentoDeCarga(c).doc, 'azul', 'rojo'), id), foto = clon(db)
    const con = f => { const b = clon(base); f(b); return post(b) }, r409 = []
    for (const x of [U(99), U(90), U(91)]) { r409.push(await con(b => { b.secciones[1].id = x; b.quitadas = [U(2)] })); r409.push(await con(b => b.quitadas.push(x))) }
    r409.push(await con(b => { delete b.secciones[1].id }))                      // la parte 2 ni viene ni dice que se quitó
    for (const r of r409) { assert.equal(r.status, 409); assert.deepEqual(r.body, r409[0].body, 'no se distingue si existe o de quién es') }
    for (const f of [b => { b.secciones[1].id = b.secciones[0].id }, b => b.quitadas.push(U(1)), b => { b.secciones[1].id = 'x' }, b => { b.quitadas = 'x' }, b => { delete b.quitadas }, b => { b.quitadas = [7] }]) assert.equal((await con(f)).status, 400)
    assert.deepEqual(clon(db), foto); assert.equal(estado.escrituras.length, 0); assert.equal((await post(base)).status, 200, 'y el cuerpo bueno sí entra') })
  await prueba('sin identidad y con dos partes que no se pueden distinguir, ninguna se adivina: se guarda la letra correcta y lo anterior queda en respaldo', async () => {
    const id = preparar(), c = await cargar(id), t = 'CORO:\nletra totalmente otra\n\nCORO:\ny esta también es otra', b = cuerpoDe(c, E.aplicarEdicion(X.documentoDeCarga(c).doc, { s: 0, e: TEXTO.length, t }).doc, id, true); assert.equal((await post(b)).status, 200)
    assert.deepEqual(cruzadas(), []); assert.equal(activas().length, 2); assert.ok(db.song_sections.slice(0, 4).every(s => s.code.startsWith('__'))); assert.equal(db.song_section_variants.filter(v => /^Respaldo/.test(v.label)).length, 4) })
  await prueba('el arreglo: sigue apuntando a las mismas partes, y la confirmación nombra a la que de verdad se quitó', async () => {
    const id = preparar(), c = await cargar(id), b = cuerpoDe(c, EDICIONES['quitar la de en medio'](X.documentoDeCarga(c).doc), id); delete b.confirmarArreglo
    const r = await post(b); assert.equal(r.status, 409); assert.equal(r.body.campo, 'arreglo'); assert.deepEqual(r.body.afectadas.map(a => [a.codigo, a.motivo, a.entradas]), [['PC', 'baja', 2]])
    assert.equal((await post({ ...b, confirmarArreglo: true })).status, 200); assert.deepEqual(db.songs[0].default_arrangement, ARREGLO)
    const h = P.armarHojaAcordes({ tono: 'G', arreglo: db.songs[0].default_arrangement, secciones: activas(), variantes: db.song_section_variants }); assert.deepEqual(h.secciones.map(s => s.name), ['VERSO 1', 'CORO', 'CORO', 'PUENTE', 'CORO']) })
  await prueba('otra persona guardó: antes de abrir el guardado, 409; ENTRE la lectura y la escritura, también 409; en los dos casos no se pisa nada', async () => {
    const id = preparar(), c = await cargar(id), b = cuerpoDe(c, quitar(X.documentoDeCarga(c).doc, 'azul', 'rojo'), id); let n = 0
    antesDeLeer = () => { if (++n === 2) db.songs[0].tono_original = 'A' }        // la canción se lee al cargar el estado y otra vez justo antes de escribir
    const foto = () => clon([db.songs[0].letra, db.song_sections, db.song_section_variants]), f = foto(), r = await post(b); assert.equal(n, 2, 'se vuelve a leer antes de escribir'); assert.equal(r.status, 409); assert.equal(r.body.campo, 'base'); assert.deepEqual(foto(), f); assert.equal(db.songs[0].tono_original, 'A'); assert.equal(estado.escrituras.length, 0)
    antesDeLeer = null; const r2 = await post(b); assert.equal(r2.status, 409); assert.equal(r2.body.campo, 'base'); assert.equal(estado.escrituras.length, 0) })
  await prueba('con la función de la base: recibe la canción, lo leído y el plan, y nadie más escribe; «cambio» → 409; un error suyo → 500 sin nada a medias; si la función no existe, se guarda paso a paso; si se corta la conexión, se mira qué quedó', async () => {
    const llamar = async resp => { const id = preparar(), c = await cargar(id), b = cuerpoDe(c, quitar(X.documentoDeCarga(c).doc, 'azul', 'rojo'), id), vistas = []; rpc = async (n, a) => { vistas.push([n, clon(a)]); return typeof resp === 'function' ? resp(a) : resp }; return { r: await post(b), vistas, id } }
    const ok = await llamar({ data: { ok: true }, error: null }); assert.equal(ok.r.status, 200); assert.equal(ok.vistas.length, 1); const [n, a] = ok.vistas[0]; assert.equal(n, 'guardar_cancion'); assert.deepEqual(Object.keys(a).sort(), ['p_ops', 'p_previo', 'p_song']); assert.equal(a.p_song, ok.id); assert.equal(a.p_previo.secciones.length, 4); assert.equal(a.p_previo.variantes.length, 4); assert.ok(a.p_ops.length > 1); assert.equal(estado.escrituras.length, 0, 'solo escribe la función')
    const cambio = await llamar({ data: { ok: false, motivo: 'cambio' }, error: null }); assert.equal(cambio.r.status, 409); assert.equal(estado.escrituras.length, 0)
    const mal = await llamar({ data: null, error: { code: 'P0001' } }); assert.equal(mal.r.status, 500); assert.equal(mal.r.body.parcial, false); assert.equal(estado.escrituras.length, 0)
    for (const code of ['PGRST202', '42883']) { const no = await llamar({ data: null, error: { code } }); assert.equal(no.r.status, 200); assert.ok(estado.escrituras.length > 0) }
    const cae = await llamar(() => { throw new Error('red') }); assert.equal(cae.r.status, 500); assert.equal(estado.escrituras.length, 0, 'no se guarda dos veces por si acaso')
    const llego = await llamar(a => { for (const o of a.p_ops) if (o.tipo === 'insert' && db[o.tabla]) db[o.tabla].push(o.valores); return { data: null, error: { code: '' } } }); assert.equal(llego.r.status, 200, 'se cortó, pero todo lo nuevo está') })
  terminar()
})
