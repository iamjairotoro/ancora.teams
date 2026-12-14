// Arrastrar ítems y bloques del checklist del líder: adónde cae, un paso con el teclado y la pulsación larga (lógica pura). Correr: `node tests/portal/checklist-arrastre.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path')
const A = require(resolver(path.join(RAIZ, 'lib/checklist/arrastre'))), P = require(resolver(path.join(RAIZ, 'lib/checklist/pulsacionLarga')))

correr(async () => {
  await prueba('indiceHermano: el hueco solo pasa a un vecino al cruzar su CENTRO (sin parpadeo entre dos lugares) y puede cruzar varios de una vez', async () => {
    const c = [30, 90, 150]
    assert.equal(A.indiceHermano(89, 1, c), 1); assert.equal(A.indiceHermano(91, 1, c), 2, 'cruzó el centro del 2.º'); assert.equal(A.indiceHermano(29, 1, c), 0)
    assert.equal(A.indiceHermano(1000, 0, c), 3); assert.equal(A.indiceHermano(-1000, 3, c), 0); assert.equal(A.indiceHermano(60, 9, c), 1, 'índice fuera de rango se corrige'); assert.equal(A.indiceHermano(5, 0, []), 0)
    // estable: aplicar dos veces con el mismo puntero no cambia nada
    for (const y of [10, 30, 60, 90, 120, 150, 200]) for (let k = 0; k <= 3; k++) { const a = A.indiceHermano(y, k, c); assert.equal(A.indiceHermano(y, a, c), a, `y=${y} k=${k}`) } })
  await prueba('destinoItem: dentro del mismo bloque reordena; al entrar a OTRO bloque de la posición cae donde está el puntero; fuera de todo bloque no cambia; un bloque vacío recibe el ítem', async () => {
    const bl = [{ grupoId: 'g1', top: 0, bottom: 200, centros: [30, 90, 150] }, { grupoId: 'g2', top: 230, bottom: 400, centros: [260, 320] }, { grupoId: null, top: 430, bottom: 500, centros: [] }]
    assert.deepEqual(A.destinoItem(100, { grupoId: 'g1', indice: 0 }, bl), { grupoId: 'g1', indice: 2 })
    assert.deepEqual(A.destinoItem(300, { grupoId: 'g1', indice: 0 }, bl), { grupoId: 'g2', indice: 1 }, 'entra a g2 después de su primer ítem')
    assert.deepEqual(A.destinoItem(235, { grupoId: 'g1', indice: 2 }, bl), { grupoId: 'g2', indice: 0 })
    assert.deepEqual(A.destinoItem(215, { grupoId: 'g1', indice: 1 }, bl), { grupoId: 'g1', indice: 1 }, 'entre bloques: se queda')
    assert.deepEqual(A.destinoItem(450, { grupoId: 'g1', indice: 1 }, bl), { grupoId: null, indice: 0 }, 'bloque suelto vacío')
    assert.deepEqual(A.destinoItem(900, { grupoId: 'g2', indice: 1 }, bl), { grupoId: 'g2', indice: 1 }, 'fuera de todo: igual') })
  await prueba('colocar: saca el ítem de donde estaba y lo pone en el destino; nunca pierde ni repite ids; un destino que no existe o un id desconocido dejan todo igual', async () => {
    const g = [{ grupoId: 'a', ids: ['1', '2', '3'] }, { grupoId: 'b', ids: ['4', '5'] }, { grupoId: null, ids: [] }]
    assert.deepEqual(A.colocar(g, '2', { grupoId: 'a', indice: 2 }).map(x => x.ids), [['1', '3', '2'], ['4', '5'], []])
    assert.deepEqual(A.colocar(g, '2', { grupoId: 'b', indice: 1 }).map(x => x.ids), [['1', '3'], ['4', '2', '5'], []]); assert.deepEqual(A.colocar(g, '5', { grupoId: null, indice: 0 }).map(x => x.ids), [['1', '2', '3'], ['4'], ['5']])
    assert.deepEqual(A.colocar(g, '2', { grupoId: 'zz', indice: 0 }), g); assert.deepEqual(A.colocar(g, 'x', { grupoId: 'a', indice: 0 }), g); assert.deepEqual(A.colocar(g, '1', { grupoId: 'a', indice: 99 }).map(x => x.ids)[0], ['2', '3', '1'], 'índice grande: al final')
    for (const id of ['1', '2', '3', '4', '5']) for (const d of [{ grupoId: 'a', indice: 0 }, { grupoId: 'b', indice: 1 }, { grupoId: null, indice: 0 }]) { const r = A.colocar(g, id, d); assert.deepEqual(r.flatMap(x => x.ids).sort(), ['1', '2', '3', '4', '5']); assert.deepEqual(A.lugarDe(r, id), { grupoId: d.grupoId, indice: Math.min(d.indice, r.find(x => x.grupoId === d.grupoId).ids.length - 1) }) }
    assert.equal(A.lugarDe(g, 'x'), null); assert.deepEqual(A.lugarDe(g, '4'), { grupoId: 'b', indice: 0 }) })
  await prueba('pasoTeclado: ↑/↓ mueve un lugar dentro del bloque y, en el borde, pasa al bloque vecino (al final del de arriba, al principio del de abajo); en el primer y último lugar de todos devuelve null', async () => {
    const g = [{ grupoId: 'a', ids: ['1', '2'] }, { grupoId: 'b', ids: ['3', '4'] }]
    assert.deepEqual(A.pasoTeclado(g, '2', { grupoId: 'a', indice: 1 }, -1), { grupoId: 'a', indice: 0 }); assert.deepEqual(A.pasoTeclado(g, '1', { grupoId: 'a', indice: 0 }, 1), { grupoId: 'a', indice: 1 })
    assert.deepEqual(A.pasoTeclado(g, '2', { grupoId: 'a', indice: 1 }, 1), { grupoId: 'b', indice: 0 }, 'baja al bloque siguiente'); assert.deepEqual(A.pasoTeclado(g, '3', { grupoId: 'b', indice: 0 }, -1), { grupoId: 'a', indice: 2 }, 'sube al final del anterior')
    assert.equal(A.pasoTeclado(g, '1', { grupoId: 'a', indice: 0 }, -1), null); assert.equal(A.pasoTeclado(g, '4', { grupoId: 'b', indice: 1 }, 1), null); assert.equal(A.pasoTeclado(g, '1', { grupoId: 'zz', indice: 0 }, 1), null)
    // recorrerlo todo con ↓ pasa por TODOS los lugares sin saltarse ninguno y termina
    let d = { grupoId: 'a', indice: 0 }, vistos = ['a0']; for (let n = 0; n < 20; n++) { const s = A.pasoTeclado(g, '1', d, 1); if (!s) break; d = s; vistos.push(s.grupoId + s.indice) } assert.deepEqual(vistos, ['a0', 'a1', 'b0', 'b1', 'b2']) })
  await prueba('pulsación larga: se activa a los 300 ms quieta; se cancela si el dedo se va más de 8 px antes (es scroll); soltar antes es un toque; solo avisa una vez', async () => {
    const reloj = { t: 0, tareas: [], poner(f, ms) { const h = { f, en: this.t + ms, vivo: true }; this.tareas.push(h); return h }, quitar(h) { h.vivo = false }, avanza(ms) { this.t += ms; for (const h of this.tareas) if (h.vivo && h.en <= this.t) { h.vivo = false; h.f() } } }
    const lista = []; const p = P.crearPulsacionLarga((x, y) => lista.push([x, y]), { temporizador: reloj })
    p.abajo(10, 20); reloj.avanza(299); assert.equal(lista.length, 0); reloj.avanza(2); assert.deepEqual(lista, [[10, 20]]); assert.equal(p.activa(), true); assert.equal(p.mueve(500, 500), false, 'ya activa: mover no la cancela'); assert.equal(p.suelta(), true); assert.equal(p.activa(), false)
    p.abajo(0, 0); assert.equal(p.mueve(3, 4), false, '5 px: dentro de la tolerancia'); assert.equal(p.mueve(20, 0), true, 'se fue: scroll'); reloj.avanza(1000); assert.equal(lista.length, 1, 'no se activó'); assert.equal(p.suelta(), false)
    p.abajo(0, 0); reloj.avanza(100); assert.equal(p.suelta(), false, 'toque corto'); reloj.avanza(1000); assert.equal(lista.length, 1)
    p.abajo(0, 0); p.cancela(); reloj.avanza(1000); assert.equal(lista.length, 1); p.abajo(5, 5); reloj.avanza(300); assert.equal(lista.length, 2); p.suelta() })
  terminar()
})
