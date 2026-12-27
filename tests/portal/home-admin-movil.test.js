// El Home del admin en teléfono (bloque A3 · paso 4, mockup Home-Admin-A): estructura, medidas, reglas de datos y que el escritorio conserve su Home. Correr: `node tests/portal/home-admin-movil.test.js`.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const crudo = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), leer = f => crudo(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const tsx = leer('components/home/HomeAdminMovil.tsx'), css = leer('components/home/home-admin-movil.module.css'), pg = leer('app/home/page.tsx'), esc = px => `calc(${px}px * var(--esc, 1))`
const regla = sel => { const i = css.indexOf(sel + '{'); if (i < 0) throw new Error('falta ' + sel); return css.slice(i + sel.length + 1, css.indexOf('}', i)) }
correr(async () => {
  await prueba('de arriba hacia abajo: organización y «Home», calendario, ficha grande del próximo servicio con cobertura por equipo, tarjetas por equipo, «Después» y los cumpleaños de la semana', async () => {
    const orden = ['<TiraDias', 'T.tituloAdmin', '<FichaServicio grande flecha', 'tarjetas.map', 'T.despues', 'T.cumpleanos']; let i = -1; for (const x of orden) { const j = tsx.indexOf(x); assert.ok(j > i, x + ' fuera de orden'); i = j } })
  await prueba('un líder ve todo recortado a sus equipos: la página pasa `viewer` y el componente solo usa la lógica que recorta (proximoServicio, coberturaDe, tarjetasDeEquipo, despues, filasProximas)', async () => {
    for (const f of ['proximoServicio(sv, p.viewer)', 'coberturaDe(proximo, p.viewer)', 'tarjetasDeEquipo({ equipos: p.equipos, personasPorEquipo: p.personasPorEquipo, proximo, v: p.viewer })', 'despues(sv, p.viewer, proximo)', 'filasProximas(sv, p.viewer)']) assert.ok(tsx.includes(f), 'falta ' + f)
    assert.ok(/viewer=\{viewer\}/.test(pg)); assert.ok(/servicios=\{viewerIsAdmin \? resumenAdmin\.servicios : resumenLider\}/.test(pg)) })
  await prueba('sin las tres cajas de cifras; sin porcentajes de personas ni quién rechazó (la barra de cobertura es del EQUIPO y escribe el número)', async () => {
    assert.ok(!/cifra/i.test(tsx.replace(/cifrasAdmin'/g, '')) && !/\.cifra/.test(css), 'sin cajas de cifras'); assert.ok(/\{c\.cubiertos\}\/\{c\.cupos\}/.test(tsx)); assert.ok(!/rechaz|declin/i.test(tsx)); assert.ok(!/push/i.test(tsx + leer('lib/home/cifrasAdmin.ts')), 'no cuenta avisos push') })
  await prueba('en teléfono la página usa HomeAdminMovil; en escritorio sigue el Home de siempre; el la tira del admin muestra los servicios lejanos porque el resumen trae todos los próximos', async () => {
    assert.ok(/telefono === null \? <div aria-hidden="true" style=\{\{minHeight:'60vh'\}\} \/> : telefono \? <SoloLectura activo=\{deGuardado \|\| resumenAdmin\.deGuardado\}>\{homeMovil\}<\/SoloLectura> : <Home \{\.\.\.homeProps\} \/>/.test(pg)); assert.ok(/const homeMovil = <EntradaPestana clave=\{destino\}>\{saliendo \? <PantallaDeSalida titulo=\{saliendo\} \/> : \(\s*<HomeAdminMovil/.test(pg)); const r = leer('app/api/admin/servicios-resumen/route.ts'); assert.ok(/\.gte\('fecha', ayer\)\.order\('fecha'\)/.test(r) && !/\.limit\(/.test(r.split("recientes")[1].split('pasados')[0]), 'los próximos van completos, sin tope') })
  await prueba('medidas (× --esc): título 34/700, secciones 13/600, tarjetas de equipo de radio 18 con banda de 4 del color del equipo, cobertura con barra de 8 y número; todo con tokens', async () => {
    assert.ok(regla('.titulo').includes(`font-size:${esc(34)}`) && regla('.titulo').includes('font-weight:700')); assert.ok(regla('.seccion').includes(`font-size:max(11px, ${esc(13)})`) && regla('.seccion').includes('font-weight:600'));
    const t = regla('.tarjeta'); assert.ok(t.includes(`border-radius:${esc(18)}`) && t.includes(`border-top:${esc(4)} solid var(--anc-team-a)`) && t.includes('min-height:44px')); assert.ok(regla('.pista').includes(`height:${esc(8)}`)); assert.ok(regla('.cobN').includes('font-variant-numeric:tabular-nums')); assert.ok(regla('.enlace').includes(`min-height:max(44px, ${esc(46)})`)); assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(css), 'solo tokens') })
  terminar()
})
