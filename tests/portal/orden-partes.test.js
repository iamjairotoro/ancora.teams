// Etapa 6 de canciones en el teléfono: el orden de las partes (lib/ordenPartes.ts). Lo que se ve en el editor es lo que ve el músico, en el mismo orden. DATOS INVENTADOS; sin red.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), L = n => require(path.join(RAIZ, 'lib', n + '.ts'))
const E = L('editorAcordes'), O = L('ordenPartes'), G = L('admin/guardarAcordes'), P = L('portal/acordesCancion'), I = L('identidadPartes'), M = L('editorLetraMovil'), C = L('partesCancion')
const ac = g => ({ g, cal: '' })
/** «V1|C|V2»: cada parte con dos líneas propias, un acorde que solo ella tiene, compases y su identidad. */
const armar = (nombres, orden) => {
  let d = E.docVacio(nombres.map(n => `${n}:\nuno de ${n.toLowerCase()}\ndos de ${n.toLowerCase()}`).join('\n\n'))
  E.estructura(d.texto).secciones.forEach((s, k) => { const l = E.estructura(d.texto).lineas[s.lineas[0]]; d = E.ponerAcorde(d, l.ini + 4, ac((k % 7) + 1)); d = E.ponerInterludio(d, E.finDeSeccion(d, k), [{ acorde: ac((k % 7) + 1) }]) })
  d = E.conPartes(d, nombres.map((_, k) => `id-${k}`)); return orden ? O.conOrden(d, orden) : d
}
/** Todo lo que identifica a cada parte, sin su lugar: título, letra, acordes, compases e identidad. */
const contenido = d => { const s = E.aSecciones(d), e = E.estructura(d.texto); return s.map((x, k) => { const ls = e.lineas.filter(l => l.seccion === k), m = (d.partes || []).find(p => p.at === ls[0].ini); return JSON.stringify([x.nombre, x.lineas, m ? m.id : null]) }) }
const vista = d => { const n = O.nombresDe(d); return O.lugaresDe(d).map(k => n[k]).join(' ') }
/** Lo que vería el músico si se guardara: la ruta de verdad, de la identidad al arreglo. */
let serie = 0; const nid = () => `00000000-0000-4000-8000-${String(++serie).padStart(12, '0')}`
const estadoDe = (d, arreglo = null) => { const s = E.aSecciones(d), ids = s.map(() => nid()); return { song: { id: nid(), organization_id: nid(), tono_original: 'G', letra: d.texto, default_arrangement: arreglo && arreglo(ids), publicada: true }, secciones: s.map((x, i) => ({ id: ids[i], code: x.codigo, name: x.nombre, sort_order: i, variantes: [{ id: nid(), section_id: ids[i], label: 'Principal', lines: x.lineas, is_default: true, formato: 2 }] })) } }
const abrir = e => { const c = G.construirCarga(e); return { c, doc: O.conGuardado(E.conPartes(E.desdeSecciones(c.letra, c.secciones), c.actual.secciones.map(s => s.id)), c.estructuraGuardada) } }
const cuerpo = (e, c, doc) => ({ songId: e.song.id, tono: 'G', letra: doc.texto, ...I.conIdentidad(doc, E.aSecciones(doc), c.actual.secciones, c.secciones), base: c.huella, estructura: O.aEntradasDeLugares(doc), baseOrden: c.ordenHuella })
const guardar = (e, b) => { const v = G.validarCuerpo(b); assert.ok(v.ok, 'cuerpo ' + v.campo); assert.ok(G.emparejar(e, v.datos).ok); const ops = G.planificar(e, v.datos, new Date('2026-12-24T00:00:00Z'), nid), n = JSON.parse(JSON.stringify(e))
  for (const o of ops) { const val = o.valores
    if (o.tabla === 'song_sections') { if (o.tipo === 'insert') n.secciones.push({ ...val, variantes: [] }); else Object.assign(n.secciones.find(s => s.id === o.id), val) }
    else if (o.tabla === 'song_section_variants') { if (o.tipo === 'insert') n.secciones.find(s => s.id === val.section_id).variantes.push({ ...val }); else n.secciones.forEach(s => s.variantes.forEach(x => { if (x.id === o.id) Object.assign(x, val) })) }
    else if (o.tabla === 'songs') Object.assign(n.song, val) }
  return { e: n, ops } }
const portal = e => { const act = G.activas(e), h = P.armarHojaAcordes({ tono: 'G', arreglo: e.song.default_arrangement, secciones: act, variantes: act.flatMap(s => s.variantes) }); return h.secciones.flatMap(s => Array(s.repeat).fill(s.name)).join(' ') }

correr(async () => {
  await prueba('sin orden propio, los lugares son las partes del texto; con él, los que ve el músico, repeticiones incluidas; y el de siempre nunca se escribe', () => {
    const d = armar(['A 1', 'B 1', 'C 1']); assert.equal(vista(d), 'A 1 B 1 C 1'); assert.ok(!('orden' in O.conOrden(d, [0, 1, 2])))
    const e = O.conGuardado(d, [{ indice: 0, repeat: 1 }, { indice: 1, repeat: 2 }, { indice: 0, repeat: 1 }]); assert.equal(vista(e), 'A 1 B 1 B 1 A 1'); assert.deepEqual(O.fueraDelOrden(e), [2], 'la que el músico no ve se dice, no se agrega sola') })

  await prueba('Subir y Bajar mueven SOLO esa aparición; el texto queda en el orden en que aparecen por primera vez y nada se cruza', () => {
    const d = armar(['VERSO 1', 'CORO', 'VERSO 2', 'PUENTE'], [0, 1, 2, 1, 3]), antes = contenido(d).sort()
    let r = O.mover(d, 1, 1); assert.equal(vista(r.doc), 'VERSO 1 VERSO 2 CORO CORO PUENTE'); assert.equal(r.lugar, 2); assert.deepEqual(contenido(r.doc).sort(), antes)
    assert.deepEqual(O.nombresDe(r.doc), ['VERSO 1', 'VERSO 2', 'CORO', 'PUENTE'], 'el texto acompaña')
    r = O.mover(d, 3, 1); assert.equal(vista(r.doc), 'VERSO 1 CORO VERSO 2 PUENTE CORO'); assert.equal(r.doc.texto, d.texto, 'mover una repetición no toca la letra')
    assert.equal(E.mismoContenido(d, O.mover(d, 3, 1).doc), false, 'cambiar solo el orden es un cambio por guardar'); assert.equal(E.mismoContenido(d, { ...d, orden: d.orden.slice() }), true); assert.equal(O.mover(d, 0, -1), null); assert.equal(O.mover(d, 4, 1), null)
    const j = O.mover(armar(['A 1', 'B 1'], [0, 0, 1]), 0, 1); assert.equal(vista(j.doc), 'A 1 B 1 A 1'); assert.equal(j.lugar, 2, 'entre iguales pasa de largo: el toque se nota') })

  await prueba('«Repetir aquí» usa la misma letra y queda justo después; «Duplicar» crea una copia independiente, justo después, con sus acordes y sin identidad', () => {
    const d = armar(['VERSO 1', 'CORO', 'VERSO 2'], [0, 1, 2, 1])
    const r = O.repetir(d, 0); assert.equal(vista(r.doc), 'VERSO 1 VERSO 1 CORO VERSO 2 CORO'); assert.equal(r.doc.texto, d.texto); assert.equal(r.lugar, 1)
    const u = O.repetir(d, 0, 2); assert.equal(vista(u.doc), 'VERSO 1 VERSO 2 CORO VERSO 2 CORO', 'volver a usar otra parte, también justo ahí')
    const x = O.duplicar(d, 1); assert.equal(vista(x.doc), 'VERSO 1 CORO CORO 2 VERSO 2 CORO'); assert.equal(x.nombre, 'CORO 2'); assert.equal(x.lugar, 2)
    const s = E.aSecciones(x.doc), a = s.find(y => y.nombre === 'CORO'), b = s.find(y => y.nombre === 'CORO 2'); assert.deepEqual(b.lineas, a.lineas); assert.equal(x.doc.partes.length, 3, 'la copia es una parte nueva')
    const l = E.estructura(x.doc.texto), k = O.nombresDe(x.doc).indexOf('CORO 2'), en = l.lineas[l.secciones[k].lineas[0]].ini, y = E.aplicarEdicion(x.doc, { s: en, e: en + 3, t: 'otra' }).doc
    assert.deepEqual(E.aSecciones(y).find(z => z.nombre === 'CORO').lineas, a.lineas, 'cambiar la copia no cambia la otra'); assert.equal(vista(y), vista(x.doc)) })

  await prueba('una parte nueva queda justo donde se agregó, también después de una repetición, al principio y en una canción vacía; el cursor queda debajo de su título', () => {
    const d = armar(['VERSO 1', 'CORO', 'VERSO 2'], [0, 1, 2, 1]), en = (r, t) => { assert.ok(r.doc.texto.slice(0, r.caret).endsWith(t + '\n'), JSON.stringify(r.doc.texto.slice(0, r.caret))) }
    let r = O.agregar(d, 'puente', 0); assert.equal(vista(r.doc), 'VERSO 1 PUENTE CORO VERSO 2 CORO'); en(r, 'PUENTE:'); assert.deepEqual(contenido(r.doc).filter(x => !x.includes('PUENTE')).sort(), contenido(d).sort())
    r = O.agregar(d, 'transicion', 3); assert.equal(vista(r.doc), 'VERSO 1 CORO VERSO 2 CORO TRANSICIÓN'); en(r, 'TRANSICIÓN:')
    r = O.agregar(d, 'intro', -1); assert.equal(vista(r.doc), 'INTRO VERSO 1 CORO VERSO 2 CORO')
    r = O.agregar(E.docVacio(''), 'verso', -1); assert.equal(r.doc.texto, 'VERSO 1:\n'); assert.equal(r.caret, 9)
    const v = O.agregar(d, 'puente', 0), w = O.agregar(v.doc, 'tag', v.lugar); assert.equal(vista(w.doc), 'VERSO 1 TAG CORO VERSO 2 CORO', 'una sin escribir se reemplaza')
    assert.equal(vista(O.sinVacias(v.doc)), 'VERSO 1 CORO VERSO 2 CORO', 'al guardar no queda el título suelto'); assert.deepEqual(contenido(O.sinVacias(v.doc)), contenido(d))
    const real = E.conPartes(E.docVacio('ALELUYA:\n\nCORO:\nuno'), ['a', 'b']); assert.equal(O.sinVacias(real), real, 'una que ya estaba guardada así no se toca') })

  await prueba('quitar una repetición no borra la parte; quitar la parte se lleva su letra y todos sus lugares', () => {
    const d = armar(['VERSO 1', 'CORO', 'VERSO 2'], [0, 1, 2, 1])
    let r = O.quitarLugar(d, 3); assert.equal(vista(r.doc), 'VERSO 1 CORO VERSO 2'); assert.equal(r.doc.texto, d.texto)
    r = O.quitarLugar(d, 1); assert.equal(vista(r.doc), 'VERSO 1 VERSO 2 CORO', 'la otra aparición pasa a ser la que lleva la letra'); assert.deepEqual(contenido(r.doc).sort(), contenido(d).sort())
    assert.equal(O.quitarLugar(d, 0), null, 'el único lugar no se quita así')
    r = O.quitarParte(d, 1); assert.equal(vista(r.doc), 'VERSO 1 VERSO 2'); assert.deepEqual(contenido(r.doc), contenido(d).filter((_, k) => k !== 1)); assert.equal(r.quitados.acordes, 1) })

  await prueba('nombre y número: cambia en todos sus lugares, avisa si ya existe y no toca lo demás; «Transición» tiene nombre y color', () => {
    const d = armar(['VERSO 1', 'CORO', 'VERSO 2'], [0, 1, 2, 1]), x = O.nombrar(d, 1, O.nombreCon('transicion', null))
    assert.equal(vista(x), 'VERSO 1 TRANSICIÓN VERSO 2 TRANSICIÓN'); assert.deepEqual(E.aSecciones(x).map(s => s.lineas), E.aSecciones(d).map(s => s.lineas)); assert.deepEqual(x.partes.map(p => p.id), ['id-0', 'id-1', 'id-2'])
    assert.equal(O.nombreCon('verso', 3), 'VERSO 3'); assert.equal(O.nombreCon('coro', null), 'CORO'); assert.equal(O.nombreOcupado(d, 0, 'VERSO 2'), true); assert.equal(O.nombreOcupado(d, 2, 'VERSO 2'), false)
    assert.equal(O.numeroPropuesto(d, 1, 'verso'), 3); assert.equal(O.numeroPropuesto(d, 2, 'verso'), 2); assert.equal(O.numeroPropuesto(d, 1, 'puente'), null)
    const s = O.nombrar(E.ponerAcorde(E.docVacio('una línea sola\notra'), 4, ac(1)), 0, 'CORO'); assert.equal(s.texto, 'CORO:\nuna línea sola\notra'); assert.equal(s.anclas[0].at, 10, 'a una parte sin título se le pone uno')
    assert.deepEqual([C.parteDe('', 'TRANSICIÓN').clave, C.parteDe('', 'TRANSICIÓN').abrev, C.parteDe('', 'Transición 2').abrev], ['tr', 'Tr', 'Tr2'])
    for (const t of E.TIPOS_MOVIL) { const n = O.nombreCon(t, 2); assert.equal(E.tipoDeNombre(n), t, n); assert.notEqual(C.parteDe('', n).clave, 'otra', n) }
    assert.equal(E.TIPOS_SECCION.length, 8, 'las listas de siempre no cambian') })

  await prueba('escribir, dividir, juntar y borrar texto conserva el orden: cada lugar sigue con su parte', () => {
    const d = armar(['VERSO 1', 'CORO', 'VERSO 2'], [0, 1, 2, 1]), l = E.estructura(d.texto).lineas
    const a = M.escribir(M.abrirLinea(d, 1), 'uno de otra cosa', 16).doc; assert.equal(vista(a), vista(d)); assert.notEqual(a.texto, d.texto)
    const b = E.insertarEncabezado(d, l[2].ini, 'puente').doc; assert.equal(vista(b), 'VERSO 1 PUENTE CORO VERSO 2 CORO', 'la mitad de abajo es nueva y queda ahí')
    assert.equal(vista(E.borrarSeccion(d, 1).doc), 'VERSO 1 VERSO 2'); assert.equal(vista(E.aplicarEdicion(d, { s: 0, e: d.texto.length, t: '' }).doc), '') })

  await prueba('copiar los acordes de otro verso: firme si calza, por revisar si no; lo que sobra se cuenta y nunca se pisa nada', () => {
    let d = E.docVacio('VERSO 1:\nluz de la mañana\nsobre el mar\nen calma\n\nVERSO 2:\nvoz de la montaña\nviento\n\nCORO:\nsol')
    const l = E.estructura(d.texto).lineas; for (const [n, c, g] of [[1, 0, 1], [1, 7, 4], [1, 9, 5], [1, 16, 2], [2, 0, 6], [2, 9, 3], [3, 0, 1]]) d = E.ponerAcorde(d, l[n].ini + c, ac(g))
    assert.equal(O.fuenteDeAcordes(d, 1), 0); assert.equal(O.fuenteDeAcordes(d, 0), null, 'ya tiene'); assert.equal(O.fuenteDeAcordes(d, 2), null, 'solo en un verso')
    const r = O.copiarAcordes(d, 0, 1), s = E.aSecciones(r.doc), v = s[1].lineas
    assert.deepEqual([r.puestos, r.dudosos, r.sobran], [6, 3, 1]); assert.deepEqual(s[0], E.aSecciones(d)[0]); assert.deepEqual(s[2], E.aSecciones(d)[2])
    assert.deepEqual(v[0].segments.map(x => [x.text, x.acorde ? x.acorde.g : 0, !!x.revisar]), [['voz de ', 1, false], ['la ', 4, false], ['montaña', 5, true], ['', 2, false]])
    assert.equal(v[0].segments.find(x => x.acorde && x.acorde.g === 4).text.trim().split(' ')[0], 'la'); assert.ok(v[1].segments.filter(x => x.acorde).every(x => x.revisar), 'otra cantidad de palabras: todo por revisar')
    assert.equal(O.copiarAcordes(r.doc, 0, 1), null, 'con acordes no se pisa'); assert.ok(E.desdeSecciones(r.doc.texto, s.map(x => x.lineas)), 'se puede guardar') })

  await prueba('lo que se ve al guardar es lo que ve el músico: 400 canciones inventadas con 12 acciones al azar cada una', () => {
    let semilla = 7; const az = n => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor(semilla / 2147483648 * n) }
    for (let v = 0; v < 400; v++) {
      const n = 1 + az(5), nombres = Array.from({ length: n }, (_, k) => ['VERSO', 'CORO', 'PUENTE', 'VERSO', 'TAG'][k] + ' ' + (k + 1)), con = az(3)
      const e = estadoDe(armar(nombres), con ? ids => Array.from({ length: 1 + az(7) }, () => ({ sectionId: ids[az(n)], label: 'x', repeat: 1 + (con > 1 ? az(3) : 0) })) : null)
      const { c, doc } = abrir(e); assert.equal(vista(doc), portal(e), 'al abrir'); assert.equal(guardar(e, cuerpo(e, c, doc)).ops.filter(o => o.tipo === 'arreglo').length, 0, 'sin cambios no se escribe el orden')
      let d = doc
      for (let i = 0; i < 12; i++) {
        const o = O.lugaresDe(d), p = az(Math.max(1, o.length)), antes = contenido(d), a = az(8)
        const r = a === 0 ? O.mover(d, p, 1) : a === 1 ? O.mover(d, p, -1) : a === 2 ? O.repetir(d, p) : a === 3 ? O.duplicar(d, p) : a === 4 ? O.quitarLugar(d, p) : a === 5 && antes.length > 1 ? O.quitarParte(d, o[p] ?? 0) : a === 6 && O.fueraDelOrden(d).length ? O.mostrarParte(d, O.fueraDelOrden(d)[0]) : null
        if (!r) continue
        const ahora = contenido(r.doc), nuevas = ahora.filter(x => !antes.includes(x)), idas = antes.filter(x => !ahora.includes(x))
        assert.ok(nuevas.length <= (a === 3 ? 1 : 0) && idas.length <= (a === 5 ? 1 : 0), `acción ${a}: se cruzó algo`); assert.ok(r.lugar >= 0 && r.lugar < Math.max(1, O.lugaresDe(r.doc).length))
        const u = O.lugaresDe(r.doc), primeras = u.filter((k, j) => u.indexOf(k) === j); assert.ok(primeras.every((k, j) => k === j), 'el texto sigue el orden'); d = r.doc
      }
      if (!O.lugaresDe(d).length) continue
      const g = guardar(e, cuerpo(e, c, d)); assert.equal(portal(g.e), vista(d), 'lo guardado'); assert.equal(vista(abrir(g.e).doc), vista(d), 'al volver a abrir'); assert.deepEqual(E.aSecciones(abrir(g.e).doc).map(x => x.lineas), E.aSecciones(d).map(x => x.lineas))
    } })

  await prueba('servidor: el orden propio solo lo cambia quien lo mostró; dos lugares seguidos guardados aparte siguen aparte; volver al de siempre lo deja vacío; las etiquetas se conservan', () => {
    const arr = ids => [[0, 'a'], [1, 'b'], [1, 'b'], [0, 'd']].map(([i, label]) => ({ sectionId: ids[i], label, repeat: 1 })), e = estadoDe(armar(['VERSO 1', 'CORO', 'PUENTE']), arr), { c, doc } = abrir(e), ids = e.secciones.map(s => s.id), orden = g => g.e.song.default_arrangement
    const g = guardar(e, cuerpo(e, c, O.mostrarParte(doc, 2).doc)); assert.deepEqual(orden(g), [...arr(ids), { sectionId: ids[2], label: G.activas(e)[2].code, repeat: 1 }])
    assert.equal(orden(guardar(e, cuerpo(e, c, O.conOrden(doc, [0, 1, 2])))), null); const { baseOrden, ...viejo } = cuerpo(e, c, O.conOrden(doc, [0, 1, 2])); void baseOrden; assert.deepEqual(orden(guardar(e, viejo)), arr(ids), 'una pestaña de antes no lo pisa')
    const s = estadoDe(armar(['VERSO 1', 'CORO'])), a = abrir(s); assert.deepEqual(orden(guardar(s, cuerpo(s, a.c, O.repetir(a.doc, 1).doc))).map(x => x.repeat), [1, 2], 'en las demás, seguidas = ×2')
    const mal = { ...cuerpo(e, c, doc) }; delete mal.estructura; assert.equal(G.validarCuerpo(mal).ok, false); assert.equal(G.validarCuerpo({ ...cuerpo(e, c, doc), baseOrden: 'x' }).ok, false); assert.equal(G.validarCuerpo(viejo.estructura.length ? { ...viejo, estructura: [{ indice: 0, repeat: 1 }] } : viejo).ok, false, 'sin mostrar el orden, no puede faltar ninguna') })

  await prueba('servidor: si el orden cambió justo al escribir, no se pisa y se avisa; a quien no mostró el orden le sigue saliendo como guardado (como antes)', async () => {
    const e = estadoDe(armar(['VERSO 1', 'CORO'])), { c, doc } = abrir(e), op = extra => G.planificar(e, G.validarCuerpo({ ...cuerpo(e, c, O.repetir(doc, 0).doc), ...extra }).datos, new Date(0), nid).filter(o => o.tipo === 'arreglo')
    const api = { update: () => api, eq: () => api, is: () => api, select: async () => ({ data: [], error: null }) }, admin = { from: () => api }
    assert.equal((await G.ejecutar(admin, op({}))).ok, false); assert.equal((await G.ejecutar(admin, op({ baseOrden: undefined }))).ok, true); assert.notEqual(G.huellaDelOrden(e), G.huellaDelOrden({ ...e, song: { ...e.song, default_arrangement: [1] } })) })

  await prueba('un borrador de antes de esta etapa recibe el orden de la canción, nunca el de siempre', () => {
    const base = armar(['VERSO 1', 'CORO', 'VERSO 2'], [0, 1, 2, 1]), { orden, ...viejo } = base; void orden
    assert.equal(vista(O.heredarOrden(viejo, base)), vista(base)); const con = O.agregar({ ...viejo }, 'puente', 0).doc; delete con.orden
    assert.equal(vista(O.heredarOrden(con, base)), 'VERSO 1 PUENTE CORO VERSO 2 CORO'); const { orden: _o, ...sin } = O.quitarParte(base, 1).doc; void _o; assert.equal(vista(O.heredarOrden(sin, base)), 'VERSO 1 VERSO 2')
    assert.deepEqual(O.desdeClaves(viejo, O.aClaves(base)).orden, base.orden) })
  terminar()
})
