// Manifiesto de la app instalable: el nombre es el de la marca. Correr: `node tests/portal/manifiesto.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const { NOMBRE_MARCA } = require(resolver(path.join(RAIZ, 'lib/organizacion')))
const M = JSON.parse(fs.readFileSync(path.join(RAIZ, 'public/manifest.json'), 'utf8'))

correr(async () => {
  await prueba('name y short_name son la marca («Ancora Teams», la misma constante que usan las barras, el título y el iPhone)', async () => {
    assert.equal(NOMBRE_MARCA, 'Ancora Teams'); assert.equal(M.name, NOMBRE_MARCA); assert.equal(M.short_name, NOMBRE_MARCA) })
  await prueba('la descripción es «Portal del equipo y administración de Ancora Teams»', async () => { assert.equal(M.description, 'Portal del equipo y administración de Ancora Teams') })
  await prueba('no queda el nombre viejo («Áncora Worship») y el resto del manifiesto no cambió (inicio, pantalla completa, colores e íconos)', async () => {
    assert.ok(!/Worship/.test(JSON.stringify(M))); assert.equal(M.start_url, '/'); assert.equal(M.display, 'standalone'); assert.equal(M.background_color, '#FAFAFA'); assert.equal(M.theme_color, '#FAFAFA')
    assert.deepEqual(M.icons.map(i => i.src), ['/icon-192.png?v=2', '/icon-512.png?v=2']) })
  await prueba('el layout sigue apuntando a /manifest.json', async () => { assert.ok(/manifest: '\/manifest\.json'/.test(fs.readFileSync(path.join(RAIZ, 'app/layout.tsx'), 'utf8'))) })
  terminar()
})
