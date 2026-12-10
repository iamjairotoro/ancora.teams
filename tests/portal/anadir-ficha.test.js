// «Añadir» en Herramientas del equipo (teléfono): una ficha más, del mismo tamaño y estilo que las demás, PRIMERA de la fila (líder y administrador comparten VistaEquipo); no ocupa el ancho completo; zona táctil de 44 px (la de .anc-bt).
// Y el anillo de foco: tras CERRAR una ventana con un toque el botón no queda con el anillo negro (data-foco-puntero); con teclado el anillo sigue. El recorrido real lo hace tests/e2e-menus/anadir-ficha.js. Correr: `node tests/portal/anadir-ficha.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const fs = require('fs'), path = require('path')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), plano = t => t.replace(/\s+/g, ' ')
correr(async () => {
  await prueba('«Añadir» va PRIMERO dentro de las herramientas (antes de las fichas), con la misma clase base (fichaHerr + anc-bt--s) y el ícono +', async () => {
    const V = plano(leer('components/servicio-movil/VistaEquipo.tsx')), i = V.indexOf('<div className={ui.fichasHerr}>'), a = V.indexOf('{p.onAnadirHerramienta && <button'), m = V.indexOf('{p.herramientas.map(')
    assert.ok(i > 0 && a > i && m > a, 'orden: contenedor → Añadir → fichas'); assert.ok(V.includes('className={`${ui.fichaHerr} ${ui.fichaHerrAnadir} anc-bt anc-bt--s`}') && V.includes('<Plus className="anc-bt__ico"') && V.includes('{T.anadirHerramienta}')) })
  await prueba('no ocupa el ancho completo: ya no hay grid-column en .fichaHerrAnadir; la rejilla de 2 columnas es la misma y todo vive en ≤ 768 px', async () => {
    const c = plano(leer('components/servicio-movil/pantallas.module.css')); assert.ok(!/fichaHerrAnadir\{[^}]*grid-column/.test(c) && /\.fichasHerr\{ display:grid; grid-template-columns:repeat\(2, minmax\(0, 1fr\)\);/.test(c))
    const b = plano(leer('app/ancora-boton.css')); assert.ok(/@media \(max-width:768px\) \{ \.anc-bt\.anc-bt \{/.test(b) && /top:calc\(\(var\(--anc-btn-alto\) - var\(--anc-btn-toque\)\) \/ 2\); height:var\(--anc-btn-toque\)/.test(b), 'la zona táctil de .anc-bt (--anc-btn-toque) la comparten todas las fichas') })
  await prueba('anillo de foco: solo con teclado. Tras un toque, el foco devuelto lleva data-foco-puntero (sin anillo) hasta perder el foco o pulsar una tecla; con teclado no se marca', async () => {
    const ev = {}, doc = { addEventListener: (t, f) => { (ev[t] = ev[t] || []).push(f) }, removeEventListener: () => {} }; global.document = doc
    const { enfocarSegunEntrada } = require(resolver(path.join(RAIZ, 'lib/entradaPuntero')))
    const el = () => { const at = {}, l = {}; return { at, l, focus() { this.enfocado = true }, setAttribute(k) { at[k] = '' }, removeAttribute(k) { delete at[k] }, addEventListener(t, f) { l[t] = f }, removeEventListener() {} } }
    const disparar = t => (ev[t] || []).forEach(f => f())
    disparar('pointerdown'); let a = el(); enfocarSegunEntrada(a); assert.ok(a.enfocado && 'data-foco-puntero' in a.at, 'tras un toque: sin anillo'); disparar('keydown'); assert.ok(!('data-foco-puntero' in a.at), 'una tecla lo quita')
    disparar('keydown'); a = el(); enfocarSegunEntrada(a); assert.ok(a.enfocado && !('data-foco-puntero' in a.at), 'con teclado: el anillo sigue')
    disparar('pointerdown'); a = el(); enfocarSegunEntrada(a); a.l.blur(); assert.ok(!('data-foco-puntero' in a.at), 'al perder el foco se quita'); delete global.document
    const b = plano(leer('app/ancora-boton.css')); assert.ok(b.includes('.anc-bt.anc-bt:focus-visible { outline:2px solid var(--anc-ink); outline-offset:2px; }') && b.includes('.anc-bt.anc-bt[data-foco-puntero]:focus-visible { outline:0; }'), 'el anillo de teclado (2 px, --anc-ink) se conserva')
    assert.ok(plano(leer('components/Presente.tsx')).includes('enfocarSegunEntrada(el, { preventScroll: true })')) })
  terminar(); process.exit(0)
})
