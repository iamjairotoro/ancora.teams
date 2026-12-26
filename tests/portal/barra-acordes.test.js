// Canciones en el teléfono, etapa 3: la barra de acordes. Las reglas (lib/editorAcordesMovil.ts) con letra INVENTADA y lo que dibuja la pantalla. El comportamiento táctil se prueba en un navegador real: tests/e2e-menus/barra-acordes.js
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', b]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), M = require(path.join(RAIZ, 'lib/editorAcordesMovil.ts')), { mostrarAcorde, paleta } = require(path.join(RAIZ, 'lib/acordes.ts'))
const Barra = require(path.join(RAIZ, 'components/canciones/BarraAcordes.tsx')).default, Letras = require(path.join(RAIZ, 'components/canciones/LetrasGrandes.tsx')).default
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')

const TEXTO = 'VERSO 1:\nY a la luz de abril\nAsí canté, corazón: ¡mañana!\n\nCORO:\nUna línea larguísima que sigue y sigue por el camino del río\n(instrumental)\nFin'
const doc = (...a) => ({ texto: TEXTO, anclas: a.map(([at, acorde]) => ({ at, acorde })), interludios: [] })
const en = (t, desde = 0) => { const i = TEXTO.indexOf(t, desde); assert.ok(i >= 0, t); return i }
const F = { g: 1, cal: '' }, G = { g: 2, cal: 'm' }, C = { g: 5, cal: '' }
const sel = (at, obj = null) => ({ tipo: 'letra', at, obj })
const puestos = d => d.anclas.map(a => [a.at, a.acorde.g + a.acorde.cal])
const Y = en('Y a la'), A = Y + 2, LA = Y + 4, ABRIL = en('abril'), ASI = en('Así'), CORAZON = en('corazón'), MANANA = en('¡mañana!'), FIN = en('Fin'), UNA = en('Una')

correr(async () => {
  await prueba('poner y avanzar: el acorde queda en la palabra, pasa a la siguiente (también las de una letra), salta de línea y de parte, y en la última palabra se queda ahí', () => {
    let p = M.ponerYAvanzar(doc(), sel(Y), F); assert.deepEqual(puestos(p.doc), [[Y, '1']]); assert.deepEqual(p.sel, sel(A, Y))
    p = M.ponerYAvanzar(p.doc, p.sel, G); assert.deepEqual(p.sel, sel(LA, A))
    assert.deepEqual(M.ponerYAvanzar(doc(), sel(ABRIL), F).sel, sel(ASI, ABRIL), 'fin de línea → la línea siguiente'); assert.deepEqual(M.ponerYAvanzar(doc(), sel(MANANA), F).sel, sel(UNA, MANANA), 'fin de parte → la parte siguiente (sin pasar por su nombre)')
    assert.deepEqual(M.ponerYAvanzar(doc(), sel(en('río')), F).sel, sel(FIN, en('río')), '«(instrumental)» se salta'); assert.deepEqual(M.ponerYAvanzar(doc(), sel(FIN), F).sel, sel(FIN, FIN), 'la última palabra de la canción')
    const mismo = doc([Y, F]); p = M.ponerYAvanzar(mismo, sel(Y), F); assert.equal(p.doc, mismo, 'poner el mismo acorde no cambia el documento: no gasta un Deshacer'); assert.equal(p.sel.at, A) })
  await prueba('al avanzar a una palabra que ya tiene acorde a mitad, el lugar es ese acorde: el próximo lo cambia y no se duplica', () => {
    const d = doc([A, F], [LA + 1, G]), p = M.ponerYAvanzar(d, sel(A), C); assert.equal(p.sel.at, LA + 1); const q = M.ponerYAvanzar(p.doc, p.sel, F); assert.deepEqual(puestos(q.doc), [[A, '5'], [LA + 1, '1']]); assert.equal(M.saltar(d, sel(A)).at, LA + 1) })
  await prueba('saltar no pone nada, suelta el acorde que se cambiaba y en la última palabra no hay a dónde', () => {
    assert.deepEqual(M.saltar(doc([Y, F]), sel(A, Y)), sel(LA)); assert.equal(M.saltar(doc(), sel(FIN)), null); assert.deepEqual(M.saltar(doc([A, F]), sel(Y)), sel(A, A), 'si la siguiente tiene acorde, es el que se cambia') })
  await prueba('las variantes van al último acorde puesto, no a la palabra que sigue; el lugar no se mueve; sin acorde no hay variante', () => {
    const p = M.ponerYAvanzar(doc(), sel(Y), F), v = M.cambiarObjetivo(p.doc, p.sel, E.conModificador(F, '7')); assert.deepEqual(puestos(v.doc), [[Y, '17']]); assert.deepEqual(v.sel, p.sel)
    assert.equal(M.cambiarObjetivo(doc(), sel(Y), F), null) })
  await prueba('tocar: elige la palabra o su acorde; otra vez abre las letras; con dos acordes en la palabra, cada pedazo es el suyo', () => {
    assert.deepEqual(M.tocarPalabra(doc(), null, CORAZON), { sel: sel(CORAZON), otraVez: false }); assert.equal(M.tocarPalabra(doc(), sel(CORAZON), CORAZON).otraVez, true); assert.equal(M.tocarPalabra(doc(), sel(ASI), CORAZON).otraVez, false)
    const dos = doc([CORAZON, F], [CORAZON + 4, G]); assert.deepEqual(M.tocarPalabra(dos, null, CORAZON + 4), { sel: sel(CORAZON + 4, CORAZON + 4), otraVez: false }); assert.deepEqual(M.tocarPalabra(dos, sel(CORAZON + 4, CORAZON + 4), CORAZON), { sel: sel(CORAZON, CORAZON), otraVez: false }); assert.equal(M.tocarPalabra(dos, sel(CORAZON, CORAZON), CORAZON).otraVez, true)
    assert.deepEqual(M.tocarPalabra(doc([CORAZON + 4, G]), null, CORAZON).sel, sel(CORAZON + 4, CORAZON + 4), 'el pedazo sin acorde lleva al acorde de la palabra')
    assert.equal(M.tocarPalabra(doc(), null, en('CORO')), null, 'el nombre de una parte no se toca') })
  await prueba('letras grandes: una casilla por letra, tildes incluidas (también las escritas aparte); llevar el acorde a otra; no se pisa con otro', () => {
    const p = M.palabraDe(doc(), CORAZON + 3); assert.deepEqual([p.desde, p.texto, M.limpia(p.texto)], [CORAZON, 'corazón:', 'corazón']); assert.equal(M.limpia('¡mañana!'), 'mañana'); assert.equal(M.limpia('—'), '—'); assert.equal(M.letrasDe(doc(), p).map(l => l.ch).join('|'), 'c|o|r|a|z|ó|n:'); assert.deepEqual(M.letrasDe(doc(), M.palabraDe(doc(), MANANA)).map(l => l.ch), ['¡m', 'a', 'ñ', 'a', 'n', 'a!'], 'los signos van con su letra'); assert.equal(M.letrasDe(doc([CORAZON + 7, F]), p).length, 8, 'salvo que tengan un acorde')
    const suelta = { texto: 'cancio\u0301n', anclas: [], interludios: [] }, l = M.letrasDe(suelta, M.palabraDe(suelta, 0)); assert.deepEqual(l.map(x => x.at), [0, 1, 2, 3, 4, 5, 7]); assert.equal(l[5].ch, 'o\u0301')
    const d = doc([CORAZON, F]), r = M.llevarA(d, sel(CORAZON, CORAZON), CORAZON + 5); assert.deepEqual(puestos(r.doc), [[CORAZON + 5, '1']]); assert.deepEqual(r.sel, sel(CORAZON + 5, CORAZON + 5)); assert.deepEqual(M.llevarA(d, sel(MANANA, CORAZON), CORAZON + 5).sel, sel(MANANA, CORAZON + 5), 'si ya se había avanzado, sigue en la palabra siguiente')
    const dos = doc([CORAZON, F], [CORAZON + 4, G]); assert.equal(M.llevarA(dos, sel(CORAZON, CORAZON), CORAZON + 4), null); assert.equal(M.llevarA(d, sel(CORAZON, CORAZON), UNA), null, 'no sale de su línea') })
  await prueba('dos acordes en una palabra: se elige otra letra y se pone; se guardan los dos en su sitio', () => {
    const d = doc([CORAZON, F]), p = M.ponerYAvanzar(d, sel(CORAZON + 4), G); assert.deepEqual(puestos(p.doc), [[CORAZON, '1'], [CORAZON + 4, '2m']]); assert.equal(p.sel.at, MANANA)
    const s = E.aSecciones(p.doc)[0].lineas[1].segments; assert.deepEqual(s.map(x => [x.text, x.acorde?.g]), [['Así canté, ', undefined], ['cora', 1], ['zón: ¡mañana!', 2]]) })
  await prueba('mover ‹ ›: a la palabra de al lado, sin salir de la línea ni pisar a otro acorde; después de la última palabra queda al final de la línea', () => {
    const d = doc([A, F]); assert.deepEqual(puestos(M.moverObjetivo(d, sel(A, A), 1).doc), [[LA, '1']]); assert.deepEqual(puestos(M.moverObjetivo(d, sel(A, A), -1).doc), [[Y, '1']]); assert.deepEqual(M.moverObjetivo(d, sel(LA, A), 1).sel, sel(en('luz'), LA), 'el próximo lugar sigue detrás del acorde movido')
    assert.equal(M.moverObjetivo(doc([A, F], [LA, G]), sel(A, A), 1), null); const fin = ABRIL + 5, r = M.moverObjetivo(doc([ABRIL, F]), sel(ABRIL, ABRIL), 1); assert.deepEqual(puestos(r.doc), [[fin, '1']]); assert.equal(M.moverObjetivo(r.doc, r.sel, 1), null); assert.equal(M.moverObjetivo(doc(), sel(A), 1), null, 'sin acorde no hay nada que mover')
    assert.deepEqual(puestos(M.moverObjetivo(doc([CORAZON + 4, F]), sel(CORAZON + 4, CORAZON + 4), -1).doc), [[CORAZON, '1']], 'desde una sílaba, primero al inicio de su palabra') })
  await prueba('acorde ANTES de la línea: empieza con dos espacios que se van al quitarlo o moverlo; los demás acordes siguen en su letra; ida y vuelta exacta', () => {
    const d = doc([ASI, G], [CORAZON, C]), s0 = M.elegirAntes(d, ASI); assert.deepEqual(s0, { tipo: 'letra', at: ASI, antes: true, obj: null }); const p = M.ponerYAvanzar(d, s0, F)
    assert.equal(p.doc.texto, TEXTO.slice(0, ASI) + '  ' + TEXTO.slice(ASI)); assert.deepEqual(puestos(p.doc), [[ASI, '1'], [ASI + 2, '2m'], [CORAZON + 2, '5']]); assert.deepEqual(p.sel, sel(ASI + 2, ASI), 'pasa a la primera palabra')
    const v = E.desdeSecciones(p.doc.texto, E.aSecciones(p.doc).map(x => x.lineas)); assert.deepEqual(v, p.doc, 'se guarda y se vuelve a abrir igual')
    const q = M.quitarObjetivo(p.doc, p.sel); assert.deepEqual(q.doc, d, 'quitarlo deja el texto y los acordes como estaban'); assert.deepEqual(q.sel, s0)
    const m = M.moverObjetivo(doc([ASI, F]), sel(ASI, ASI), -1); assert.deepEqual(puestos(m.doc), [[ASI, '1']]); assert.ok(m.doc.texto.includes('\n  Así')); assert.equal(M.moverObjetivo(m.doc, m.sel, -1), null); const vuelve = M.moverObjetivo(m.doc, m.sel, 1); assert.deepEqual(vuelve.doc, doc([ASI, F])); assert.deepEqual(vuelve.sel, sel(ASI, ASI))
    assert.deepEqual(M.saltar(d, s0).at, ASI, 'saltar desde «antes» va a la primera palabra')
    const fin = ABRIL + 5, desdeFin = M.llevarAntes(doc([fin, F]), sel(fin, fin)); assert.deepEqual(puestos(desdeFin.doc), [[Y, '1']], 'desde el final de la línea también') })
  await prueba('acorde DESPUÉS de la línea: queda al final, se guarda y pasa a la línea siguiente', () => {
    const s0 = M.elegirDespues(doc(), Y), p = M.ponerYAvanzar(doc([ABRIL, G]), s0, F); assert.deepEqual(puestos(p.doc), [[ABRIL, '2m'], [ABRIL + 5, '1']]); assert.equal(p.sel.at, ASI); assert.deepEqual(E.desdeSecciones(TEXTO, E.aSecciones(p.doc).map(x => x.lineas)), p.doc)
    const q = M.quitarObjetivo(p.doc, p.sel); assert.deepEqual(puestos(q.doc), [[ABRIL, '2m']]); assert.deepEqual(q.sel, sel(ABRIL + 5)) })
  await prueba('cada lugar tiene su nombre, también un acorde que quedó guardado sobre un espacio', () => { const d = at => M.dondeEsta(doc(), at); assert.deepEqual(d(CORAZON + 3), { en: 'palabra', palabra: 'corazón' }); assert.deepEqual(d(CORAZON - 1), { en: 'antesDe', palabra: 'corazón' }); assert.deepEqual(d(ABRIL + 5), { en: 'despues' }); const s = { ...doc(), texto: '  hola\nfin' }; assert.deepEqual(M.dondeEsta(s, 0), { en: 'antes' })
    assert.deepEqual(M.tocarPalabra(doc([CORAZON - 1, F]), null, CORAZON - 1).sel, sel(CORAZON - 1, CORAZON - 1)); assert.deepEqual(puestos(M.moverObjetivo(doc([CORAZON - 1, F]), sel(CORAZON - 1, CORAZON - 1), 1).doc), [[CORAZON, '1']]) })
  await prueba('Antes y Después solo en las orillas de la línea', () => { const o = at => { const x = M.orillas(doc(), M.palabraDe(doc(), at)); return [x.antes, x.despues] }; assert.deepEqual(o(ASI), [true, false]); assert.deepEqual(o(CORAZON), [false, false]); assert.deepEqual(o(MANANA), [false, true]); assert.deepEqual(o(FIN), [true, true]) })
  await prueba('Deshacer revierte el paso completo, con el avance; Rehacer vuelve a avanzar; un cambio ajeno suelta lo que ya no existe', () => {
    const r = new WeakMap(), d0 = doc(), p = M.ponerYAvanzar(d0, sel(Y), F); r.set(p.doc, { antes: d0, selAntes: sel(Y), selDespues: p.sel })
    assert.deepEqual(M.selTrasCambio(r, d0, p.doc, sel(Y)), p.sel); const tocada = sel(FIN); assert.deepEqual(M.selTrasCambio(r, p.doc, d0, tocada), sel(Y), 'aunque después se haya tocado otra palabra'); assert.deepEqual(M.selTrasCambio(r, d0, p.doc, sel(Y)), p.sel)
    assert.deepEqual(M.selTrasCambio(r, p.doc, doc([A, G]), p.sel), sel(A), 'el acorde que se cambiaba ya no está'); assert.equal(M.selValida(E.docVacio('Hola'), sel(FIN)), null)
    assert.equal(M.selValida(doc(), { tipo: 'compas', fin: ABRIL + 5, linea: 1, idx: null, obj: null }), null); assert.deepEqual(M.selValida(doc(), { tipo: 'compas', fin: ABRIL + 5, linea: 0, idx: 2, obj: 2 }), { tipo: 'compas', fin: ABRIL + 5, linea: 0, idx: null, obj: null }) })

  const pinta = x => renderToStaticMarkup(React.createElement(Barra, { tono: 'G', notacion: 'american', rotulo: 'R', activa: true, puesto: null, objetivo: null, onElegir() {}, onVariante() {}, ...x }))
  const teclas = h => [...h.matchAll(/class="tecla[^"]*"[^>]*><span>([^<]+)<\/span>/g)].map(m => m[1])
  await prueba('las teclas en tonos con sostenidos y con bemoles; grados solo con 123', () => {
    assert.deepEqual(teclas(pinta({ tono: 'E' })), ['E', 'F♯m', 'G♯m', 'A', 'B', 'C♯m', 'D♯°', 'Otro']); assert.deepEqual(teclas(pinta({ tono: 'Eb' })), ['E♭', 'Fm', 'Gm', 'A♭', 'B♭', 'Cm', 'D°', 'Otro']); assert.deepEqual(teclas(pinta({ tono: 'E', notacion: 'number' })), ['1', '2m', '3m', '4', '5', '6m', '7(°)', 'Otro'])
    assert.ok(!/<small>|\[|\]/.test(pinta({ tono: 'Eb' })), 'sin grados ni corchetes') })
  await prueba('sin lugar elegido no se puede poner nada; sin acorde no hay variantes, mover ni quitar; cada botón dice qué hace', () => {
    const h = pinta({ activa: false }); assert.equal((h.match(/<button/g) || []).length, (h.match(/disabled=""/g) || []).length); assert.ok(h.includes('role="status"'))
    const c = pinta({ objetivo: { g: 6, cal: 'm' }, puedeMover: { antes: true, despues: false }, onQuitar() {}, nombreQuitar: 'Quitar E menor', onSaltar() {} })
    for (const t of ['Mover el acorde a la palabra anterior', 'Mover el acorde a la palabra siguiente', 'Quitar E menor', 'Saltar a la palabra siguiente', 'Cambiar el bajo', 'Otro acorde, fuera del tono', 'Menor']) assert.ok(c.includes(`aria-label="${t}"`), t); assert.ok(/disabled=""[^>]*>›|>›/.test(c)); assert.match(c, /aria-label="Mover el acorde a la palabra siguiente" disabled=""/)
    assert.deepEqual(['C♯m7', 'B♭', 'G♯dim', 'F/A', 'Cmaj7', '6m', 'Dsus4', 'Eadd9', 'Abm'].map(M.nombreHablado), ['C sostenido menor 7', 'B bemol', 'G sostenido disminuido', 'F con bajo en A', 'C mayor 7', '6 menor', 'D suspendido 4', 'E con 9', 'A bemol menor']) })
  await prueba('letras grandes: letra, posición y acorde con nombre; «Agregar otro acorde» solo si ya hay uno', () => {
    const d = doc([CORAZON, F]), base = { palabra: 'corazón', letras: M.letrasDe(d, M.palabraDe(d, CORAZON)), elegida: CORAZON, ver: a => mostrarAcorde(a, 'F', 'american'), onLlevar() {}, onElegir() {}, onCerrar() {} }
    const h = renderToStaticMarkup(React.createElement(Letras, { ...base, objetivo: F })); assert.ok(h.includes('aria-label="Letra c, 1 de 7, acorde F"') && h.includes('aria-label="Letra ó, 6 de 7"') && h.includes('Toca la letra donde va F') && h.includes('Agregar otro acorde') && !h.includes('>Antes<'))
    const s = renderToStaticMarkup(React.createElement(Letras, { ...base, objetivo: null, antes: { ocupado: false, onLlevar() {}, onElegir() {} } })); assert.ok(s.includes('Toca la letra donde va el acorde') && !s.includes('Agregar otro acorde') && s.includes('aria-label="Acorde antes de la línea"')) })
  await prueba('fuente: la barra mide unos 130 px, lo que se toca 44 o más, y el desplazamiento respeta «reducir movimiento»; Deshacer lleva el lugar; escritorio no la usa', () => {
    const css = leer('components/canciones/barra-acordes.module.css'), m = leer('components/canciones/ModoAcordes.tsx')
    assert.ok(/\.barra\{[^}]*position:fixed[^}]*bottom:0[^}]*padding:8px 4px calc\(env\(safe-area-inset-bottom, 0px\) \+ 6px\)/.test(css) && /\.rotulo\{ height:18px; margin:0 8px 4px/.test(css) && /\.escala\{[^}]*height:48px/.test(css) && /\.abajo\{[^}]*height:44px; margin-top:4px/.test(css), '8+18+4+48+4+44+6 = 132')
    assert.ok(/\.barra button\{ min-width:44px; min-height:44px/.test(css) && /\.escala\{[^}]*minmax\(44px, 1fr\)/.test(css)); assert.ok(/\.variantes\{[^}]*overflow-x:auto/.test(css))
    assert.ok(/behavior: suave && !reducido \? 'smooth' : 'auto'/.test(m) && /prefers-reduced-motion: reduce/.test(m)); assert.ok(/rastro\.current\.set\(p\.doc, \{ antes: doc, selAntes: sel, selDespues: p\.sel \}\)/.test(m) && /selTrasCambio\(rastro\.current, antes, doc, s\)/.test(m))
    for (const f of fs.readdirSync(path.join(RAIZ, 'components/canciones')).filter(f => /Escritorio/.test(f))) assert.ok(!/BarraAcordes|editorAcordesMovil/.test(leer('components/canciones/' + f)), f) })
  terminar()
})
