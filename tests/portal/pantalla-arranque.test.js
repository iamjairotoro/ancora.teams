// Pantalla de arranque del teléfono, variante «Se dibuja» (29 nov 2026): capa fija solo ≤768 px, sin texto visible, anillo SVG que se traza + marca (PNG original como máscara) que se revela, solo se muestra si la carga pasa de 300 ms y completa el trazado
// antes de salir con un fundido de ≤200 ms. Reemplaza a la prueba anterior (anillo CSS que giraba, texto «Verificando acceso…», logo <picture> y aparición inmediata): ese comportamiento cambió A PROPÓSITO por decisión de Claudia. Correr: `node tests/portal/pantalla-arranque.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinCom = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const A = require(resolver(path.join(RAIZ, 'lib/arranque')))
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const razon = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
correr(async () => {
  await prueba('la capa solo existe en teléfono: display:none por defecto y fija a pantalla completa dentro de @media (max-width:768px); sin min-width', async () => {
    const css = sinCom(leer('components/arranque/arranque.module.css'))
    assert.ok(/\.raiz\{ display:none; \}/.test(css)); assert.ok(/@media \(max-width:768px\)\{\s*\.raiz\{ --fondo:#FAFAFA;[^}]*position:fixed;\s*inset:0;/.test(css)); assert.ok(!/min-width/.test(css)); assert.ok(/safe-area-inset-top/.test(css) && /safe-area-inset-bottom/.test(css)) })
  await prueba('el fondo es el de la app según el SISTEMA (claro #FAFAFA / oscuro #1E1E1E, los de ancora-tokens-v5.css), desde el primer pintado (la fase «espera» ya cubre con el fondo); sin degradado azul ni dependencia de la preferencia guardada', async () => {
    const css = sinCom(leer('components/arranque/arranque.module.css')), tok = leer('app/ancora-tokens-v5.css')
    assert.ok(/--fondo:#FAFAFA;/.test(css) && /@media \(max-width:768px\) and \(prefers-color-scheme:dark\)\{\s*\.raiz\{ --fondo:#1E1E1E;/.test(css))
    assert.ok(/--anc-bg:#FAFAFA;/.test(tok) && /--anc-bg:#1E1E1E;/.test(tok), 'los literales siguen siendo los del sistema de diseño')
    assert.ok(!/gradient|#1F2A44|#2E3D5C|data-theme/.test(css), 'nada del azul ni del tema guardado')
    assert.ok(/\.marco\{[^}]*opacity:0;/.test(css) && /data-fase="visible"\] \.marco[^{]*\{ opacity:1; \}/.test(css), 'en «espera» solo se ve el fondo; el logo aparece con «visible»') })
  await prueba('colores del logo: anillo #A8842F claro / #D6B872 oscuro, marca #3A4C3A claro / #A9C4AC oscuro; contraste ≥ 3:1 contra el fondo en ambos temas (el anillo claro llega a 3,35)', async () => {
    const css = sinCom(leer('components/arranque/arranque.module.css'))
    assert.ok(/--anillo:#A8842F; --marca:#3A4C3A;/.test(css) && /--anillo:#D6B872; --marca:#A9C4AC;/.test(css))
    for (const [fg, bg] of [['#A8842F', '#FAFAFA'], ['#3A4C3A', '#FAFAFA'], ['#D6B872', '#1E1E1E'], ['#A9C4AC', '#1E1E1E']]) assert.ok(razon(fg, bg) >= 3, `${fg} sobre ${bg}: ${razon(fg, bg).toFixed(2)}`)
    assert.ok(razon('#A8842F', '#FAFAFA') < 3.4 && razon('#A8842F', '#FAFAFA') > 3.3) })
  await prueba('sin texto visible: solo un texto «Cargando» para el lector de pantalla dentro de role="status"; el logo (aria-hidden) es un anillo SVG con el trazo de la maqueta + la marca (PNG original 400×400) como máscara coloreada', async () => {
    const t = sinCom(leer('components/arranque/PantallaArranque.tsx')), css = sinCom(leer('components/arranque/arranque.module.css')), tx = leer('lib/textos/arranque.ts')
    assert.ok(/role="status"/.test(t) && /<span className=\{ui\.soloLector\}>\{T\.cargando\}<\/span>/.test(t) && /cargando: 'Cargando'/.test(tx) && !/Verificando acceso/.test(tx + t))
    assert.ok(!/<p[ >]/.test(t) && !/<picture|<img/.test(t), 'ni texto visible ni imagen suelta')
    assert.ok(/<path pathLength=\{1\} d="M62\.3 10\.7A62 62 0 1 0 132\.6 59\.1"/.test(t) && /viewBox="10 10 124 124"/.test(t))
    assert.ok(/mask:url\(\/logo-icon-green\.png\)/.test(css) && /background:var\(--marca\)/.test(css))
    const png = fs.readFileSync(path.join(RAIZ, 'public/logo-icon-green.png')); assert.equal(png.readUInt32BE(16), 400); assert.equal(png.readUInt32BE(20), 400) })
  await prueba('animación: trazo (stroke-dashoffset 1→0, 30 % de 5,4 s ≈ 1,6 s, curva .5,0,.2,1), marca que se revela de izquierda a derecha (revela con translateX y marca con el movimiento inverso, curva --anc-ease-drawer) y ciclo con opacity; la excepción del trazo está anotada; todo lo demás es transform u opacity', async () => {
    const raw = leer('components/arranque/arranque.module.css'), css = sinCom(raw)
    assert.ok(/excepción: trazo SVG, no se puede con transform/.test(raw))
    assert.ok(/@keyframes arranqueTraza\{ 0%\{ stroke-dashoffset:1; animation-timing-function:cubic-bezier\(\.5, 0, \.2, 1\); \} 30%, 100%\{ stroke-dashoffset:0; \} \}/.test(css))
    assert.ok(/@keyframes arranqueRevelaA\{ 0%, 12%\{ transform:translateX\(calc\(var\(--marco\) \* -1\)\); animation-timing-function:var\(--anc-ease-drawer\);/.test(css) && /@keyframes arranqueRevelaB\{ 0%, 12%\{ transform:translateX\(var\(--marco\)\);/.test(css))
    assert.ok(/@keyframes arranqueCiclo\{ 0%, 88%\{ opacity:1; \} 97%, 100%\{ opacity:0; \} \}/.test(css))
    const props = new Set(); for (const m of css.matchAll(/@keyframes \w+\{([\s\S]*?\}\s*)\}/g)) for (const p of m[1].matchAll(/([a-z-]+):/g)) props.add(p[1])
    assert.deepEqual([...props].filter(p => p !== 'animation-timing-function').sort(), ['opacity', 'stroke-dashoffset', 'transform']) })
  await prueba('«reducir movimiento»: las animaciones solo existen dentro de prefers-reduced-motion:no-preference (el logo queda completo y quieto) y el fundido de salida usa opacity con --anc-dur-fast', async () => {
    const css = sinCom(leer('components/arranque/arranque.module.css')), g = leer('app/globals.css')
    const fuera = css.replace(/@media \(max-width:768px\) and \(prefers-reduced-motion:no-preference\)\{[\s\S]*?\n\}/, '')
    assert.ok(!/animation:/.test(fuera.replace(/animation-timing-function/g, '')), 'ninguna animation fuera de no-preference')
    assert.ok(/data-fase="saliendo"\]\{ opacity:0; pointer-events:none; transition:opacity var\(--anc-dur-fast\) var\(--ease-out\); \}/.test(css))
    assert.equal(+/--anc-dur-fast: (\d+)ms/.exec(g)[1], A.ARRANQUE_SALIDA_MS, 'la constante de JS es el token'); assert.ok(A.ARRANQUE_SALIDA_MS <= 200) })
  await prueba('tiempos: solo se muestra tras 300 ms; una vez visible se mantiene hasta completar el trazado (~1,6 s); sin logo visible o con «reducir movimiento» sale al tiro', async () => {
    assert.equal(A.ARRANQUE_ESPERA_MS, 300); assert.equal(A.ARRANQUE_TRAZO_MS, 1600)
    const e = (o) => A.esperaAntesDeSalir({ fase: 'visible', ahora: 5000, desde: 5000, reducido: false, ...o })
    assert.equal(e({}), 1600, 'recién visible: falta todo el trazado'); assert.equal(e({ ahora: 5600 }), 1000); assert.equal(e({ ahora: 6600 }), 0); assert.equal(e({ ahora: 9000 }), 0, 'carga larga: sale al tiro')
    assert.equal(e({ fase: 'espera' }), 0, 'la carga fue más rápida que 300 ms: el logo nunca apareció'); assert.equal(e({ reducido: true }), 0) })
  await prueba('un solo hook compartido: useArranque (espera 300 ms → visible; al terminar, espera el trazado → saliendo → fuera) lo usa PantallaArranque y esta en los cuatro sitios SIEMPRE en el mismo lugar (key="arranque") para que la salida pueda animarse', async () => {
    const h = sinCom(leer('lib/useArranque.ts')), pa = sinCom(leer('components/arranque/PantallaArranque.tsx'))
    assert.ok(/setTimeout\(\(\) => \{ r\.desde = performance\.now\(\); poner\('visible'\) \}, ARRANQUE_ESPERA_MS\)/.test(h) && /esperaAntesDeSalir\(/.test(h) && /ARRANQUE_SALIDA_MS/.test(h) && /prefers-reduced-motion: reduce/.test(h))
    assert.ok(/useArranque\(activa\)/.test(pa) && /if \(fase === 'fuera'\) return null/.test(pa) && /data-fase=\{fase\}/.test(pa))
    const pagina = sinCom(leer('app/page.tsx')), home = sinCom(leer('app/home/page.tsx')), admin = sinCom(leer('app/admin/page.tsx')), portal = sinCom(leer('app/portal/_components/PortalApp.tsx'))
    assert.ok(/<PantallaArranque activa \/>/.test(pagina) && /animate-spin/.test(pagina), '/: siempre activa (es solo tránsito)')
    for (const [n, x] of [['home', home], ['admin', admin]]) { assert.ok(/<PantallaArranque key="arranque" activa=\{verifying\} \/>/.test(x), n + ': activa mientras se verifica'); assert.ok(/<PantallaArranque key="arranque" activa=\{false\} \/>/.test(x), n + ': misma posición en la pantalla final'); assert.ok(/Verificando acceso\.\.\./.test(x), n + ': el texto del esqueleto de abajo no cambia'); assert.ok(!/\{verifying && <PantallaArranque/.test(x)) }
    assert.ok(/<PantallaArranque key="arranque" activa \/>/.test(portal) && /<PantallaArranque key="arranque" activa=\{false\} \/>/.test(portal) && /<div className=\{ui\.giro\} role="status" aria-label="Cargando"\/>/.test(portal), 'portal: el giro de escritorio queda y la capa va fuera de la raíz')
    assert.ok(!/noAccess && <PantallaArranque/.test(home + admin), 'sin acceso no se tapa el aviso') })
  terminar()
})
