// Etapa 5: la identidad de las partes mientras se edita (lib/editorAcordes.ts → moverPartes, lib/editorLetraMovil.ts) y al guardar (lib/identidadPartes.ts). Datos inventados; sin red. El recorrido por el servidor está en tests/auth/partes-ruta.test.js.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), lib = n => require(path.join(RAIZ, 'lib', n + '.ts')), E = lib('editorAcordes'), L = lib('editorLetraMovil'), I = lib('identidadPartes'), B = lib('borradorCancion')
const T = 'VERSO 1:\nbarco azul\ncruza lenta\n\nPRE CORO:\nsube marea\n\nCORO:\nfaro alto\nluz clara\n\nPUENTE:\nredes solas', IDS = ['v', 'p', 'c', 'u']
const doc = (t = T, ids = IDS) => E.conPartes(E.docVacio(t), ids)
/** id de cada parte del documento, en orden (– = sin identidad) */
const ver = d => { const est = E.estructura(d.texto); return est.secciones.map((_, k) => { const l = est.lineas.find(x => x.seccion === k), p = (d.partes || []).filter(x => x.at === l.ini); assert.ok(p.length < 2); return p.length ? p[0].id : '–' }).join('') }
const ed = (d, viejo, nuevo) => { const s = d.texto.indexOf(viejo); assert.ok(s >= 0, viejo); return E.aplicarEdicion(d, { s, e: s + viejo.length, t: nuevo }).doc }
const lin = (text, g) => ({ kind: 'lyric', segments: [g ? { text, acorde: { g, cal: '' } } : { text }] })
const G = (id, nombre, ...ls) => ({ id, nombre, lineas: ls.map(l => lin(l)) }), N = (nombre, ...ls) => ({ nombre, lineas: ls.map(l => lin(l)) })

correr(async () => {
  await prueba('al abrir, cada parte lleva la identidad de su fila; si no hay una por parte, ninguna se adivina', () => {
    assert.equal(ver(doc()), 'vpcu'); assert.deepEqual(doc(T, ['v', 'p', 'c']).partes, []); assert.equal(ver(E.conPartes(E.docVacio('sin título\notra'), ['x'])), 'x'); assert.deepEqual(E.conPartes(E.docVacio(''), []).partes, []) })
  await prueba('editar la letra, renombrar, agregar líneas o acordes no cambia de quién es la parte', () => {
    assert.equal(ver(ed(doc(), 'marea', 'espuma')), 'vpcu'); assert.equal(ver(ed(doc(), 'CORO:\nfaro', 'CORO FINAL:\nfaro')), 'vpcu'); assert.equal(ver(ed(doc(), 'VERSO 1:', 'ESTROFA:')), 'vpcu'); assert.equal(ver(ed(doc(), 'faro alto', 'faro alto\notra más')), 'vpcu')
    assert.equal(ver(E.ponerAcorde ? E.ponerAcorde(doc(), 9, { g: 1, cal: '' }) : doc()), 'vpcu'); assert.equal(ver(ed(doc('A:\nuna\n\nVACÍA:\n\nB:\ndos', ['a', 'z', 'b']), 'VACÍA:', 'NUEVA:')), 'azb', 'renombrar una parte de una sola línea') })
  await prueba('quitar una en medio se lleva SU identidad; insertar deja la nueva sin identidad; ninguna se corre', () => {
    assert.equal(ver(ed(doc(), 'PRE CORO:\nsube marea\n\n', '')), 'vcu'); assert.equal(ver(ed(doc(), 'CORO:\nfaro', 'TAG:\nnueva\n\nCORO:\nfaro')), 'vp–cu'); assert.equal(ver(E.aplicarEdicion(doc(), { s: 0, e: 0, t: 'INTRO:\nnueva\n\n' }).doc), '–vpcu'); assert.equal(ver(E.aplicarEdicion(doc(), { s: T.length, e: T.length, t: '\n\nFINAL:\nnueva' }).doc), 'vpcu–') })
  await prueba('partir: la de arriba conserva la identidad; juntar: queda la de arriba; reemplazar entera por otra: es nueva, salvo que se llame igual', () => {
    assert.equal(ver(ed(doc(), 'faro alto\nluz', 'faro alto\n\nTAG:\nluz')), 'vpc–u'); assert.equal(ver(ed(doc(), 'marea\n\nCORO:\nfaro', 'marea\nfaro')), 'vpu'); assert.equal(ver(ed(doc('hola mundo\n\nCORO:\nfaro', ['a', 'c']), 'mundo\n\nCORO:\nfaro', 'mundo\nfaro')), 'a', 'sin título, su única línea sigue ahí')
    assert.equal(ver(ed(doc(), 'PRE CORO:\nsube marea', 'TAG:\nviento\nnorte')), 'v–cu'); assert.equal(ver(ed(doc(), 'PRE CORO:\nsube marea', 'PRE CORO:\nviento\nnorte')), 'vpcu'); assert.equal(ver(E.aplicarEdicion(doc(), { s: 0, e: T.length, t: 'CORO:\nx\n\nVERSO 1:\ny\n\nCORO B:\nz' }).doc), 'cv–', 'pegar encima de todo')
    assert.equal(ver(E.aplicarEdicion(doc(), { s: 0, e: T.length, t: 'CORO:\nx\n\nCORO:\ny' }).doc), '––', 'dos con el mismo nombre: ninguna se adivina')
    assert.equal(ver(ed(doc('VERSO 1:\nuno\n\nVERSO 2:\ndos\n\nVERSO 3:\ntres', ['1', '2', '3']), '2:\ndos\n\nVERSO 3', '9')), '13', 'de la 2 solo quedó un pedazo del título: la letra que sigue es de la 3') })
  await prueba('al azar: 400 canciones con 25 ediciones cada una (quitar, insertar, mover, editar líneas; con el editor de escritorio y con el del teléfono): la identidad de una parte nunca aparece sobre letra de otra', () => {
    let semilla = 7; const azar = n => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor(semilla / 2147483648 * n) }; let hechas = 0, con = 0
    for (let c = 0; c < 400; c++) {
      const n = 2 + azar(5), ids = [], bloques = []
      for (let i = 0; i < n; i++) { ids.push('q' + i); bloques.push([`PARTE ${i}:`, ...Array.from({ length: 1 + azar(3) }, (_, k) => `q${i} palabra${k}`)].join('\n')) }
      let d = doc(bloques.join('\n\n'), ids), nuevas = 0
      for (let paso = 0; paso < 25; paso++) {
        const est = E.estructura(d.texto), m = est.secciones.length, k = azar(m), ls = est.lineas.filter(l => l.seccion === k), que = azar(6); if (!m) break
        const ini = ls[0].ini, sig = est.lineas.find(l => l.seccion === k + 1), fin = sig ? sig.ini : d.texto.length, trozo = d.texto.slice(ini, fin)
        if (que === 0 && m > 1) d = E.aplicarEdicion(d, { s: ini, e: fin, t: '' }).doc
        else if (que === 1) d = E.aplicarEdicion(d, { s: ini, e: ini, t: `NUEVA ${nuevas}:\nn${nuevas++} letra\n\n` }).doc
        else if (que === 2 && m > 1) { d = E.aplicarEdicion(d, { s: ini, e: fin, t: '' }).doc; const e2 = E.estructura(d.texto), j = azar(e2.secciones.length), a = e2.lineas.find(l => l.seccion === j).ini; d = E.aplicarEdicion(d, { s: a, e: a, t: trozo.trim() + '\n\n' }).doc }
        else { const l = ls[1 + azar(Math.max(1, ls.length - 1))]; if (!l || !l.txt.trim()) continue
          if (que === 3) { const r = L.quitarLinea(d, est.lineas.indexOf(l)); if (r) d = r.doc } else if (que === 4) { const e0 = L.abrirLinea(d, est.lineas.indexOf(l)); if (e0) d = L.escribir(e0, e0.valor + ' x', e0.valor.length + 2).doc } else d = E.aplicarEdicion(d, { s: l.fin, e: l.fin, t: ' y' }).doc }
        hechas++
        const est2 = E.estructura(d.texto), vistos = new Set()
        for (const p of d.partes) { assert.ok(!vistos.has(p.id), 'repetida'); vistos.add(p.id); const s = est2.lineas.find(l => l.ini === p.at); assert.ok(s, 'la marca está al comienzo de una línea'); con++
          const duenos = est2.lineas.filter(l => l.seccion === s.seccion && /^(q|n)\d+ /.test(l.txt)).map(l => l.txt.split(' ')[0]); assert.ok(duenos.every(x => x === p.id), `${p.id} sobre ${duenos}`) }
      } }
    assert.ok(hechas > 7000 && con > 10000, `${hechas} ediciones, ${con} marcas`) })
  await prueba('títulos parecidos («VERSO 2» y «VERSO 3»), sin saber dónde estaba el cursor: quitar, insertar, mover o pegar encima no corre ninguna identidad (300 canciones, 20 cambios cada una)', () => {
    let x = 11; const azar = n => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 2147483648 * n) }, parte = (i, n) => [`VERSO ${i}:`, ...Array.from({ length: n }, (_, k) => `línea ${k} de ${i}.`)].join('\n'); let con = 0
    for (let c = 0; c < 300; c++) {
      const n = 3 + azar(4); let bs = Array.from({ length: n }, (_, i) => parte(i + 1, 1 + azar(3))), sig = n + 1, d = doc(bs.join('\n\n'), bs.map((_, i) => String(i + 1)))
      for (let paso = 0; paso < 20; paso++) {
        const k = azar(bs.length), que = azar(4)
        if (que === 0 && bs.length > 1) bs = bs.filter((_, i) => i !== k); else if (que === 1) bs = [...bs.slice(0, k), parte(sig++, 1 + azar(3)), ...bs.slice(k)]; else if (que === 2) bs = bs.map((b, i) => (i === k ? parte(sig, 1 + azar(3)) : b)); else if (bs.length > 2) { const b = bs[k], r = bs.filter((_, i) => i !== k); d = E.cambiarTexto(d, r.join('\n\n')).doc; const j = azar(bs.length); bs = [...r.slice(0, j), b, ...r.slice(j)] }
        if (que === 2) sig++
        d = E.cambiarTexto(d, bs.join('\n\n')).doc; const est = E.estructura(d.texto)
        for (const p of d.partes) { con++; const l = est.lineas.find(y => y.ini === p.at), dueno = est.lineas.filter(y => y.seccion === l.seccion && / de \d+\.$/.test(y.txt)).map(y => y.txt.match(/ de (\d+)\./)[1]); if (que !== 2) assert.ok(dueno.every(o => o === p.id), `${p.id} sobre ${dueno}`) }
        if (que === 2) d = E.conPartes(d, bs.map(b => b.match(/^VERSO (\d+)/)[1]))      // reescribir la misma parte en su lugar es editarla: su identidad se queda y aquí se renueva para seguir comprobando
      } }
    assert.ok(con > 5000, String(con)) })
  await prueba('las marcas no son contenido: no cuentan como cambio ni hacen aparecer un borrador; un borrador de antes (sin marcas) se reconoce al guardar por su contenido', () => {
    const a = doc(), sin = E.docVacio(T); assert.equal(E.mismoContenido(a, sin), true); assert.equal(E.mismoContenido(a, ed(a, 'marea', 'x')), false); assert.equal(B.hayCambios({ doc: a, tono: 'G', propia: null }, { doc: sin, tono: 'G', propia: null }), false)
    const viejo = E.docVacio(T.replace('PRE CORO:\nsube marea\n\n', '')); const r = I.conIdentidad(viejo, E.aSecciones(viejo), IDS.map((id, i) => ({ id, nombre: ['VERSO 1', 'PRE CORO', 'CORO', 'PUENTE'][i] })), E.aSecciones(a).map(s => s.lineas)); assert.deepEqual([r.secciones.map(s => s.id).join(''), r.quitadas], ['vcu', ['p']]); assert.equal(ed(viejo, 'azul', 'rojo').partes, undefined)
    assert.equal(B.decidirBorrador({ doc: sin, tono: 'G', base: 'otra', propia: null }, { doc: a, tono: 'G', huella: 'x' }), 'ninguno') })
  await prueba('sin marcas se busca por contenido y nombre: movidas, quitadas, renombradas o con la letra corregida se reconocen; el lugar no cuenta', () => {
    const g = [G('v', 'VERSO', 'barco azul', 'cruza lenta'), G('p', 'PRE', 'sube marea'), G('c', 'CORO', 'faro alto', 'luz clara', 'nunca duerme')]
    assert.deepEqual(I.emparejarPorContenido(g, [g[2], g[0], g[1]].map(({ nombre, lineas }) => ({ nombre, lineas }))), ['c', 'v', 'p']); assert.deepEqual(I.emparejarPorContenido(g, [N('VERSO', 'barco azul', 'cruza lenta'), N('CORO', 'faro alto', 'luz clara', 'siempre brilla')]), ['v', 'c'])
    assert.deepEqual(I.emparejarPorContenido(g, [N('OTRO NOMBRE', 'sube marea')]), ['p'], 'renombrada'); assert.deepEqual(I.emparejarPorContenido(g, [N('Coro:', 'letra nueva')]), ['c'], 'solo el nombre, y es único'); assert.deepEqual(I.emparejarPorContenido(g, [N('TAG', 'nada que ver')]), [null])
    assert.deepEqual(I.emparejarPorContenido([G('a', 'CORO', 'uno'), G('b', 'CORO', 'dos')], [N('CORO', 'tres'), N('CORO', 'cuatro')]), [null, null], 'dudoso: ninguna se adivina'); assert.deepEqual(I.emparejarPorContenido([G('a', 'CORO', 'uno')], [N('CORO', 'x'), N('CORO', 'z')]), [null, null], 'dos partes para una fila')
    assert.deepEqual(I.emparejarPorContenido([{ id: 'a', nombre: 'CORO', lineas: null }], [N('CORO', 'x')]), ['a'], 'sin poder leer sus líneas, por el nombre') })
  await prueba('lo que viaja: id de cada parte, ninguno repetido, y en «quitadas» exactamente las que faltan; una marca de una fila que ya no existe no viaja', () => {
    const g = IDS.map((id, i) => ({ id, nombre: ['VERSO 1', 'PRE CORO', 'CORO', 'PUENTE'][i] })), go = d => I.conIdentidad(d, E.aSecciones(d), g, E.aSecciones(doc()).map(s => s.lineas)), forma = r => [r.secciones.map(s => s.id || '–').join(''), r.quitadas.join('')]
    assert.deepEqual(forma(go(doc())), ['vpcu', '']); assert.deepEqual(forma(go(ed(doc(), 'PRE CORO:\nsube marea\n\n', ''))), ['vcu', 'p']); assert.deepEqual(forma(go(ed(doc(), 'CORO:\nfaro', 'TAG:\nnueva\n\nCORO:\nfaro'))), ['vp–cu', ''])
    const cortada = ed(doc(), '\n\nPUENTE:\nredes solas', ''), movida = E.aplicarEdicion(cortada, { s: 0, e: 0, t: 'PUENTE:\nredes solas\n\n' }).doc; assert.equal(ver(movida), '–vpc'); assert.deepEqual(forma(go(movida)), ['uvpc', ''], 'cortar y pegar: se reconoce por su contenido')
    const ajena = { ...doc(), partes: doc().partes.map(p => (p.id === 'p' ? { ...p, id: 'zzz' } : p)) }; assert.deepEqual(forma(go(ajena)), ['vpcu', '']); assert.ok(!('id' in go(ed(doc(), 'CORO:\nfaro', 'TAG:\nnueva\n\nCORO:\nfaro')).secciones[2]), 'una parte nueva no lleva la llave')
    const cruz = { ...doc(), partes: [{ at: 0, id: 'v' }, { at: T.indexOf('PRE'), id: 'v' }] }; assert.equal(new Set(go(cruz).secciones.map(s => s.id)).size, 4) })
  terminar()
})
