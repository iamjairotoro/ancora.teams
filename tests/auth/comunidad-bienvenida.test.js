// «Queremos conocerte»: la ruta. Una sola vez, solo sobre la propia ficha, nunca por el enlace de una invitación, y sin el SQL no existe. Datos inventados.
// Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, stubs, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')

let w
const FICHA = { id: 'yo', nombre: 'Josefa', apellido: 'Soto', apodo: null, telefono: '', fecha_nacimiento: '1990-03-04', avatar_url: null, bienvenida_at: null, email: 'SECRETO@e.test' }
const nuevo = () => ({ sql: true, ficha: { ...FICHA }, errorLeer: null, errorGuardar: null, identidad: { ok: true, identity: { memberId: 'yo', via: 'google' } }, opciones: [], escrituras: [] })
const admin = { from: () => { let modo = 'leer', cols = '', filtro = null, valor = null; const q = {
  select: c => { cols = c; return q }, update: v => { modo = 'guardar'; valor = v; return q }, eq: (c, v) => { if (c === 'id') filtro = v; return q }, limit: () => q, maybeSingle: () => q,
  then: (ok, mal) => Promise.resolve().then(() => {
    if (!w.sql && /apodo/.test(cols)) return { data: null, error: { code: '42703' } }
    if (modo === 'guardar') { w.escrituras.push({ id: filtro, valor }); return { data: null, error: w.errorGuardar } }
    if (cols === 'apodo, bienvenida_at') return { data: [], error: null }
    const data = {}; for (const c of cols.split(',').map(x => x.trim())) data[c] = w.ficha[c]
    return w.errorLeer ? { data: null, error: w.errorLeer } : { data, error: null } }).then(ok, mal) }; return q } }
stubs['next/server'] = { NextResponse: { json: (b, i) => ({ status: (i && i.status) || 200, body: b }) } }
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => admin }
stubs['@/lib/auth/requirePortalIdentity'] = { portalJson: (b, s = 200) => ({ status: s, body: b }), requirePortalIdentity: async (_r, o) => { w.opciones.push(o); return w.identidad } }
const D = require(path.join(RAIZ, 'lib/comunidad/disponible.ts'))
const ruta = require(path.join(RAIZ, 'app/api/portal/bienvenida/route.ts'))
const V = require(path.join(RAIZ, 'lib/comunidad/bienvenida.ts'))
const leer = async () => (await ruta.GET({})).body
const guardar = b => ruta.POST({ json: async () => b })
const BIEN = { nombre: ' Josefa ', apellido: 'Soto', fecha_nacimiento: '1990-03-04', apodo: ' Pepa ', telefono: ' 123 ', email: 'otro@e.test', id: 'otra', bienvenida_at: 'x' }
const reiniciar = () => { w = nuevo(); D.olvidarDisponibilidad() }

correr(async () => {
  await prueba('obligatorios: nombre, apellido y fecha (no futura ni imposible); apodo y teléfono opcionales', async () => {
    for (const [campo, mal] of [['nombre', '  '], ['apellido', ''], ['fecha_nacimiento', ''], ['fecha_nacimiento', '2031-01-01'], ['fecha_nacimiento', '1990-02-31'], ['fecha_nacimiento', '1800-01-01']]) {
      const r = V.validarBienvenida({ ...BIEN, [campo]: mal }, '2026-12-26'); assert.equal(r.ok, false, campo + mal); assert.equal(r.campo, campo) }
    const r = V.validarBienvenida({ nombre: 'A', apellido: 'B', fecha_nacimiento: '2000-01-01' }, '2026-12-26'); assert.equal(r.ok, true); assert.equal(r.datos.apodo, null) })
  await prueba('pendiente con los datos ya llenos, sin correo ni nada más; ya vista, no', async () => {
    reiniciar(); const a = await leer(); assert.equal(a.pendiente, true); assert.deepEqual(Object.keys(a.datos).sort(), ['apellido', 'apodo', 'avatar_url', 'fecha_nacimiento', 'nombre', 'telefono'])
    assert.ok(!JSON.stringify(a).includes('SECRETO')); w.ficha.bienvenida_at = '2026-12-26'; assert.deepEqual(await leer(), { pendiente: false }) })
  await prueba('guardar: solo su ficha y solo esos campos, con la marca puesta por el servidor', async () => {
    reiniciar(); const r = await guardar(BIEN); assert.equal(r.status, 200); const [e] = w.escrituras; assert.equal(e.id, 'yo')
    assert.deepEqual(Object.keys(e.valor).sort(), ['apellido', 'apodo', 'bienvenida_at', 'fecha_nacimiento', 'nombre', 'telefono']); assert.equal(e.valor.apodo, 'Pepa'); assert.notEqual(e.valor.bienvenida_at, 'x') })
  await prueba('sin el SQL: no está pendiente y guardar no escribe; un fallo al leer tampoco bloquea', async () => {
    reiniciar(); w.sql = false; assert.deepEqual(await leer(), { pendiente: false }); assert.equal((await guardar(BIEN)).status, 503); assert.equal(w.escrituras.length, 0)
    reiniciar(); w.errorLeer = { code: 'XX' }; assert.deepEqual(await leer(), { pendiente: false }) })
  await prueba('sin identidad no hay nada; no se acepta el enlace de una invitación (ni se monta en esa pantalla)', async () => {
    reiniciar(); w.identidad = { ok: false, response: { status: 401, body: {} } }; assert.equal((await ruta.GET({})).status, 401); assert.equal((await guardar(BIEN)).status, 401); assert.equal(w.escrituras.length, 0)
    assert.ok(w.opciones.every(o => o === undefined)); const c = fs.readFileSync(path.join(RAIZ, 'components/comunidad/Bienvenida.tsx'), 'utf8')
    const re = new RegExp(c.match(/const esEnlaceDeInvitacion = \(ruta: string\) => \/(.*)\/\.test/)[1])
    for (const [p, si] of [['/portal/abc123', true], ['/portal/abc123/disponibilidad', true], ['/portal', false], ['/portal/servicio/9', false], ['/home', false], ['/admin', false]]) assert.equal(re.test(p), si, p) })
  terminar()
})
