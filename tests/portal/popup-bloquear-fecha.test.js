// La ventana «Bloquear [fecha]» (motivo obligatorio, teléfono): rediseño compacto SIN cambiar la lógica. Correr: `node tests/portal/popup-bloquear-fecha.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = f => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const H = sinComentarios('components/home/HojaFecha.tsx'), V = sinComentarios('components/ventanas/VentanaCentrada.tsx'), VC = leer('components/ventanas/ventanas.module.css'), FC = leer('components/home/fecha-flujo.module.css'), T = sinComentarios('lib/textos/bloqueoFecha.ts')
correr(async () => {
  await prueba('usa VentanaCentrada con la versión compacta, una sola línea de apoyo (una frase) y el campo de 2 líneas', async () => {
    assert.ok(/<VentanaCentrada controlada sinIcono titulo=\{T\.motivoTitulo\(dia\(fecha\)\)\} texto=\{equipos\.length === 1 \? T\.motivoApoyoUno : T\.motivoApoyoVarios\} compacta/.test(H))
    assert.ok(T.includes("motivoApoyoVarios: 'Tus líderes verán el motivo.'") && T.includes("motivoApoyoUno: 'Tu líder verá el motivo.'")); assert.ok(/rows=\{2\}/.test(H) && !/rows=\{3\}/.test(H))
    assert.ok(/maxLength=\{MOTIVO_MAX\}/.test(H) && /const \[texto, setTexto\] = useState\(inicial\), ok = puedeGuardarMotivo\(texto, editando \? inicial : null\), cuenta = contadorMotivo\(texto\)/.test(H), 'el límite y el contador son los de siempre') })
  await prueba('la lógica no cambió: motivo obligatorio (botón apagado sin motivo), mismos botones, mismos textos de ayuda y de error', async () => {
    assert.ok(/\{ texto: T\.volver, onClick: onVolver \}, \{ texto: T\.bloquear, primario: true, desactivado: !ok, onClick: \(\) => \{ if \(ok\) onGuardar\(texto\.trim\(\)\) \} \}/.test(H))
    assert.ok(/T\.motivoSinCambios : T\.motivoAyuda/.test(H)); assert.ok(T.includes("motivoAyuda: 'Escribe un motivo para poder bloquear.'") && T.includes("noSePudoGuardar: 'No se pudo guardar. Intenta de nuevo.'")); assert.ok(/error=\{error\}/.test(H)) })
  await prueba('«Escribe un motivo para poder bloquear» es una ayuda pequeña bajo el campo (antes de los chips), junto al contador', async () => {
    const i = H.indexOf('<textarea'), a = H.indexOf('ui.pieCampo'), c = H.indexOf('ui.chips'); assert.ok(i > 0 && a > i && c > a, 'campo → ayuda → chips'); assert.ok(/\.ayudaMotivo\{[^}]*font-size:(var\(--fs-p75rem\)|0?\.75rem)/.test(FC)) })
  await prueba('chips pequeños en una fila (32 px visibles, toque de 44 px) con borde de control; los 4 motivos de siempre', async () => {
    assert.ok(/\.chipMotivo\{[^}]*height:2rem/.test(FC) && /\.chipMotivo::after\{[^}]*inset:-0\.375rem 0/.test(FC) && /\.chipMotivo\{[^}]*var\(--anc-borde-control\)/.test(FC)); assert.ok(/MOTIVOS_RAPIDOS\.map\(m => <button key=\{m\} type="button" className=\{ui\.chipMotivo\} onClick=\{\(\) => setTexto\(m\)\}>/.test(H)) })
  await prueba('botones: ambos con 44 px, «Volver» más liviano (solo borde) y «Bloquear fecha» el principal; solo tokens --anc-*', async () => {
    assert.ok(/\.compacta \.botones > :global\(\.anc-bt\)\{[^}]*min-height:44px/.test(VC) && /anc-bt--s\):not\(:disabled\)\{ background:transparent; box-shadow:inset 0 0 0 1px var\(--anc-borde-control\)/.test(VC))
    const nuevo = VC.slice(VC.indexOf('Versión compacta')); assert.ok(!/#[0-9a-f]{3,8}\b|rgb\(/i.test(nuevo), 'sin colores sueltos'); assert.ok(/@media \(max-width:768px\)\{/.test(nuevo), 'solo teléfono'); assert.ok(/width:min\(20rem, 100%\)/.test(nuevo), 'ancho máximo razonable con los márgenes del velo (1 rem)') })
  await prueba('lo demás no cambia: sin `compacta`, VentanaCentrada es la de siempre (clase solo si se pide); la ventana del motivo es la única que la pide', async () => {
    assert.ok(/compacta = false/.test(V) && /\$\{compacta \? ui\.compacta : ''\}/.test(V)); const usos = []; for (const d of ['components', 'app']) { const rec = p => fs.readdirSync(p, { withFileTypes: true }).forEach(e => { const q = path.join(p, e.name); if (e.isDirectory()) rec(q); else if (/\.tsx$/.test(e.name) && /<VentanaCentrada[^>]*\bcompacta\b/.test(fs.readFileSync(q, 'utf8'))) usos.push(q) }); rec(path.join(RAIZ, d)) }
    assert.equal(usos.length, 1); assert.ok(usos[0].endsWith('components/home/HojaFecha.tsx')) })
  terminar(); process.exit(0)
})
