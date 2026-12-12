// «Gestionar equipo» del líder (teléfono): la misma pantalla del administrador (DetalleEquipoTelefono) en modoLider, sin lo prohibido (líder, archivar equipo, biblioteca), alimentada solo por /api/lider/*. Render real con datos inventados; sin red ni correos.
// Y las herramientas: «Quitar» (oculta) en las pantallas del líder. Correr: `node tests/portal/gestionar-equipo-lider.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
const compilar = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.tsx'] = compilar; Module._extensions['.ts'] = compilar
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx'), b]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup: R } = require(path.join(RAIZ, 'node_modules/react-dom/server')), h = React.createElement
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), plano = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1').replace(/\s+/g, ' ')
const Detalle = require(path.join(RAIZ, 'components/equipos/DetalleEquipoTelefono.tsx')).default
const noop = async () => null
const base = (extra = {}) => ({ equipo: { id: 't1', name: 'Alabanza', color: 'cobalto', sort_order: 0 }, filas: [{ id: 'f1', memberId: 'm1', nombre: 'Ana Mora', email: '', esLider: false, posiciones: [{ id: 'p1', name: 'Voz' }] }], posiciones: [{ id: 'p1', name: 'Voz', integrantes: 1 }],
  filtro: 'all', onFiltro() {}, puedeColor: true, biblioteca: { value: false, busy: false, error: null, onToggle() {} }, onVolver() {}, onAbrirPersona() {}, onAgregar() {}, onCambiarLider: noop, onQuitar: noop, onGuardarPosiciones: async () => ({ aviso: '', seleccion: [] }),
  onMover: noop, onCrearPosicion: async () => ({ estado: 'ok' }), onRenombrarPosicion: noop, onArchivarPosicion: noop, onGuardarAjustes: noop, onArchivarEquipo() {}, ...extra })
correr(async () => {
  await prueba('modoLider: la pantalla es la del administrador pero sin «‹ Equipos»; el administrador la sigue viendo igual (con «‹ Equipos»)', () => {
    const lider = R(h(Detalle, base({ modoLider: true }))), admin = R(h(Detalle, base()))
    assert.ok(!lider.includes('Equipos</span>') && admin.includes('Equipos</span>'), '«‹ Equipos» solo para el administrador'); for (const html of [lider, admin]) assert.ok(html.includes('Ana Mora') && html.includes('Integrantes') && html.includes('Ajustes') && html.includes('Agregar')) })
  await prueba('modoLider: el código de la hoja de la persona y de Ajustes NO dibuja hacer o quitar líder, archivar equipo ni la biblioteca; el administrador sí (nada cambia para él)', () => {
    const d = plano(leer('components/equipos/DetalleEquipoTelefono.tsx'))
    assert.ok(d.includes('onLider={p.modoLider ? undefined : p.onCambiarLider}') && d.includes('{onLider && <button') && d.includes('onArchivar={p.modoLider ? undefined : p.onArchivarEquipo}') && d.includes('{!p.modoLider && <div className={ui.dcZona}>') && d.includes('{p.puedeColor && !p.modoLider && ('))
    assert.ok(plano(leer('components/equipos/EquiposTelefono.tsx')).includes('{onArchivar && <button')) })
  await prueba('GestionarEquipoLider usa esa pantalla en modoLider y escribe SOLO por /api/lider/{equipo, posiciones, equipo-ajustes}: sin líder, sin archivar el equipo, sin biblioteca, sin clientes de base de datos', () => {
    const g = plano(leer('components/lider-movil/GestionarEquipoLider.tsx')); assert.ok(/<DetalleEquipoTelefono modoLider /.test(g))
    assert.deepEqual([...new Set([...g.matchAll(/(?:enviar|escribir)\('([a-z-]+)'/g)].map(m => m[1]))].sort(), ['equipo-ajustes', 'posiciones'].sort()); assert.ok(g.includes("escribir = async (ruta: 'posiciones' | 'equipo-ajustes'")); assert.ok(plano(leer('components/lider-movil/useEscrituraEquipo.ts')).includes("enviar('equipo', cuerpo)"), 'las personas se escriben en un solo lugar')
    assert.ok(!/is_leader|library|biblioteca\.onToggle\s*:\s*\(next|archived_at|\.from\(|supabase|rpc\(|accion: 'archivar', equipo/.test(g.replace('biblioteca={{ value: false, busy: false, error: null, onToggle: () => {} }}', '')), 'nada de roles, biblioteca ni base de datos')
    assert.ok(g.includes("onCambiarLider={async (): Promise<Resultado> => null}") && g.includes('onArchivarEquipo={() => {}}'), 'las dos acciones prohibidas son vacías') })
  await prueba('GestionarEquipoLider: cada acción manda lo que el servidor espera (quitar, posiciones de una persona, ordenar, crear, renombrar, archivar, ajustes solo con lo que cambió, crear persona sin correos)', () => {
    const g = plano(leer('components/lider-movil/GestionarEquipoLider.tsx'))
    const hk = plano(leer('components/lider-movil/useEscrituraEquipo.ts')); for (const x of ["{ accion: 'quitar', integrante }", "{ accion: 'posiciones', integrante, posiciones }", "{ accion: 'agregar', equipo: equipoId, persona }", "{ accion: 'crear', equipo: equipoId, ...datos }"]) assert.ok(hk.includes(x), 'el hook arma: ' + x)
    for (const x of ["esc.quitar(fila.id, fila.nombre)", "esc.posiciones(fila.id, ids)", "esc.agregar(persona)", "esc.crear(datos)"]) assert.ok(g.includes(x), x)
    for (const x of ["{ accion: 'ordenar', posicion: id, direccion: dir }", "{ accion: 'crear', equipo: equipoId, nombre: n }", "{ accion: 'renombrar', posicion: id, nombre: n }", "{ accion: 'archivar', posicion: id }"]) assert.ok(g.includes(x), x)
    assert.ok(g.includes('if (n && n !== nombreActual) cuerpo.nombre = n') && g.includes('if (col && col !== colorActual) cuerpo.color = col') && g.includes('if (Object.keys(cuerpo).length === 1) return null'), 'ajustes: solo lo que cambió, y nada si no cambió nada') })
  await prueba('la pantalla Gestionar equipo del líder es la de ServiciosLider (no la vieja) y «Añadir persona» ofrece «Crear persona nueva»', () => {
    const s = plano(leer('components/lider-movil/ServiciosLider.tsx')); assert.ok(s.includes('<GestionarEquipoLider equipoId={gestionado.id}') && !fs.existsSync(path.join(RAIZ, 'components/lider-movil/PantallaEquipo.tsx')))
    assert.ok(plano(leer('components/lider-movil/HojaAgregarPersona.tsx')).includes('{onCrear && <button') && plano(leer('components/lider-movil/GestionarEquipoLider.tsx')).includes('onCrear={() => { setAgregar(false); setCrear(true) }}')) })
  await prueba('«Quitar esta herramienta» del líder: en Checklist, Cronograma y Notas, con la confirmación «se oculta», por /api/lider/herramientas (quitar) y volviendo al equipo; una sola implementación', () => {
    const s = plano(leer('components/lider-movil/ServiciosLider.tsx')); assert.equal((s.match(/onQuitarHerramienta=\{quitar\}/g) || []).length, 3); assert.ok(s.includes('quitarHerramientaLider(dueno.id, herramienta.tipo)') && s.includes('irA({ servicio: id, equipo: dueno.id })'))
    const q = plano(leer('components/lider-movil/quitarHerramienta.ts')); assert.ok(q.includes("enviar('herramientas', { accion: 'quitar', equipo, tipo })") && q.includes('TE.confirmarQuitarHerramienta'))
    const T = require(path.join(RAIZ, 'lib/textos/servicioLider.ts')).TEXTOS_LIDER_EDICION; assert.equal(T.confirmarQuitarHerramienta, '¿Quitar esta herramienta? Se oculta; al volver a añadirla reaparece todo.')
    for (const f of ['PantallaHorario', 'PantallaNotas']) assert.ok(plano(leer(`components/lider-movil/${f}.tsx`)).includes('{onQuitarHerramienta && <button type="button" className={ui.peligroBtn} onClick={onQuitarHerramienta}>{TE.quitarHerramienta}</button>}'), f) })
  await prueba('«Añadir» del líder aparece cuando hay algo que añadir (una herramienta oculta cuenta como faltante, porque el servidor ya no la manda)', () => {
    const E = plano(leer('components/lider-movil/EquipoPropio.tsx')); assert.ok(E.includes('faltan = TIPOS_HERRAMIENTA.filter(t => herramientaActiva(t) && !tiene.has(t))') && E.includes('onAnadirHerramienta={faltan.length > 0 ?'))
    const { soloActivas } = require(path.join(RAIZ, 'lib/portal/herramientas.ts')); const manda = soloActivas([{ id: 'a', tool_type: 'checklist', hidden_at: '2026-12-11' }], { lista: 'checklist' }); assert.equal(manda.length, 0, 'oculta: el servidor no la manda, así que el equipo «no la tiene» y «Añadir» la ofrece') })
  await prueba('Personas del líder: «Gestionar equipo» arriba de la lista de SU equipo (no de los ajenos), abre la MISMA pantalla GestionarEquipoLider con «‹ Personas», y al volver recarga; Personas sigue sin importar el cliente de escritura', () => {
    const P = plano(leer('components/lider-movil/PersonasEquipoPropio.tsx')); const iBoton = P.indexOf('{TS.gestionarEquipo}'), iLista = P.indexOf('personasVisibles.length === 0'); assert.ok(iBoton > 0 && iBoton < iLista, 'el acceso va antes de la lista'); assert.ok(P.includes('onClick={onGestionar}'))
    const L = plano(leer('components/lider-movil/PersonasLider.tsx')); assert.ok(L.includes('<GestionarEquipoLider equipoId={gestionando.id}') && L.includes('onGestionar={() => abrir(e)}') && L.includes('atras={{ texto: TP.titulo') && L.includes('setGestionando(null); recargar()') && L.includes('window.scrollTo(0, y)'))
    assert.ok(!/lib\/lider\/cliente/.test(L), 'Personas no importa el cliente de escritura'); assert.ok(!/onGestionar/.test(plano(leer('components/lider-movil/PersonasEquipoAjeno.tsx'))), 'un equipo ajeno no se gestiona')
    const R2 = require(path.join(RAIZ, 'components/lider-movil/PersonasEquipoPropio.tsx')).default; const html = R(h(R2, { equipo: { id: 't1', nombre: 'Alabanza', color: null, tuEquipo: true, catalogo: [], personas: [] }, personasVisibles: [], onCambio() {}, onGestionar() {} })); assert.ok(html.includes('Gestionar equipo'))
  })
  await prueba('Personas y Gestionar equipo escriben las personas con el MISMO código (useEscrituraEquipo: agregar, crear, quitar con su confirmación, posiciones) y la misma hoja de agregar; PersonasEquipoPropio ya no escribe ni guarda estado de escritura propio', () => {
    const P = plano(leer('components/lider-movil/PersonasEquipoPropio.tsx')), G = plano(leer('components/lider-movil/GestionarEquipoLider.tsx')), H = plano(leer('components/lider-movil/useEscrituraEquipo.ts'))
    assert.ok(!/lib\/lider\/cliente|enviar\(|fetch\(|confirmar\(|setOcupado|setError|accion:/.test(P), 'PersonasEquipoPropio no escribe, no confirma y no guarda estado de escritura')
    for (const f of [P, G]) assert.ok(f.includes("from './useEscrituraEquipo'") && f.includes('useEscrituraEquipo({') && f.includes("from './HojaAgregarPersona'") && f.includes('<HojaAgregarPersona'), 'las dos pantallas usan el hook y la hoja de agregar')
    assert.ok(P.includes('<HojaPersona') && !/integrante:|persona: |escribir\('equipo'/.test(G), 'Gestionar tampoco arma cuerpos de personas: los arma el hook')
    for (const a of ['agregar', 'crear', 'quitar', 'posiciones']) assert.ok(H.includes(`accion: '${a}'`), a)
    assert.ok(H.includes('TD.confirmarQuitar(nombre, nombreEquipo)') && H.includes('peligro: true') && H.includes('return null'), 'la confirmación de quitar es una sola y cancelar no escribe')
  })
  terminar(); process.exit(0)
})
