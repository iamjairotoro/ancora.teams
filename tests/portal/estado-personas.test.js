// El estado de la gente de un equipo en teléfono: la barra por segmentos de Inicio y su texto (arreglo de interfaz 11) y la palabra de cada persona en la pantalla del equipo (12). Se dibuja el componente de verdad. Correr: `node tests/portal/estado-personas.test.js`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', path.join(b, 'index.tsx')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup } = require(path.join(RAIZ, 'node_modules/react-dom/server'))
const real = n => require(resolver(path.join(RAIZ, n)))
const { estadoEquipoServicio, grupoDePersona } = real('lib/admin/estadoEquipoServicio'), { segmentosDe } = real('lib/home/cifrasAdmin'), { estadoDePersona } = real('lib/admin/servicioMovil')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const regla = (css, sel) => { const i = css.indexOf(sel + '{'); if (i < 0) throw new Error('falta ' + sel); return css.slice(i, css.indexOf('}', i)) }
const Home = require(path.join(RAIZ, 'components/home/HomeAdminMovil.tsx')).default
const CERO = { confirmados: 0, porResponder: 0, sinNotificar: 0, noVienen: 0 }
const eq = (teamId, nombre, grupos, vacantes) => { const g = { ...CERO, ...grupos }, asignados = Object.values(g).reduce((a, b) => a + b, 0); return { teamId, nombre, color: 'cobalto', asignados, convocados: asignados, confirmados: g.confirmados, rechazos: 0, sinResponder: g.porResponder, vacantes, grupos: g, estado: 'convocado' } }
const dibujar = (equipos, viewer = { kind: 'admin' }) => renderToStaticMarkup(React.createElement(Home, { orgName: 'Iglesia', hoy: '2026-10-21', servicios: [{ id: 's1', fecha: '2026-10-25', titulo: 'Servicio', horaInicio: '10:00:00', horaFin: '14:00:00', tipo: 'servicio', terminado: false, equipos }], cargando: false, error: null, onReintentar() {}, viewer, equipos: [], personasPorEquipo: {}, personas: [], cumples: [], quienBloqueo: () => [], fechasConBloqueo: new Set() }))
const texto = h => h.match(/class="cobTexto">(.*?)<\/li>/)[1].replace(/<[^>]+>/g, ''), segs = h => [...h.matchAll(/class="seg (\w+)" style="flex-grow:(\d+)"/g)].map(m => [m[1], +m[2]])

correr(async () => {
  console.log('11 · la barra del equipo')
  await prueba('cada persona cae en UN grupo, el mismo que dice su estado en la pantalla del equipo; quien cambió de posición vuelve a responder; quien aceptó en otro equipo no viene con este', () => {
    const DEL_ESTADO = { 'por-notificar': 'sinNotificar', confirmado: 'confirmados', 'sin-responder': 'porResponder', reconfirmar: 'porResponder', rechazo: 'noVienen', 'otro-equipo': 'noVienen' }
    assert.equal(grupoDePersona(undefined), 'sinNotificar')
    for (const status of ['pendiente', 'confirmado', 'declinado']) for (const sent_at of [null, 'x']) for (const declined_reason of [null, 'conflict']) for (const needs_reassignment_confirm of [false, true]) {
      const i = { member_id: 'm', status, sent_at, declined_reason, needs_reassignment_confirm }; assert.equal(grupoDePersona(i), DEL_ESTADO[estadoDePersona(i, { verRechazos: true })], JSON.stringify(i)) } })
  await prueba('los cuatro grupos suman siempre las personas asignadas; quien está en dos posiciones cuenta una vez y quien ya no está asignado no cuenta', () => {
    const e = estadoEquipoServicio({ posiciones: ['p1', 'p2'], cupos: [{ team_position_id: 'p1', slots_needed: 4 }], abierta: true, banda: [['p1', 'a', 1], ['p1', 'b', 2], ['p1', 'c', 3], ['p2', 'a', 1]].map(([team_position_id, member_id, slot_index]) => ({ team_position_id, member_id, slot_index })),
      invitaciones: [{ member_id: 'a', status: 'confirmado', sent_at: 'x' }, { member_id: 'b', status: 'declinado', sent_at: 'x' }, { member_id: 'z', status: 'confirmado', sent_at: 'x' }] })
    assert.deepEqual(e.grupos, { confirmados: 1, porResponder: 0, sinNotificar: 1, noVienen: 1 }); assert.equal(e.asignados, 3); assert.equal(e.vacantes, 1) })
  await prueba('en pantalla: un segmento por grupo que existe, con ancho según su cantidad y en orden fijo; el texto dice solo esos grupos', () => {
    let h = dibujar([eq('t1', 'Alabanza', { confirmados: 2, porResponder: 2, noVienen: 1 }, 0)])
    assert.deepEqual(segs(h), [['segConfirmados', 2], ['segPorResponder', 2], ['segNoVienen', 1]]); assert.equal(texto(h), '2 confirmados · 2 por responder · 1 no viene')
    h = dibujar([eq('t1', 'Alabanza', { confirmados: 1, porResponder: 1, sinNotificar: 3, noVienen: 2 }, 4)])
    assert.deepEqual(segs(h).map(s => s[0]), ['segConfirmados', 'segPorResponder', 'segSinNotificar', 'segNoVienen', 'segVacios']); assert.equal(texto(h), '1 confirmado · 1 por responder · 3 sin notificar · 2 no vienen · 4 sin cubrir')
    assert.equal(texto(dibujar([eq('t1', 'Alabanza', {}, 3)])), '3 sin cubrir'); assert.deepEqual(segmentosDe({ grupos: CERO, vacantes: 0 }), []) })
  await prueba('el verde es SOLO para los confirmados; el cupo vacío va hueco; los segmentos van separados', () => {
    const css = leer('components/home/home-admin-movil.module.css'); assert.equal((css.match(/--anc-ok\b/g) || []).length, 1); assert.ok(regla(css, '.segConfirmados').includes('var(--anc-ok)'))
    assert.ok(regla(css, '.segVacios').includes('border:1px solid') && !regla(css, '.segVacios').includes('background')); assert.ok(/gap:/.test(regla(css, '.pista'))); assert.ok(!css.includes('.completo')); assert.ok(regla(css, '.cobTexto > span').includes('nowrap'), 'la línea se corta entre grupos, no dentro de uno') })
  await prueba('un equipo que quien mira no lidera: «2 confirmados · 3 sin confirmar», con el segmento gris, para la barra y para el lector de pantalla', () => {
    const h = dibujar([eq('t1', 'Alabanza', { confirmados: 2, sinConfirmar: 3 }, 0)]); assert.deepEqual(segs(h), [['segConfirmados', 2], ['segSinNotificar', 3]]); assert.equal(texto(h), '2 confirmados · 3 sin confirmar') })
  await prueba('un líder solo ve las cuentas de los equipos que lidera', () => {
    const h = dibujar([eq('t1', 'Alabanza', { confirmados: 1 }, 0), eq('t2', 'Producción', { noVienen: 5 }, 0)], { kind: 'leader', teamIds: new Set(['t1']) }); assert.ok(h.includes('1 confirmado') && !h.includes('no vienen') && !h.includes('Producción')) })

  console.log('12 · el estado de cada persona')
  const Vista = require(path.join(RAIZ, 'components/servicio-movil/VistaEquipo.tsx')).default, D = real('components/lider-movil/datosVista'), T = real('lib/textos/servicio')
  const conPersonas = personas => renderToStaticMarkup(React.createElement(Vista, { nombre: 'Alabanza', color: 'cobalto', subtitulo: '', resumen: '', vacantes: 0, herramientas: [], tituloVoluntarios: '', ayudaPosiciones: '', sinPosiciones: '', posiciones: [{ id: 'p', nombre: 'Voz', asignadas: personas.length, cupos: personas.length, libres: 0, personas }] }))
  const leidas = h => [...h.matchAll(/class="posPersonaNombre">([^<]*)<\/span><span class="estadoPersona"><span class="punto (\w*)" aria-hidden="true"><\/span>([^<]*)</g)].map(m => [m[1], m[2], m[3]])
  await prueba('la palabra va bajo el nombre, junto a su punto; son las mismas de la barra de Inicio', () => {
    const p = (nombre, estado, estadoTexto) => ({ clave: nombre, iniciales: 'A', nombre, estado, estadoTexto })
    assert.deepEqual(leidas(conPersonas([p('Ana', 'confirmado', 'Confirmado'), p('Beto', 'pendiente', 'Por responder'), p('Cami', 'sin-notificar', 'Sin notificar'), p('Dani', 'rechazo', 'No viene')])), [['Ana', 'puntoOk', 'Confirmado'], ['Beto', '', 'Por responder'], ['Cami', 'puntoOtro', 'Sin notificar'], ['Dani', 'puntoNo', 'No viene']])
    const S = real('lib/textos/homeNuevo').TEXTO_SEGMENTO, E = T.TEXTO_ESTADO_PERSONA; for (const [seg, est] of [['confirmados', 'confirmado'], ['porResponder', 'sin-responder'], ['sinNotificar', 'por-notificar'], ['noVienen', 'rechazo']]) assert.equal(S[seg](1), '1 ' + E[est].toLowerCase()) })
  await prueba('el líder lee las mismas palabras en su equipo; de un equipo ajeno solo «Confirmado» o «Sin confirmar», con punto gris (nunca «No viene» ni «Sin notificar»)', () => {
    const per = (nombre, estado, notificada) => ({ slot: 1, persona: { id: nombre, nombre, apellido: '', estado, notificada } })
    const v = D.posicionesVista({ id: 'a', nombre: 'A', color: null, tuEquipo: true, nuevos: 0, integrantes: [], herramientas: [], posiciones: [{ id: 'p', nombre: 'Voz', cupos: 4, slots: [per('a', 'confirmo', true), per('b', 'sin-responder', true), per('c', 'sin-responder', false), per('d', 'declino', true)] }] })
    assert.deepEqual(v[0].personas.map(x => [x.estado, x.estadoTexto]), [['confirmado', 'Confirmado'], ['pendiente', 'Por responder'], ['sin-notificar', 'Sin notificar'], ['rechazo', 'No viene']])
    const aj = D.posicionesVista({ id: 'b', nombre: 'B', color: null, tuEquipo: false, herramientas: [], posiciones: [{ nombre: 'Luces', cupos: 2 }], personas: [{ nombre: 'x', apellido: '', posicion: 'Luces', estado: 'confirmo' }, { nombre: 'y', apellido: '', posicion: 'Luces', estado: 'sin-confirmar' }] })
    assert.deepEqual(leidas(conPersonas(aj[0].personas)), [['x', 'puntoOk', 'Confirmado'], ['y', 'puntoOtro', 'Sin confirmar']]) })

  console.log('16 · «Inicio» en todos los modos')
  await prueba('la primera pestaña y el título dicen «Inicio» para administrador, líder y usuario; el escritorio conserva su etiqueta', () => {
    assert.equal(real('lib/admin/menuMovil').ITEMS_MENU[0].label, 'Inicio'); assert.equal(real('lib/lider/menuMovil').ITEMS_MENU_LIDER[0].label, 'Inicio'); const T2 = real('lib/textos/homeNuevo').TEXTOS_HOME_NUEVO; assert.deepEqual([T2.tituloAdmin, T2.tituloUsuario], ['Inicio', 'Inicio'])
    assert.ok(/\{key:'home',label:'Inicio'/.test(leer('app/portal/_components/PortalApp.tsx'))); assert.ok(/<h1[^>]*>Inicio/.test(dibujar([]))); assert.equal((leer('app/home/page.tsx').match(/label:'Home'/g) || []).length, 2) })
  terminar()
})
