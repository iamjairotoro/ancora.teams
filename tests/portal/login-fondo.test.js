// El fondo de /login (diagnóstico de rendimiento, B9): la misma foto en WebP a la medida de cada pantalla, en vez de un JPG de 470 KB para todos. Se prueba: que los archivos existan y sean WebP de verdad,
// su tope de peso (teléfono ≤ 140 KB, escritorio ≤ 240 KB), que la página use la clase del fondo (cover y centrada, igual que antes) con el cambio a 1920 solo desde 769 px, y que no quede ninguna referencia al JPG viejo.
// Sin red. Correr: `node tests/portal/login-fondo.test.js`.
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), leer = f => fs.readFileSync(path.join(R, f), 'utf8'), sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, '')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('fondo de /login')
const esWebp = f => { const b = fs.readFileSync(path.join(R, f)); return b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' }
t('los dos fondos existen, son WebP de verdad y pesan poco (teléfono ≤ 140 KB, escritorio ≤ 240 KB; antes 470 KB)', () => {
  for (const [f, tope] of [['public/bg-ancora-1280.webp', 140e3], ['public/bg-ancora-1920.webp', 240e3]]) { assert.ok(fs.existsSync(path.join(R, f)), f); assert.ok(esWebp(f), f + ' no es WebP'); assert.ok(fs.statSync(path.join(R, f)).size <= tope, f + ' pesa demasiado') }
  assert.ok(!fs.existsSync(path.join(R, 'public/bg-ancora.jpg')), 'el JPG de 470 KB ya no se publica') })
t('el fondo se dibuja como antes (cover, centrado) y el de 1920 solo entra desde 769 px; el teléfono usa el de 1280', () => {
  const c = sinCom(leer('app/login/login.module.css')).replace(/\s+/g, ' ')
  assert.ok(/\.fondo\{ background-image:url\(\/bg-ancora-1280\.webp\); background-size:cover; background-position:center; \}/.test(c))
  assert.ok(/@media \(min-width:769px\)\{ \.fondo\{ background-image:url\(\/bg-ancora-1920\.webp\); \} \}/.test(c)) })
t('la página usa la clase y ya no fija el fondo en línea; no queda ninguna referencia al JPG viejo en el código', () => {
  const p = leer('app/login/page.tsx'); assert.ok(/import ui from '\.\/login\.module\.css'/.test(p) && /className=\{ui\.fondo\}/.test(p)); assert.ok(!/backgroundImage|backgroundSize|backgroundPosition|bg-ancora\.jpg/.test(p), 'sin el fondo en línea')
  assert.ok(/velo|rgba\(0,0,0,0\.55\)/.test(p), 'el velo oscuro de encima sigue')
  for (const d of ['app', 'components', 'lib']) { const rec = dir => fs.readdirSync(path.join(R, dir), { withFileTypes: true }).forEach(e => { const f = path.join(dir, e.name); if (e.isDirectory()) rec(f); else if (/\.(tsx?|css)$/.test(e.name)) assert.ok(!/bg-ancora\.jpg/.test(sinCom(leer(f))), f) }); rec(d) } })
console.log(`${n} comprobaciones OK`)
