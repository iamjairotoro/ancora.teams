// El orden de la pantalla de un equipo en el servicio (teléfono; la del líder y la del administrador comparten VistaEquipo): cabecera → voluntarios (con «Gestionar equipo») → ayuda → posiciones → avisos → herramientas del equipo
// (la Orden del servicio, donde existe, al final) → texto de pie. Solo cambia el ORDEN: los textos y la lógica son los mismos. El recorrido real lo hace tests/e2e-menus/equipo-orden.js. Correr: `node tests/portal/equipo-orden.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const fs = require('fs'), path = require('path')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), plano = t => t.replace(/\s+/g, ' ')
correr(async () => {
  const V = plano(leer('components/servicio-movil/VistaEquipo.tsx'))
  await prueba('VistaEquipo dibuja: cabecera, voluntarios (título y acción), ayuda, posiciones, avisos (children), herramientas, pie', async () => {
    const orden = ['aria-label={p.nombre}', 'className={ui.cabSeccion}', '{p.accionVoluntarios}', '{p.ayudaPosiciones}', 'className={ui.posiciones}', '{p.children}', '{T.herramientasDelEquipo}', 'className={ui.fichasHerr}', '{p.pie}'].map(m => V.indexOf(m))
    assert.ok(orden.every(i => i > 0), 'todas las piezas están: ' + orden.join(','))
    assert.deepEqual(orden.slice().sort((a, b) => a - b), orden, 'en este orden') })
  await prueba('el líder pasa el texto de pie (TE.convoca, sin cambiar) como `pie`; el aviso de convocatoria cerrada y el error siguen como avisos (antes de las herramientas)', async () => {
    const E = plano(leer('components/lider-movil/EquipoPropio.tsx'))
    assert.ok(E.includes('pie={<p className={ui.notaEquipo}>{TE.convoca}</p>}') && !/<\/p> <\/VistaEquipo>/.test(E.replace(/<p className=\{ui\.notaEquipo\}>[^<]*<\/p>\}/, '')), 'el pie va por `pie`')
    assert.ok(E.indexOf('{cerrado && <p className={ui.avisoCerrado}>') > E.indexOf('onAbrirPosicion={setAbierta}') && E.indexOf('{error && <p') < E.indexOf('</VistaEquipo>'))
    assert.ok(leer('lib/textos/servicioLider.ts').includes("convoca: 'Tú avisas a tu equipo desde aquí; quien administra también puede enviar la convocatoria.'"), 'el texto de pie es el nuevo (el líder ya convoca)')
  })
  await prueba('el administrador: la Orden del servicio (setlist) queda al FINAL de las herramientas; el resto conserva su orden', async () => {
    assert.ok(plano(leer('components/servicio-movil/PantallaEquipo.tsx')).includes("herramientasDeTelefono(seccion.tools).sort((x, y) => Number(x.tool_type === 'setlist') - Number(y.tool_type === 'setlist'))"))
    const hs = [{ id: 'a', tool_type: 'setlist' }, { id: 'b', tool_type: 'checklist' }, { id: 'c', tool_type: 'schedule' }, { id: 'd', tool_type: 'notes' }]
    assert.deepEqual(hs.slice().sort((x, y) => Number(x.tool_type === 'setlist') - Number(y.tool_type === 'setlist')).map(h => h.id), ['b', 'c', 'd', 'a'], 'el sort es estable: solo la Orden se mueve') })
  terminar(); process.exit(0)
})
