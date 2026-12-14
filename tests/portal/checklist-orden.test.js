// Reordenar los ítems del checklist del líder (lógica pura + pantalla del modo Editar): mover, soltar tras arrastrar, orden completo con lo escondido, y que el modo Editar tiene asas, Subir/Bajar de 44 px y teclado.
// Correr: `node tests/portal/checklist-orden.test.js`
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
  await prueba('modo Editar (teléfono): botón «Editar»/«Listo» arriba (aria-pressed), filas con asa de 44 px (6 puntos) a la izquierda, flecha a la derecha y teclado ↑↓ (Subir/Bajar viven en la hoja del ítem); el orden se manda COMPLETO y no se toca la marca; sin acceso directo a la base', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), f = sinCom(leer('components/servicio-movil/FilaOrdenChecklist.tsx')), css = leer('components/servicio-movil/checklist-lider.module.css')
    assert.ok(/aria-pressed=\{modoEditar\}[\s\S]*?>\{modoEditar \? T\.salirModoEditar : T\.modoEditar\}/.test(c)); assert.ok(/modoEditar \? <FilaOrdenChecklist/.test(c) && /onSoltar=\{d => void reordenar\(p, g, moverA\(g\.items\.map\(x => x\.id\), i\.id, d\)\)\}/.test(c))
    assert.ok(/indiceDestino\(i\.centros, indice, e\.clientY - i\.y0\)/.test(f) || /indiceDestino\(i\.centros, indice,/.test(f)); assert.ok(/setPointerCapture/.test(f) && /ArrowUp/.test(f) && /ArrowDown/.test(f)); assert.ok(/<GripVertical/.test(f) && /<ChevronRight[^>]*className=\{ui\.flecha\}/.test(f) && !/btnOrden|ChevronUp|ChevronDown/.test(f), 'asa a la izquierda, flecha a la derecha, sin botones Subir/Bajar en la fila'); assert.ok(f.indexOf('<GripVertical') < f.indexOf('<ChevronRight'))
    assert.ok(/\.asa\{[^}]*width:max\(44px, 2\.75rem\); height:max\(44px, 2\.75rem\)/.test(css), '44 px'); assert.ok(/\.asa\{[^}]*touch-action:none/.test(css), 'el asa no desplaza la página al arrastrar')
    assert.ok(!/supabase|fetch\(/i.test(f), 'la fila no escribe nada'); const t = require(resolver(path.join(RAIZ, 'lib/textos/checklist'))).TEXTOS_CHECKLIST; assert.deepEqual([t.modoEditar, t.salirModoEditar], ['Editar', 'Listo']) })
  terminar()
})
