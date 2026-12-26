// Editor de canciones de ESCRITORIO, paso 2 (acordes), primera parte: leer lo que se escribe como acorde (con «?» si no se lee), la vista por línea (una celda por carácter), el resaltado de la palabra, y que poner un acorde cambie SOLO los acordes (el texto y lo guardado coinciden). Más el código del componente y su CSS.
const { assert, prueba, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.ts', b + '.tsx', path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const V = require(path.join(RAIZ, 'lib/editorAcordesEscritorio.ts')), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), A = require(path.join(RAIZ, 'lib/acordes.ts'))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const fuente = sinComentarios(leer('components/canciones/escritorio/PasoAcordes.tsx')), css = leer('components/canciones/escritorio/paso-acordes.module.css')
const LETRA = 'VERSO 1:\nEl esplendor de un rey\nvestido en majestad\n\nCORO:\nCuán grande es Él\n(instrumental)'
const doc0 = () => E.docVacio(LETRA), en = (d, frag, k = 0) => d.texto.indexOf(frag) + k

correr(async () => {
  await prueba('leer lo que se escribe: «Am» y «D/F#» se traducen a grados del tono; «♯» y «♭» valen; vacío, texto raro y falta de tono NO pasan', () => {
    const am = V.leerAcordeEscrito('Am', 'G'); assert.ok(am.ok); assert.deepEqual(am.acorde, { g: 2, cal: 'm' })
    const d = V.leerAcordeEscrito(' D/F♯ ', 'G'); assert.ok(d.ok); assert.equal(A.aLetra(d.acorde, 'G'), 'D/F#')
    assert.ok(V.leerAcordeEscrito('B♭', 'F').ok); assert.ok(V.leerAcordeEscrito('Gsus4', 'G').ok)
    assert.deepEqual(V.leerAcordeEscrito('', 'G'), { ok: false, motivo: 'vacio' }); assert.deepEqual(V.leerAcordeEscrito('   ', 'G'), { ok: false, motivo: 'vacio' })
    for (const raro of ['hola', 'x2', 'N.C.', 'Amen', '??']) assert.deepEqual(V.leerAcordeEscrito(raro, 'G'), { ok: false, motivo: 'ilegible' }, raro)
    assert.deepEqual(V.leerAcordeEscrito('Am', ''), { ok: false, motivo: 'sinTono' }); assert.deepEqual(V.leerAcordeEscrito('Am', 'H#'), { ok: false, motivo: 'sinTono' }) })
  await prueba('la lista del tono: los 7 acordes de la escala, con el del propio tono como principal; sin tono válido, vacía', () => {
    const g = V.acordesDelTono('G'); assert.deepEqual(g.map(x => x.letra), ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim']); assert.deepEqual(g.filter(x => x.principal).map(x => x.letra), ['G'])
    assert.deepEqual(V.acordesDelTono('Em').filter(x => x.principal).map(x => x.letra), ['Em']); assert.deepEqual(V.acordesDelTono(''), []) })
  await prueba('la vista: una celda por carácter de cada línea de letra (más una al final); sin encabezados, sin «(instrumental)»; clicable solo sobre una letra o un acorde ya puesto', () => {
    const v = V.vistaDeAcordes(doc0()); assert.equal(v.secciones.length, 2); assert.equal(v.conLetra, true)
    assert.deepEqual(v.secciones[0].lineas.map(l => l.texto), ['El esplendor de un rey', 'vestido en majestad']); assert.deepEqual(v.secciones[1].lineas.map(l => l.texto), ['Cuán grande es Él'])
    assert.equal(v.secciones[1].instrumentales.length, 1, '«(instrumental)» no lleva franja')
    const l = v.secciones[0].lineas[0]; assert.equal(l.celdas.length, l.texto.length + 1); assert.equal(l.celdas[4].ch, 's'); assert.equal(l.celdas[4].at, l.ini + 4)
    assert.equal(l.celdas[4].clicable, true); assert.equal(l.celdas[3].clicable, true); assert.equal(l.celdas[l.texto.indexOf(' ')].clicable, false, 'un espacio no se pulsa'); assert.equal(l.celdas[l.texto.length].clicable, false, 'el final solo si ya hay un acorde')
    const d = E.ponerAcorde(doc0(), l.fin, { g: 1, cal: '' }); const f = V.vistaDeAcordes(d).secciones[0].lineas[0]; assert.equal(f.celdas[f.texto.length].clicable, true, 'un acorde al final se ve y se puede cambiar') })
  await prueba('una canción sin letra no tiene vista; los compases (interludios) se cuentan y no se tocan', () => {
    assert.equal(V.vistaDeAcordes(E.docVacio('')).conLetra, false); assert.equal(V.vistaDeAcordes(E.docVacio('VERSO 1:\n(instrumental)')).conLetra, false)
    const d = { ...doc0(), interludios: [{ at: 3, items: [{ texto: '|' }] }] }; assert.equal(V.vistaDeAcordes(d).interludios, 1) })
  await prueba('tramoDe: la palabra completa que contiene el lugar (hasta su última letra); null sobre un espacio, un encabezado o un pasaje instrumental', () => {
    const d = doc0(), i = en(d, 'esplendor', 3), t = V.tramoDe(d, i); assert.equal(t.palabra, 'esplendor'); assert.equal(d.texto.slice(t.desde, t.hasta), 'esplendor')
    assert.equal(V.tramoDe(d, en(d, ' esplendor')), null, 'un espacio'); assert.equal(V.tramoDe(d, 2), null, 'el encabezado'); assert.equal(V.tramoDe(d, en(d, '(instrumental)', 2)), null, 'instrumental')
    assert.deepEqual(V.iniciosEnLinea(d, en(d, 'vestido')).map(x => d.texto.slice(x, x + 4)), ['vest', 'en m', 'maje']) })
  await prueba('poner un acorde cambia SOLO los acordes: el texto es idéntico, se guarda en la letra exacta y vuelve por la ida y vuelta; sobre un encabezado o una línea vacía no se puede', () => {
    let d = E.docVacio(LETRA.replace('\n(instrumental)', '')); const t0 = d.texto   // sin «(instrumental)» dentro de la sección con letra: ese caso no vuelve de lo guardado (lo avisa el editor, «acordes antiguos»)
    for (const [frag, k, acorde] of [['esplendor', 0, 'G'], ['esplendor', 5, 'D'], ['vestido', 0, 'Em'], ['grande', 2, 'Am']]) { const r = V.leerAcordeEscrito(acorde, 'G'); d = E.ponerAcorde(d, en(d, frag, k), r.acorde); assert.ok(d, frag) }
    assert.equal(d.texto, t0, 'el texto no cambia'); assert.equal(d.anclas.length, 4)
    const secs = X.seccionesParaGuardar(d, {}); const { doc: vuelta, conAcordes } = X.documentoDeCarga({ letra: d.texto, secciones: secs.map(s => s.lineas) })
    assert.ok(conAcordes); assert.deepEqual(vuelta.anclas, d.anclas, 'ida y vuelta idéntica')
    assert.equal(E.ponerAcorde(d, 3, { g: 1, cal: '' }), null, 'sobre el encabezado'); assert.equal(E.ponerAcorde(d, en(d, '\n\nCORO') + 1, { g: 1, cal: '' }), null, 'sobre la línea vacía')
    assert.equal(E.ponerAcorde(doc0(), en(doc0(), '(instrumental)', 2), { g: 1, cal: '' }), null, 'sobre «(instrumental)»')
    const cambiado = E.ponerAcorde(d, en(d, 'esplendor', 0), { g: 4, cal: '' }); assert.equal(cambiado.anclas.length, 4, 'cambiar uno no agrega otro'); assert.equal(A.aLetra(cambiado.anclas.find(a => a.at === en(d, 'esplendor', 0)).acorde, 'G'), 'C') })
  await prueba('cada acorde puesto es un paso del historial (se deshace de a uno) y los de antes siguen donde estaban al editar la letra', () => {
    let h = E.nuevoHistorial(doc0()); const a1 = E.ponerAcorde(h.presente, en(h.presente, 'esplendor'), { g: 1, cal: '' }); h = E.registrar(h, a1)
    const a2 = E.ponerAcorde(h.presente, en(h.presente, 'vestido'), { g: 5, cal: '' }); h = E.registrar(h, a2)
    assert.equal(h.presente.anclas.length, 2); h = E.deshacer(h); assert.equal(h.presente.anclas.length, 1, 'Deshacer quita solo el último'); h = E.rehacer(h); assert.equal(h.presente.anclas.length, 2)
    const d2 = E.cambiarTexto(h.presente, 'INTRO:\nuno\n\n' + h.presente.texto).doc; assert.equal(d2.anclas.length, 2); assert.ok(d2.anclas.every(a => /^(esplendor|vestido)/.test(d2.texto.slice(a.at))), 'siguen sobre su palabra') })

  await prueba('PasoAcordes: no guarda ni habla con el servidor (sin fetch; lo único que recuerda es que la guía ya se vio) y solo cambia el documento por ponerAcorde, quitarAcorde y moverAcorde', () => {
    assert.ok(!/fetch\(|sessionStorage|supabase/.test(fuente)); assert.deepEqual([...new Set(fuente.match(/localStorage\.\w+\(\w+/g))].sort(), ['localStorage.getItem(CLAVE_GUIA', 'localStorage.setItem(CLAVE_GUIA'], 'solo la marca de la guía'); assert.equal((fuente.match(/localStorage/g) || []).length, 2); assert.ok(/ponerAcorde\(doc, caja, a\)/.test(fuente)); assert.ok(!/anclas:\s*\[/.test(fuente.replace(/doc\.anclas/g, '')), 'no arma anclas a mano') })
  await prueba('la caja: Enter pone, Esc cierra (sin soltar el evento al editor), Tab pone y pasa a la palabra siguiente; un texto que no se lee se marca con «?» y NO se puede poner', () => {
    assert.ok(/e\.key === 'Escape'[^}]*stopPropagation/.test(fuente)); assert.ok(/e\.key === 'Enter'[^}]*ponerEscrito/.test(fuente)); assert.ok(/e\.key === 'Tab' && !e\.shiftKey/.test(fuente) && fuente.includes('siguientePalabra('))
    assert.ok(fuente.includes('if (ilegible) { e.preventDefault(); return }'), 'Tab no suelta un texto raro'); assert.ok(/disabled=\{!lectura\.ok\}/.test(fuente), 'el botón «Poner» se apaga con texto que no se lee'); assert.ok(/interrogante/.test(fuente) && /role="alert"/.test(fuente) && /aria-invalid=\{ilegible\}/.test(fuente))
    assert.ok(/if \(!tonoN\) \{ onElegirTono\(\); return \}/.test(fuente), 'sin tono no se abre la caja: se lleva a elegirlo') })
  await prueba('accesibilidad: cada celda es un botón con nombre (la palabra), la caja es un diálogo con etiqueta y foco, y el aviso de «acorde puesto» se anuncia', () => {
    assert.ok(/aria-label=\{c\.acorde \? T\.celdaCambiar/.test(fuente) && /role="dialog" aria-label=/.test(fuente) && /aria-live="polite"/.test(fuente) && /entrada\.current\?\.focus\(\)/.test(fuente)); assert.ok(/setTimeout\(\(\) => celda\(at\)\?\.focus\(\), 0\)/.test(fuente), 'al cerrar, el foco vuelve a la letra') })
  await prueba('CSS del paso 2: todo dentro de @media (min-width:769px); sin colores sueltos ni opacity para apagar (solo el «+» que aparece al pasar el ratón); con reduced-motion; el texto de ejemplo y las fichas apagadas con colores del sistema', () => {
    assert.ok(css.replace(/\/\*[\s\S]*?\*\//g, '').trim().startsWith('@media (min-width:769px){')); const c = css.replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(c) && !/rgb\(|hsl\(/.test(c)); assert.ok(!/opacity\s*:\s*0?\.\d/.test(c) && (c.match(/opacity/g) || []).length === 3, 'opacity solo en el «+»: 0, su transición y 1'); assert.ok(css.includes('prefers-reduced-motion'))
    assert.ok(/\.ficha:disabled\{[^}]*color:var\(--anc-ink-2\)/.test(css) && /\.entrada::placeholder\{ color:var\(--anc-ink-2\)/.test(css))
    assert.ok(![...c.matchAll(/(\d+(?:\.\d+)?)px/g)].some(m => Number(m[1]) > 2 && !/^(769|1100)$/.test(m[1])), 'tamaños en rem') })
  await prueba('el editor conecta el paso 2: ya no muestra «llega en la próxima entrega» y le pasa el documento, el tono y las filas', () => {
    const e = sinComentarios(leer('components/canciones/escritorio/EditorCancionEscritorio.tsx')); assert.ok(!e.includes('paso2Pronto')); assert.ok(/<PasoAcordes doc=\{doc\} tono=\{tono\} filas=\{filas\} onCambiar=\{d => poner\(d\)\}/.test(e)) })
  /* ───────── parte B: elegir, mover, quitar; teclado; deshacer; guía; que se dibuje como la hoja del músico ───────── */
  const INTERLUDIO = d => ({ ...d, interludios: [{ at: d.texto.indexOf('majestad') + 'majestad'.length, items: [{ texto: '|' }] }] })
  await prueba('mover un acorde una letra (sin salirse de la línea ni pisar otro) y quitarlo: cambian SOLO los acordes', () => {
    let d = doc0(); const a = en(d, 'esplendor'); d = E.ponerAcorde(d, a, { g: 1, cal: '' })
    const der = E.moverAcorde(d, a, 1); assert.equal(der.anclas[0].at, a + 1); assert.equal(der.texto, d.texto); assert.equal(E.moverAcorde(der, a + 1, -1).anclas[0].at, a)
    const otro = E.ponerAcorde(d, a + 1, { g: 5, cal: '' }); assert.equal(E.moverAcorde(otro, a, 1), null, 'no pisa a otro acorde')
    const l0 = en(doc0(), 'El esp'), ini = E.ponerAcorde(doc0(), l0 + 1, { g: 1, cal: '' }); assert.equal(E.moverAcorde(ini, l0 + 1, -1).anclas[0].at, l0, 'puede llegar al inicio de la línea')
    const primero = E.ponerAcorde(doc0(), l0, { g: 1, cal: '' }); assert.equal(E.moverAcorde(primero, l0, -1), null, 'no sale de su línea')
    const q = E.quitarAcorde(d, a); assert.equal(q.anclas.length, 0); assert.equal(q.texto, d.texto) })
  await prueba('los compases (interludios) quedan INTACTOS al poner, mover y quitar acordes, y al guardar y volver a abrir', () => {
    let d = INTERLUDIO(E.docVacio(LETRA.replace('\n(instrumental)', ''))); const antes   // (sin «(instrumental)» dentro de la sección con letra: ver PENDIENTES)
     = JSON.stringify(d.interludios)
    d = E.ponerAcorde(d, en(d, 'esplendor'), { g: 1, cal: '' }); d = E.ponerAcorde(d, en(d, 'vestido'), { g: 5, cal: '' })
    d = E.moverAcorde(d, en(d, 'vestido'), 1); d = E.quitarAcorde(d, en(d, 'esplendor'))
    assert.equal(JSON.stringify(d.interludios), antes, 'el documento conserva los compases')
    const secs = X.seccionesParaGuardar(d, {}); const barras = secs.flatMap(s => s.lineas).filter(l => l.kind === 'bars'); assert.equal(barras.length, 1, 'se guardan'); assert.deepEqual(barras[0].items, [{ texto: '|' }])
    const { doc: vuelta, encaja } = X.documentoDeCarga({ letra: d.texto, secciones: secs.map(s => s.lineas) }); assert.ok(encaja); assert.equal(JSON.stringify(vuelta.interludios), antes, 'vuelven iguales'); assert.deepEqual(vuelta.anclas, d.anclas)
    assert.equal(V.vistaDeAcordes(d).interludios, 1) })
  await prueba('deshacer y rehacer: más de 50 pasos (cada acorde puesto es uno), de uno en uno y hasta el final', () => {
    let h = E.nuevoHistorial(doc0()); const lugares = []; for (let i = 0; i < h.presente.texto.length && lugares.length < 60; i++) if (E.aceptaAcordes ? true : true) { const t = E.ponerAcorde(h.presente, i, { g: 1, cal: '' }); if (t) { h = E.registrar(h, t); lugares.push(i) } }
    assert.equal(lugares.length, 60); assert.equal(h.presente.anclas.length, 60)
    for (let i = 59; i >= 0; i--) { h = E.deshacer(h); assert.equal(h.presente.anclas.length, i) }
    assert.equal(E.puedeDeshacer(h), false); for (let i = 1; i <= 60; i++) { h = E.rehacer(h); assert.equal(h.presente.anclas.length, i) }
    assert.ok(E.LIMITE_HISTORIAL >= 50, 'el límite del historial alcanza para 50 pasos')
    let q = E.nuevoHistorial(doc0()); q = E.registrar(q, E.ponerAcorde(q.presente, en(q.presente, 'esplendor'), { g: 1, cal: '' })); q = E.registrar(q, E.moverAcorde(q.presente, en(q.presente, 'esplendor'), 1)); q = E.registrar(q, E.quitarAcorde(q.presente, en(q.presente, 'esplendor') + 1))
    assert.equal(q.presente.anclas.length, 0); q = E.deshacer(q); assert.equal(q.presente.anclas[0].at, en(q.presente, 'esplendor') + 1, 'deshace el quitar'); q = E.deshacer(q); assert.equal(q.presente.anclas[0].at, en(q.presente, 'esplendor'), 'deshace el mover') })
  await prueba('teclado: flechas, Mayús+izquierda/derecha mueven el acorde, Supr y Retroceso lo quitan, un solo tope de tabulación; y los atajos del editor valen en el paso 2 (menos dentro de un campo)', () => {
    for (const k of ["'ArrowRight'", "'ArrowLeft'", "'ArrowDown'", "'ArrowUp'", "'Delete'", "'Backspace'"]) assert.ok(fuente.includes('case ' + k), k)
    assert.ok(/e\.shiftKey\) mover\(at, 1\)/.test(fuente) && /e\.shiftKey\) mover\(at, -1\)/.test(fuente) && /quitar\(at\)/.test(fuente), 'Mayús+flechas mueven, Supr quita')
    assert.ok(/tabIndex=\{at === puntoActivo \? 0 : -1\}/.test(fuente), 'un solo tope de tabulación (el resto con flechas)')
    const e = sinComentarios(leer('components/canciones/escritorio/EditorCancionEscritorio.tsx'))
    assert.ok(/paso === 'letra' \|\| dialogo/.test(e) && /t\.tagName === 'INPUT'/.test(e) && /hacerRehacer\(\)/.test(e) && /pedirGuardar\(\)/.test(e), 'Ctrl+Z, Ctrl+Mayús+Z, Ctrl+Y y Ctrl+S en el paso 2') })
  await prueba('la guía de primera vez: abierta solo si el navegador no recuerda haberla visto; «Entendido» la cierra y lo recuerda; después queda un enlace «Ver la guía»', () => {
    assert.ok(/getItem\(CLAVE_GUIA\)\) setGuia\('abierta'\)/.test(fuente) && /setItem\(CLAVE_GUIA, '1'\)/.test(fuente) && /guia === 'abierta'/.test(fuente) && fuente.includes('T.guiaEntendido') && fuente.includes('T.guiaVer'))
    assert.ok(/useState<'abierta' \| 'cerrada'>\('cerrada'\)/.test(fuente), 'nace cerrada (nada parpadea si ya la vio)') })
  await prueba('se dibuja como la hoja del músico: la misma agrupación por palabras, los mismos trozos que se guardan, y las mismas medidas del carril (el acorde solo ensancha lo que le falta; 0,3em de separación)', () => {
    let d = doc0(); for (const [frag, k, a] of [['esplendor', 0, { g: 1, cal: '' }], ['esplendor', 5, { g: 5, cal: '' }], ['vestido', 4, { g: 6, cal: 'm' }], ['grande', 0, { g: 4, cal: '' }]]) d = E.ponerAcorde(d, en(d, frag, k), a)
    d = E.ponerAcorde(d, d.texto.indexOf('rey') + 3, { g: 2, cal: 'm' })    // un acorde al final de la línea
    const vista = V.vistaDeAcordes(d), secs = X.seccionesParaGuardar(d, {}); const guardadas = secs.flatMap(s => s.lineas.filter(l => l.kind === 'lyric' && l.segments.map(g => g.text).join('') !== '(instrumental)'))   // «(instrumental)» junto a letra se guarda como línea, pero la vista de acordes no le dibuja franja
    const lineas = vista.secciones.flatMap(s => s.lineas); assert.equal(lineas.length, guardadas.length)
    lineas.forEach((l, i) => {
      const trozos = V.trozosDeLinea(l), hoja = guardadas[i].segments.map(sg => ({ texto: sg.text, ...(sg.acorde ? { acorde: sg.acorde } : {}) }))
      assert.equal(trozos.map(t => t.texto).join(''), l.texto, 'el texto no cambia'); assert.deepEqual(trozos.filter(t => t.acorde).map(t => t.acorde), hoja.filter(t => t.acorde).map(t => t.acorde), 'los mismos acordes en el mismo orden')
      assert.deepEqual(trozos.map(t => t.texto), hoja.map(t => t.texto), 'los mismos trozos que guarda y dibuja la hoja') })
    const P = require(path.join(RAIZ, 'lib/palabrasConAcordes.ts')); const piezas = P.agruparPalabras(V.trozosDeLinea(lineas[0])).flat(); assert.equal(piezas.map(p => p.texto).join(''), lineas[0].texto); assert.ok(piezas.some(p => p.acorde && p.ini === 'El '.length), 'el acorde está sobre su letra')
    assert.ok(fuente.includes("from '@/lib/palabrasConAcordes'") && fuente.includes('agruparPalabras(trozosDeLinea(l))'), 'usa la misma agrupación')
    const hojaCss = leer('components/canciones/linea-con-acordes.module.css').replace(/\s+/g, ' '), c = css.replace(/\s+/g, ' ')
    assert.ok(hojaCss.includes('.pal{ display:inline-flex; align-items:flex-end; max-width:100%; }') && c.includes('.pal{ display:inline-flex; align-items:flex-end; max-width:100%; }'), 'la palabra es igual')
    assert.ok(hojaCss.includes('padding:0 .3em 0 0') && c.includes('padding:0 0.3em 0 0') && hojaCss.includes('white-space:pre') && c.includes('white-space:pre'), 'el carril: 0,3em de separación y sin cortar'); assert.ok(/\.pieza\{ display:inline-flex; flex-direction:column;/.test(c), 'pieza'); const ac = (c.match(/\.ac\{[^}]*\}/) || [''])[0]; assert.ok(/font-weight:(700|var\(--w-negrita\))/.test(ac), 'acorde en negrita (el banco de pruebas lee los tokens ya resueltos): ' + ac); assert.ok(ac.includes('color:var(--anc-modo-ink)'), 'color del modo'); assert.ok(ac.includes('line-height:1.35'), 'misma altura de línea') })

})
