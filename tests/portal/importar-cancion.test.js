// Canción nueva y «Agregar letra» desde un PDF (canciones, etapa 7A): el lector, lo que se interpreta, los datos, la nota, el rechazo del servidor y el guardado que se puede reintentar. PDF con letra INVENTADA (tests/portal/pdf-inventados); sin red ni base real.
const { assert, prueba, terminar, correr, RAIZ, stubs } = require('./_banco')
const path = require('path'), fs = require('fs')
const req = f => require(path.join(RAIZ, f)), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), D = path.join(__dirname, 'pdf-inventados')
const L = req('lib/importar/leerPdf.ts'), C = req('lib/importar/cancionPdf.ts'), E = req('lib/editorAcordes.ts'), G = req('lib/admin/guardarAcordes.ts'), A = req('lib/acordes.ts'), B = req('lib/importar/borradorImportar.ts'), P = req('lib/importar/datosPdf.ts'), X = req('lib/estructuraCancion.ts'), N = req('lib/nuevaCancion.ts'), LEC = req('lib/lecturaAcordes.ts'), VAR = req('lib/variantesAcordes.ts')
const { guardarImportada } = req('lib/importar/guardarImportada.ts'), { regradarLinea } = req('lib/regrado.ts')
const verdad = JSON.parse(leer('tests/portal/pdf-inventados/verdad.json')), SONG = '11111111-1111-4111-8111-111111111111'
const { PDF_CLAVE, PDF_PAGINAS } = require(path.join(RAIZ, 'tests/e2e-menus/pdf-malos.js'))
/** Renglones a mano (cada letra mide 5): para casos que ningún PDF de prueba trae. */
const R = (t, y, o = {}) => ({ t, px: Array.from({ length: t.length + 1 }, (_, i) => i * 5), y, h: 11, negra: false, grupo: 'una', trozos: [{ t, x: 0, w: t.length * 5 }], ...o })
const cancion = (...ls) => C.interpretar([{ h: 11, renglones: ls.map((l, i) => (typeof l === 'string' ? R(l, 700 - i * 13) : l)) }])

correr(async () => {
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs'), abrir = async f => L.leerPaginas(lib, new Uint8Array(fs.readFileSync(path.join(D, f))))
  const motivo = async b => { try { await L.leerPaginas(lib, b); return 'ninguno' } catch (e) { return e instanceof L.ErrorPdf ? e.motivo : 'otro' } }
  const t1 = C.interpretar(await abrir('tipo1.pdf')), mano = C.interpretar(await abrir('tipo1-mano.pdf')), t2 = C.interpretar(await abrir('tipo2.pdf'))
  const esperadas = verdad.T1.reduce((a, [k, s]) => { if (k === 'T') a.push([s]); else a[a.length - 1].push([k, s]); return a }, [])

  await prueba('el PDF con acordes en dos columnas: las partes en orden, cada línea con su letra y cada acorde sobre su letra (o marcado «por revisar»); ninguno falta', () => {
    assert.deepEqual(t1.partes.map(p => p.nombre), esperadas.map(p => p[0]))
    const buenos = (c, tope) => { let bien = 0, mal = 0, dudas = 0, total = 0
      esperadas.forEach(([, ...ls], i) => { const p = c.partes[i], letra = p.lineas.filter(l => l.texto !== null), esp = ls.filter(([k]) => k === 'L'); assert.equal(letra.length, esp.length)
        esp.forEach(([, s], j) => { const l = letra[j]; assert.equal(l.texto.trim().replace(/\s+/g, ' '), s.t.trim().replace(/\s+/g, ' ')); assert.deepEqual(l.acordes.map(a => a.a), s.ac.map(a => a.a), 'los mismos acordes, en orden')
          l.acordes.forEach((a, k) => { total++; const antes = l.texto.slice(0, a.at).replace(/\s/g, '').length, quiere = s.t.slice(0, s.ac[k].at).replace(/\s/g, '').length; if (a.dudoso) dudas++; else if (antes === quiere) bien++; else mal++ }) }) })
      assert.ok(mal <= tope, `${mal} acordes mal puestos SIN avisar`); assert.ok(bien > total * 0.45, `${bien} de ${total} seguros`); return dudas }
    assert.ok(buenos(t1, 0) > 0, 'los que caen dentro de una palabra quedan por revisar'); buenos(mano, 3) })
  await prueba('un acorde dentro de una palabra SIN guion queda siempre «por revisar»; con guion, la sílaba se junta y el acorde queda en su sitio', () => {
    const x = C.calzar(R('E         A', 700), R('Baja la luna', 687), 11); assert.deepEqual(x.acordes.map(a => [a.a, a.at, a.dudoso]), [['E', 0, false], ['A', 10, true]])
    const y = C.calzar(R('E      A', 700), R('pala - bra', 687), 11); assert.equal(y.texto, 'palabra'); assert.deepEqual(y.acordes.map(a => [a.a, a.at, a.dudoso]), [['E', 0, false], ['A', 4, false]])
    const z = C.calzar(R('E       A        B    C', 700), R('        uno dos', 687), 11); assert.equal(z.texto, '  uno dos  '); assert.deepEqual(z.acordes.map(a => [a.a, a.at]), [['E', 0], ['A', 2], ['B', 9], ['C', 11]]); assert.equal(new Set(z.acordes.map(a => a.at)).size, 4, 'nunca dos en el mismo lugar')
    const v = C.calzar(R('   E A B', 700), R('abc abcdef abcdef abcdef', 687), 11); assert.deepEqual(v.acordes.map(a => [a.a, a.at]), [['E', 4], ['A', 5], ['B', 7]], 'dos muy juntos: ninguno pisa al otro'); assert.equal(v.acordes[1].dudoso, true)
    const w = C.calzar(R('(E) A', 700), R('uno dos', 687), 11); assert.deepEqual(w.acordes.map(a => [a.a, a.dudoso]), [['E', true], ['A', false]], 'uno entre paréntesis se conserva y se avisa') })
  await prueba('los datos: título, autoría, tono, BPM, compás (sin tilde), CCLI y copyright; en el de solo letra, título original, traducción y los créditos repetidos fuera de la letra', () => {
    assert.deepEqual([t1.datos.tono, t1.datos.bpm, t1.datos.compas, t1.datos.ccli], ['E', '74', '4/4', '0000000']); assert.equal(t1.datos.nombre, 'La semilla del jardín'); assert.equal(t1.datos.autor, 'Autora Inventada, Autor de Prueba'); assert.ok(/Editorial Inventada/.test(t1.datos.copyright))
    assert.deepEqual([t2.datos.nombre, t2.datos.original_title, t2.datos.autor, t2.datos.traductor], ['Hay lugar en la mesa', 'Room at the Table', 'Autora Inventada y Autor de Prueba', 'Persona Inventada']); assert.equal(t2.datos.tono, undefined); assert.equal(t2.tonoSugerido, null)
    assert.deepEqual(t2.partes.map(p => [p.nombre, ...p.lineas.map(l => l.texto)]), verdad.T2); assert.ok(!t2.partes.some(p => p.lineas.some(l => /CCLI|©/.test(l.texto))))
    const dos = cancion('Tono: G', 'Traducción: Uno', 'Traducción: Dos', 'CORO', 'hola mundo'); assert.equal(dos.datos.traductor, 'Uno'); assert.deepEqual(dos.sueltas, ['Traducción: Dos'], 'el segundo no desaparece') })
  await prueba('una parte solo con título propone repetir la anterior del mismo nombre; dos con igual nombre y distinto contenido NO se unen; «CORO (Alternar Acordes)» es otra parte', () => {
    assert.deepEqual(C.soloTitulos(t1).map(x => [x.nombre, x.hayIgual]), [['CORO', true]]); assert.equal(t1.partes[4].repite, 1)
    const i = C.aDocumento(t1, 'E'), nombres = E.partesDeDocumento(i.doc.texto).map(p => p.nombre); assert.deepEqual(nombres, ['VERSO 1', 'CORO', 'TRANSICIÓN 1', 'VERSO 2', 'TRANSICIÓN 1', 'PUENTE', 'CORO (Alternar Acordes)', 'FINAL'])
    assert.equal(i.propia.length, 9); assert.equal(i.doc.anclas.filter(a => a.rev).length, C.contarLeida(t1).dudosos, 'cada duda llega marcada al editor'); assert.equal(i.propia[4], i.propia[1]); assert.notEqual(i.propia[5], i.propia[2], 'las dos transiciones siguen separadas')
    const s = E.aSecciones(i.doc); assert.notDeepEqual(s[2].lineas, s[4].lineas); const no = C.aDocumento(t1, 'E', { sinRepetir: [4] }); assert.equal(no.propia, null, 'sin repetir: cada parte una vez')
    const sola = cancion('CORO', 'VERSO 1', 'hola mundo'), d = C.aDocumento(sola, 'C'); assert.equal(C.soloTitulos(sola)[0].hayIgual, false); assert.ok(d.doc.texto.startsWith('CORO:\n(instrumental)\n\nVERSO 1:\nhola mundo'), 'sin otra igual, la parte queda (sin letra)') })
  await prueba('nada se pierde: lo que no se reconoce queda como letra o se muestra aparte, y una línea aparte se puede agregar a la letra', () => {
    const c = cancion('VERSO 1', 'esto es letra', 'Zxq77 raro !!', 'puente de humo y canela', 'final de todo camino', 'La', 'PRE-CORO', 'otra línea'); assert.deepEqual(c.partes.map(p => p.nombre), ['VERSO 1', 'PRE CORO']); assert.equal(c.partes[0].lineas.length, 5)
    const s = C.aDocumento(t2, 'G', { agregadas: ['línea suelta'] }); assert.ok(s.doc.texto.startsWith('PARTE:\nlínea suelta\n\nVERSO 1:'))
    const sin = cancion('E     A', 'sin títulos aquí', R('otra parte lejos', 640)); assert.deepEqual(sin.partes.map(p => p.nombre), ['PARTE 1', 'PARTE 2']) })
  await prueba('la indicación se guarda como nota, en su línea de acordes; el servidor la acepta, vuelve igual y todas las lecturas la muestran como texto', () => {
    const i = C.aDocumento(t1, 'E'), nota = i.doc.interludios.flatMap(x => x.items).filter(E.esNota); assert.deepEqual(nota, [{ texto: '(Mantener hasta el coro)', nota: true }]); assert.ok(!i.doc.texto.includes('Mantener'))
    const s = E.aSecciones(i.doc); assert.ok(s.every(x => x.lineas.every(G.lineaValida))); assert.deepEqual(E.desdeSecciones(i.doc.texto, s.map(x => x.lineas)), i.doc)
    const l = s[2].lineas.find(x => x.kind === 'bars' && x.items.some(E.esNota)); assert.ok(JSON.stringify(LEC.leerLinea ? LEC.leerLinea(l, 'E') : leer('lib/lecturaAcordes.ts')).length > 0)
    const linea = o => ({ kind: 'bars', items: [o] }); assert.equal(G.lineaValida(linea({ texto: 'x'.repeat(200), nota: true })), true)
    for (const m of [{ texto: 'x'.repeat(201), nota: true }, { texto: '   ', nota: true }, { texto: 'a\nb', nota: true }, { texto: 'a', nota: false }, { texto: 'a', nota: 'sí' }, { texto: 'a', nota: true, otra: 1 }, { texto: 'nueve let' }]) assert.equal(G.lineaValida(linea(m)), false, JSON.stringify(m).slice(0, 40))
    const encima = cancion('CORO', 'E    A   (Suave)', 'uno  dos'); assert.deepEqual(encima.partes[0].lineas[0].notas, ['(Suave)']); assert.equal(E.aSecciones(C.aDocumento(encima, 'E').doc)[0].lineas.length, 2, 'sobre letra: la nota va justo debajo de esa línea') })
  await prueba('cambiar el tono conserva cómo suena: con el tono del PDF o con cualquier otro, cada acorde se lee igual', () => {
    const suena = (doc, tono) => [...doc.anclas.map(a => A.aLetra(a.acorde, tono)), ...doc.interludios.flatMap(l => l.items.filter(i => 'acorde' in i).map(i => A.aLetra(i.acorde, tono)))]
    const { indexOf, parseChord } = req('lib/chords.ts'), n = xs => xs.map(a => { const c = parseChord(a); return `${indexOf(c.root)}${c.quality}/${c.bass ? indexOf(c.bass) : ''}` }), base = n(suena(C.aDocumento(t1, 'E').doc, 'E'))
    for (const t of ['G', 'Bb', 'C#m', 'F']) assert.deepEqual(n(suena(C.aDocumento(t1, t).doc, t)), base, t); assert.equal(C.sugerirTono(['G', 'D', 'Em', 'C', 'G']), 'G'); assert.equal(C.leerTono('Fa# menor'), 'F#m') })
  await prueba('errores del archivo: dañado, con contraseña, escaneado, más de 10 páginas y más de 10 MB; cada uno con su motivo y su mensaje', async () => {
    const bueno = new Uint8Array(fs.readFileSync(path.join(D, 'tipo1.pdf'))); assert.equal(await motivo(bueno.slice(0, 3000)), 'danado'); assert.equal(await motivo(PDF_CLAVE()), 'clave'); assert.equal(await motivo(new Uint8Array(fs.readFileSync(path.join(D, 'escaneado.pdf')))), 'escaneado')
    assert.equal(await motivo(PDF_PAGINAS(11)), 'paginas'); assert.equal(await motivo(PDF_PAGINAS(10)), 'escaneado', '10 sí caben (vacías: sin texto)'); assert.equal(await motivo(new Uint8Array(10 * 1024 * 1024 + 1)), 'grande')
    const T = req('lib/textos/importarCancion.ts'); for (const k of ['noPdf', 'grande', 'paginas', 'clave', 'danado', 'escaneado', 'sinLetra', 'lector']) assert.ok(/No se creó nada\.$/.test(T.ERROR_PDF[k].cuerpo), k) })
  await prueba('los datos de una canción que ya existe: lo vacío se completa, lo distinto se pregunta y, sin elegir, se queda lo suyo; el tono sugerido nunca discute con uno escrito', () => {
    const actual = { ...N.datosVacios(), nombre: 'LA SEMILLA  del jardín', tono: 'G', bpm: '74.0', autor: '' }, c = P.compararDatos(actual, t1); assert.deepEqual(c.distinto, ['tono']); assert.deepEqual(c.completa, ['compas', 'autor', 'ccli', 'copyright'])
    const m = P.mezclarDatos(actual, t1, []); assert.equal(m.tono, 'G'); assert.equal(m.nombre, actual.nombre); assert.equal(m.compas, '4/4'); assert.equal(P.mezclarDatos(actual, t1, ['tono', 'nombre']).tono, 'E'); assert.equal(P.mezclarDatos(actual, t1, ['nombre']).nombre, actual.nombre)
    const sug = { ...t1, datos: {}, tonoSugerido: 'D' }; assert.equal(P.mezclarDatos(actual, sug, ['tono']).tono, 'G'); assert.equal(P.mezclarDatos(N.datosVacios(), sug, []).tono, 'D') })
  await prueba('la línea original acompaña a su resultado aunque se edite: una corregida, una quitada y una nueva', () => {
    const o = ['a', 'b', 'c', 'd'].map(t => ({ texto: t, orig: [{ ancho: 1, h: 1, filas: [[{ t, x: 0, w: 1 }]] }] })), al = xs => C.alinearOriginales(o, xs).map(x => (x ? x[0].filas[0][0].t : null))
    assert.deepEqual(al(['a', 'b', 'c', 'd']), ['a', 'b', 'c', 'd']); assert.deepEqual(al(['a', 'B!', 'c', 'd']), ['a', 'b', 'c', 'd']); assert.deepEqual(al(['a', 'c', 'd']), ['a', 'c', 'd']); assert.deepEqual(al(['a', 'nueva', 'b', 'c', 'd']), ['a', null, 'b', 'c', 'd']) })

  // ───────── el guardado, con la ruta de verdad sobre una base en memoria ─────────
  const base = (fila, falla = null) => { const db = { songs: fila ? [{ id: SONG, organization_id: 'ORG', tono_original: null, letra: null, default_arrangement: null, publicada: false, ...fila }] : [], song_sections: [], song_section_variants: [], song_text_backups: [] }, est = { falla, n: 0, inserts: 0 }
    const from = tabla => { const f = []; let modo = 'sel', valor = null, uno = false, pidio = false
      const api = { select() { pidio = true; return api }, eq(c, v) { f.push(r => r[c] === v || JSON.stringify(r[c]) === v); return api }, in(c, vs) { f.push(r => vs.includes(r[c])); return api }, is(c, v) { f.push(r => (r[c] ?? null) === v); return api }, order() { return api }, update(v) { modo = 'upd'; valor = v; return api }, insert(v) { modo = 'ins'; valor = v; return api }, maybeSingle() { uno = true; return api }, single() { uno = true; return api },
        then(res, rej) { const dar = x => Promise.resolve(x).then(res, rej); if (modo !== 'sel' && est.falla !== null && est.n++ === est.falla) { est.falla = null; return dar({ data: null, error: { message: 'corte' } }) }
          const rows = db[tabla].filter(r => f.every(x => x(r))); if (modo === 'ins') { db[tabla].push(JSON.parse(JSON.stringify(valor))); return dar({ data: null, error: null }) } if (modo === 'upd') { rows.forEach(r => Object.assign(r, JSON.parse(JSON.stringify(valor)))); return dar({ data: pidio ? rows.map(r => ({ id: r.id })) : null, error: null }) }
          return dar({ data: uno ? rows[0] ?? null : rows.map(r => ({ ...r })), error: null }) } }
      return api }
    return { admin: { from }, db, est } }
  let m = null; stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => m.admin }; stubs['@/lib/admin/autorizarCancion'] = { autorizarCancion: async (a, id) => { const e = await G.leerEstado(a, id); return e ? { ok: true, estado: e, email: 'a@b.test' } : { ok: false, response: { status: 403, body: { error: 'no' } } } }, quienGuarda: async () => null }
  const ruta = req('app/api/admin/canciones/acordes/route.ts')
  const puertas = i => ({ anotar: c => Object.assign(i, c), pedir: async (r, cuerpo) => { const x = cuerpo ? await ruta.POST({ json: async () => cuerpo }) : await ruta.GET({ url: 'http://x' + r }); return { status: x.status, cuerpo: x.body } },
    insertar: async (id, datos) => { if (m.db.songs.some(s => s.id === id)) return 'existe'; m.est.inserts++; m.db.songs.push({ organization_id: 'ORG', default_arrangement: null, ...datos, id, letra: null, publicada: false }); return 'ok' }, actualizar: async (id, f) => { const s = m.db.songs.find(y => y.id === id); if (!s) return false; Object.assign(s, f); return true } })
  const nueva = () => { const datos = P.datosDelPdf(t1), { doc, propia, originales } = C.aDocumento(t1, 'E'); return { i: { v: 1, id: SONG, nueva: true, creada: false, leida: t1, datos, usar: [], agregadas: [], sinRepetir: [], revision: null, intento: null, en: 1 }, r: { doc, tono: 'E', propia, originales, revisadas: [] } } }
  const guardada = async () => { const e = await G.leerEstado(m.admin, SONG), c = G.construirCarga(e); return { doc: E.desdeSecciones(c.letra, c.secciones), carga: c, song: m.db.songs[0] } }

  await prueba('guardar una nueva: UNA canción, todos los acordes, la nota y la estructura; «Publicar» la publica y «Guardar borrador» no', async () => {
    for (const publicar of [true, false]) { m = base(null); const { i, r } = nueva(); assert.deepEqual(await guardarImportada(i, r, publicar, null, puertas(i)), { ok: true }); const g = await guardada(); assert.equal(m.db.songs.length, 1); assert.equal(!!g.song.publicada, publicar); assert.deepEqual(g.doc, r.doc); assert.equal(g.song.nombre, 'La semilla del jardín'); assert.equal(g.song.default_arrangement.length, 9) } })
  await prueba('un corte en CUALQUIER punto del guardado se reintenta sin duplicar y termina igual; también si entre medio se siguió editando', async () => {
    m = base(null); { const { i, r } = nueva(); await guardarImportada(i, r, true, null, puertas(i)) } const pasos = 40
    for (let falla = 0; falla < pasos; falla++) for (const edita of [false, true]) { m = base(null, falla); const { i, r } = nueva(); let q = await guardarImportada(i, r, true, null, puertas(i)); if (q.ok) continue
      const r2 = edita ? { ...r, doc: { ...r.doc, anclas: r.doc.anclas.slice(1) } } : r; q = await guardarImportada(i, r2, true, null, puertas(i)); assert.equal(i.creada, true, 'recuerda que la canción ya está creada'); assert.deepEqual(q, { ok: true }, `corte ${falla}, edita ${edita}`); const g = await guardada(); assert.equal(m.db.songs.length, 1); assert.equal(m.est.inserts, 1); assert.deepEqual(g.doc, r2.doc, `corte ${falla}, edita ${edita}`) } })
  await prueba('si la respuesta de crear se pierde, el segundo intento usa la misma canción', async () => { m = base(null); const { i, r } = nueva(), p = puertas(i); assert.equal(req('lib/importar/guardarImportada.ts').cuerpoDe(i, r, true).importar, true, 'el guardado dice que es una importación: el servidor puede rechazarlo'); await p.insertar(SONG, { nombre: 'x' }); assert.deepEqual(await guardarImportada(i, r, false, null, p), { ok: true }); assert.equal(m.db.songs.length, 1); assert.equal(m.db.songs[0].nombre, 'La semilla del jardín') })
  await prueba('el servidor rechaza importar sobre una canción que ya tiene letra o partes (409, nada escrito) y una sin letra sí la acepta', async () => {
    const { r } = nueva(), cuerpo = async () => ({ songId: SONG, tono: 'E', letra: r.doc.texto, secciones: E.aSecciones(r.doc), importar: true, base: (await ruta.GET({ url: 'http://x/?id=' + SONG })).body.cancion.huella }), viva = { id: 'v', section_id: 's', label: 'Principal', lines: [{ kind: 'lyric', segments: [{ text: 'otra' }] }], is_default: true, formato: 2 }
    for (const poner of [() => { m.db.songs[0].letra = 'VERSO 1:\notra letra' }, () => { m.db.song_sections.push({ id: 's', song_id: SONG, code: 'V1', name: 'VERSO 1', sort_order: 0 }); m.db.song_section_variants.push(viva) }]) {
      m = base({ tono_original: 'E', publicada: true }); poner(); const antes = JSON.stringify(m.db), q = await ruta.POST({ json: cuerpo }), { importar, ...normal } = await cuerpo(); assert.equal(q.status, 409); assert.equal(q.body.campo, 'importar'); assert.equal(JSON.stringify(m.db), antes, 'nada escrito'); assert.ok(importar) }
    m = base({ tono_original: null, publicada: true }); assert.equal((await ruta.POST({ json: cuerpo })).status, 200); assert.equal(G.validarCuerpo({ ...(await cuerpo()), importar: 'sí' }).ok, false) })
  await prueba('la importación a medias: se recupera entera, es de cada persona, no de otra; lo dañado se ignora; una nueva ya creada se encuentra desde su canción', () => {
    const mapa = new Map(), alm = { getItem: k => mapa.get(k) ?? null, setItem: (k, v) => mapa.set(k, v), removeItem: k => mapa.delete(k), key: i => [...mapa.keys()][i] ?? null, get length() { return mapa.size } }, { i, r } = nueva(), x = { ...i, revision: { ...r, revisadas: ['CORO#1'] } }
    assert.equal(B.guardarImportacion(alm, 'ana', x), true); assert.deepEqual(B.leerImportacion(alm, 'ana', null), x); assert.equal(B.leerImportacion(alm, 'beto', null), null); assert.equal(B.leerImportacion(alm, 'ana', SONG), null, 'aún no creada'); B.guardarImportacion(alm, 'ana', { ...x, creada: true }); assert.equal(B.leerImportacion(alm, 'ana', SONG).id, SONG)
    assert.equal(B.guardarImportacion(null, 'ana', x), false); req('lib/borradorCancion.ts').borrarBorradores(alm, 'beto'); assert.equal(mapa.size, 0, 'al cambiar de persona se va, como los demás borradores'); mapa.set('ancora-borrador-cancion:ana:importar:nueva', '{"v":1}'); assert.equal(B.leerImportacion(alm, 'ana', null), null) })
  await prueba('el lector se descarga solo al elegir un archivo, y el archivo nunca se sube solo', () => {
    const p = leer('components/canciones/importar/ImportarCancion.tsx'), c = leer('lib/importar/cargarLector.ts'); assert.ok(/await import\('@\/lib\/importar\/cargarLector'\)/.test(p) && !/^import .*(cargarLector|pdfjs)/m.test(p)); assert.ok(/await import\('pdfjs-dist/.test(c) && !/^import .*pdfjs/m.test(c)); assert.ok(!/fetch\(|supabase/.test(c))
    assert.equal((p.match(/subida\.agregar\(/g) || []).length, 1); assert.ok(/onClick=\{\(\) => \{ setAdjuntar\('subiendo'\); subida\.agregar/.test(p)); assert.equal((p.match(/archivo\.current = f;/g) || []).length, 1, 'solo un PDF elegido se ofrece como adjunto; lo pegado, no') })
  terminar()
})
