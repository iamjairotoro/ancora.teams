// La estructura como lista de claves (lib/estructuraCancion.ts): la que usan la importación y el servidor. El orden dentro del editor está en orden-partes.test.js. DATOS INVENTADOS; sin red.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path')
const X = require(path.join(RAIZ, 'lib/estructuraCancion.ts'))

const NOMBRES = ['VERSO 1', 'VERSO 2', 'CORO', 'PUENTE', 'VERSO 3']          // partes del texto, en orden
const K = X.clavesDeLasPartes(NOMBRES)                                        // 'VERSO 1#0', 'VERSO 2#0', 'CORO#0', 'PUENTE#0', 'VERSO 3#0'
const [V1, V2, C, Bd, V3] = K
const NO_SEGUIDAS = [V1, V2, C, V1, V2, C, Bd, V3, C]

correr(async () => {
  await prueba('estructura por defecto: cada parte una vez y en el orden del texto; solo esa es «por defecto»', () => {
    assert.deepEqual(X.estructuraPorDefecto(NOMBRES), K); assert.ok(X.esPorDefecto(K, NOMBRES))
    for (const otra of [[V1, V2, C, Bd], [V1, V2, C, Bd, V3, V3], [V2, V1, C, Bd, V3], NO_SEGUIDAS]) assert.ok(!X.esPorDefecto(otra, NOMBRES))
    assert.deepEqual(X.estructuraPorDefecto([]), []); assert.ok(X.esPorDefecto([], [])) })

  await prueba('las claves distinguen las partes con el mismo nombre (CORO#0, CORO#1), como las repeticiones del paso D', () => {
    assert.deepEqual(X.clavesDeLasPartes(['CORO', 'VERSO 1', 'CORO']), ['CORO#0', 'VERSO 1#0', 'CORO#1']) })

  await prueba('seguidas y no seguidas: V1, V2, C, V1, V2, C, Bd, V3, C → 9 entradas con repeat 1 (la misma parte no seguida son entradas SEPARADAS)', () => {
    const e = X.aEntradas(NO_SEGUIDAS, NOMBRES)
    assert.deepEqual(e, [0, 1, 2, 0, 1, 2, 3, 4, 2].map(indice => ({ indice, repeat: 1 })))
    assert.deepEqual(X.aEntradas([V1, 'FANTASMA#0', V2], NOMBRES), [{ indice: 0, repeat: 1 }, { indice: 1, repeat: 1 }], 'una referencia a una parte inexistente se salta')
    assert.deepEqual(X.aEntradas([V1, C, C, C, V2, C, C], NOMBRES), [{ indice: 0, repeat: 1 }, { indice: 2, repeat: 3 }, { indice: 1, repeat: 1 }, { indice: 2, repeat: 2 }], 'las seguidas se comprimen en UNA entrada con repeat; la misma parte más adelante es otra entrada') })

  await prueba('una tanda de más de 9 seguidas se parte en otra entrada (repeat máximo 9): 11 → 9 + 2; 18 → 9 + 9; 19 → 9 + 9 + 1', () => {
    const tanda = n => Array(n).fill(C)
    assert.deepEqual(X.aEntradas(tanda(9), NOMBRES), [{ indice: 2, repeat: 9 }]); assert.deepEqual(X.aEntradas(tanda(11), NOMBRES), [{ indice: 2, repeat: 9 }, { indice: 2, repeat: 2 }])
    assert.deepEqual(X.aEntradas(tanda(18), NOMBRES).map(e => e.repeat), [9, 9]); assert.deepEqual(X.aEntradas(tanda(19), NOMBRES).map(e => e.repeat), [9, 9, 1])
    assert.ok(X.aEntradas(tanda(40), NOMBRES).every(e => e.repeat >= 1 && e.repeat <= X.MAX_SEGUIDAS)) })

  await prueba('lo que se manda al guardar: nada (undefined) si es la estructura por defecto; si no, las entradas; una parte que falta entra al final y una referencia a una parte inexistente se suelta', () => {
    assert.equal(X.estructuraParaGuardar(K, NOMBRES), undefined); assert.equal(X.estructuraParaGuardar([], NOMBRES), undefined, 'una estructura vacía se normaliza a la de por defecto')
    assert.deepEqual(X.estructuraParaGuardar(NO_SEGUIDAS, NOMBRES), X.aEntradas(NO_SEGUIDAS, NOMBRES))
    assert.deepEqual(X.estructuraParaGuardar([C, V1, V2, Bd], NOMBRES).map(e => e.indice), [2, 0, 1, 3, 4], 'V3 faltaba: entra al final')
    assert.deepEqual(X.estructuraParaGuardar([V1, 'FANTASMA#0', V2, C, Bd, V3], NOMBRES), undefined, 'sin la referencia fantasma queda la de por defecto')
    assert.equal(X.estructuraParaGuardar([V1, V1, V2, C, Bd, V3], NOMBRES)[0].repeat, 2, 'repetir un verso seguido: V1 ×2') })

  await prueba('el tope: normalizar no pasa de 60 pasos y deja las partes que faltan solo si caben', () => {
    const largo = Array(80).fill(V1); const n = X.normalizar(largo, NOMBRES)
    assert.equal(n.length, X.MAX_PASOS); assert.ok(n.every(c => c === V1), 'con el tope lleno de V1 no caben las demás partes') })

  terminar()
})
