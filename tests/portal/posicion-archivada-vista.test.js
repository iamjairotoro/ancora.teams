// La vista del líder (lib/lider/servicioLider.ts, armarEquipos) con posiciones ARCHIVADAS: una archivada se sigue viendo mientras alguien siga asignado en ella (antes esa persona desaparecía de la vista aunque seguía convocada);
// una archivada SIN nadie asignado no se ve, como siempre. Puro: sin base ni correos. Correr: `node tests/portal/posicion-archivada-vista.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path')
const { armarEquipos } = require(resolver(path.join(RAIZ, 'lib/lider/servicioLider')))
correr(async () => {
  const base = () => ({ teams: [{ id: 't', name: 'Alabanza', color: null, sort_order: 1 }], positions: [{ id: 'p1', name: 'Voz', team_id: 't', sort_order: 1, archived_at: null }, { id: 'p2', name: 'Vieja', team_id: 't', sort_order: 2, archived_at: '2026-01-01' }, { id: 'p3', name: 'Vacía', team_id: 't', sort_order: 3, archived_at: '2026-01-01' }],
    asignaciones: [{ member_id: 'm1', team_position_id: 'p2', slot_index: 1 }], invitaciones: [{ member_id: 'm1', team_id: 't', status: 'confirmado' }], miembros: [{ id: 'm1', nombre: 'Ana', apellido: 'Mora' }], herramientas: [], cupos: [], membresias: [{ id: 'tm1', member_id: 'm1', team_id: 't' }], posicionesDeMembresia: [] })
  await prueba('una posición archivada con alguien asignado se sigue viendo (con esa persona); una archivada vacía no; las activas igual que siempre', async () => {
    const [eq] = armarEquipos(base(), new Set(['t'])); const nombres = eq.posiciones.map(p => p.nombre)
    assert.deepEqual(nombres, ['Voz', 'Vieja'], 'Voz (activa) y Vieja (archivada pero con Ana); Vacía no'); assert.equal(eq.posiciones.find(p => p.nombre === 'Vieja').slots[0].persona.nombre, 'Ana') })
  await prueba('cuando esa persona ya no está asignada, la archivada deja de verse', async () => {
    const f = base(); f.asignaciones = [{ member_id: null, team_position_id: 'p2', slot_index: 1 }]; assert.deepEqual(armarEquipos(f, new Set(['t']))[0].posiciones.map(p => p.nombre), ['Voz']) })
  terminar(); process.exit(0)
})
