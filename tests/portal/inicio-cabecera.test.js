// Cabecera de Inicio en teléfono (opción A de docs/mockups/inicio-cabecera.html): «Hoy» solo fuera de la semana actual, h1 «Inicio» y «Tu semana» solo para lector de pantalla, fecha de hoy en español. Correr: `node tests/portal/inicio-cabecera.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', path.join(b, 'index.tsx')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const T = require(resolver(path.join(RAIZ, 'lib/home/tira')))
const TiraDias = require(path.join(RAIZ, 'components/home/TiraDias.tsx')).default
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const HOY = '2026-12-07'      // lunes: su semana va del 7 al 13 de diciembre
correr(async () => {
  await prueba('«Hoy» solo aparece con la tira fuera de la semana actual (día al centro o día elegido)', async () => {
    assert.equal(T.mostrarHoy({ hoy: HOY, centro: null, elegido: null }), false, 'al abrir: sin «Hoy»')
    assert.equal(T.mostrarHoy({ hoy: HOY, centro: '2026-12-07', elegido: null }), false); assert.equal(T.mostrarHoy({ hoy: HOY, centro: '2026-12-13', elegido: '2026-12-09' }), false, 'domingo y miércoles siguen en la semana')
    assert.equal(T.mostrarHoy({ hoy: HOY, centro: '2026-12-14', elegido: null }), true, 'el lunes siguiente ya es otra semana'); assert.equal(T.mostrarHoy({ hoy: HOY, centro: '2026-12-06', elegido: null }), true, 'el domingo anterior es otra semana')
    assert.equal(T.mostrarHoy({ hoy: HOY, centro: HOY, elegido: '2026-12-20' }), true, 'un día elegido en otra semana también lo muestra') })
  const dib = dia => renderToStaticMarkup(React.createElement(TiraDias, { hoy: HOY, titulo: 'Tu semana', ayuda: 'ayuda', punto: () => null, panel: () => null, diaInicial: dia }))
  await prueba('la tira: «Hoy» escondido en la semana de hoy (inert) y visible con otro día; el mes es un botón de texto y «Tu semana» queda como texto del lector y aria-label', async () => {
    const a = dib('2026-12-09'), b = dib('2026-12-21')
    assert.ok(/hoyBtn[^>]*data-visible="false"[^>]*inert/.test(a) || /inert[^>]*data-visible="false"/.test(a), 'esconde «Hoy» en la semana actual'); assert.ok(/data-visible="true"/.test(b) && !/data-visible="true"[^>]*inert/.test(b), 'lo muestra en otra semana')
    assert.ok(/<section[^>]*aria-label="Tu semana"/.test(a) && /<h2 class="titulo">Tu semana<\/h2>/.test(a), '«Tu semana» sigue en el DOM'); assert.ok(/class="mes"[^>]*aria-haspopup="dialog"/.test(a), 'el mes abre el mismo selector') })
  await prueba('Inicio: h1 «Inicio» oculto visualmente pero en el DOM, fecha de hoy y saludo como título; el botón de modo solo si hay rol', async () => {
    const tel = leer('app/portal/_components/inicio/InicioTelefono.tsx'), css = leer('app/portal/_components/inicio/inicio-telefono.module.css').replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(/<h1 className=\{ui\.soloLector\}>\{T\.tituloUsuario\}<\/h1>/.test(tel) && require(resolver(path.join(RAIZ, 'lib/textos/homeNuevo'))).TEXTOS_HOME_NUEVO.tituloUsuario === 'Inicio')
    assert.ok(/clip-path:inset\(50%\)/.test(css.slice(css.indexOf('.soloLector{'), css.indexOf('}', css.indexOf('.soloLector{')))), 'oculto visualmente, no con display:none')
    assert.ok(/<p className=\{ui\.fecha\}>\{tituloDelDia\(hoy\)\}<\/p>/.test(tel) && /\{boton && <BotonModo/.test(tel)); assert.equal(T.tituloDelDia(HOY), 'Lunes 7 de diciembre') })
  await prueba('estilos: «Hoy» entra con opacity/transform y tokens de movimiento; mes y «Hoy» de 44 táctil (32 visibles); sin colores fijos', async () => {
    const css = leer('components/home/tira-dias.module.css').replace(/\/\*[\s\S]*?\*\//g, ''), regla = s => css.slice(css.indexOf(s + '{'), css.indexOf('}', css.indexOf(s + '{')))
    assert.ok(/opacity:0/.test(regla('.hoyBtn')) && /transform:translateX/.test(regla('.hoyBtn')) && /var\(--anc-dur-sheet\)/.test(regla('.hoyBtn')) && /var\(--anc-ease-drawer\)/.test(regla('.hoyBtn')), 'opacity y transform con tokens')
    assert.ok(/min-height:2rem/.test(regla('.mes')) && /min-height:2rem/.test(regla('.hoyBtn')) && /min-width:max\(44px/.test(regla('.hoyBtn')), '32 visibles'); assert.ok(/inset:-\.375rem 0/.test(regla('.mes::before')) && /inset:-\.375rem 0/.test(regla('.hoyBtn::before')), '32 + 6 + 6 = 44 de zona táctil'); assert.ok(/color:var\(--anc-ink-2\)/.test(regla('.hoyBtn')) && /color:var\(--anc-ink-3\)/.test(css.slice(css.indexOf('.mes svg{'), css.indexOf('}', css.indexOf('.mes svg{')))))
    assert.ok(/prefers-reduced-motion:reduce\)\{[^@]*\.hoyBtn\{ transform:none; \}/.test(css), 'con reducir movimiento solo se funde') })
  await prueba('mes y «Hoy» van en la fila del título de cada Home (sin fila propia): usuario junto al saludo (como el Home admin), administración junto a «Home»; el mes no se parte', async () => {
    const tel = leer('app/portal/_components/inicio/InicioTelefono.tsx'), adm = leer('components/home/HomeAdminMovil.tsx'), tira = leer('components/home/TiraDias.tsx'), css = leer('components/home/tira-dias.module.css').replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(/cabecera=\{controles =>/.test(tel) && /<p className=\{ui\.saludo\}>[^\n]*<\/p>\s*\{controles\}/.test(tel) && /<p className=\{ui\.fecha\}>[^\n]*<\/p>\s*\{boton && <BotonModo/.test(tel), 'usuario: fecha + «Modo Admin» arriba; saludo + controles (mes y «Hoy») en la fila del título, como el Home admin')
    assert.ok(/<h1 className=\{ui\.titulo\}>[^\n]*<\/h1>\{controles\}/.test(adm), 'admin: a la derecha de «Home»'); assert.ok(/cabecera\?\.|cabecera \? cabecera\(controles\)/.test(tira) || /cabecera \? cabecera\(controles\)/.test(tira))
    assert.ok(/white-space:nowrap/.test(css.slice(css.indexOf('.controles{'), css.indexOf('}', css.indexOf('.controles{')))), 'el mes no se parte')
    const html = renderToStaticMarkup(React.createElement(TiraDias, { hoy: HOY, titulo: 'Tu semana', ayuda: 'a', punto: () => null, panel: () => null, cabecera: c => React.createElement('div', { id: 'mia' }, c) }))
    assert.equal((html.match(/class="mes"/g) || []).length, 1); assert.ok(/id="mia"><div class="controles">/.test(html), 'los controles caen dentro de la fila que pasa la pantalla') })
  terminar()
})
