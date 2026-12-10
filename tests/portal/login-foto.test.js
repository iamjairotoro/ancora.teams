// /login con el diseño de la entrada del portal sobre la foto: sin tarjeta, marca centrada, botón píldora de 52 px abajo, velo en degradado. Solo aspecto: la lógica (cookie «next», Google, error «not-member») no cambió. Sin red. Correr: `node tests/portal/login-foto.test.js`
// El contraste real sobre la foto lo mide tests/e2e-menus/login-contraste.js (Chrome).
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const tsx = leer('app/login/page.tsx'), css = leer('app/login/login.module.css')
correr(async () => {
  await prueba('sin tarjeta blanca: reutiliza los estilos de la entrada del portal (acceso.module.css), con marca, botón píldora y ayuda; el logo es la versión clara', async () => {
    assert.ok(!/background:\s*'white'|borderRadius: 14|maxWidth: 320/.test(tsx), 'ya no hay tarjeta blanca'); assert.ok(/import acceso from '@\/app\/portal\/_components\/acceso\/acceso\.module\.css'/.test(tsx))
    for (const c of ['entrada', 'centro', 'marca', 'marcaLogo', 'marcaNombre', 'marcaOrg', 'accion', 'entrar', 'entradaAyuda', 'entradaAviso']) assert.ok(new RegExp('acceso\\.' + c + '\\b').test(tsx), c)
    assert.ok(/src="\/logo-icon-cream\.png" alt="Áncora"/.test(tsx) && !/logo-icon-green/.test(tsx)); assert.ok(/\{NOMBRE_MARCA\}/.test(tsx) && /\{NOMBRE_ORG\}/.test(tsx))
    assert.ok(tsx.indexOf('{NOMBRE_MARCA}') < tsx.indexOf('{NOMBRE_ORG}') && tsx.indexOf('{NOMBRE_ORG}') < tsx.indexOf('<button')) })
  await prueba('la foto sigue de fondo (ui.fondo) con un velo en DEGRADADO encima y el contenido por encima del velo', async () => {
    assert.ok(/<div className=\{ui\.fondo\}>\s*(?:\{\}\s*)?<div className=\{ui\.velo\}/.test(tsx) && /className=\{`\$\{acceso\.entrada\} \$\{ui\.contenido\}`\}/.test(tsx))
    assert.ok(/\.velo\{[^}]*position:absolute; inset:0; background:linear-gradient\(180deg, rgba\(0,0,0,0\.\d+\)/.test(css), 'degradado'); assert.ok(/\.contenido\{ position:relative; \}/.test(css)); assert.ok(!/rgba\(0,0,0,0\.55\)'\}\}/.test(tsx), 'sin el velo plano de antes') })
  await prueba('la lógica y los textos no cambiaron: cookie de «next», OAuth con Google, error de «not-member», ayuda y botón', async () => {
    for (const x of ["searchParams.get('error') === 'not-member'", 'Tu cuenta de Google no está registrada en el equipo. Contacta al administrador.', "document.cookie = `ancora-next=${encodeURIComponent(next)}; path=/; max-age=600; samesite=lax`", "provider: 'google'", 'redirectTo: `${window.location.origin}/auth/callback`', "'Conectando...'", "'Continuar con Google'", 'Solo miembros del equipo Áncora pueden acceder.', "import { supabase } from '@/lib/supabase'"]) assert.ok(tsx.includes(x), x) })
  await prueba('botón de 52 px, píldora y ancho completo (del CSS del portal); en la entrada: safe areas, 100dvh y ~400 px en escritorio', async () => {
    const a = leer('app/portal/_components/acceso/acceso.module.css'); assert.ok(/\.entrar\{[^}]*min-height:max\(52px, 3\.25rem\)[^}]*border-radius:999px/.test(a)); assert.ok(/\.entrada\{[^}]*--safe-top[^}]*--safe-bottom/.test(a) && /min-height:100dvh/.test(a) && /max-width:25rem/.test(a)) })
  terminar(); process.exit(0)
})
