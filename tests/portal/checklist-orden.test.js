// Reordenar los ítems del checklist del líder: lógica pura (mover, soltar tras arrastrar, orden completo con lo escondido) y que el modo «Editar» y Subir/Bajar ya no existen. Correr: `node tests/portal/checklist-orden.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const O = require(resolver(path.join(RAIZ, 'lib/checklist/orden')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), sinCom = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')

correr(async () => {
  await prueba('moverA: mueve un ítem a la posición pedida sin perder ni repetir ninguno; destino igual, fuera de rango o id desconocido dejan todo igual', async () => {
    assert.deepEqual(O.moverA(['a', 'b', 'c', 'd'], 'a', 2), ['b', 'c', 'a', 'd']); assert.deepEqual(O.moverA(['a', 'b', 'c', 'd'], 'd', 0), ['d', 'a', 'b', 'c']); assert.deepEqual(O.moverA(['a', 'b', 'c'], 'b', 2), ['a', 'c', 'b'])
    for (const [id, d] of [['b', 1], ['b', -1], ['b', 9], ['z', 0]]) assert.deepEqual(O.moverA(['a', 'b', 'c'], id, d), ['a', 'b', 'c'])
    const l = ['a', 'b', 'c', 'd', 'e']; for (const id of l) for (let d = 0; d < l.length; d++) { const r = O.moverA(l, id, d); assert.deepEqual([...r].sort(), l); assert.equal(r.indexOf(id), d) } })
  await prueba('indiceDestino: arrastrar una fila por encima de la mitad de la vecina la pasa; menos que eso no; arrastrar hasta el extremo la lleva al primero o al último', async () => {
    const c = [30, 90, 150, 210]          // filas de 60 px
    assert.equal(O.indiceDestino(c, 1, 0), 1); assert.equal(O.indiceDestino(c, 1, 29), 1, 'aún no pasa el centro de la vecina'); assert.equal(O.indiceDestino(c, 1, 61), 2); assert.equal(O.indiceDestino(c, 1, -61), 0)
    assert.equal(O.indiceDestino(c, 0, 1000), 3); assert.equal(O.indiceDestino(c, 3, -1000), 0); assert.equal(O.indiceDestino(c, 9, 5), 9, 'índice inválido: no cambia')
    for (let i = 0; i < c.length; i++) for (let j = 0; j < c.length; j++) assert.equal(O.indiceDestino(c, i, c[j] - c[i] + (j > i ? 1 : 0)), j, `de ${i} a ${j}`) })
  await prueba('aplicarOrdenVisible: lo que se ve va en el orden nuevo y lo escondido (esperando «Deshacer») conserva su lugar; nunca pierde ni repite ids', async () => {
    assert.deepEqual(O.aplicarOrdenVisible(['a', 'x', 'b', 'c'], ['c', 'b', 'a']), ['c', 'x', 'b', 'a']); assert.deepEqual(O.aplicarOrdenVisible(['a', 'b'], ['b', 'a']), ['b', 'a']); assert.deepEqual(O.aplicarOrdenVisible(['x', 'a'], ['a']), ['x', 'a'])
    let n = 0; for (let t = 0; t < 400; t++) { const completo = Array.from({ length: 1 + (t % 7) }, (_, i) => `i${i}`), ocultos = new Set(completo.filter((_, i) => (t >> i) % 3 === 0 && i % 2 === 0)), vis = completo.filter(x => !ocultos.has(x)), nuevo = [...vis].reverse()
      const r = O.aplicarOrdenVisible(completo, nuevo); assert.deepEqual([...r].sort(), [...completo].sort()); assert.deepEqual(r.filter(x => !ocultos.has(x)), nuevo); for (const o of ocultos) assert.equal(r.indexOf(o), completo.indexOf(o)); n++ }
    assert.equal(n, 400) })
  await prueba('el modo «Editar» y los botones Subir/Bajar ya no existen: se reordena arrastrando (mantener apretado) o con el teclado; la fila con asa y el helper de «mover un lugar» se fueron', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), css = leer('components/servicio-movil/checklist-lider.module.css'), t = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))).TEXTOS_CHECKLIST
    assert.ok(!fs.existsSync(path.join(RAIZ, 'components/servicio-movil/FilaOrdenChecklist.tsx')), 'la fila con asa se retiró')
    assert.ok(!/modoEditar|setModoEditar|FilaOrdenChecklist|ui\.btnBloque|ui\.asa/.test(c), 'sin modo Editar en la pantalla'); assert.ok(!/\.asa\{|\.btnBloque\{|\.filaEditar\{/.test(css), 'sin su CSS')
    assert.deepEqual([t.modoEditar, t.salirModoEditar, t.arrastrar], [undefined, undefined, undefined], 'sin sus textos'); assert.ok(!/\bconst mover = async/.test(c), 'sin el «mover un lugar» de los botones')
    assert.ok(/reordenar\(p, origen, moverA\(visibles, id,/.test(c) && /aplicarOrdenVisible\(completo, visiblesNuevo\)/.test(c) && /accion: 'ordenar-items'/.test(c), 'el orden se manda COMPLETO (con lo escondido en su lugar)') })
  terminar()
})
