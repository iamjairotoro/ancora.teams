// Pantalla de carga del teléfono (26 dic 2026): la misma imagen que la apertura en espera (fondo #1b1b1b, logo blanco quieto, sin anillo, barra ni texto), igual en tema claro y oscuro. Reemplaza al anillo dorado con marca verde: cambió A PROPÓSITO por decisión de Claudia. Correr: `node tests/portal/pantalla-arranque.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinCom = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const A = require(resolver(path.join(RAIZ, 'lib/arranque')))
correr(async () => {
  const css = sinCom(leer('components/arranque/arranque.module.css')), t = sinCom(leer('components/arranque/PantallaArranque.tsx')), guion = leer('lib/apertura/guion.ts')
  await prueba('la capa solo existe en teléfono: display:none por defecto y fija a pantalla completa dentro de @media (max-width:768px)', async () => {
    assert.ok(/\.raiz\{ display:none; \}/.test(css)); assert.ok(/@media \(max-width:768px\)\{\s*\.raiz\{ position:fixed;\s*inset:0;/.test(css)); assert.ok(!/min-width/.test(css)) })
  await prueba('es la imagen de la apertura: mismo fondo, el mismo logo blanco a 92 px; nada según el tema; sin anillo, verde, dorado, barra ni animación', async () => {
    assert.ok(/background:#1b1b1b;/.test(css) && guion.includes('background:#1b1b1b') && /\.logo\{ width:92px; height:92px; \}/.test(css) && /L=92,/.test(guion))
    assert.ok(/src=\{LOGO_APERTURA\}/.test(t))
    assert.ok(!/prefers-color-scheme|data-theme|animation|@keyframes|stroke|mask|#[0-9A-F]{6}/.test(css) && !/<svg|<path|logo-icon-green/.test(t)) })
  await prueba('sin texto visible: solo «Cargando» para el lector de pantalla dentro de role="status"; la imagen va oculta al lector', async () => {
    assert.ok(/role="status"/.test(t) && /<span className=\{ui\.soloLector\}>\{T\.cargando\}<\/span>/.test(t) && /cargando: 'Cargando'/.test(leer('lib/textos/arranque.ts')) && /alt="" aria-hidden="true"/.test(t) && !/<p[ >]/.test(t)) })
  await prueba('sale con un fundido de opacity de ≤200 ms (--anc-dur-fast) y no se retiene: se ve desde el primer momento, sin esperas', async () => {
    const h = sinCom(leer('lib/useArranque.ts')), g = leer('app/globals.css')
    assert.ok(/data-fase="saliendo"\]\{ opacity:0; pointer-events:none; transition:opacity var\(--anc-dur-fast\) var\(--ease-out\); \}/.test(css))
    assert.equal(+/--anc-dur-fast: (\d+)ms/.exec(g)[1], A.ARRANQUE_SALIDA_MS); assert.ok(A.ARRANQUE_SALIDA_MS <= 200)
    assert.ok(/useState<FaseArranque>\(activa \? 'visible' : 'fuera'\)/.test(h) && /ARRANQUE_SALIDA_MS/.test(h) && /useArranque\(activa\)/.test(t) && /if \(fase === 'fuera'\) return null/.test(t) && /data-fase=\{fase\}/.test(t)) })
  await prueba('las siete pantallas que la usan; en las de líder no se enciende al navegar ya con sesión', async () => {
    for (const p of ['servicios', 'canciones', 'resumen', 'personas']) assert.ok(sinCom(leer(`app/home/${p}/page.tsx`)).includes('{verificando && <PantallaArranque />}'), p)
  })
  await prueba('home, admin y portal la montan SIEMPRE en el mismo lugar (key="arranque") para que la salida pueda animarse', async () => {
    const home = sinCom(leer('app/home/page.tsx')), admin = sinCom(leer('app/admin/page.tsx')), portal = sinCom(leer('app/portal/_components/PortalApp.tsx'))
    for (const [n, x] of [['home', home], ['admin', admin]]) { assert.ok(/<PantallaArranque key="arranque" activa=\{verifying\} \/>/.test(x), n + ': activa mientras se verifica'); assert.ok(/<PantallaArranque key="arranque" activa=\{false\} \/>/.test(x), n + ': misma posición en la pantalla final'); assert.ok(/Verificando acceso\.\.\./.test(x), n + ': el texto del esqueleto de abajo no cambia'); assert.ok(!/\{verifying && <PantallaArranque/.test(x)) }
    assert.ok(/<PantallaArranque key="arranque" activa \/>/.test(portal) && /<PantallaArranque key="arranque" activa=\{false\} \/>/.test(portal) && /<div className=\{ui\.giro\} role="status" aria-label="Cargando"\/>/.test(portal), 'portal: el giro de escritorio queda y la capa va fuera de la raíz')
    assert.ok(!/noAccess && <PantallaArranque/.test(home + admin), 'sin acceso no se tapa el aviso') })
  terminar()
})
