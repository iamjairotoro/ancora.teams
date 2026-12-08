// Equipos en teléfono (variante B, tarjetas): orden, textos, hoja «Nuevo equipo» y que el escritorio no cambie. Correr: `node tests/portal/equipos-tarjetas.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const { planOrden, siguienteOrden, enOrden } = require(path.join(RAIZ, 'lib/admin/ordenEquipos.ts'))
const { TEXTOS_EQUIPOS: T } = require(path.join(RAIZ, 'lib/textos/equipos.ts'))
const eq = (...o) => o.map((s, i) => ({ id: 'e' + i, sort_order: s }))
correr(async () => {
  await prueba('orden: intercambio simple, extremos sin cambios, equipo inexistente', async () => {
    const l = eq(0, 1, 2)
    assert.deepEqual(planOrden(l, 'e1', 'up'), [{ id: 'e1', sort_order: 0 }, { id: 'e0', sort_order: 1 }])
    assert.deepEqual(planOrden(l, 'e0', 'up'), [], 'el primero no sube'); assert.deepEqual(planOrden(l, 'e2', 'down'), [], 'el último no baja'); assert.deepEqual(planOrden(l, 'nada', 'up'), []) })
  await prueba('orden: con sort_order repetidos renumera solo lo que cambia y el movimiento sí ocurre', async () => {
    const l = eq(0, 0, 0), c = planOrden(l, 'e2', 'up'), nuevo = l.map(e => ({ ...e, ...(c.find(x => x.id === e.id) || {}) }))
    assert.deepEqual(enOrden(nuevo).map(e => e.id), ['e0', 'e2', 'e1']); assert.equal(new Set(nuevo.map(e => e.sort_order)).size, 3) })
  await prueba('equipo nuevo: máximo + 1, o 0 si no hay', async () => { assert.equal(siguienteOrden(eq(0, 5, 2)), 6); assert.equal(siguienteOrden([]), 0) })
  await prueba('textos: plurales y equipo vacío', async () => {
    assert.equal(T.cuenta(1), '1 equipo'); assert.equal(T.cuenta(4), '4 equipos'); assert.equal(T.detalle(1, 1), '1 posición · 1 líder'); assert.equal(T.detalle(3, 2), '3 posiciones · 2 líderes'); assert.equal(T.detalle(0, 0), '0 posiciones · 0 líderes')
    assert.equal(T.integrantes(1), 'integrante'); assert.equal(T.integrantes(8), 'integrantes'); assert.equal(T.sinNada, 'Sin posiciones ni integrantes'); assert.equal(T.archivar, 'Archivar equipo'); assert.equal(T.archivarAyuda, 'Deja de verse; no se borra nada.')
    assert.equal(T.colorEtiqueta('Violeta', true), 'Violeta, seleccionado'); assert.equal(T.colorEtiqueta('Violeta', false), 'Violeta') })
  await prueba('componente: flechas de los extremos con aria-disabled, «Crear equipo» apagado sin nombre, siete colores reales y sin «Líderes (opcional)»', async () => {
    const c = leer('components/equipos/EquiposTelefono.tsx')
    assert.ok(/aria-disabled=\{primero \|\| ocupado\}/.test(c) && /aria-disabled=\{ultimo \|\| ocupado\}/.test(c), "extremos")
    assert.ok(/disabled=\{!listo \|\| creando\}/.test(c) && /const listo = [^\n]*trim\(\)/.test(c), "crear apagado sin nombre")
    const { TEAM_COLOR_ORDER } = require(path.join(RAIZ, 'lib/teamColors.ts')); assert.deepEqual(TEAM_COLOR_ORDER, ['cobalto', 'rosa', 'violeta', 'turquesa', 'cielo', 'naranja', 'fucsia']); assert.ok(c.includes('TEAM_COLOR_ORDER'))
    assert.ok(!/Líderes \(opcional\)/.test(c.replace(/^\s*\/\/.*$/gm, ''))); assert.ok(/role="radiogroup"/.test(c) && /role="radio"/.test(c)) })
  await prueba('panel: el teléfono delega en EquiposTelefono; el escritorio conserva «Agregar equipo» y moveTeam', async () => {
    const p = leer('components/TeamsAdminPanel.tsx'); assert.ok(/if \(telefonoYa\) \{?[\s\S]{0,400}<EquiposTelefono/.test(p)); assert.ok(p.includes("Agregar equipo") && /async function moveTeam\(/.test(p))
    const h = leer('components/admin-movil/HojaBase.tsx'); assert.ok(/columna\?: boolean/.test(h)) })
  await prueba('estilos: todo en ≤768 px, sin colores fijos y botones apagados sin opacity', async () => {
    const css = leer('components/equipos/equipos.module.css'), fuera = css.replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(fuera.trimStart().startsWith('@media (max-width:768px){')); assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(fuera) && !/rgba?\(/.test(fuera), 'colores solo por tokens'); assert.ok(!/opacity/.test(fuera)) })
  terminar()
})
