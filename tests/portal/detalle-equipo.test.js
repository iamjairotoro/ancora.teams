// Detalle de equipo en teléfono (Personas › Equipos › un equipo): textos y plurales, lógica de filas/filtros/posiciones, estructura del componente y reglas de estilo. Correr: `node tests/portal/detalle-equipo.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const { TEXTOS_DETALLE: T, TEXTOS_EQUIPOS: TE } = require(path.join(RAIZ, 'lib/textos/equipos.ts'))
const { armarFilas, filtroValido, filtrarFilas, diffPosiciones, mismoConjunto } = require(path.join(RAIZ, 'lib/admin/detalleEquipo.ts'))
const POS = [{ id: 'b', name: 'Bajo', sort_order: 1 }, { id: 'a', name: 'Voz', sort_order: 0 }]
const TM = [{ id: 'x1', member_id: 'm1', team_id: 't', is_leader: true }, { id: 'x2', member_id: 'm2', team_id: 't', is_leader: false }, { id: 'x3', member_id: 'm3', team_id: 'otro', is_leader: false }]
const PER = [{ id: 'm1', nombre: 'Zoe', apellido: 'Paz', email: 'z@x.test' }, { id: 'm2', nombre: 'Ana', apellido: null, email: null }, { id: 'm3', nombre: 'Fuera', apellido: '', email: '' }]
const VIN = [{ team_member_id: 'x1', team_position_id: 'b' }, { team_member_id: 'x1', team_position_id: 'a' }, { team_member_id: 'x2', team_position_id: 'zz' }]
correr(async () => {
  await prueba('textos: contador por ficha con plurales y «en [posición]»', async () => {
    assert.equal(T.cuenta(1, 'all'), '1 integrante'); assert.equal(T.cuenta(20, 'all'), '20 integrantes'); assert.equal(T.cuenta(1, 'leaders'), '1 líder'); assert.equal(T.cuenta(0, 'leaders'), '0 líderes')
    assert.equal(T.cuenta(12, 'pos', 'Voces'), '12 integrantes en Voces'); assert.equal(T.cuenta(1, 'pos', 'Bajo'), '1 integrante en Bajo')
    assert.equal(TE.resumen(1, 1, 1), '1 integrante · 1 posición · 1 líder'); assert.equal(TE.resumen(0, 0, 0), '0 integrantes · 0 posiciones · 0 líderes'); assert.equal(T.integrantesN(2), '2 integrantes')
    assert.equal(T.vacio, 'Aún no hay integrantes. Toca «Agregar integrante».'); assert.equal(T.zonaArchivar, 'Archivar equipo') })
  await prueba('textos: confirmación al quitar (título hasta el primer «?») y aviso de guardado parcial', async () => {
    const m = T.confirmarQuitar('Ana Mora', 'Alabanza'); assert.equal(m.split('?')[0] + '?', '¿Quitar a Ana Mora del equipo Alabanza?'); assert.ok(m.includes('Sale del equipo y de sus posiciones. Si tiene asignaciones en servicios próximos, seguirá en esas listas hasta que lo cambies allí.'))
    assert.equal(T.parcialPosiciones(['Voz'], [{ nombre: 'Bajo', motivo: 'sin permiso' }]), 'Se guardó: Voz. No se pudo guardar: Bajo (sin permiso).'); assert.ok(T.parcialPosiciones([], [{ nombre: 'Bajo', motivo: 'x' }]).startsWith('No se guardó ningún cambio.')) })
  await prueba('filas: solo el equipo, alfabéticas, posiciones en el orden real, vínculo huérfano ignorado', async () => {
    const f = armarFilas({ equipoId: 't', teamMembers: TM, personas: PER, vinculos: VIN, posiciones: POS })
    assert.deepEqual(f.map(x => x.nombre), ['Ana', 'Zoe Paz']); assert.deepEqual(f[1].posiciones.map(p => p.id), ['a', 'b'], 'orden de las posiciones, no de los vínculos'); assert.deepEqual(f[0].posiciones, []); assert.equal(f[1].esLider, true) })
  await prueba('filtros: Todos, Líderes, una posición; un filtro que ya no existe vuelve a Todos', async () => {
    const f = armarFilas({ equipoId: 't', teamMembers: TM, personas: PER, vinculos: VIN, posiciones: POS })
    assert.equal(filtrarFilas(f, 'all').length, 2); assert.deepEqual(filtrarFilas(f, 'leaders').map(x => x.nombre), ['Zoe Paz']); assert.deepEqual(filtrarFilas(f, 'b').map(x => x.nombre), ['Zoe Paz']); assert.equal(filtrarFilas(f, 'a').length, 1)
    assert.equal(filtroValido('b', POS), 'b'); assert.equal(filtroValido('leaders', POS), 'leaders'); assert.equal(filtroValido('archivada', POS), 'all'); assert.equal(filtroValido('', POS), 'all') })
  await prueba('cambiar posiciones: qué agregar y qué quitar; «Guardar» solo si cambió el conjunto', async () => {
    assert.deepEqual(diffPosiciones(['a', 'b'], ['b', 'c']), { agregar: ['c'], quitar: ['a'] }); assert.deepEqual(diffPosiciones([], ['a', 'a']), { agregar: ['a'], quitar: [] }); assert.deepEqual(diffPosiciones(['a'], ['a']), { agregar: [], quitar: [] })
    assert.ok(mismoConjunto(['a', 'b'], ['b', 'a'])); assert.ok(!mismoConjunto(['a'], ['a', 'b'])) })
  await prueba('componente: flechas de posiciones con aria-disabled en los extremos, botones apagados sin cambios, fichas con aria-pressed y «···» como hermano de la fila', async () => {
    const c = leer('components/equipos/DetalleEquipoTelefono.tsx')
    assert.ok(/aria-disabled=\{primero \|\| ocupado\}/.test(c) && /aria-disabled=\{ultimo \|\| ocupado\}/.test(c), 'extremos de las posiciones')
    assert.ok(/disabled=\{!listo \|\| guardando\}/.test(c) && /const listo = [^\n]*cambio/.test(c), '«Guardar cambios» apagado hasta que algo cambia'); assert.ok(/disabled=\{!hayCambio \|\| guardando\}/.test(c), '«Guardar» de Cambiar posiciones')
    assert.ok(/aria-pressed=\{activa\}/.test(c)); assert.ok(/role="tablist"/.test(c) && /role="tab"/.test(c))
    // la fila: el botón de la fila y el «···» son hermanos (el «···» nunca queda dentro del botón de la fila ni encima de su texto)
    const fila = c.slice(c.indexOf('<li key={f.id} className={ui.dcFila}>'), c.indexOf('</li>', c.indexOf('<li key={f.id} className={ui.dcFila}>')))
    assert.ok(/<button[^>]*dcFilaCuerpo[\s\S]*<\/button>\s*<button[^>]*dcPuntos/.test(fila) && !/dcFilaCuerpo[\s\S]*dcPuntos[\s\S]*<\/button>\s*<\/button>/.test(fila), 'hermanos')
    assert.ok(c.includes('onAbrirPersona(f.memberId)'), 'la fila abre la ficha de siempre'); assert.ok(!/«…»|\.\.\.'|text-overflow/.test(c.replace(/^\s*\/\/.*$/gm, '')), 'las posiciones no se cortan con «…»')
    const q = c.slice(c.indexOf('function HojaPersona')); assert.ok(/cerrar\(\(\) => \{ void onQuitar\(fila\) \}\)/.test(q), 'la confirmación va después de cerrar la hoja (una confirmación sobre una hoja la cerraría al descartarse)') })
  await prueba('panel: el teléfono monta el detalle nuevo; el escritorio conserva el suyo; las escrituras del teléfono revisan error y filas tocadas', async () => {
    const p = leer('components/TeamsAdminPanel.tsx')
    assert.ok(/\{telefonoYa \? \(\s*<DetalleEquipoTelefono/.test(p)); assert.ok(p.includes('async function removeRow(') && p.includes('async function toggleLeader(') && p.includes('async function reorderPositions('), 'las funciones de escritorio siguen')
    for (const f of ['cambiarLiderTelefono', 'quitarDelEquipoTelefono', 'guardarPosicionesPersona', 'moverPosicionTelefono', 'crearPosicionTelefono', 'renombrarPosicionTelefono', 'archivarPosicionTelefono', 'guardarAjustesTelefono']) assert.ok(new RegExp('async function ' + f + '\\(').test(p), f)
    const tel = p.slice(p.indexOf('async function cambiarLiderTelefono'), p.indexOf('const telefonoYa = useTelefonoYa()')); assert.ok((tel.match(/\.select\('/g) || []).length >= 7, 'cada escritura pide las filas tocadas'); assert.ok(/code === '23505'/.test(tel))
    const pp = leer('components/PersonasPanel.tsx'); assert.ok(/!\(telefonoYa && detalleAbierto\) && <button/.test(pp), '«‹ Personas» se quita solo en teléfono con un equipo abierto') })
  await prueba('estilos: nuevos en ≤768 px, sin colores fijos ni opacity; filas ≥64 px, 56 px en hojas, fichas 36 px y botón fijo en la capa local 18', async () => {
    const css = leer('components/equipos/equipos.module.css'), fuera = css.replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(fuera) && !/rgba?\(/.test(fuera) && !/opacity/.test(fuera))
    assert.ok(/\.dcFila\{[^}]*min-height:max\(64px, 4rem\)/.test(fuera)); assert.ok(/\.dcFicha\{[^}]*height:max\(36px, 2\.25rem\)/.test(fuera)); assert.ok(/\.opcion\{[^}]*min-height:max\(56px, 3\.5rem\)/.test(fuera) && /\.agFila\{[^}]*min-height:max\(56px, 3\.5rem\)/.test(fuera))
    assert.ok(/\.dcCta\{[^}]*position:fixed[^}]*z-index:18/.test(fuera), 'botón fijo: capa local 18, por debajo de la barra inferior (20)'); assert.ok(/\.dcCta\{[^}]*bottom:calc\(var\(--nav-h/.test(fuera))
    assert.ok(/\.dcRaiz\{[^}]*padding-bottom:calc\(var\(--nav-h[^}]*var\(--nav-bottom/.test(fuera), 'la lista termina por encima del botón y de la barra'); assert.ok(/\.dcFichas\{[^}]*scrollbar-width:none/.test(fuera) && /\.dcFichas::-webkit-scrollbar\{ display:none; \}/.test(fuera))
    assert.ok(/\.dcFicha\{[^}]*border:1px solid var\(--anc-borde-control\)/.test(fuera)); assert.ok(/\.dcArchivar\{[^}]*color:var\(--anc-no-texto, var\(--anc-no\)\)/.test(fuera)) })
  terminar()
})
