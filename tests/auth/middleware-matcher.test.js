// El middleware (renueva la sesión con una llamada a Supabase Auth) NO debe correr para lo estático de /public, y SÍ para toda página y toda ruta /api (rendimiento, Fase 1).
// Se prueba el patrón REAL del archivo, tal como lo compila Next (el patrón entre «/(» y «)» es una expresión regular).
// Correr: `node tests/auth/middleware-matcher.test.js` (o `npm run test:auth`).
const { assert, prueba, terminar, correr, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
const src = fs.readFileSync(path.join(RAIZ, 'middleware.ts'), 'utf8')
const m = src.match(/matcher:\s*\['(.+)'\]/)
// el literal TypeScript tiene «\\.» (una barra escapada); la cadena real lleva «\.»
const patron = m && m[1].replace(/\\\\/g, '\\')
const re = patron && new RegExp('^' + patron.replace(/^\//, '/').replace(/^\/\(/, '/(') + '$')
const pasa = ruta => re.test(ruta)

correr(async () => {
  await prueba('hay un único matcher y se puede evaluar', async () => { assert.ok(m, 'matcher encontrado'); assert.ok(re) })
  await prueba('NO pasa por el middleware: lo estático de /public y de Next', async () => {
    for (const r of ['/logo-icon-cream.png', '/logo-icon-green.png', '/icon-192.png', '/icon-512.png', '/bg-ancora-1280.webp', '/bg-ancora-1920.webp', '/google-g.svg', '/manifest.json', '/sw.js',
      '/pdfjs/pdf.worker.6.3.289.min.mjs', '/pdfjs/LICENSE-pdfjs.txt', '/_next/static/chunks/main-abc.js', '/_next/image', '/favicon.ico']) assert.equal(pasa(r), false, `${r} no debe pasar`)
  })
  await prueba('SÍ pasa por el middleware: toda página y toda ruta /api (la sesión se renueva igual que antes)', async () => {
    for (const r of ['/', '/login', '/admin', '/home', '/home/servicios', '/portal', '/portal/tok123', '/portal/tok123/servicio/abc', '/portal/acceso/tok', '/confirm/tok', '/auth/callback',
      '/api/portal/me', '/api/lider/servicio', '/api/lider/asignar', '/api/all-songs', '/api/admin/canciones/acordes', '/api/service-blocks', '/api/reminder', '/api/confirm-rsvp']) assert.equal(pasa(r), true, `${r} debe pasar`)
  })
  await prueba('lo que parece estático pero es una ruta o página NO se excluye por error (nada de «.json» o «.js» genérico)', async () => {
    for (const r of ['/api/algo.json', '/portal/datos.js', '/mi-manifest.json.php']) assert.equal(pasa(r), true, `${r} debe pasar`)
  })
  terminar()
})
