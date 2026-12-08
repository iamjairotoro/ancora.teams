// Flujo de fecha — PASO 2+3: las reglas del motivo (una sola fuente), el estado que sale de las filas, el enlace ?flujoFecha=1 y la RUTA /api/portal/bloqueos EJECUTADA con una base falsa:
// guarda por set_date_blocks_v2, un bloqueo sin motivo es 400 «Escribe el motivo» (nunca 500), «sirve en» no pide motivo y la función vieja no se llama. Sin base de datos real.
// Correr: `node tests/portal/fecha-flujo-guardado.test.js`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const FALSOS = {}
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) {
  if (FALSOS[req]) return req
  if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx')]) if (fs.existsSync(c)) return c }
  return previo.call(this, req, ...r) }
const cargaPrevia = Module._load
Module._load = function (req, ...r) { return FALSOS[req] ? FALSOS[req] : cargaPrevia.call(this, req, ...r) }

// Base falsa: cada llamada a rpc se anota; `from(tabla)` devuelve lo que haya en E.datos[tabla] con cualquier cadena de .select().eq()...
const E = { llamadas: [], errorRpc: null, datos: {} }
const cadena = tabla => { const p = new Proxy(function () {}, { get: (_, k) => k === 'then' ? (ok => Promise.resolve({ data: E.datos[tabla] ?? [], error: null }).then(ok)) : k === 'maybeSingle' ? () => Promise.resolve({ data: null, error: null }) : () => p, apply: () => p }); return p }
FALSOS['@/lib/supabase/admin'] = { createAdminSupabase: () => ({ rpc: (nombre, args) => { E.llamadas.push({ nombre, args }); return Promise.resolve({ error: E.errorRpc }) }, from: t => { E.llamadas.push({ nombre: 'from:' + t }); return cadena(t) } }) }
FALSOS['@/lib/auth/requirePortalIdentity'] = { requirePortalIdentity: async () => ({ ok: true, identity: { memberId: 'm1' } }), portalJson: (cuerpo, status = 200) => ({ status, cuerpo }) }
FALSOS['next/server'] = { NextRequest: class {} }
const ruta = require(path.join(RAIZ, 'app/api/portal/bloqueos/route.ts'))
const L = require(resolver(path.join(RAIZ, 'lib/portal/fechaFlujo')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const req = cuerpo => ({ json: async () => cuerpo })
const rpcs = () => E.llamadas.filter(c => c.nombre.startsWith('set_date_blocks'))
const nuevo = (datos = {}, errorRpc = null) => { E.llamadas = []; E.errorRpc = errorRpc; E.datos = datos }
const D = '2026-12-20'
const EQUIPOS = { team_members: [{ team_id: 'a' }, { team_id: 'b' }], teams: [{ id: 'a', name: 'A', color: null }, { id: 'b', name: 'B', color: null }] }

correr(async () => {
  await prueba('reglas del motivo, una sola fuente: vacío, solo espacios y solo ancho cero NO valen; 500 sí, 501 no (también con espacios al borde)', async () => {
    for (const m of ['', ' ', '   \n\t', '​', '​‌‍', '⁠﻿', ' ​ ']) assert.equal(L.motivoValido(m), false, JSON.stringify(m))
    assert.equal(L.motivoValido('Viaje'), true); assert.equal(L.motivoValido('  Viaje  '), true)
    assert.equal(L.motivoValido('a'.repeat(500)), true); assert.equal(L.motivoValido('a'.repeat(501)), false)
    assert.equal(L.motivoValido('  ' + 'a'.repeat(500) + '  '), true, 'los espacios del borde no cuentan'); assert.equal(L.motivoValido('a'.repeat(500) + ' b'), false)
    assert.equal(L.MOTIVO_MAX, 500); assert.equal(L.normalizarMotivo('  hola \n'), 'hola') })
  await prueba('contador «n/500»: aparece al acercarse al máximo (450) y no antes', async () => {
    assert.equal(L.contadorMotivo('a'.repeat(449)), ''); assert.equal(L.contadorMotivo('a'.repeat(450)), '450/500'); assert.equal(L.contadorMotivo('a'.repeat(500)), '500/500'); assert.equal(L.contadorMotivo(''), '') })
  await prueba('«Editar motivo»: apagado si no cambió (ni con solo espacios de más), encendido si cambió y es válido, apagado si lo dejas vacío; un motivo nuevo (sin guardado) solo pide validez', async () => {
    assert.equal(L.puedeGuardarMotivo('Viaje', 'Viaje'), false); assert.equal(L.puedeGuardarMotivo(' Viaje ', 'Viaje'), false); assert.equal(L.puedeGuardarMotivo('Viaje largo', 'Viaje'), true)
    assert.equal(L.puedeGuardarMotivo('   ', 'Viaje'), false); assert.equal(L.puedeGuardarMotivo('', 'Viaje'), false)
    assert.equal(L.puedeGuardarMotivo('Viaje', null), true); assert.equal(L.puedeGuardarMotivo('', null), false); assert.equal(L.motivoCambio('a', 'a '), false); assert.equal(L.motivoCambio('a', 'b'), true) })
  await prueba('el estado de una fecha sale de las filas: libre; bloqueada (todos o por equipo, con motivo); «sirve en» (serving_team_ids)', async () => {
    assert.deepEqual(L.estadoDeFecha([], D), { tipo: 'libre' }); assert.deepEqual(L.estadoDeFecha([{ blocked_date: '2026-12-21', team_id: null, reason: 'x' }], D), { tipo: 'libre' })
    assert.deepEqual(L.estadoDeFecha([{ blocked_date: D, team_id: null, reason: 'Viaje' }], D), { tipo: 'bloqueada', motivo: 'Viaje', equipoIds: null })
    assert.deepEqual(L.estadoDeFecha([{ blocked_date: D, team_id: 'a', reason: 'Viaje' }, { blocked_date: D, team_id: 'b', reason: 'Viaje' }], D), { tipo: 'bloqueada', motivo: 'Viaje', equipoIds: ['a', 'b'] })
    assert.deepEqual(L.estadoDeFecha([{ blocked_date: D, team_id: 'b', reason: null, serving_team_ids: ['a'] }], D), { tipo: 'sirve', equipoIds: ['a'] })
    assert.deepEqual(L.estadoDeFecha([{ blocked_date: D, team_id: 'a', reason: null }], D), { tipo: 'bloqueada', motivo: '', equipoIds: ['a'] }, 'una fila antigua sin motivo sigue siendo un bloqueo') })
  await prueba('el enlace ?flujoFecha=1 enciende, ?flujoFecha=0 apaga, cualquier otra cosa no toca nada', async () => {
    assert.equal(L.marcaPorEnlace('?flujoFecha=1'), '1'); assert.equal(L.marcaPorEnlace('?x=2&flujoFecha=1'), '1'); assert.equal(L.marcaPorEnlace('?flujoFecha=0'), '0')
    for (const q of ['', '?flujoFecha=', '?flujoFecha=2', '?flujoFecha=true', '?otra=1']) assert.equal(L.marcaPorEnlace(q), null, q)
    const panel = leer('app/portal/_components/inicio/PanelDiaUsuario.tsx'); assert.match(panel, /marcaPorEnlace\(window\.location\.search\)/); assert.match(panel, /setItem\(CLAVE_FLUJO_FECHA, '1'\)/) })

  await prueba('RUTA POST: bloqueo sin motivo → 400 «Escribe el motivo», sin 500 y sin escribir (cliente viejo: sin reason, null, vacío, espacios, ancho cero)', async () => {
    for (const reason of [undefined, null, '', '   ', '​', '​ ﻿']) { nuevo(); const r = await ruta.POST(req({ date: D, reason }))
      assert.equal(r.status, 400, JSON.stringify(reason)); assert.equal(r.cuerpo.error, 'Escribe el motivo'); assert.equal(rpcs().length, 0, 'no se escribe nada') }
    nuevo(); const r2 = await ruta.POST(req({ date: D })); assert.equal(r2.status, 400); assert.equal(r2.cuerpo.error, 'Escribe el motivo')
    nuevo(); const r3 = await ruta.POST(req({ date: D, reason: 'Viaje', teamIds: ['a'] })), r4 = await ruta.POST(req({ date: D, reason: '', teamIds: ['a'] })); assert.equal(r3.status, 200); assert.equal(r4.status, 400) })
  await prueba('RUTA POST: motivo de más de 500 → 400 «Motivo no válido»; de 500 exactos se guarda', async () => {
    nuevo(); const r = await ruta.POST(req({ date: D, reason: 'a'.repeat(501) })); assert.equal(r.status, 400); assert.equal(r.cuerpo.error, 'Motivo no válido'); assert.equal(rpcs().length, 0)
    nuevo(); const ok = await ruta.POST(req({ date: D, reason: 'a'.repeat(500) })); assert.equal(ok.status, 200); assert.equal(rpcs()[0].args.p_reason.length, 500) })
  await prueba('RUTA POST: un bloqueo válido se guarda con set_date_blocks_v2 (motivo recortado, todos sus equipos = p_team_ids null, sin «sirve en»)', async () => {
    nuevo(); const r = await ruta.POST(req({ date: D, reason: '  Viaje familiar  ' })); assert.equal(r.status, 200); const c = rpcs(); assert.equal(c.length, 1); assert.equal(c[0].nombre, 'set_date_blocks_v2')
    assert.deepEqual({ ...c[0].args, p_service_id: undefined }, { p_member_id: 'm1', p_date: D, p_team_ids: null, p_reason: 'Viaje familiar', p_start_date: D, p_end_date: D, p_service_id: undefined, p_serving_team_ids: null })
    nuevo(); await ruta.POST(req({ date: D, reason: 'Viaje', teamIds: ['a', 'b', 'a'] })); assert.deepEqual(rpcs()[0].args.p_team_ids, ['a', 'b']) })
  await prueba('RUTA POST: «Sirve en…» no pide motivo (p_serving_team_ids con los equipos, sin motivo ni lista de bloqueo); una lista vacía es un bloqueo normal y sí lo pide', async () => {
    nuevo(); const r = await ruta.POST(req({ date: D, servingTeamIds: ['a', 'b', 'a'], reason: 'ignorado' })); assert.equal(r.status, 200)
    const a = rpcs()[0].args; assert.equal(rpcs()[0].nombre, 'set_date_blocks_v2'); assert.deepEqual(a.p_serving_team_ids, ['a', 'b']); assert.equal(a.p_reason, null); assert.equal(a.p_team_ids, null)
    nuevo(); const v = await ruta.POST(req({ date: D, servingTeamIds: [] })); assert.equal(v.status, 400); assert.equal(rpcs().length, 0)
    nuevo(); const m = await ruta.POST(req({ date: D, servingTeamIds: 'a' })); assert.equal(m.status, 400); assert.equal(rpcs().length, 0) })
  await prueba('RUTA POST: `teamIds: []` sigue siendo «borrar» y no pide motivo', async () => {
    nuevo(); const r = await ruta.POST(req({ date: D, teamIds: [] })); assert.equal(r.status, 200); assert.deepEqual(rpcs()[0].args.p_team_ids, []); assert.equal(rpcs()[0].args.p_reason, null) })
  await prueba('RUTA POST: si la base igual dice «el motivo es obligatorio» es 400, nunca 500; «no pertenece» 400; cualquier otra falla 500', async () => {
    nuevo({}, { message: 'el motivo es obligatorio', code: 'P0001' }); let r = await ruta.POST(req({ date: D, reason: 'Viaje' })); assert.equal(r.status, 400); assert.equal(r.cuerpo.error, 'Escribe el motivo')
    nuevo({}, { message: 'el motivo es demasiado largo', code: 'P0001' }); r = await ruta.POST(req({ date: D, reason: 'Viaje' })); assert.equal(r.status, 400)
    nuevo({}, { message: 'un equipo no pertenece a la persona', code: 'P0001' }); r = await ruta.POST(req({ date: D, reason: 'Viaje' })); assert.equal(r.status, 400)
    nuevo({}, { message: 'boom', code: 'XX000' }); r = await ruta.POST(req({ date: D, reason: 'Viaje' })); assert.equal(r.status, 500) })
  await prueba('RUTA DELETE por equipo: quita un equipo con el motivo guardado; si era el último, borra sin pedir motivo; con una fila antigua sin motivo pide «Escribe el motivo» (400) o usa el que mande el cliente', async () => {
    nuevo({ ...EQUIPOS, date_blocks: [{ team_id: null, reason: 'Viaje', start_date: D, end_date: D, service_id: null }] }); let r = await ruta.DELETE(req({ date: D, teamId: 'a' })); assert.equal(r.status, 200)
    assert.deepEqual({ ...rpcs()[0].args }, { p_member_id: 'm1', p_date: D, p_team_ids: ['b'], p_reason: 'Viaje', p_start_date: D, p_end_date: D, p_service_id: null, p_serving_team_ids: null })
    nuevo({ ...EQUIPOS, date_blocks: [{ team_id: 'a', reason: 'Viaje', start_date: D, end_date: D, service_id: null }] }); r = await ruta.DELETE(req({ date: D, teamId: 'a' })); assert.equal(r.status, 200); assert.deepEqual(rpcs()[0].args.p_team_ids, []); assert.equal(rpcs()[0].args.p_reason, null)
    nuevo({ ...EQUIPOS, date_blocks: [{ team_id: null, reason: null, start_date: D, end_date: D, service_id: null }] }); r = await ruta.DELETE(req({ date: D, teamId: 'a' })); assert.equal(r.status, 400); assert.equal(r.cuerpo.error, 'Escribe el motivo'); assert.equal(rpcs().length, 0)
    nuevo({ ...EQUIPOS, date_blocks: [{ team_id: null, reason: null, start_date: D, end_date: D, service_id: null }] }); r = await ruta.DELETE(req({ date: D, teamId: 'a', reason: 'Viaje' })); assert.equal(r.status, 200); assert.equal(rpcs()[0].args.p_reason, 'Viaje') })
  await prueba('RUTA DELETE de una fila «sirve en» por equipo: borra la fecha entera, sin llamar a ninguna función de escritura', async () => {
    nuevo({ ...EQUIPOS, date_blocks: [{ team_id: 'b', reason: null, serving_team_ids: ['a'], start_date: D, end_date: D, service_id: null }] }); const r = await ruta.DELETE(req({ date: D, teamId: 'b' })); assert.equal(r.status, 200); assert.equal(rpcs().length, 0) })
  await prueba('NINGUNA ruta ni pantalla llama a la set_date_blocks VIEJA: solo aparece set_date_blocks_v2 (condición para correr la 058)', async () => {
    const quien = []
    const rec = d => { for (const e of fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!['node_modules', '.next', '.git'].includes(e.name)) rec(f) } else if (/\.(tsx?|jsx?|mjs)$/.test(e.name)) { const t = leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'); if (/set_date_blocks(?!_v2)/.test(t)) quien.push(f) } } }
    for (const d of ['app', 'lib', 'components']) rec(d)
    assert.deepEqual(quien, [], 'sin llamadas a la función vieja: ' + quien.join(', ')); assert.match(leer('app/api/portal/bloqueos/route.ts'), /rpc\('set_date_blocks_v2'/) })
  await prueba('los líderes leen por team_blocks_in_range_v2 (Home, administración y disponibilidad) y la caché del teléfono la trata como lectura', async () => {
    for (const f of ['app/home/page.tsx', 'app/admin/page.tsx', 'components/AvailabilityPanel.tsx']) { const t = leer(f); assert.match(t, /rpc\('team_blocks_in_range_v2'/, f); assert.doesNotMatch(t, /rpc\('team_blocks_in_range'/, f) }
    assert.match(leer('lib/cache/datosMovil.ts'), /team_blocks_in_range\(_v2\)\?\$/) })
  await prueba('lo que lee el líder: una fila «sirve en» se lee «Sirve en X» (o «Sirve en otro equipo»), no «Bloqueó…» ni «Sin motivo»', async () => {
    const B = require(resolver(path.join(RAIZ, 'lib/teamBlocks'))), T = require(resolver(path.join(RAIZ, 'lib/home/tira')))
    const filas = [{ member_id: 'p1', team_id: 't2', blocked_date: D, reason: null, serving_team_ids: ['t1'], serving_names: ['Producción'], serving_other: false }, { member_id: 'p2', team_id: 't2', blocked_date: D, reason: 'Viaje' }, { member_id: 'p3', team_id: 't2', blocked_date: D, reason: null, serving_team_ids: ['x'], serving_names: [], serving_other: true }]
    const q = T.quienBloqueo({ filas, fecha: D, viewer: { kind: 'leader', teamIds: new Set(['t2']) }, personas: [{ id: 'p1', nombre: 'Ana' }, { id: 'p2', nombre: 'Beto' }, { id: 'p3', nombre: 'Carla' }], equipos: [{ id: 't1', name: 'Producción' }, { id: 't2', name: 'Montaje' }] })
    assert.deepEqual(q.map(x => x.frase), ['Sirve en Producción', 'Bloqueó Montaje', 'Sirve en otro equipo']); assert.equal(B.dayBlocks(filas, D, { kind: 'admin' }).people.find(p => p.memberId === 'p2').sirve, null) })
  terminar()
})
