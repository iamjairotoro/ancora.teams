// El modo Letra del teléfono (lib/editorLetraMovil.ts, etapa 4): editar una línea sin perder ni mover acordes en silencio. Toda la letra es inventada.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const Module = require('module'), RAIZ = path.join(__dirname, '../..'), ts = require('typescript')
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); if (fs.existsSync(b + '.ts')) return b + '.ts' } return previo.call(this, req, ...r) }
const L = require(RAIZ + '/lib/editorLetraMovil.ts'), E = require(RAIZ + '/lib/editorAcordes.ts'), G = require(RAIZ + '/lib/admin/guardarAcordes.ts'), M = require(RAIZ + '/lib/editorAcordesMovil.ts')

/* «<1>luna» = acorde 1 sobre la «l» de luna; «<1?>» = por revisar */
const leer = t => { let texto = '', anclas = [], k = 0; for (const m of t.matchAll(/<(\d)(\?)?>/g)) { texto += t.slice(k, m.index); anclas.push({ at: texto.length, acorde: { g: +m[1], cal: '' }, ...(m[2] ? { rev: true } : {}) }); k = m.index + m[0].length } return { texto: texto + t.slice(k), anclas, interludios: [] } }
const ver = d => { let o = '', k = 0; for (const a of d.anclas) { o += d.texto.slice(k, a.at) + `<${a.acorde.g}${a.rev ? '?' : ''}>`; k = a.at } return o + d.texto.slice(k) }
const abre = (d, frag) => { const i = d.texto.indexOf(frag), n = d.texto.slice(0, i).split('\n').length - 1; return L.abrirLinea(d, n) }
const pega = (ed, valor) => L.escribir(ed, valor, valor.length, { s: 0, e: ed.valor.length })                      // seleccionar toda la línea y pegar
const letraALetra = (ed, viejo, nuevo) => {                                                                          // cursor al final de `viejo`, borrar letra a letra y escribir `nuevo`
  let c = ed.valor.indexOf(viejo) + viejo.length
  for (let k = 0; k < viejo.length; k++) { ed = L.escribir(ed, ed.valor.slice(0, c - 1) + ed.valor.slice(c), c - 1); c-- }
  for (const x of nuevo) { ed = L.escribir(ed, ed.valor.slice(0, c) + x + ed.valor.slice(c), c + 1); c++ }
  return ed
}
const corrige = (ed, a, b) => { const i = ed.valor.indexOf(a); return L.escribir(ed, ed.valor.replace(a, b), i + b.length) }      // la autocorrección cambia la palabra de golpe
const LUNA = 'VERSO 1:\n<1>luna clara <4>sobre el <5>rio\n<6>canta el viento su<2>ave'
const bien = (d, esperado) => { assert.equal(ver(d), esperado); assert.deepEqual(new Set(d.anclas.map(a => a.at)).size, d.anclas.length) }

test('Paso 0 · 1: la autocorrección cambia una palabra → todo en su lugar', () => {
  bien(corrige(abre(leer(LUNA), 'luna'), 'sobre', 'bajo').doc, 'VERSO 1:\n<1>luna clara <4>bajo el <5>rio\n<6>canta el viento su<2>ave')
  bien(corrige(abre(leer(LUNA), 'luna'), 'luna', 'Lunas').doc, 'VERSO 1:\n<1>Lunas clara <4>sobre el <5>rio\n<6>canta el viento su<2>ave')
})
test('Paso 0 · 2: borrar la palabra letra a letra y escribir otra → el acorde queda al inicio de la nueva', () => {
  bien(letraALetra(abre(leer(LUNA), 'luna'), 'sobre', 'bajo').doc, 'VERSO 1:\n<1>luna clara <4>bajo el <5>rio\n<6>canta el viento su<2>ave')
})
test('Paso 0 · 3: borrar una palabra con el acorde a mitad → el acorde sigue, por revisar; y si se vuelve a escribir, vuelve a su letra', () => {
  const ed = abre(leer(LUNA), 'canta'), sin = letraALetra(ed, ' suave', '')
  bien(sin.doc, 'VERSO 1:\n<1>luna clara <4>sobre el <5>rio\n<6>canta el viento<2?>')
  bien(letraALetra(ed, 'suave', 'suave').doc, LUNA)
  assert.equal(L.porRevisar(letraALetra(ed, 'suave', 'lento').doc), 1)      // otra palabra: la letra exacta ya no se sabe
})
test('Paso 0 · 4: dividir y juntar una línea → cada acorde con su letra', () => {
  const d = leer(LUNA), ed = abre(d, 'luna'), c = 'luna clara '.length
  const div = L.escribir(ed, ed.valor.slice(0, c) + '\n' + ed.valor.slice(c), c + 1)
  bien(div.doc, 'VERSO 1:\n<1>luna clara\n<4>sobre el <5>rio\n<6>canta el viento su<2>ave')
  assert.deepEqual(L.trasSalto(div, c + 1), { linea: 2, caret: 0, nueva: false })
  const j = L.juntar(div.doc, 2); bien(j.doc, LUNA); assert.deepEqual([j.linea, j.caret], [1, c])
  bien(L.juntar(d, 2).doc, 'VERSO 1:\n<1>luna clara <4>sobre el <5>rio <6>canta el viento su<2>ave')
  assert.equal(L.juntar(d, 1), null)      // no se junta con el nombre de la parte
})
test('Paso 0 · 5: pegar la línea entera corregida → cada acorde en su palabra', () => {
  bien(pega(abre(leer(LUNA), 'luna'), 'Lunas claras sobre los ríos').doc, 'VERSO 1:\n<1>Lunas claras <4>sobre los <5>ríos\n<6>canta el viento su<2>ave')
})
test('una línea reescrita completa → ningún acorde se pierde y todos quedan por revisar', () => {
  const d = pega(abre(leer(LUNA), 'luna'), 'el sol brilla en la mar').doc
  assert.equal(d.anclas.length, 5); assert.equal(L.porRevisar(d), 3); assert.equal(L.porRevisar(d, E.estructura(d.texto).lineas[1]), 3)
  bien(letraALetra(abre(leer(LUNA), 'luna'), 'luna clara sobre el rio', 'nada queda igual hoy').doc, 'VERSO 1:\n<1?>nada queda <4?>igual <5?>hoy\n<6>canta el viento su<2>ave')
})
test('una palabra repetida: quitar una de las tres no confunde a las otras; pegada entera, queda por revisar', () => {
  const T = '<1>paz <4>paz <5>paz es <6>luz', ed = abre(leer(T), 'paz')
  bien(L.escribir(ed, 'paz paz es luz', 4, { s: 4, e: 8 }).doc, '<1>paz<4?> <5>paz es <6>luz')      // se quitó la del medio: su acorde espera justo antes de la que sigue
  bien(L.escribir(ed, 'paz paz es luz', 8, null).doc, '<1>paz <4>paz <5?>es <6>luz')      // la tercera, borrada con el cursor ahí
  bien(L.escribir(ed, 'paz paz paz paz es luz', 4, null).doc, 'paz <1>paz <4>paz <5>paz es <6>luz')      // se escribió otra al principio
  bien(L.escribir(ed, 'paz paz paz paz es luz', 16, null).doc, '<1>paz <4>paz <5>paz paz es <6>luz')
  const p = pega(ed, 'paz paz es luz').doc; assert.equal(p.anclas.length, 4); assert.deepEqual(p.anclas.filter(a => !a.rev).map(a => a.acorde.g), [6], 'no se sabe cuál falta: solo «luz» es segura')
  assert.equal(pega(ed, 'paz paz paz es luz').doc, ed.base, 'pegar lo mismo no cambia nada')
})
test('cambiar el orden de las palabras: los acordes no se quedan callados', () => {
  const d = pega(abre(leer('<1>canta el <2>viento <3>suave'), 'canta'), 'el viento canta suave').doc
  bien(d, 'el <2>viento <1?>canta <3>suave')
})
test('en la duda, la marca: lo que se dedujo con poca letra en común, junto a una palabra repetida o ya estaba por revisar no se da por bueno; dos acordes nunca acaban en uno', () => {
  const caso = (antes, linea, despues) => bien(pega(abre(leer('VERSO 1:\n' + antes), linea), despues[0]).doc, 'VERSO 1:\n' + despues[1])
  caso('sa<1>l', 'sal', ['mar sal sol', 'mar sa<1?>l sol']); caso('paz <1>paz', 'paz', ['paz p', 'paz <1?>p']); caso('luna <1?>clara', 'luna', ['Luna clara', 'Luna <1?>clara'])
  caso('<2>pa<1>z', 'paz', [' z', '<1?>z<2?>']); caso('m<2>a<1>r', 'mar', [' r', '<2?>r<1?>'])
  assert.equal(L.norma('¡Corazón!'), 'corazon')
})
test('iPhone: comillas curvas, tildes, mayúsculas, emojis, puntuación, dictado y espacio doble no mueven nada', () => {
  const T = "<1>dame pa' <2>siempre la co<3>razon <4>viva"
  for (const [nuevo, esperado] of [['Dame pa’ siempre la corazon viva', '<1>Dame pa’ <2>siempre la co<3>razon <4>viva'], ['dame pa’ siempre la corazón viva', '<1>dame pa’ <2>siempre la co<3>razón <4>viva'],
    ['¡Dame pa’ siempre, la «corazón» viva! 🌙', '<1>¡Dame pa’ <2>siempre, la «co<3>razón» <4>viva! 🌙'], ['dame 🌙 pa’ siempre la corazo\u0301n viva', '<1>dame 🌙 pa’ <2>siempre la co<3>razo\u0301n <4>viva'], ['dame  pa’ siempre  la corazón viva', '<1>dame  pa’ <2>siempre  la co<3>razón <4>viva']])
    bien(pega(abre(leer(T), 'dame'), nuevo).doc, esperado)
  const ed = abre(leer('<1>luna <2>clara'), 'luna'), dictado = L.escribir(ed, 'luna clara y una estrella\nque sube', 34, null)
  bien(dictado.doc, '<1>luna <2>clara y una estrella\nque sube')
  bien(L.escribir(ed, 'luna 👩‍👩‍👧 clara', 14, null).doc, '<1>luna 👩‍👩‍👧 <2>clara')
  bien(pega(abre(leer('tam<3>bien <1>va'), 'tambien'), 'tan bien va').doc.anclas.length === 2 ? pega(abre(leer('a<1>dentro <2>va'), 'adentro'), 'a dentro va').doc : null, 'a <1>dentro <2>va')
})
test('los espacios que sostienen un acorde antes de la línea no se muestran ni se borran', () => {
  const d = leer('VERSO 1:\n<5>  <1>luna clara   <4>'), l = E.estructura(d.texto).lineas[1]
  assert.deepEqual(L.visible(d, l), { sangria: 2, texto: 'luna clara', cola: '   ' })
  bien(corrige(abre(d, 'luna'), 'luna', 'Lunas').doc, 'VERSO 1:\n<5>  <1>Lunas clara   <4>')
  bien(pega(abre(d, 'luna'), 'nada que ver aquí hoy').doc.anclas.filter(a => a.rev).length === 1 ? pega(abre(d, 'luna'), 'luna bella').doc : null, 'VERSO 1:\n<5>  <1>luna bella   <4>')
  const fin = leer('<1>luna<2>'); bien(L.escribir(abre(fin, 'luna'), 'luna sol', 8, null).doc, '<1>luna sol<2>')
  const ed = abre(d, 'luna'), div = L.escribir(ed, 'luna\n clara', 5, null); bien(div.doc, 'VERSO 1:\n<5>  <1>luna\nclara   <4>'); bien(L.juntar(div.doc, 2).doc, 'VERSO 1:\n<5>  <1>luna clara   <4>')
})
test('pegar varias líneas dentro de una: se separan, sin líneas vacías que partan la parte; el nombre de otra parte sí la empieza', () => {
  const ed = abre(leer(LUNA), 'canta'), c = 'canta el '.length, t = 'uno dos\r\n\r\n   tres cuatro  \ncinco '
  const r = L.escribir(ed, ed.valor.slice(0, c) + t + ed.valor.slice(c), c + t.length)
  bien(r.doc, 'VERSO 1:\n<1>luna clara <4>sobre el <5>rio\n<6>canta el uno dos\ntres cuatro\ncinco viento su<2>ave')
  assert.deepEqual(L.trasSalto(r, c + t.length), { linea: 4, caret: 6, nueva: false })
  const p = 'final\n\nCoro\nsol y sal', q = L.escribir(L.abrirNueva(leer(LUNA), 3), p, p.length)
  bien(q.doc, LUNA + '\nfinal\n\nCoro\nsol y sal'); assert.deepEqual(E.estructura(q.doc.texto).secciones.map(s => s.nombre), ['VERSO 1', 'Coro']); assert.equal(L.trasSalto(q, p.length).linea, 6)
})
test('Intro al final o al principio abre una línea por escribir, que no existe hasta que tenga letra', () => {
  const d = leer(LUNA), ed = abre(d, 'luna'), fin = L.escribir(ed, ed.valor + '\n', ed.valor.length + 1)
  assert.equal(fin.doc, d); assert.deepEqual(L.trasSalto(fin, ed.valor.length + 1), { linea: 2, caret: 0, nueva: true })
  const ini = L.escribir(ed, '\n' + ed.valor, 1); assert.equal(ini.doc, d); assert.deepEqual(L.trasSalto(ini, 1), { linea: 1, caret: 0, nueva: true })
  const n = L.abrirNueva(d, 2); assert.equal(n.doc, d); assert.equal(n.virtual, true)
  const e = L.escribir(n, 'sol', 3); bien(e.doc, 'VERSO 1:\n<1>luna clara <4>sobre el <5>rio\nsol\n<6>canta el viento su<2>ave'); const v = L.escribir(e, '', 0); assert.equal(v.doc, d); assert.equal(v.virtual, true)
  bien(L.escribir(L.abrirNueva(leer('VERSO 1:\n'), 1), 'sol', 3).doc, 'VERSO 1:\nsol'); bien(L.escribir(L.abrirNueva(leer('<1>luna'), 1), 'sol', 3).doc, '<1>luna\nsol'); bien(L.escribir(L.abrirNueva(leer(''), 0), 'sol', 3).doc, 'sol')
  bien(L.escribir(L.abrirNueva(leer('<1>luna<2>'), 9), 'sol', 3).doc, '<1>luna<2>\nsol')
})
test('quitar una línea se lleva sus acordes y los cuenta; vaciarla es lo mismo, y si se vuelve a escribir vuelven', () => {
  const d = leer(LUNA), r = L.quitarLinea(d, 1); bien(r.doc, 'VERSO 1:\n<6>canta el viento su<2>ave'); assert.deepEqual(r.quitados, { acordes: 3, interludios: 0 })
  const ed = abre(d, 'luna'), vacia = pega(ed, ''); assert.equal(vacia.virtual, true); assert.deepEqual(vacia.doc, r.doc); assert.equal(vacia.quitados.acordes, 3)
  assert.equal(L.escribir(vacia, 'luna clara sobre el rio', 23).doc.anclas.length, 5)
  bien(L.quitarLinea(d, 2).doc, 'VERSO 1:\n<1>luna clara <4>sobre el <5>rio')
  const c = { ...leer('uno\ndos\ntres'), interludios: [{ at: 7, items: [{ texto: '|' }] }] }, q = L.quitarLinea(c, 1); assert.equal(q.doc.interludios[0].at, 3); assert.equal(q.quitados.interludios, 0, 'la línea de acordes se queda en su sitio')
  assert.equal(L.juntar(c, 2), null, 'no se juntan con una línea de acordes en medio')
})
test('una línea que pasa a ser el nombre de una parte no se queda con acordes que se perderían al guardar', () => {
  const d = leer('<1>luna <2>clara\nsol y sal'), r = pega(abre(d, 'luna'), 'Luna Clara')
  assert.equal(E.estructura(r.doc.texto).lineas[0].rol, 'encabezado'); assert.equal(r.doc.anclas.length, 2); assert.equal(L.porRevisar(r.doc), 2); assert.ok(r.doc.anclas.every(a => a.at > 10))
})
test('un paso de Deshacer por línea editada; dejarla como estaba no gasta ninguno', () => {
  let h = E.nuevoHistorial(leer(LUNA)); const base = h.presente
  let ed = abre(base, 'luna'); for (const t of ['lunas', 'lunas c', 'otra cosa']) { ed = pega(ed, t); h = L.registrarLinea(h, ed.doc, 'l1', ed.base) }
  assert.equal(h.pasado.length, 1); assert.equal(E.deshacer(h).presente, base); assert.equal(E.rehacer(E.deshacer(h)).presente, ed.doc)
  ed = pega(ed, ed.v.texto); h = L.registrarLinea(h, ed.doc, 'l1', ed.base); assert.equal(h.pasado.length, 0); assert.equal(h.presente, base)
})
test('la marca «por revisar» se guarda, vuelve al reabrir y se quita al confirmar; el servidor no acepta otra cosa', () => {
  const d = leer('VERSO 1:\n<1>luna <4?>clara'), s = E.aSecciones(d)
  assert.deepEqual(s[0].lineas[0].segments.map(x => x.revisar), [undefined, true]); assert.ok(s[0].lineas.every(G.lineaValida)); assert.deepEqual(E.desdeSecciones(d.texto, s.map(x => x.lineas)), d)
  assert.equal(L.siguientePorRevisar(d, 0), 14); const c = L.confirmarAcorde(d, 14); assert.equal(L.porRevisar(c), 0); assert.deepEqual(c, leer('VERSO 1:\n<1>luna <4>clara'))
  assert.ok(!JSON.stringify(E.aSecciones(c)).includes('revisar'), 'sin marcas, lo que se guarda es idéntico a lo de siempre')
  for (const malo of [{ text: 'a', revisar: true }, { text: 'a', acorde: { g: 1, cal: '' }, revisar: false }, { text: 'a', acorde: { g: 1, cal: '' }, revisar: 'x' }]) assert.equal(G.lineaValida({ kind: 'lyric', segments: [malo] }), false)
})
test('en el modo Acordes: volver a poner el mismo acorde confirma uno por revisar; cambiarlo por otro sin avanzar no dice nada de su lugar', () => {
  const d = leer('VERSO 1:\n<4?>luna clara'), sel = M.elegirLugar(d, 9), igual = M.ponerYAvanzar(d, sel, { g: 4, cal: '' }); assert.equal(ver(igual.doc), 'VERSO 1:\n<4>luna clara')
  const otro = M.cambiarObjetivo(d, sel, { g: 4, cal: 'm' }); assert.equal(L.porRevisar(otro.doc), 1)
  const seguro = leer('VERSO 1:\n<4>luna clara'); assert.equal(M.ponerYAvanzar(seguro, M.elegirLugar(seguro, 9), { g: 4, cal: '' }).doc, seguro, 'uno seguro no gasta un Deshacer')
})
test('del cursor al modo Acordes: a mitad de una palabra o justo al final de ella, esa palabra; sobre un acorde, ese acorde', () => {
  const d = leer('VERSO 1:\nluna cla<4>ra'); assert.equal(M.elegirLugar(d, 11).at, 9); assert.equal(M.elegirLugar(d, 13).at, 9, 'al final de «luna»'); assert.equal(M.elegirLugar(d, 17).at, 17)
})
test('identidades: la línea que se escribe conserva su campo al dividir, agregar o quitar', () => {
  let n = 0; const crear = () => 'n' + ++n
  assert.deepEqual(L.identidades(['a', 'b', 'c'], ['1', '2', '3'], ['a', 'bx', 'c'], crear), ['1', '2', '3'])
  assert.deepEqual(L.identidades(['a', 'b', 'c'], ['1', '2', '3'], ['a', 'b', 'x', 'c'], crear, { linea: 2, id: 'p' }), ['1', '2', 'p', '3'])
  assert.deepEqual(L.identidades(['a', 'bb', 'c'], ['1', '2', '3'], ['a', 'b', 'b', 'c'], crear), ['1', '2', 'n1', '3']); assert.deepEqual(L.identidades(['a', 'b', 'c'], ['1', '2', '3'], ['a', 'c'], crear), ['1', '3'])
  assert.deepEqual(L.identidades(['a', 'a'], ['1', '2'], ['a', 'a', 'a'], crear, { linea: 1, id: 'p' }), ['1', 'p', '2'], 'entre líneas iguales, la reservada es la que se escribe')
})
// Miles de correcciones al azar con la respuesta correcta conocida: un acorde SIN marca tiene que estar en su lugar exacto; ninguno se pierde ni cambia de línea de otro.
test('al azar: ningún acorde perdido y ninguno mal sin aviso', () => {
  let semilla = 7; const azar = n => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor((semilla / 2147483648) * n) }
  const VOC = ['luna', 'clara', 'sobre', 'rio', 'paz', 'el', 'la', 'viento', 'canta', 'suave', 'mar', 'corazon', 'estrella', 'de', 'y', 'montaña', 'camino'], OTRAS = ['bosque', 'fuego', 'niebla', 'puerto', 'tren', 'un', 'gris', 'piedra']
  const cuenta = { lugar: 0, revisar: 0, mal: 0 }
  for (let v = 0; v < 6000; v++) {
    const ws = Array.from({ length: 2 + azar(6) }, () => VOC[azar(VOC.length)]), marcas = []      // [palabra, desplazamiento, grado]
    ws.forEach((w, i) => { if (azar(2)) marcas.push([i, azar(4) ? 0 : azar(w.length), marcas.length + 1]) })
    if (!marcas.length) continue
    const inicio = [], texto = ws.reduce((t, w, i) => { inicio[i] = t.length + (i ? 1 : 0); return t + (i ? ' ' : '') + w }, ''), d = { texto: 'VERSO 1:\nsol\n' + texto + '\nsal', anclas: [], interludios: [] }, B = 13
    d.anclas = marcas.map(([i, o, g]) => ({ at: B + inicio[i] + o, acorde: { g, cal: '' } }))
    const nuevo = ws.map((w, i) => ({ w, i, id: true })), veces = 1 + azar(2)      // cada pieza recuerda de qué palabra viene
    const exacta = azar(3) === 0; let paso = L.abrirLinea(d, 2)      // `exacta`: las correcciones una por una, sabiendo qué se seleccionó; si no, solo se conoce el resultado
    for (let k = 0; k < veces; k++) {
      const x = azar(nuevo.length), q = nuevo[x], antesDe = nuevo.map(y => y.w), ini0 = antesDe.slice(0, x).join(' ').length + (x ? 1 : 0)
      switch (azar(5)) {
        case 0: nuevo[x] = { ...q, w: OTRAS[azar(OTRAS.length)], id: false }; break
        case 1: if (nuevo.length > 1) nuevo.splice(x, 1); break
        case 2: nuevo.splice(x, 0, { w: OTRAS[azar(OTRAS.length)], i: -1 }); break
        case 3: nuevo.splice(x, 0, { w: VOC[azar(VOC.length)], i: -1 }); break
        default: nuevo[x] = { ...q, w: q.w[0].toUpperCase() + q.w.slice(1) + (azar(2) ? ',' : 's') }
      }
      if (exacta) { const t = nuevo.map(y => y.w).join(' '), ult = nuevo.length < antesDe.length && x === nuevo.length, s = ult ? ini0 - 1 : ini0, e = nuevo.length > antesDe.length ? s : nuevo.length < antesDe.length && !ult ? ini0 + q.w.length + 1 : ini0 + q.w.length; paso = L.escribir(paso, t, t.length - (antesDe.join(' ').length - e), { s, e }) }
    }
    const final = nuevo.map(x => x.w).join(' '), donde = []; nuevo.reduce((p, x, j) => { donde[j] = p; return p + x.w.length + 1 }, 0)
    const ed = L.abrirLinea(d, 2), r = exacta ? paso : azar(2) ? pega(ed, final) : L.escribir(ed, final, -1, null), a = r.doc.anclas
    assert.equal(a.length, marcas.length, 'ninguno se pierde'); assert.equal(new Set(a.map(z => z.at)).size, a.length)
    assert.ok(a.every(z => z.at >= B && z.at <= B + final.length + 8)); assert.ok(E.aSecciones(r.doc).every(s => s.lineas.every(G.lineaValida))); assert.deepEqual(E.desdeSecciones(r.doc.texto, E.aSecciones(r.doc).map(s => s.lineas)), r.doc)
    for (const [i, o, g] of marcas) {
      const z = a.find(y => y.acorde.g === g), j = nuevo.findIndex(x => x.i === i)
      if (z.rev) { cuenta.revisar++; continue }
      if (j >= 0 ? z.at - B === donde[j] + (nuevo[j].id ? o : 0) : false) { cuenta.lugar++; continue }
      const p = nuevo.findIndex((_, k) => donde[k] === z.at - B)
      // la misma palabra escrita otra vez justo donde se quitó, o una nueva en el hueco exacto de la que falta, cuenta como «en su lugar»
      const vecinas = p >= 0 && nuevo[p].i === -1 && (nuevo[p - 1]?.i ?? -1) < i && (nuevo[p + 1] === undefined || nuevo[p + 1].i > i || nuevo[p + 1].i === -1), igual = p >= 0 && L.norma(nuevo[p].w) === ws[i] && nuevo.filter(x => L.norma(x.w) === ws[i]).length === 1
      if (vecinas || igual) cuenta.lugar++; else { cuenta.mal++; if (cuenta.mal < 6) console.log('MAL', g, JSON.stringify(ver({ ...d, texto: d.texto })), '→', JSON.stringify(ver(r.doc))) }
    }
  }
  console.log('  al azar:', JSON.stringify(cuenta)); assert.equal(cuenta.mal, 0); assert.ok(cuenta.lugar > cuenta.revisar)
})
