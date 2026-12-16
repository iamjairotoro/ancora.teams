// Lo que iOS exige para el push y lo que ve la persona: el manifest (instalable, standalone, íconos) y el service worker (siempre muestra una notificación con título y texto útiles; al tocarla abre la app en la
// dirección pedida, solo de esta misma app). Se ejecuta public/sw.js en un entorno SIMULADO: no hay navegador, ni permiso, ni aviso real. Correr: `node tests/portal/avisos-sw.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), vm = require('vm')
const RAIZ = path.resolve(__dirname, '..', '..'), M = JSON.parse(fs.readFileSync(path.join(RAIZ, 'public/manifest.json'), 'utf8'))
let n = 0; const t = async (m, f) => { await f(); n++; console.log('  ok', m) }
const ORIGEN = 'https://ancora.example'
function cargar({ ventanas = [] } = {}) {
  const oyentes = {}, mostradas = [], abiertas = [], enfocadas = []
  const self = { location: { origin: ORIGEN }, skipWaiting() {}, addEventListener: (e, f) => { oyentes[e] = f }, registration: { showNotification: (titulo, o) => { mostradas.push(JSON.parse(JSON.stringify({ titulo, ...o }))); return Promise.resolve() } },
    clients: { claim: () => Promise.resolve(), matchAll: async () => ventanas, openWindow: async u => { abiertas.push(u); return {} } } }
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'public/sw.js'), 'utf8'), { self, URL, Promise, console })
  const empujar = async data => { let p; oyentes.push({ waitUntil: x => { p = x }, data }); await p }
  const tocar = async url => { let p, cerrada = false; oyentes.notificationclick({ notification: { close: () => { cerrada = true }, data: url === undefined ? undefined : { url } }, waitUntil: x => { p = x } }); await p; return cerrada }
  return { mostradas, abiertas, enfocadas, empujar, tocar }
}
const dato = j => ({ json: () => (typeof j === 'string' ? JSON.parse(j) : j), text: () => (typeof j === 'string' ? j : JSON.stringify(j)) })
;(async () => {
  console.log('manifest y service worker')
  await t('manifest: instalable en iPhone (standalone, id y scope propios, idioma, íconos de 192 y 512)', async () => {
    assert.equal(M.display, 'standalone'); assert.equal(M.id, '/'); assert.equal(M.scope, '/'); assert.equal(M.start_url, '/'); assert.equal(M.lang, 'es'); assert.deepEqual(M.icons.map(i => i.sizes).sort(), ['192x192', '512x512']); for (const i of M.icons) assert.ok(fs.existsSync(path.join(RAIZ, 'public', i.src.split('?')[0])), i.src) })
  await t('un push con título y texto los muestra tal cual, con ícono, idioma y la dirección a abrir', async () => {
    const s = cargar(); await s.empujar(dato({ title: 'Te convocaron', body: 'Domingo 21 · Voz 2', url: '/portal?s=1', tag: 'conv-1' })); assert.equal(s.mostradas.length, 1)
    assert.deepEqual(s.mostradas[0], { titulo: 'Te convocaron', body: 'Domingo 21 · Voz 2', icon: '/icon-192.png', badge: '/icon-192.png', lang: 'es', data: { url: '/portal?s=1' }, tag: 'conv-1' }) })
  await t('iOS exige mostrar SIEMPRE algo: vacío, sin datos, dañado o con tipos raros → una notificación con título y texto útiles', async () => {
    for (const d of [undefined, dato({}), dato(''), dato('texto suelto sin json'), dato(null), dato(5), dato({ title: 5, body: { x: 1 } }), dato({ title: '   ', body: '  ' })]) {
      const s = cargar(); await s.empujar(d); assert.equal(s.mostradas.length, 1); const m = s.mostradas[0]; assert.ok(typeof m.titulo === 'string' && m.titulo.trim().length > 0); assert.ok(typeof m.body === 'string' && m.body.trim().length > 0) }
    const s = cargar(); await s.empujar(dato('Mensaje de texto plano')); assert.equal(s.mostradas[0].body, 'Mensaje de texto plano', 'si llega texto, se muestra'); assert.equal(s.mostradas[0].titulo, 'Áncora') })
  await t('al tocarla: abre la app en esa dirección; si ya hay una ventana, la enfoca y la lleva allí; otro sitio o un dato raro → solo la app', async () => {
    let s = cargar(); assert.equal(await s.tocar('/portal?s=1'), true, 'cierra la notificación'); assert.deepEqual(s.abiertas, [ORIGEN + '/portal?s=1'])
    for (const u of ['https://malo.example/x', '//malo.example/x', 'javascript:alert(1)', undefined, 5]) { s = cargar(); await s.tocar(u); assert.deepEqual(s.abiertas, [ORIGEN + '/'], String(u)) }
    const hechos = []; const ventana = { url: ORIGEN + '/', focus: async () => { hechos.push('focus'); return ventana }, navigate: async u => { hechos.push('navigate:' + u); return ventana } }
    s = cargar({ ventanas: [ventana] }); await s.tocar('/portal?s=1'); assert.deepEqual(hechos, ['focus', 'navigate:' + ORIGEN + '/portal?s=1']); assert.deepEqual(s.abiertas, [])
    hechos.length = 0; ventana.url = ORIGEN + '/portal?s=1'; s = cargar({ ventanas: [ventana] }); await s.tocar('/portal?s=1'); assert.deepEqual(hechos, ['focus'], 'si ya está ahí, solo la enfoca') })
  assert.equal(n, 4); console.log(`\n${n} comprobaciones OK`)
})().catch(e => { console.error('FALLÓ:', e); process.exit(1) })
