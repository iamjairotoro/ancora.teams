// «Eliminar» con «Deshacer» del checklist del líder (lógica pura, con reloj falso): el borrado se pide al servidor solo al pasar el plazo; «Deshacer» no manda nada; otra eliminación confirma la anterior; si se cierra la pantalla no se borra.
// Correr: `node tests/portal/checklist-eliminacion-diferida.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const { crearEliminacionDiferida } = require(resolver(path.join(RAIZ, 'lib/checklist/eliminacionDiferida')))

function banco() {
  const r = { ahora: 0, tareas: [], borrados: [], escondidos: [], n: 0 }
  r.t = { poner: (f, ms) => { const id = ++r.n; r.tareas.push({ id, en: r.ahora + ms, f }); return id }, quitar: id => { r.tareas = r.tareas.filter(x => x.id !== id) } }
  r.avanzar = async ms => { r.ahora += ms; for (const x of r.tareas.filter(y => y.en <= r.ahora)) { r.tareas = r.tareas.filter(y => y !== x); x.f() } await Promise.resolve(); await Promise.resolve() }
  r.d = crearEliminacionDiferida(6000, async ids => { r.borrados.push(...ids) }, ids => { r.escondidos = ids }, r.t)
  return r
}
const PLAZO = fs.readFileSync(path.join(RAIZ, 'components/servicio-movil/ChecklistLider.tsx'), 'utf8').match(/PLAZO_DESHACER = (\d+)/)

correr(async () => {
  await prueba('al eliminar el ítem se esconde y NO se pide el borrado hasta pasar el plazo (6 s); después se borra una sola vez', async () => {
    const b = banco(); await b.d.programar(['a']); assert.deepEqual(b.escondidos, ['a']); assert.deepEqual(b.borrados, [])
    await b.avanzar(5999); assert.deepEqual(b.borrados, [], 'antes del plazo no se borra'); await b.avanzar(1); assert.deepEqual(b.borrados, ['a']); assert.deepEqual(b.escondidos, [], 'ya no hay nada pendiente'); await b.avanzar(20000); assert.deepEqual(b.borrados, ['a'], 'una sola vez') })
  await prueba('«Deshacer» dentro del plazo: el ítem vuelve y NUNCA se manda el borrado', async () => {
    const b = banco(); await b.d.programar(['a']); await b.avanzar(3000); assert.deepEqual(b.d.deshacer(), ['a']); assert.deepEqual(b.escondidos, []); await b.avanzar(60000); assert.deepEqual(b.borrados, []); assert.deepEqual(b.d.pendientes(), []) })
  await prueba('otra eliminación antes del plazo confirma la anterior en ese momento; solo hay una pendiente; «Deshacer» deshace solo la última', async () => {
    const b = banco(); await b.d.programar(['a']); await b.avanzar(2000); await b.d.programar(['b']); assert.deepEqual(b.borrados, ['a']); assert.deepEqual(b.escondidos, ['b']); assert.deepEqual(b.d.pendientes(), ['b'])
    await b.avanzar(5000); assert.deepEqual(b.borrados, ['a'], 'el plazo de «b» empezó con «b», no con «a»'); b.d.deshacer(); await b.avanzar(60000); assert.deepEqual(b.borrados, ['a']) })
  await prueba('si se cierra la pantalla antes del plazo, el ítem NO se borra (queda); confirmar ya sin pendiente no hace nada', async () => {
    const b = banco(); await b.d.programar(['a']); b.d.alSalir(); await b.avanzar(60000); assert.deepEqual(b.borrados, []); await b.d.confirmar(); assert.deepEqual(b.borrados, []) })
  await prueba('si el borrado falla, lo escondido reaparece (no se pierde ni se oculta para siempre)', async () => {
    const esc = []; const t = banco().t; const d = crearEliminacionDiferida(6000, async () => { throw new Error('x') }, ids => esc.push([...ids]), t); await d.programar(['a']); await d.confirmar().catch(() => {}); assert.deepEqual(esc[esc.length - 1], []) })
  await prueba('el plazo de la pantalla es de 6 s y la pantalla usa esta lógica, sin temporizadores propios para borrar', async () => {
    assert.ok(PLAZO && PLAZO[1] === '6000'); const c = fs.readFileSync(path.join(RAIZ, 'components/servicio-movil/ChecklistLider.tsx'), 'utf8').replace(/\/\/[^\n]*/g, '')
    assert.ok(/crearEliminacionDiferida\(PLAZO_DESHACER/.test(c) && /diferida\.current!\.programar\(\[`i:\$\{i\.id\}`\]\)/.test(c) && /alSalir\(\)/.test(c)); assert.ok(!/clearTimeout|setTimeout\(\(\) => \{ void/.test(c), 'sin temporizadores propios para el borrado') })
  terminar()
})
