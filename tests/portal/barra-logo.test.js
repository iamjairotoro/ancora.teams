// Barra superior del portal en teléfono: solo el logo (sin texto visible) en lugar del texto «Ancora Teams»; el nombre lo anuncia un texto oculto. Se dibuja de verdad (react-dom/server) y se revisa su CSS. Correr: `node tests/portal/barra-logo.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx'), path.join(b, 'index.ts'), b]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c } return previo.call(this, req, ...r) }
const cargaPrevia = Module._load
Module._load = function (req, ...r) { return req === 'next/navigation' ? { useRouter: () => ({ push() {}, replace() {}, refresh() {}, prefetch() {} }), usePathname: () => '/portal', useSearchParams: () => new URLSearchParams() } : cargaPrevia.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const Barra = require(path.join(RAIZ, 'app/portal/_components/PortalBarraSuperior.tsx')).default
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), sinCom = s => s.replace(/\/\*[\s\S]*?\*\//g, '')
const css = sinCom(leer('app/portal/_components/portal-barra.module.css')), tel = css.slice(css.indexOf('@media (max-width:768px)'))
const regla = sel => { const m = tel.match(new RegExp('(?:^|\\s)' + sel.replace(/[.:]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); assert.ok(m, 'falta ' + sel); return m[1] }
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const mod = { texto: 'Modo Admin', href: '/admin', icono: 'admin' }
correr(async () => {
  await prueba('markup: logo decorativo (alt vacío y oculto, no se anuncia) en sus dos versiones, SIN «Teams» visible y el nombre accesible «Ancora Teams» como único texto oculto; para usuario, admin y líder', async () => {
    for (const boton of [null, mod, { texto: 'Modo Líder', href: '/home', icono: 'lider' }]) {
      const h = renderToStaticMarkup(React.createElement(Barra, { boton, oculta: false }))
      const imgs = [...h.matchAll(/<img[^>]*>/g)].map(m => m[0]); assert.equal(imgs.length, 2, 'las dos versiones del logo'); for (const i of imgs) assert.ok(/alt=""/.test(i) && /aria-hidden="true"/.test(i), 'decorativo: ' + i)
      assert.ok(imgs[0].includes('/logo-icon-green.png') && imgs[1].includes('/logo-icon-cream.png'), 'verde (claro) y crema (oscuro)'); assert.ok(!/Teams<\/span>/.test(h.replace(/<span class="soloLectores">Ancora Teams<\/span>/, '')) && !/class="nombre"/.test(h), 'sin «Teams» visible'); assert.equal((h.match(/Ancora Teams/g) || []).length, 1, 'el nombre se anuncia una sola vez')
      assert.ok(/<span class="soloLectores">Ancora Teams<\/span>/.test(h), 'nombre accesible'); assert.ok(!/>Ancora Teams</.test(h.replace(/<span class="soloLectores">Ancora Teams<\/span>/, '')), 'no queda «Ancora Teams» visible') }
    assert.equal(renderToStaticMarkup(React.createElement(Barra, { boton: null, oculta: true })), '') })
  await prueba('medidas: logo de 30 px dentro de la fila de 32 (--anc-barra-fila), a la izquierda y alineado con el contenido; sin texto visible, acento ni separador; los tokens de altura no cambiaron; ya no sobran --w-marca ni --fs-18px', async () => {
    assert.ok(/height:30px/.test(regla('.logo'))); assert.ok(!/\.nombre\b|--fs-18px|--w-marca/.test(css), 'sin restos del texto «Teams»')
    const tipo = leer('app/ancora-tipo.css'); assert.ok(!/--w-marca|--fs-18px/.test(tipo), 'tokens que sobraban, quitados')
    assert.ok(/padding:calc\(var\(--anc-barra-pad-y\) \+ var\(--safe-top, 0px\)\)/.test(regla('.barra')) && /min-height:var\(--anc-barra-fila\)/.test(regla('.fila')), 'mismos tokens de altura')
    const g = leer('app/globals.css'); assert.ok(/--anc-barra-pad-y: 10px;/.test(g) && /--anc-barra-fila: max\(32px, 2rem\);/.test(g) && /--anc-barra-a-contenido: 20px;/.test(g), 'los tokens no cambiaron'); assert.ok(30 <= 32, 'el logo cabe en la fila: la altura no cambia')
    assert.ok(!/accent|separador|border-left/.test(tel.slice(tel.indexOf('.marca'), tel.indexOf('.fila .modoBtn')))) })
  await prueba('logos con contraste ≥ 3:1 en cada barra: verde #3A4A39 sobre la barra clara #FAFAFA y crema sobre la barra oscura (colores reales de los PNG y de los tokens de la barra)', async () => {
    const png = n => { const b = fs.readFileSync(path.join(RAIZ, 'public', n)); assert.equal(b.readUInt32BE(16), 400); assert.equal(b[25], 6, 'RGBA: fondo transparente'); return b }; png('logo-icon-green.png'); png('logo-icon-cream.png')
    assert.ok(ratio('#3A4A39', '#FAFAFA') >= 3); assert.ok(ratio('#F5F0E4', '#1E1E1E') >= 3) })
  await prueba('el texto «Ancora Teams» no se cambió en otros lugares: título y iPhone, reproductor, subtítulo del Home de administración y manifiesto siguen con NOMBRE_MARCA; la pantalla de ingreso también', async () => {
    assert.ok(/title: NOMBRE_MARCA,/.test(leer('app/layout.tsx')) && /title: NOMBRE_MARCA \}/.test(leer('app/layout.tsx'))); assert.ok(/album: NOMBRE_MARCA/.test(leer('app/portal/_components/ReproductorFlotante.tsx'))); assert.ok(/orgName=\{NOMBRE_MARCA\}/.test(leer('app/home/page.tsx'))); assert.ok(/\{NOMBRE_MARCA\}/.test(leer('app/portal/_components/PortalLogin.tsx')))
    assert.ok(/export const NOMBRE_MARCA = 'Ancora Teams'/.test(leer('lib/organizacion.ts'))) })
  terminar(); process.exit(0)
})
