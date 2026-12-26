// La cabecera de la ficha de la canción del administrador en teléfono (maqueta «La mezcla»): «‹ Canciones» y la cápsula (Adjuntos, Aa Lectura, ⋯ Más), el título, UNA línea de datos que se toca y un solo «Editar» flotante. SIN «Agregar a servicio», «Transponer» ni «Usada N veces» (no existen).
// Datos inventados; sin red. Correr: `node tests/portal/admin-movil-ficha-cabecera.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), cp = require('child_process'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx'), b]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup: R } = require(path.join(RAIZ, 'node_modules/react-dom/server')), h = React.createElement
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const Cabecera = require(path.join(RAIZ, 'components/canciones/FichaCabeceraMovil.tsx')).default
const T = require(path.join(RAIZ, 'lib/textos/cancionesAdmin.ts')).TEXTOS_CANCIONES_ADMIN
const CANCION = { id: 's1', nombre: 'Canción de prueba', artista: 'Grupo inventado', tono_original: 'G', bpm: 72, compas: '4/4' }
const D = require(path.join(RAIZ, 'lib/textos/datosCancion.ts'))
const nada = () => {}, ver = (c, o = {}) => R(h(Cabecera, { cancion: c, onVolver: nada, onDatos: nada, onAdjuntos: nada, onLectura: nada, onMas: nada, ...o }))

correr(async () => {
  await prueba('arriba: «‹ Canciones» y la cápsula con Adjuntos, Lectura y Más, en ese orden, cada uno con su nombre y los íconos ocultos para los lectores de pantalla', () => {
    const m = ver(CANCION); assert.match(m, /<button type="button" class="anc-fichaCab__volver"><svg[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>Canciones<\/button>/)
    const caps = m.slice(m.indexOf('<div class="anc-fichaCaps" role="group" aria-label="Acciones de la canción">'), m.indexOf('data-ficha="titulo"'))
    assert.deepEqual([...caps.matchAll(/<button type="button" aria-label="([^"]+)"/g)].map(x => x[1]), ['Adjuntos', 'Lectura', 'Más acciones de la canción']); assert.equal((caps.match(/<svg/g) || []).length, (caps.match(/<svg[^>]*aria-hidden="true"/g) || []).length)
    assert.ok(!m.includes('Editar</button>'), 'la cabecera ya no trae «Editar»: es el botón flotante') })
  await prueba('los adjuntos que hay se cuentan en la cápsula y en su nombre; sin adjuntos no hay número', () => {
    const m = ver(CANCION, { adjuntos: 2 }); assert.ok(m.includes('aria-label="Adjuntos · 2"') && m.includes('<span class="anc-fichaCaps__n" aria-hidden="true">2</span>')); assert.ok(!ver(CANCION).includes('anc-fichaCaps__n')); assert.ok(ver(CANCION, { adjuntos: 120 }).includes('>99+<')) })
  await prueba('título (un solo h1) y UNA línea «artista, tono, bpm, compás» que es un botón de fila completa; lo que falta no se muestra; sin nada invita a agregarlos', () => {
    const m = ver(CANCION); assert.equal((m.match(/<h1/g) || []).length, 1); assert.ok(m.includes('<h1 class="anc-fichaTit__titulo">Canción de prueba</h1>')); assert.equal((m.match(/anc-fichaTit__datos/g) || []).length, 1)
    assert.match(m, /<button type="button" class="anc-fichaTit__datos" aria-haspopup="dialog" aria-label="Editar datos: Grupo inventado, tono G, 72 bpm, 4\/4"><span>Grupo inventado, tono G, 72 bpm, 4\/4<\/span><svg/)
    assert.equal(D.lineaDeDatos({ tono_original: 'A' }), 'tono A'); assert.equal(D.lineaDeDatos({ artista: '  ', bpm: 68.5, compas: '6/8' }), '68.5 bpm, 6/8'); assert.equal(D.lineaDeDatos({}), '')
    assert.ok(ver({ id: 's2', nombre: 'Solo título' }).includes('<span>Agregar artista, tono y bpm</span>')) })
  await prueba('quien no administra: la línea es texto (no un botón) y la cápsula no trae «Más»; sin datos no hay línea', () => {
    const o = { onDatos: undefined, onMas: undefined }, m = ver(CANCION, o); assert.ok(m.includes('<p class="anc-fichaTit__datos"><span>') && !m.includes('Más acciones') && m.includes('aria-label="Adjuntos"')); assert.ok(!ver({ id: 's2', nombre: 'Solo título' }, o).includes('anc-fichaTit__datos')) })
  await prueba('solo dibuja y reenvía: sin fetch, sin supabase ni almacenamiento', () => {
    const c = leer('components/canciones/FichaCabeceraMovil.tsx'); assert.ok(!/fetch\(|supabase|localStorage|sessionStorage/.test(c.replace(/\/\/.*$/gm, ''))); for (const k of ['onVolver', 'onAdjuntos', 'onLectura', 'onMas', 'onDatos']) assert.ok(c.includes(`onClick={${k}}`), k) })
  await prueba('la ficha en teléfono: cada parte de la cápsula hace lo de siempre, la barra de botones queda solo en escritorio y hay UN solo «Editar», que abre el editor de acordes y letra', () => {
    const p = leer('components/canciones/CancionesPanel.tsx')
    assert.match(p, /\{telefono \? \(\s*<FichaCabeceraMovil cancion=\{selectedSong\} onVolver=\{\(\)=>setView\('list'\)\}[^\n]*\n\s*onDatos=\{isAdmin \? \(\)=>setDatosHoja\(true\) : undefined\} onAdjuntos=\{\(\)=>setAttachmentsFor\(selectedSong\)\} onLectura=\{\(\)=>setShowPrefs\(true\)\} onMas=\{isAdmin && \(!lider \|\| puedeReemplazar \|\| ficha\.hayVersiones\) \? \(\)=>setShowDetailMenu\(true\) : undefined\} \/>\s*\) : \(\s*<div style=/)
    assert.match(p, /\{!telefono && <div style=\{\{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'\}\}>[\s\S]*?<b>Aa<\/b>&nbsp;Tipografía[\s\S]*?\{editar\(selectedSong\)\}\}>Editar<\/button>[\s\S]*?TEXTOS_ADJUNTOS\.boton\}\s*<\/button>\s*<\/div>\}/)
    assert.equal((p.match(/className="anc-fichaEditar"/g) || []).length, 1); assert.match(p, /\{telefono && isAdmin && ficha\.listo && \(!!ficha\.hojaFicha\?\.hoja \|\| !!\(selectedSong\.letra\|\|''\)\.trim\(\)\) && \(\s*<button type="button" className="anc-fichaEditar" onClick=\{\(\)=>editar\(selectedSong\)\}>/)
    assert.equal((p.match(/const menuDetalle = /g) || []).length, 1); assert.ok(p.includes("<div className={`anc-panel${telefono ? ' anc-fichaHoja' : ''}`} style={{marginBottom:16}}>")) })
  await prueba('el formulario viejo no se abre en el teléfono: ni desde «Editar», ni la lista, ni «Agregar letra», ni «Nueva canción»; y aunque quede abierto al girar, no se dibuja', () => {
    const p = leer('components/canciones/CancionesPanel.tsx')
    assert.ok(p.includes("else if (telefono) { if (isAdmin) abrirEditorAcordes(c) } else setEditing({ ...c }) }")); assert.ok(p.includes('{editing && !telefono && (')); assert.ok(p.includes('if (telefono) setEmpezar({ cancion: null })') && p.includes('if (c) editar(c); else setNuevaAbierta(true)'))
    assert.equal((p.match(/setEditing\(\{ ?\.\.\.(selectedSong|song|s|c) ?\}\)/g) || []).length, 1, 'el único camino al formulario pasa por `editar`') })
  await prueba('estilos: todo dentro de la consulta de teléfono, zona táctil de 44, solo tokens, y «Editar» sobre la barra de abajo sin tapar la última línea; el CSS general no los conoce', () => {
    const m = leer('app/songs-movil.css'), fin = m.lastIndexOf('}'), ini = m.indexOf('@media (max-width:768px){')
    for (const k of ['.anc-fichaCab{', '.anc-fichaCab__volver{', '.anc-fichaCaps{', '.anc-fichaTit__titulo{', '.anc-fichaTit__datos{', '.anc-fichaEditar{', '.anc-fichaHoja .anc-sTitle{ display:none; }']) { const i = m.indexOf(k); assert.ok(i > ini && i < fin, `${k} dentro de la consulta de teléfono`) }
    assert.match(m, /\.anc-fichaCab__volver\{[^}]*min-height:max\(44px/); assert.match(m, /\.anc-fichaCaps button\{[^}]*width:48px; height:44px/); assert.match(m, /\.anc-fichaTit__datos\{[^}]*width:100%; min-height:44px/); assert.match(m, /\.anc-fichaEditar\{[^}]*position:fixed; z-index:var\(--z-captura-menu\)[^}]*bottom:calc\(var\(--portal-nav-total, 84px\) \+ 14px\)[^}]*height:50px/); assert.match(m, /\.anc-panel\.anc-fichaHoja\{ margin-bottom:84px !important; \}/)
    const ficha = m.slice(m.indexOf('Ficha de la canción del administrador (paso 2')); assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(ficha), 'solo tokens'); assert.ok(!/anc-ficha(Cab|Caps|Tit|Hoja|Editar)/.test(leer('app/songs.css'))) })

  await prueba('sin lo que no existe: ni «Agregar a servicio», ni «Transponer», ni «Usada … veces» en la ficha (están anotados como ideas futuras en PENDIENTES)', () => {
    const todo = leer('components/canciones/FichaCabeceraMovil.tsx') + leer('components/canciones/CancionesPanel.tsx') + leer('lib/textos/cancionesAdmin.ts')
    assert.ok(!/Agregar a servicio|Transponer|Usada \d|Usada \$/.test(todo)); const pend = leer('docs/PENDIENTES-code.md'); assert.ok(/Ficha del admin en teléfono[\s\S]*Agregar a servicio[\s\S]*Transponer[\s\S]*Usada N veces/.test(pend)) })
  terminar()
})
