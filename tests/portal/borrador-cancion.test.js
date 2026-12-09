// Borrador automático del editor de letra en teléfono (lib/borradorCancion.ts y su uso en components/canciones/EditorCancionMovil.tsx). Lógica pura con un almacén simulado + comprobaciones de cómo la usa la pantalla. Sin red. Correr: `node tests/portal/borrador-cancion.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const B = require(resolver(path.join(RAIZ, 'lib/borradorCancion')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const almacen = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, v) }, removeItem: k => { m.delete(k) }, m } }
const doc = (t, extra = {}) => ({ texto: t, anclas: [], interludios: [], ...extra })
const borr = (o = {}) => ({ v: 1, songId: 's1', doc: doc('Hola editado'), tono: 'G', propia: null, en: 1000, base: 'h1', ...o })

correr(async () => {
  await prueba('guardar y leer: vuelve exacto, una clave por canción (otra canción no ve este borrador)', async () => {
    const a = almacen(); assert.equal(B.guardarBorrador(a, borr()), true); assert.deepEqual(B.leerBorrador(a, 's1'), borr()); assert.equal(B.leerBorrador(a, 's2'), null)
    assert.equal(B.claveBorrador('s1'), 'ancora-borrador-cancion:s1'); assert.equal(a.m.size, 1) })
  await prueba('sin almacén (null), con almacén que lanza o con la cuota llena: nada se rompe (la app funciona sin él)', async () => {
    assert.equal(B.guardarBorrador(null, borr()), false); assert.equal(B.leerBorrador(null, 's1'), null); B.borrarBorrador(null, 's1')
    const roto = { getItem() { throw new Error('x') }, setItem() { throw new Error('cuota') }, removeItem() { throw new Error('x') } }
    assert.equal(B.guardarBorrador(roto, borr()), false); assert.equal(B.leerBorrador(roto, 's1'), null); B.borrarBorrador(roto, 's1')
    assert.equal(B.guardarBorrador(almacen(), borr({ doc: doc('x'.repeat(B.MAX_BORRADOR_CARACTERES + 1)) })), false, 'un borrador gigante no se guarda') })
  await prueba('un borrador corrupto, de otra versión o de otra canción se IGNORA (nunca se aplica)', async () => {
    const a = almacen(), k = B.claveBorrador('s1')
    for (const crudo of ['no es json', '{}', JSON.stringify({ ...borr(), v: 2 }), JSON.stringify({ ...borr(), songId: 'otra' }), JSON.stringify({ ...borr(), doc: { texto: 3 } }), JSON.stringify({ ...borr(), tono: 5 }), JSON.stringify({ ...borr(), en: 'ayer' }), JSON.stringify({ ...borr(), base: 7 })]) { a.setItem(k, crudo); assert.equal(B.leerBorrador(a, 's1'), null, crudo) } })
  await prueba('borrar quita solo el de esa canción', async () => { const a = almacen(); B.guardarBorrador(a, borr()); B.guardarBorrador(a, borr({ songId: 's2' })); B.borrarBorrador(a, 's1'); assert.equal(B.leerBorrador(a, 's1'), null); assert.ok(B.leerBorrador(a, 's2')) })
  await prueba('decidir: sin borrador o igual a lo guardado → ninguno; con cambios y la misma huella → restaurar; huella distinta → conflicto (no se pisa en silencio)', async () => {
    const s = { doc: doc('Hola'), tono: 'G', huella: 'h1' }
    assert.equal(B.decidirBorrador(null, s), 'ninguno'); assert.equal(B.decidirBorrador(borr({ doc: doc('Hola') }), s), 'ninguno')
    assert.equal(B.decidirBorrador(borr(), s), 'restaurar'); assert.equal(B.decidirBorrador(borr({ doc: doc('Hola'), tono: 'A' }), s), 'restaurar', 'solo cambió el tono')
    assert.equal(B.decidirBorrador(borr(), { ...s, huella: 'h2' }), 'conflicto'); assert.equal(B.decidirBorrador(borr({ base: null }), { ...s, huella: null }), 'restaurar') })
  await prueba('la pantalla: guarda con retraso al escribir y al ocultarse (visibilitychange/pagehide), borra al guardar con éxito, al salir/descartar y al volver a lo guardado; nunca llama al servidor por su cuenta', async () => {
    const f = leer('components/canciones/EditorCancionMovil.tsx')
    assert.ok(/setTimeout\(flush, RETRASO_BORRADOR_MS\)/.test(f), 'retraso al escribir'); assert.ok(/addEventListener\('visibilitychange', oculta\)/.test(f) && /addEventListener\('pagehide', flush\)/.test(f), 'al ocultarse')
    assert.ok(/document\.visibilityState === 'hidden'\) flush\(\)/.test(f)); assert.ok(/if \(r\.ok\) \{ cerrado\.current = true; borrarBorrador\(almacenLocal\(\), songId\); onGuardado\(\)/.test(f), 'al guardar con éxito')
    assert.ok(/const salir = \(\) => \{ cerrado\.current = true; borrarBorrador\(almacenLocal\(\), songId\); salirDe\(\) \}/.test(f), 'al salir/descartar'); assert.ok(/if \(!sucio\) \{ borrarBorrador/.test(f), 'al volver a lo guardado')
    assert.ok(/const descartarBorrador = \(\) => \{ borrarBorrador/.test(f), 'Descartar'); assert.equal((f.match(/fetch\(/g) || []).length, 2, 'solo la carga y el guardado manual: el borrador nunca escribe en el servidor')
    assert.ok(/dec === 'conflicto'\) setBorradorAjeno\(b\)/.test(f) && /if \(estado !== 'listo' \|\| borradorAjeno/.test(f), 'ante un conflicto no se pisa ni se sigue guardando hasta que la persona elija')
    assert.ok(/flushRef\.current\?\.\(\)/.test(f), 'antes de releer del servidor (conflicto al guardar) lo escrito queda en el borrador') })
  await prueba('textos: «Recuperamos tu borrador.» con «Descartar», y el aviso de conflicto con las dos salidas', async () => {
    const t = leer('lib/textos/editorAcordes.ts'); for (const x of ['Recuperamos tu borrador.', "borradorDescartar: 'Descartar'", 'Esta canción cambió desde que escribiste tu borrador.', 'Usar mi borrador', 'Usar lo guardado']) assert.ok(t.includes(x), x) })
  terminar(); process.exit(0)
})
