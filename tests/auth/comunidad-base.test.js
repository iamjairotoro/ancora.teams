// Comunidad, base: el apodo y la comprobación de que el SQL 071 está corrido. Sin él no aparece nada nuevo y nada falla. Datos inventados.
// Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, RAIZ } = require('../portal/_banco')
const path = require('path')
const A = require(path.join(RAIZ, 'lib/comunidad/apodo.ts'))
const D = require(path.join(RAIZ, 'lib/comunidad/disponible.ts'))

let w
const nuevo = () => ({ error: null, apodos: [{ id: 'm1', apodo: ' Pepa ' }, { id: 'm2', apodo: '   ' }], consultas: [] })
const admin = { from: t => { const q = { cols: '', select: c => { q.cols = c; w.consultas.push([t, c]); return q }, eq: () => q, not: () => q, limit: () => q,
  then: (ok, mal) => Promise.resolve(w.error ? { data: null, error: w.error } : { data: q.cols === 'id, apodo' ? w.apodos : [], error: null }).then(ok, mal) }; return q } }

correr(async () => {
  await prueba('apodo: se limpia, máximo 30, y sin apodo queda el nombre', async () => {
    assert.equal(A.limpiarApodo('  La   Pepa '), 'La Pepa'); assert.equal(A.limpiarApodo('   '), null); assert.equal(A.limpiarApodo(7), null)
    assert.equal(Array.from(A.limpiarApodo('😀'.repeat(40))).length, 30)
    assert.equal(A.comoLeDicen({ apodo: '', nombre: 'Josefa' }), 'Josefa'); assert.equal(A.comoLeDicen({ apodo: 'Pepa', nombre: 'Josefa' }), 'Pepa'); assert.equal(A.comoLeDicen(null), '')
    assert.equal(A.nombreConApodo('Josefa Soto', 'Pepa'), 'Josefa Soto (Pepa)'); assert.equal(A.nombreConApodo('Josefa Soto', undefined), 'Josefa Soto') })
  await prueba('con el SQL: hay perfil y llegan solo los apodos con texto; se recuerda un minuto', async () => {
    w = nuevo(); D.olvidarDisponibilidad()
    assert.equal(await D.hayPerfilDeComunidad(admin, 'o', 0), true); await D.hayPerfilDeComunidad(admin, 'o', 59_000); assert.equal(w.consultas.length, 1)
    D.olvidarDisponibilidad(); assert.deepEqual([...await D.apodosDe(admin, 'o')], [['m1', 'Pepa']]) })
  await prueba('sin el SQL: nada nuevo, sin error, y al minuto se vuelve a preguntar', async () => {
    w = nuevo(); D.olvidarDisponibilidad(); w.error = { code: '42703' }
    assert.equal(await D.hayPerfilDeComunidad(admin, 'o', 0), false)
    w.error = null; assert.equal(await D.hayPerfilDeComunidad(admin, 'o', 61_000), true)
    w.error = { code: '42703' }; D.olvidarDisponibilidad(); assert.equal((await D.apodosDe(admin, 'o')).size, 0) })
  await prueba('otro fallo de la base: se oculta lo nuevo y NO se recuerda; sin organización, nada', async () => {
    w = nuevo(); D.olvidarDisponibilidad(); w.error = { code: '57014' }; assert.equal(await D.hayPerfilDeComunidad(admin, 'o', 0), false)
    w.error = null; assert.equal(await D.hayPerfilDeComunidad(admin, 'o', 1), true)
    assert.equal((await D.apodosDe(admin, null)).size, 0) })
  await prueba('«Mis datos»: el apodo solo se escribe si la pantalla lo manda; vacío lo quita', async () => {
    const { actualizarPerfil } = require(path.join(RAIZ, 'lib/portal/actualizarPerfil.ts'))
    const escrito = [], db = { from: () => ({ update: v => ({ eq: async () => { escrito.push(v); return { error: null } } }) }) }
    for (const b of [{ nombre: 'A' }, { nombre: 'A', apodo: '  Pepa ' }, { nombre: 'A', apodo: '' }]) await actualizarPerfil(db, 'yo', b)
    assert.ok(!('apodo' in escrito[0])); assert.equal(escrito[1].apodo, 'Pepa'); assert.equal(escrito[2].apodo, null) })
  await prueba('listas: el apodo al lado del nombre completo, sin cambiar las iniciales ni tocar el original', async () => {
    const p = { nombre: 'Josefa', apellido: 'Soto' }, q = A.conApodoAlLado(p, 'Pepa')
    assert.deepEqual(q, { nombre: 'Josefa', apellido: 'Soto (Pepa)' }); assert.equal(p.apellido, 'Soto'); assert.equal(q.apellido[0], 'S')
    assert.deepEqual(A.conApodoAlLado({ nombre: 'Josefa', apellido: '' }, 'Pepa'), { nombre: 'Josefa (Pepa)', apellido: '' }); assert.equal(A.conApodoAlLado(p, '  '), p) })
  terminar()
})
