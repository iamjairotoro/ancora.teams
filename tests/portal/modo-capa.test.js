// Capa «Cambiando a Modo …» al cambiar de modo (components/modo/BotonModo.tsx, lib/capaModo.ts): lógica pura con temporizadores falsos + comprobaciones de cómo la usa la pantalla. El comportamiento en navegador (ruta lenta y rápida) lo mide
// tests/e2e-menus/modo-capa.js. Sin red. Correr: `node tests/portal/modo-capa.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const C = require(resolver(path.join(RAIZ, 'lib/capaModo'))), { TEXTOS_CAPA_MODO: T } = require(resolver(path.join(RAIZ, 'lib/textos/modo')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const dormir = ms => new Promise(r => setTimeout(r, ms))
correr(async () => {
  await prueba('la capa espera 150 ms: antes no se muestra (si la pantalla nueva llega antes, nunca parpadea) y a los 150 ms sí', async () => {
    assert.equal(C.CAPA_ESPERA_MS, 150); let n = 0; C.programarCapa(() => { n++ }); await dormir(110); assert.equal(n, 0, 'a los 110 ms todavía no'); await dormir(80); assert.equal(n, 1, 'a los ~190 ms ya, una sola vez'); await dormir(100); assert.equal(n, 1) })
  await prueba('cancelar (navegación cancelada o botón desmontado) evita la capa', async () => { let n = 0; const cancelar = C.programarCapa(() => { n++ }, 30); cancelar(); await dormir(80); assert.equal(n, 0) })
  await prueba('texto: «Cambiando a Modo Usuario…», «… Modo Admin…» y «… Modo Líder…» (el texto sale del propio botón)', async () => {
    assert.equal(T.cambiandoA('Modo Usuario'), 'Cambiando a Modo Usuario…'); assert.equal(T.cambiandoA('Modo Admin'), 'Cambiando a Modo Admin…'); assert.equal(T.cambiandoA('Modo Líder'), 'Cambiando a Modo Líder…')
    assert.ok(/\{T\.cambiandoA\(modo\.texto\)\}/.test(leer('components/modo/BotonModo.tsx'))) })
  await prueba('el botón: al tocar enciende el anillo al instante y programa la capa; el tope de 12 s, «volver atrás» y desmontar la apagan; la capa va en document.body (ningún ancestro la recorta) y se anuncia como estado', async () => {
    const s = leer('components/modo/BotonModo.tsx')
    assert.ok(/setYendo\(true\)\s*cancelarCapa\.current\?\.\(\); cancelarCapa\.current = programarCapa\(\(\) => setCapa\(true\)\)/.test(s), 'anillo y capa desde el mismo toque')
    assert.ok(/setTimeout\(\(\) => \{ setYendo\(false\); setCapa\(false\) \}, INDICADOR_MAX_MS\)/.test(s) && /if \(e\.persisted\) \{ setYendo\(false\); setCapa\(false\) \}/.test(s) && /cancelarCapa\.current\?\.\(\) \}/.test(s))
    assert.ok(/createPortal\(/.test(s) && /document\.body/.test(s) && /role="status" aria-live="polite"/.test(s) && /\{capa && createPortal/.test(s), 'solo existe tras la espera')
    assert.ok(/<a href=\{modo\.href\}/.test(s) && !/preventDefault\(\)/.test(s), 'la navegación sigue siendo la de siempre (sin cambiar lógica ni sesión)') })
  await prueba('el CSS: a pantalla completa, por debajo del arranque y por encima de todo lo demás (--z-ventana), con safe areas, suave, y quieta con «reducir movimiento»; el escritorio del botón no cambió', async () => {
    const css = leer('components/modo/modo.module.css'), r = sel => { const m = css.match(new RegExp('(?:^|\\n)\\' + sel + '\\{([^}]*)\\}')); assert.ok(m, sel); return m[1] }
    const c = r('.capa'); assert.ok(/position:fixed; inset:0/.test(c) && /z-index:var\(--z-ventana\)/.test(c) && /--safe-top/.test(c) && /--safe-bottom/.test(c) && /animation:modo-capa-entra/.test(c))
    assert.ok(/background:var\(--anc-bg\);/.test(c) && !/color-mix|rgba|transparent/.test(c.split('animation')[0]), 'fondo OPACO: no se transparenta el contenido de detrás')
    assert.ok(/prefers-reduced-motion:reduce\)\{ \.capa\{ animation:none; \} \.capaRueda\{ animation:none; \} \}/.test(css)); assert.ok(!/(^|[^\w-])\d{2,}px/.test(c + r('.capaRueda')), 'sin px sueltos')
    const antes = css.slice(0, css.indexOf('@media (max-width:768px)')); assert.ok(!/data-yendo|:active/.test(antes), 'el anillo y el encogido del botón siguen solo en teléfono') })
  terminar(); process.exit(0)
})
