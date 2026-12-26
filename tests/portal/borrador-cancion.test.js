// Borrador automático del editor de letra en teléfono (lib/borradorCancion.ts y su uso en components/canciones/EditorCancionMovil.tsx). Lógica pura con un almacén simulado + comprobaciones de cómo la usa la pantalla. Sin red. Correr: `node tests/portal/borrador-cancion.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const B = require(resolver(path.join(RAIZ, 'lib/borradorCancion')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const almacen = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, v) }, removeItem: k => { m.delete(k) }, m } }
const U = 'u1'
const doc = (t, extra = {}) => ({ texto: t, anclas: [], interludios: [], ...extra })
const borr = (o = {}) => ({ v: 1, songId: 's1', doc: doc('Hola editado'), tono: 'G', propia: null, en: 1000, base: 'h1', ...o })

correr(async () => {
  await prueba('guardar y leer: vuelve exacto, una clave por canción (otra canción no ve este borrador)', async () => {
    const a = almacen(); assert.equal(B.guardarBorrador(a, U, borr()), true); assert.deepEqual(B.leerBorrador(a, U, 's1'), { ...borr(), o: 1 }, 'lo que se guarda ahora dice que ya sabe del orden'); assert.equal(B.leerBorrador(a, U, 's2'), null)
    assert.equal(B.claveBorrador(U, 's1'), 'ancora-borrador-cancion:u1:s1'); assert.equal(a.m.size, 1) })
  await prueba('sin almacén (null), con almacén que lanza o con la cuota llena: nada se rompe (la app funciona sin él)', async () => {
    assert.equal(B.guardarBorrador(null, U, borr()), false); assert.equal(B.leerBorrador(null, U, 's1'), null); B.borrarBorrador(null, U, 's1')
    const roto = { getItem() { throw new Error('x') }, setItem() { throw new Error('cuota') }, removeItem() { throw new Error('x') } }
    assert.equal(B.guardarBorrador(roto, U, borr()), false); assert.equal(B.leerBorrador(roto, U, 's1'), null); B.borrarBorrador(roto, U, 's1')
    assert.equal(B.guardarBorrador(almacen(), U, borr({ doc: doc('x'.repeat(B.MAX_BORRADOR_CARACTERES + 1)) })), false, 'un borrador gigante no se guarda') })
  await prueba('un borrador corrupto, de otra versión o de otra canción se IGNORA (nunca se aplica)', async () => {
    const a = almacen(), k = B.claveBorrador(U, 's1')
    for (const crudo of ['no es json', '{}', JSON.stringify({ ...borr(), v: 2 }), JSON.stringify({ ...borr(), songId: 'otra' }), JSON.stringify({ ...borr(), doc: { texto: 3 } }), JSON.stringify({ ...borr(), tono: 5 }), JSON.stringify({ ...borr(), en: 'ayer' }), JSON.stringify({ ...borr(), base: 7 })]) { a.setItem(k, crudo); assert.equal(B.leerBorrador(a, U, 's1'), null, crudo) } })
  await prueba('borrar quita solo el de esa canción', async () => { const a = almacen(); B.guardarBorrador(a, U, borr()); B.guardarBorrador(a, U, borr({ songId: 's2' })); B.borrarBorrador(a, U, 's1'); assert.equal(B.leerBorrador(a, U, 's1'), null); assert.ok(B.leerBorrador(a, U, 's2')) })
  await prueba('decidir: sin borrador o igual a lo guardado → ninguno; con cambios y la misma huella → restaurar; huella distinta → conflicto (no se pisa en silencio)', async () => {
    const s = { doc: doc('Hola'), tono: 'G', huella: 'h1' }
    assert.equal(B.decidirBorrador(null, s), 'ninguno'); assert.equal(B.decidirBorrador(borr({ doc: doc('Hola') }), s), 'ninguno')
    assert.equal(B.decidirBorrador(borr(), s), 'restaurar'); assert.equal(B.decidirBorrador(borr({ doc: doc('Hola'), tono: 'A' }), s), 'restaurar', 'solo cambió el tono')
    assert.equal(B.decidirBorrador(borr(), { ...s, huella: 'h2' }), 'conflicto'); assert.equal(B.decidirBorrador(borr({ base: null }), { ...s, huella: null }), 'restaurar') })
  await prueba('la pantalla: guarda con retraso al escribir y al ocultarse (visibilitychange/pagehide), borra al guardar con éxito, al salir/descartar y al volver a lo guardado; nunca llama al servidor por su cuenta', async () => {
    const f = leer('components/canciones/EditorCancionMovil.tsx')
    assert.ok(/setTimeout\(flush, RETRASO_BORRADOR_MS\)/.test(f), 'retraso al escribir'); assert.ok(/addEventListener\('visibilitychange', oculta\)/.test(f) && /addEventListener\('pagehide', flush\)/.test(f), 'al ocultarse')
    assert.ok(/document\.visibilityState === 'hidden'\) flush\(\)/.test(f)); assert.ok(/if \(r\.ok\) \{ cerrado\.current = true; borrarBorrador\(almacenLocal\(\), uid\.current, songId\); onGuardado\(\)/.test(f), 'al guardar con éxito')
    assert.ok(/const salir = \(\) => \{ cerrado\.current = true; borrarBorrador\(almacenLocal\(\), uid\.current, songId\); salirDe\(\) \}/.test(f), 'al salir/descartar'); assert.ok(/if \(!sucio\) \{ borrarBorrador/.test(f), 'al volver a lo guardado')
    assert.ok(/const descartarBorrador = \(\) => \{ borrarBorrador/.test(f), 'Descartar'); assert.equal((f.match(/fetch\(/g) || []).length, 2, 'solo la carga y el guardado manual: el borrador nunca escribe en el servidor')
    assert.ok(/dec === 'conflicto'\) setBorradorAjeno\(b\)/.test(f) && /if \(estado !== 'listo' \|\| borradorAjeno/.test(f), 'ante un conflicto no se pisa ni se sigue guardando hasta que la persona elija')
    assert.ok(/flushRef\.current\?\.\(\)/.test(f), 'antes de releer del servidor (conflicto al guardar) lo escrito queda en el borrador') })
  await prueba('la clave lleva el id del usuario: otra cuenta no ve el borrador; sin usuario no se guarda ni se lee nada', async () => {
    const a = almacen(); B.guardarBorrador(a, 'u1', borr()); assert.ok(B.leerBorrador(a, 'u1', 's1')); assert.equal(B.leerBorrador(a, 'u2', 's1'), null, 'otra cuenta no lo ve')
    assert.equal(B.guardarBorrador(a, null, borr()), false); assert.equal(B.guardarBorrador(a, '', borr()), false); assert.equal(B.leerBorrador(a, null, 's1'), null); assert.equal(a.m.size, 1)
    B.borrarBorrador(a, 'u2', 's1'); assert.ok(B.leerBorrador(a, 'u1', 's1'), 'borrar como otra cuenta no toca el de la primera') })
  await prueba('el borrador guarda SOLO contenido, tono, hora y huella (más la marca de versión, el id de la canción y la estructura propia de la letra): nada de nombre, correo ni datos de la persona', async () => {
    const a = almacen(); B.guardarBorrador(a, 'u1', { ...borr(), correo: 'x@y.z', usuario: 'u1', nombre: 'Ana' }); const g = JSON.parse(a.getItem(B.claveBorrador('u1', 's1')))
    assert.deepEqual(Object.keys(g).sort(), ['base', 'doc', 'en', 'o', 'propia', 'songId', 'tono', 'v'], 'claves guardadas: ' + Object.keys(g)); assert.ok(!/x@y\.z|Ana/.test(a.getItem(B.claveBorrador('u1', 's1')) || ''))
    const f = leer('components/canciones/EditorCancionMovil.tsx'); const m = f.match(/guardarBorrador\(almacenLocal\(\), uid\.current, \{([^}]*)\}\)/); assert.ok(m, 'la llamada'); assert.equal(m[1].replace(/\s+/g, ' ').trim(), "v: 1, songId, doc: v.doc, tono: v.tono, propia: null, en: Date.now(), base: v.huella") })
  await prueba('borrarBorradores: sin argumento borra TODOS (cerrar sesión); con un usuario borra los de las demás cuentas y los viejos sin usuario; no toca otras claves', async () => {
    const mk = () => { const a = almacen(); a.setItem('otra-cosa', 'x'); B.guardarBorrador(a, 'u1', borr()); B.guardarBorrador(a, 'u1', borr({ songId: 's2' })); B.guardarBorrador(a, 'u2', borr()); a.setItem('ancora-borrador-cancion:s9', '{}'); a.key = i => [...a.m.keys()][i]; Object.defineProperty(a, 'length', { get: () => a.m.size }); return a }
    let a = mk(); B.borrarBorradores(a); assert.deepEqual([...a.m.keys()], ['otra-cosa'], 'cerrar sesión: ninguno queda')
    a = mk(); B.borrarBorradores(a, 'u2'); assert.deepEqual([...a.m.keys()].sort(), ['ancora-borrador-cancion:u2:s1', 'otra-cosa'], 'cambio de usuario: solo queda lo de u2')
    B.borrarBorradores(null); B.borrarBorradores({ getItem() {}, setItem() {}, removeItem() {} }) })
  await prueba('textos: «Recuperamos tu borrador.» con «Descartar», y el aviso de conflicto con las dos salidas', async () => {
    const t = leer('lib/textos/editorAcordes.ts'); for (const x of ['Recuperamos tu borrador.', "borradorDescartar: 'Descartar'", 'Esta canción cambió desde que escribiste tu borrador.', 'Usar mi borrador', 'Usar lo guardado']) assert.ok(t.includes(x), x) })
  terminar(); process.exit(0)
})
