// Disponibilidad EN TELÉFONO usa el flujo de fecha del Inicio (FechaTelefono.tsx): día libre, «sirve en», fila antigua SIN motivo y día pasado; el escritorio y el rango no cambian. Prueba directa (lógica pura + qué monta cada
// rama) sin red; el recorrido en un navegador (390/360 px y 1280 px) lo hace tests/e2e-menus/disponibilidad-hoja.js. Correr: `node tests/portal/fecha-telefono.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), plano = t => t.replace(/\s+/g, ' ')
const F = require(resolver(path.join(RAIZ, 'lib/portal/fechaFlujo'))), TI = require(resolver(path.join(RAIZ, 'lib/home/tira')))
const D = plano(leer('app/portal/_components/disponibilidad/Disponibilidad.tsx')), T = plano(leer('app/portal/_components/disponibilidad/FechaTelefono.tsx'))
correr(async () => {
  await prueba('la fila «sirve en» (reason nulo + serving_team_ids) se lee como «Sirves en …»: ya no es un bloqueo sin motivo que termine en el 400', async () => {
    const e = F.estadoDeFecha([{ blocked_date: '2026-12-14', team_id: 'tM', reason: null, serving_team_ids: ['tA'] }], '2026-12-14'); assert.deepEqual(e, { tipo: 'sirve', equipoIds: ['tA'] })
    assert.equal(F.textoSirves(['Alabanza']), 'Sirves en Alabanza') })
  await prueba('la fila ANTIGUA sin motivo se lee como bloqueada con motivo vacío: «Editar motivo» lo PIDE (no se puede guardar vacío ni igual al guardado) y lo que se manda lleva el motivo escrito y sus mismos equipos', async () => {
    const e = F.estadoDeFecha([{ blocked_date: '2026-12-16', team_id: null, reason: null, serving_team_ids: null }], '2026-12-16'); assert.deepEqual(e, { tipo: 'bloqueada', motivo: '', equipoIds: null })
    assert.equal(F.puedeGuardarMotivo('', e.motivo), false); assert.equal(F.puedeGuardarMotivo('   ', e.motivo), false); assert.equal(F.puedeGuardarMotivo('Viaje', e.motivo), true)
    assert.deepEqual(TI.cuerpoDeBloqueo('2026-12-16', 'Viaje', e.equipoIds), { date: '2026-12-16', reason: 'Viaje' })
    const parcial = F.estadoDeFecha([{ blocked_date: '2026-12-17', team_id: 'tM', reason: null }], '2026-12-17'); assert.deepEqual(TI.cuerpoDeBloqueo('2026-12-17', 'Viaje', parcial.equipoIds), { date: '2026-12-17', reason: 'Viaje', teamIds: ['tM'] }) })
  await prueba('la hoja de teléfono: los mismos componentes y textos del Inicio (HojaFecha, VentanaMotivo, TarjetaFecha); «sirve en» guarda servingTeamIds, bloquear pide motivo, quitar manda DELETE por fecha, y nunca manda un interruptor con motivo vacío', async () => {
    assert.ok(T.includes("import HojaFecha, { TarjetaFecha, VentanaMotivo } from '@/components/home/HojaFecha'") && T.includes('<HojaFecha abierta={hojaF}') && T.includes('<VentanaMotivo abierta={motivoF}') && T.includes('<TarjetaFecha estado={estado}'))
    assert.ok(T.includes('guardar({ date: fecha, servingTeamIds: ids })') && T.includes("method: 'DELETE'") && T.includes('cuerpoDeQuitar(fecha)') && T.includes("'/api/portal/bloqueos'"))
    assert.ok(T.includes('onBloquear={() => { setHojaF(false); abrirMotivo(false) }}') && T.includes('cuerpoDeBloqueo(fecha, m,'), 'bloquear pasa por la ventana del motivo')
    assert.ok(!/TeamSwitches|reason:\s*b\.reason|reasonInput/.test(T), 'sin interruptores ni motivo reenviado') })
  await prueba('día pasado y libre: solo información (no se bloquea hacia atrás, como en el Inicio); día con estado: la tarjeta con «Quitar» y «Cambiar equipo» / «Editar motivo»', async () => {
    assert.ok(T.includes("if (estado.tipo === 'libre' && !pasado) setHojaF(true); else setTarjeta(true)")); assert.ok(T.includes('estado.tipo === \'libre\' ? <p className={ui.pasado}>{TF.diaPasado}</p>'))
    assert.ok(T.includes("if (estado.tipo === 'bloqueada') abrirMotivo(true); else { setErrorF(null); setHojaF(true) }"), '«Cambiar equipo» reabre la lista con lo guardado; «Editar motivo» abre el motivo')
    const hoja = plano(leer('components/home/HojaFecha.tsx')); assert.ok(hoja.includes('estado.motivo ? T.motivoDe(estado.motivo) : T.sinMotivo'), 'la fila antigua dice «Sin motivo…» en vez de «Motivo: »') })
  await prueba('Disponibilidad: en teléfono el día abre FechaTelefono (solo teléfono, solo con un día tocado); el estado nuevo va antes del return temprano; la lista «Mis bloqueos» dice «Sirves en …» solo en teléfono; el rango y el escritorio quedan como estaban', async () => {
    assert.ok(D.includes('if(telefono){ setFechaTel(d); return }') && D.includes('{telefono && fechaTel && ( <FechaTelefono key={fechaTel}'))
    assert.ok(D.indexOf('const [fechaTel, setFechaTel]') < D.indexOf("if(estado!=='ok') return("), 'orden de hooks')
    assert.ok(D.includes("if(telefono){ const e=estadoDeFecha(filas,d); if(e.tipo==='sirve') return textoSirves("), 'la lista, solo en teléfono')
    assert.ok(D.includes('<TeamSwitches teams={teams} selected={selTeams} onToggle={toggleSel}') && D.includes('+ Bloquear un rango de fechas (ej. vacaciones)') && D.includes('id="disp-rango-equipos-etiqueta"') && D.includes('<SelectorEquipos'), 'escritorio (interruptores y botón del rango) y rango de teléfono con su selector') })
  await prueba('el CSS nuevo vive solo en teléfono (≤ 768 px), con tokens y sin colores escritos', async () => {
    const c = leer('app/portal/_components/disponibilidad/fecha-telefono.module.css'); assert.ok(/^@media \(max-width:768px\)\s*\{/.test(c.trim())); assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(c), 'sin colores escritos (los tamaños en px que veas aquí vienen de los tokens: _tokens los resuelve)') })
  terminar(); process.exit(0)
})
