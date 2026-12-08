// Hoja «Agregar integrante» (teléfono): filtrado, «En el equipo», selección múltiple, alta de persona nueva y que el escritorio conserve su desplegable. Correr: `node tests/portal/agregar-integrante.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const { filtrarPersonas, iniciales } = require(path.join(RAIZ, 'lib/admin/agregarIntegrante.ts'))
const { TEXTOS_AGREGAR: T } = require(path.join(RAIZ, 'lib/textos/equipos.ts'))
const P = [{ id: 'a', nombre: 'Ana Mora', email: 'ana@x.test', yaEsta: true }, { id: 'b', nombre: 'María Castro', email: 'MARIA@x.test', yaEsta: false }, { id: 'c', nombre: 'Sofía Vera', email: '', yaEsta: false }, { id: 'd', nombre: 'Íñigo Paz', email: 'inigo@y.test', yaEsta: false }]
correr(async () => {
  await prueba('filtro: sin texto devuelve todos en el mismo orden; con texto mira nombre y correo sin mayúsculas ni tildes', async () => {
    assert.deepEqual(filtrarPersonas(P, '').map(p => p.id), ['a', 'b', 'c', 'd']); assert.deepEqual(filtrarPersonas(P, '  ').map(p => p.id), ['a', 'b', 'c', 'd'])
    assert.deepEqual(filtrarPersonas(P, 'maria').map(p => p.id), ['b'], 'sin tilde encuentra María'); assert.deepEqual(filtrarPersonas(P, 'SOFIA').map(p => p.id), ['c'])
    assert.deepEqual(filtrarPersonas(P, 'y.test').map(p => p.id), ['d'], 'por correo'); assert.deepEqual(filtrarPersonas(P, 'inigo').map(p => p.id), ['d'], 'Íñigo sin tilde'); assert.deepEqual(filtrarPersonas(P, 'zzz'), []) })
  await prueba('iniciales', async () => { assert.equal(iniciales('Ana Mora'), 'AM'); assert.equal(iniciales('  sofía  '), 'S'); assert.equal(iniciales('a b c'), 'AB'); assert.equal(iniciales(''), '?') })
  await prueba('textos: pluralización y resultado parcial dice quién entró y quién no', async () => {
    assert.equal(T.agregadas(1), 'Se agregó 1 persona'); assert.equal(T.agregadas(3), 'Se agregaron 3 personas'); assert.equal(T.agregarN(2), 'Agregar 2'); assert.equal(T.nadie, 'No hay nadie con ese nombre'); assert.equal(T.crearPersona('Zed'), 'Crear persona nueva: "Zed"')
    const t = T.parcial(['Ana'], [{ nombre: 'Luis', motivo: 'sin permiso' }]); assert.ok(t.includes('Se agregó a: Ana') && t.includes('Luis (sin permiso)')); assert.ok(T.parcial([], [{ nombre: 'Luis', motivo: 'x' }]).startsWith('No se agregó a nadie.')) })
  await prueba('hoja: «En el equipo» no se elige (aria-disabled), «Agregar» apagado sin nadie, un solo informe, crear persona por el alta de siempre', async () => {
    const c = leer('components/equipos/HojaAgregarIntegrante.tsx')
    assert.ok(/if \(p\.yaEsta \|\| ocupado\) return/.test(c) && /aria-disabled=\{p\.yaEsta \|\| undefined\}/.test(c)); assert.ok(/disabled=\{!n \|\| ocupado\}/.test(c) && /n \? T\.agregarN\(n\) : T\.agregar/.test(c))
    assert.ok(/setElegidos\(new Set\(r\.fallaron\)\)/.test(c), 'tras un fallo parcial quedan marcados solo los que fallaron'); assert.ok(/cerrar\(\(\) => onCrear\(texto\)\)/.test(c)); assert.ok(/columna/.test(c)) })
  await prueba('panel: agregarVarias hace UN refresh, usa addToTeam por persona y el escritorio conserva el desplegable', async () => {
    const p = leer('components/TeamsAdminPanel.tsx'), i = p.indexOf('async function agregarVarias'), f = p.slice(i, p.indexOf('function openCreatePerson', i))
    assert.equal((f.match(/await refresh\(\)/g) || []).length, 1); assert.ok(/for \(const memberId of ids\)/.test(f) && /addToTeam\(/.test(f) && /fallaron\.push/.test(f))
    assert.ok(/\{!telefonoYa && selectedFilter !== 'leaders' && showAddPerson && \(/.test(p), 'el desplegable queda solo en escritorio'); assert.ok(p.includes('Buscar o crear persona...') && p.includes('<HojaAgregarIntegrante')) })
  await prueba('estilos: solo tokens y sin opacity (Paso 2 vive en el mismo CSS de equipos, todo en ≤768 px)', async () => {
    const css = leer('components/equipos/equipos.module.css').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css) && !/rgba?\(/.test(css) && !/opacity/.test(css)); assert.ok(css.includes('.agFila{') && css.includes('.agCaja{')) })
  terminar()
})
