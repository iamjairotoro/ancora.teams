// Etapa C2 (pantalla): el editor móvil de acordes. Se dibuja de verdad (react-dom/server) y se revisa su código: nada se guarda hasta Guardar, mensajes, campos de 16 px, áreas de 44 px, entrada solo en teléfono y para administración.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx'), b]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const Editor = require(path.join(RAIZ, 'components/canciones/EditorCancionMovil.tsx')).default, ModoAcordes = require(path.join(RAIZ, 'components/canciones/ModoAcordes.tsx')).default, Barra = require(path.join(RAIZ, 'components/canciones/BarraAcordes.tsx')).default
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const fuente = sinComentarios(leer('components/canciones/EditorCancionMovil.tsx'))
const css = leer('components/canciones/editor-cancion-movil.module.css')

correr(async () => {
  await prueba('se dibuja como diálogo de pantalla completa con Cancelar y Guardar; mientras carga, Guardar está desactivado y no hay modos ni campos', () => {
    const h = renderToStaticMarkup(React.createElement(Editor, { songId: 'x', titulo: 'Grande es tu fidelidad', onCerrar() {}, onGuardado() {} }))
    assert.ok(/role="dialog"[^>]*aria-modal="true"[^>]*aria-label="Grande es tu fidelidad"/.test(h)); assert.ok(h.includes('‹ Cancelar') && h.includes('>Guardar<')); assert.ok(/<button[^>]*disabled=""[^>]*>Guardar<\/button>/.test(h)); assert.ok(!h.includes('<textarea') && !h.includes('<select')) })
  await prueba('NADA se guarda hasta pulsar Guardar: solo hay dos peticiones en todo el editor (leer al abrir y guardar) y ninguna dentro de los manejadores que cambian el documento', () => {
    assert.equal((fuente.match(/fetch\(/g) || []).length, 2); assert.ok(/const cargar = useCallback\(async \(\) => \{[\s\S]*?fetch\(`\/api\/admin\/canciones\/acordes\?id=/.test(fuente))
    assert.ok(/const guardar = async \(publicar = true\) => \{[\s\S]*?fetch\('\/api\/admin\/canciones\/acordes', \{ method: 'POST'/.test(fuente))
    for (const f of ['useEdicionLetra.ts', 'ModoLetra.tsx', 'ModoAcordes.tsx', 'BarraAcordes.tsx', 'RepeticionParte.tsx', 'nueva/MenuParte.tsx', 'nueva/HojaNombreParte.tsx']) assert.ok(!/fetch\(|supabase|localStorage|sendBeacon/.test(fs.readFileSync(path.join(RAIZ, 'components/canciones', f), 'utf8')), f + ' no llama a la red')
    for (const nombre of ['letra', 'alDeshacer', 'insertarSeccion', 'pedirTono', 'cancelar']) { const m = new RegExp(`const ${nombre} = [\\s\\S]*?\\n  (?=const |useEffect|\\n)`).exec(fuente); assert.ok(m, nombre); assert.ok(!/fetch\(/.test(m[0]), nombre + ' no llama a la red') }
    assert.ok(!/localStorage|sessionStorage|navigator\.sendBeacon/.test(fuente), 'ni siquiera un borrador a escondidas') })
  await prueba('mensajes: sin tono, Guardar muestra «Para guardar con acordes, elige el tono de la canción» y no envía nada; Cancelar con cambios pregunta «¿Descartar los cambios?»; cambiar el tono con acordes pide confirmación', () => {
    assert.ok(/if \(!tono\) \{ setError\(T\.faltaTono\);[^}]*\}\s*[\s\S]*?return \}/.test(fuente) && /const guardar[\s\S]*?if \(!tono\)[\s\S]*?return[\s\S]*?setGuardando\(true\)/.test(fuente), 'se corta antes de guardar')
    assert.ok(fuente.includes("const salirDe = nueva ? nueva.onDatos : onCerrar") && fuente.includes("const cancelar = () => (sucio ? setDialogo({ tipo: 'salir' }) : salir())"), 'sin `nueva`, salir ES onCerrar: Cancelar se comporta como siempre'); assert.ok(/if \(doc\.anclas\.length \|\| doc\.interludios\.length\) setDialogo\(\{ tipo: 'tono', a \}\)/.test(fuente))
    assert.ok(fuente.includes('T.cambiarTonoCuerpo(tono, dialogo.a)') && fuente.includes('T.cambiarTonoSi') && fuente.includes('T.descartar')); const t = leer('lib/textos/editorAcordes.ts')
    assert.ok(t.includes("'Para guardar con acordes, elige el tono de la canción'") && t.includes("'¿Descartar los cambios?'")); assert.ok(t.includes('quitados: (n: number) => (n === 1 ?') && t.includes('Se quitaron ${n} acordes')) })
  await prueba('Deshacer y Rehacer: botones de 44 px conectados al historial; una foto por acción; el aviso «Se quitaron N acordes» sale de la edición', () => {
    assert.ok(/aria-label=\{T\.deshacer\} disabled=\{!puedeDeshacer\(hist\)\} onClick=\{alDeshacer\}/.test(fuente) && /aria-label=\{T\.rehacer\} disabled=\{!puedeRehacer\(hist\)\} onClick=\{alRehacer\}/.test(fuente))
    assert.ok(fuente.includes('setHist(h => (paso ? registrarLinea(h, d, paso.clave, paso.base) : registrar(h, d)))') && fuente.includes('else if (info) avisarQuitados(info.q)') && !fuente.includes('cambiarTexto(')); assert.ok(/\.icono\{[^}]*min-height:44px;[^}]*min-width:44px/.test(css)) })
  await prueba('campos y toques: el selector del tono y el cuadro de la letra miden 16 px literal; modos, chips, botones y diálogos miden 44 px o más; sin maximum-scale ni user-scalable=no', () => {
    assert.ok(/\.tono select\{[^}]*font-size:16px/.test(css) && /\.campo > textarea[^{]*\{[^}]*font-size:16px/.test(leer('components/canciones/modo-letra.module.css')))      // medido en el navegador: 16 px (menos haría zoom en el iPhone)
    for (const clase of ['\\.texto', '\\.notacion button', '\\.modoTexto', '\\.encabezados button', '\\.volver', '\\.botones button', '\\.tono select']) assert.ok(new RegExp(`${clase}\\{[^}]*min-height:44px`).test(css), clase)
    assert.ok(!/maximum-scale|user-scalable/i.test(fuente + css + leer('lib/textos/editorAcordes.ts'))); assert.ok(!/en vivo|al instante/i.test(fuente + leer('lib/textos/editorAcordes.ts'))) })
  await prueba('el selector de tono ofrece «Sin tono» y los tonos de lib/tonos.ts (mayores y menores); los encabezados se insertan en la línea del cursor sin tocar los acordes de antes (la regla de posición de siempre)', () => {
    assert.ok(fuente.includes("import { opcionesDeTono } from '@/lib/tonos'") && fuente.includes('{opcionesDeTono(tono, inicial?.tono).map(t => <option key={t} value={t}>{t}</option>)}') && fuente.includes('{T.sinTono}'))
    assert.ok(/insertarEncabezado\(d, l \? l\.ini : d\.texto\.length, tipo\)/.test(leer('components/canciones/useEdicionLetra.ts')) && /letra\.parte\(tipo\)/.test(fuente) && !/agregarSeccionInstrumental|aplicarEdicion/.test(fuente)) })
  await prueba('la entrada del editor («Editar») solo aparece en teléfono y para administración; el escritorio y la tableta quedan como estaban', () => {
    const p = leer('components/canciones/CancionesPanel.tsx')
    assert.ok(p.includes('{telefono && isAdmin && ficha.listo && ') && p.includes('className="anc-fichaEditar" onClick={()=>editar(selectedSong)}') && p.includes('else if (telefono) { if (isAdmin) abrirEditorAcordes(c) }'), 'la entrada abre el editor con abrirEditorAcordes (una canción nueva sin letra lo abre en su versión «nueva»)')
    assert.equal((p.match(/setEditorAcordes\(/g) || []).length, 4, 'abrir (dentro de abrirEditorAcordes), cerrar (dentro de cerrarEditorAcordes), abrir tras «Crear y escribir la letra» y tras «Guardar y escribir la letra» (datos)'); assert.ok(p.includes('<EditorCancionMovil songId={editorAcordes.id}'))
    assert.ok(p.includes("const telefono = useTelefonoYa()")) })

  const A = (g, cal = '') => ({ g, cal })
  const TEXTO = 'VERSO 1:\nEl esplendor de un rey\nvestido en majestad\n\nCORO:\nCuán grande es Él\n\nINTERLUDIO:\n(instrumental)'
  const doc = { texto: TEXTO, anclas: [{ at: 9, acorde: A(1) }, { at: 22, acorde: A(5) }, { at: 51, acorde: A(4) }], interludios: [{ at: 54 + 0, items: [] }].slice(1) }
  await prueba('MODO ACORDES: la letra en solo lectura con cada acorde pegado a su trozo, el nombre de la sección, «(instrumental)» fijo y «+ Línea de acordes» solo donde no hay interludio', () => {
    const e = require(path.join(RAIZ, 'lib/editorAcordes.ts')); const lin = e.estructura(TEXTO).lineas
    const d = { ...doc, interludios: [{ at: lin[2].fin, items: [{ acorde: A(1) }, { texto: '|' }, { acorde: A(4) }] }] }
    const h = renderToStaticMarkup(React.createElement(ModoAcordes, { doc: d, tono: 'G', onCambio() {} }))
    assert.ok(/data-ac="9"[^>]*>G<\/button>/.test(h) && /data-ac="22"[^>]*>D<\/button>/.test(h), 'G en 9 y D en 22'); assert.ok(h.includes('data-ini="9"') && h.includes('>El </span>') && h.includes('>esplendor </span>'), 'el texto va en trozos con su posición')
    assert.ok(h.includes('>VERSO 1 <span') && h.includes('>CORO <span') && h.includes('>INTERLUDIO <span'), 'el nombre de la sección es un botón (abre su menú)'); assert.ok(h.includes('Solo instrumental'), '«(instrumental)» no es editable'); assert.ok(!h.includes('>(instrumental)<'))
    assert.ok(/class="compas"[\s\S]*?>G<\/button><button[^>]*>\|<\/button><button[^>]*>C<\/button>/.test(h), 'el interludio como botones: G | C'); assert.ok(h.includes('aria-label="Agregar un acorde al final de esta línea"'))
    assert.equal((h.match(/>\+ Línea de acordes<\/button>/g) || []).length, 3, 'las tres secciones ofrecen agregar otra línea de acordes (VERSO 1 ya tiene una; se admiten varias)')
    assert.ok(h.includes('Toca una palabra para ponerle un acorde') && /<button[^>]*disabled=""[^>]*aria-label="G"/.test(h), 'sin nada elegido la barra dice qué hacer y sus acordes están apagados') })
  await prueba('MODO ACORDES: en Em los acordes se escriben contra el relativo mayor; sin letra no hay nada que tocar y se dice', () => {
    const h = renderToStaticMarkup(React.createElement(ModoAcordes, { doc: { texto: 'VERSO\nuno', anclas: [{ at: 6, acorde: A(6, 'm') }, { at: 7, acorde: { g: 5, alt: 'b', cal: '' } }], interludios: [] }, tono: 'Em', onCambio() {} }))
    assert.ok(/data-ac="6"[^>]*>Em<\/button>/.test(h)); assert.ok(/data-ac="7"[^>]*>C(#|♯)<\/button>/.test(h), 'el tritono (5 bemol)')
    const v = renderToStaticMarkup(React.createElement(ModoAcordes, { doc: { texto: '', anclas: [], interludios: [] }, tono: 'G', onCambio() {} })); assert.ok(v.includes('Escribe primero la letra en el modo Letra.')) })
  await prueba('BARRA «Acordes en G»: los siete acordes sin grados, «Otro» y las variantes apagadas sin acorde puesto y encendidas con él', () => {
    const base = { tono: 'G', notacion: 'american', rotulo: 'R', activa: true, puesto: null, objetivo: null, onElegir() {}, onVariante() {} }, pinta = x => renderToStaticMarkup(React.createElement(Barra, { ...base, ...x }))
    const h = pinta({}); assert.ok(h.includes('role="group" aria-label="Acordes en G"')); for (const l of ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯°']) assert.ok(h.includes(`<span>${l}</span>`), l); assert.ok(h.includes('<span>Otro</span>') && !h.includes('<small>'), 'sin grados')
    for (const m of ['m', '7', 'maj7', 'sus4', 'add9']) assert.ok(new RegExp(`<button[^>]*disabled=""[^>]*>${m}</button>`).test(h), m + ' apagado')
    const c = pinta({ puesto: A(1), objetivo: A(1, '7'), onQuitar() {}, onSaltar() {} }); assert.ok(/<button[^>]*aria-pressed="true"[^>]*>7<\/button>/.test(c), 'el 7 queda marcado'); assert.ok(!/<button[^>]*disabled=""[^>]*>m<\/button>/.test(c)); assert.ok(/aria-pressed="true" aria-label="G"/.test(c), 'el acorde del lugar elegido aparece marcado')
    assert.ok(pinta({ tono: 'Em' }).includes('aria-label="Acordes en Em"')) })
  await prueba('la barra y las líneas de acordes se pueden tocar: 44 px o más, nada de «en vivo»; ni el modo Acordes ni la barra hablan con la red', () => {
    for (const clase of ['\\.compas button', '\\.agregar']) assert.ok(new RegExp(`${clase}\\{[^}]*min-height:44px`).test(css), clase)
    assert.ok(/\.barra button\{[^}]*min-width:44px;[^}]*min-height:44px/.test(leer('components/canciones/barra-acordes.module.css'))); assert.ok(/\.caret::before/.test(css) && /prefers-reduced-motion: reduce\)\{ \.caret::before, \.caret::after\{ animation:none/.test(css), 'el cursor respeta «reducir movimiento»')
    for (const f of ['ModoAcordes', 'BarraAcordes', 'LetrasGrandes']) { const x = sinComentarios(leer(`components/canciones/${f}.tsx`)); assert.ok(!/fetch\(|XMLHttpRequest|localStorage|sendBeacon/.test(x), f); assert.ok(!/en vivo|al instante/i.test(x), f) }
    assert.ok(fuente.includes("{modo === 'acordes' && (tono") && fuente.includes('<p className={ui.error} role="status">{T.faltaTono}</p>'), 'sin tono, el modo Acordes dice que falta el tono y no deja poner acordes') })
  terminar()
})
