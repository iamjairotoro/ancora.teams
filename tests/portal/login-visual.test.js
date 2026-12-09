// Entrada del portal (PortalLogin): rediseño visual sin tarjeta. Solo aspecto: la lógica de Google, la cookie, el aviso de error y los textos de apoyo no cambian. Sin red. Correr: `node tests/portal/login-visual.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const tsx = leer('app/portal/_components/PortalLogin.tsx'), css = leer('app/portal/_components/acceso/acceso.module.css')
const regla = sel => { const m = css.match(new RegExp('(?:^|\\n)' + sel.replace(/[.:]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); assert.ok(m, 'falta ' + sel); return m[1] }
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const color = (txt, prop) => { const m = txt.match(new RegExp('(?:^|[;\\s])' + prop + ':\\s*(#[0-9A-Fa-f]{6})')); assert.ok(m, prop); return m[1] }
correr(async () => {
  await prueba('sin tarjeta blanca ni título «Mi espacio Áncora»: marca (logo, NOMBRE_MARCA y NOMBRE_ORG) arriba y el botón abajo; el fondo sigue siendo TexBg', async () => {
    assert.ok(!/ui\.(tarjeta|sub)\b/.test(tsx) && !/Mi espacio/.test(tsx) && !/background:\s*'?white|#fff/i.test(tsx)); assert.ok(/<TexBg className="min-h-screen">/.test(tsx))
    assert.ok(/\{NOMBRE_MARCA\}/.test(tsx) && /\{NOMBRE_ORG\}/.test(tsx) && /import \{ NOMBRE_MARCA, NOMBRE_ORG \} from '@\/lib\/organizacion'/.test(tsx))
    assert.ok(tsx.indexOf('{NOMBRE_MARCA}') < tsx.indexOf('{NOMBRE_ORG}') && tsx.indexOf('{NOMBRE_ORG}') < tsx.indexOf('<button')) })
  await prueba('logo: la versión CLARA que ya existe (logo-icon-cream.png), sin recolorear; el verde no se ve sobre el negro', async () => {
    assert.ok(/src="\/logo-icon-cream\.png" alt="Áncora"/.test(tsx) && !/logo-icon-green/.test(tsx)); assert.ok(fs.existsSync(path.join(RAIZ, 'public/logo-icon-cream.png'))); assert.ok(!/filter\s*:|mask|mix-blend/.test(regla('.marcaLogo'))) })
  await prueba('la lógica no cambió: Google, cookie de un solo uso, redirección, precarga, error de conexión, aviso del servidor y los textos de apoyo y del botón', async () => {
    for (const x of ["provider: 'google'", "document.cookie = `ancora-next=${encodeURIComponent('/portal')}; path=/; max-age=600; samesite=lax`", 'redirectTo: `${window.location.origin}/auth/callback`', 'No se pudo abrir Google. Revisa tu conexión e intenta de nuevo.', "'Abriendo Google…'", "'Continuar con Google'", 'Entra con el correo registrado en el equipo Áncora.', '{(notice || error) && <div className={ui.entradaAviso}>{notice || error}</div>}', 'onPointerEnter={precargarSupabase} onFocus={precargarSupabase} onTouchStart={precargarSupabase} disabled={loading}', '<img src="/google-g.svg"']) assert.ok(tsx.includes(x), x) })
  await prueba('botón: píldora, 52 px de alto, ancho completo; en escritorio el contenido tiene ~400 px (25rem) y el botón NO se estira', async () => {
    const b = regla('.entrar'); assert.ok(/min-height:max\(52px, 3\.25rem\)/.test(b) && /border-radius:999px/.test(b) && /width:100%/.test(b))
    assert.ok(/@media \(min-width:769px\)[\s\S]*\.marca, \.accion\{ width:100%; max-width:25rem; \}/.test(css), 'ancho máximo en escritorio') })
  await prueba('safe areas del iPhone (arriba, abajo, lados), pantalla baja sin montarse (min-height, no height) y alcance del pulgar (marca arriba, botón abajo)', async () => {
    const e = regla('.entrada'); for (const s of ['--safe-top', '--safe-bottom', '--safe-left', '--safe-right']) assert.ok(e.includes(s), s); assert.ok(/min-height:100dvh/.test(e) && !/[^-]height:\s*100/.test(e) && /justify-content:space-between/.test(e)); assert.ok(!/@media \(max-height/.test(css), 'ya no hay un ajuste aparte para pantallas bajas: el centrado ya respeta el espacio útil'); assert.ok(/gap:2rem/.test(e), 'separación mínima entre la marca y el botón (pantallas bajas)') })
  await prueba('la marca va centrada en el espacio útil, un poco por encima de la mitad (≈ 40 %: 9 partes de aire arriba, 11 abajo); el botón y la ayuda siguen anclados abajo; en escritorio el conjunto se centra', async () => {
    assert.ok(/<div className=\{ui\.centro\}>\s*<div className=\{ui\.marca\}>/.test(tsx) && tsx.indexOf('ui.centro') < tsx.indexOf('ui.accion'))
    const c = regla('.centro'); assert.ok(/flex:1 1 auto/.test(c) && /flex-direction:column/.test(c)); assert.ok(/\.centro::before\{ content:''; flex:9 1 0; \}/.test(css) && /\.centro::after\{ content:''; flex:11 1 0; \}/.test(css))
    assert.ok(/padding:calc\(1\.5rem \+ var\(--safe-top\)\)/.test(regla('.entrada')), 'el centrado cuenta desde la zona segura de arriba, no desde un relleno grande'); assert.ok(/@media \(min-width:769px\)[\s\S]*\.centro\{ flex:none; \}/.test(css) && /@media \(min-width:769px\)[\s\S]*justify-content:center/.test(css)) })
  await prueba('contraste (calculado): texto de marca, secundario, ayuda y botón ≥ 4,5:1 sobre el negro #111; borde del botón ≥ 3:1; deshabilitado/cargando con colores EXPLÍCITOS ≥ 4,5:1', async () => {
    const N = '#111111'; assert.ok(ratio(color(regla('.marcaNombre'), 'color'), N) >= 4.5); assert.ok(ratio(color(regla('.marcaOrg'), 'color'), N) >= 4.5); assert.ok(ratio(color(regla('.entradaAyuda'), 'color'), N) >= 4.5)
    const b = regla('.entrar'); assert.ok(ratio(color(b, 'color'), color(b, 'background')) >= 4.5, 'texto del botón'); assert.ok(ratio(b.match(/border:[^;]*(#[0-9A-Fa-f]{6})/)[1], N) >= 3, 'borde')
    const d = regla('.entrar:disabled'); assert.ok(/background:#/.test(d) && /color:#/.test(d) && !/opacity/.test(d), 'deshabilitado explícito, sin opacity'); assert.ok(ratio(color(d, 'color'), color(d, 'background')) >= 4.5, 'texto deshabilitado')
    const a = regla('.entradaAviso'); assert.ok(ratio(color(a, 'color'), color(a, 'background')) >= 4.5, 'aviso de error') })
  await prueba('lo demás no se tocó: «Enlace no válido» sigue con su tarjeta; las clases de la tarjeta vieja ya no existen en el CSS', async () => {
    const l = leer('app/portal/_components/PortalLinkInvalid.tsx'); assert.ok(/ui\.tarjeta/.test(l) && /ui\.ir/.test(l)); for (const c of ['.tarjeta', '.titulo', '.texto', '.ir']) regla(c); assert.ok(!/(^|\n)\.(google|pie|sub|aviso|logo)\b/.test(css)) })
  terminar(); process.exit(0)
})
