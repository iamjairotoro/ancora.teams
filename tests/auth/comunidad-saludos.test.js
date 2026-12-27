// Cumpleaños y saludos: nunca el año, nunca por el enlace de una invitación, solo a quien cumple hoy, uno por año, y sin el SQL 072 no existe. Datos inventados.
// Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, stubs, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const YO = id(1), CUMPLE = id(2), PRONTO = id(3), ADMIN = id(4), OTRA = id(9)
const HOY = new Date(), dia = n => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(+HOY + n * 864e5)).slice(4)
let w
const nuevo = () => ({ sql: true, via: 'google', yo: YO, opciones: [], n: 0, saludos: [], teams: [{ id: 't2', name: 'Montaje', color: 'turquesa', sort_order: 2, organization_id: 'o' }, { id: 't1', name: 'Alabanza', color: 'rosa', sort_order: 1, organization_id: 'o' }, { id: 't0', name: 'Vieja', color: null, sort_order: 0, archived_at: '2026-01-01', organization_id: 'o' }],
  team_members: [{ member_id: CUMPLE, team_id: 't2' }, { member_id: CUMPLE, team_id: 't1' }, { member_id: CUMPLE, team_id: 't0' }], roles: [{ person_id: ADMIN, organization_id: 'o', role: 'admin' }],
  members: [{ id: YO, nombre: 'Ana', apellido: 'Uno', fecha_nacimiento: '1980' + dia(40), organization_id: 'o' }, { id: CUMPLE, nombre: 'Josefa', apellido: 'Soto', apodo: 'Pepa', fecha_nacimiento: '1991' + dia(0), organization_id: 'o' },
    { id: PRONTO, nombre: 'Luis', apellido: 'Rey', fecha_nacimiento: '1992' + dia(3), organization_id: 'o' }, { id: ADMIN, nombre: 'Ada', apellido: 'Min', organization_id: 'o' }, { id: OTRA, nombre: 'Otra', apellido: 'Iglesia', fecha_nacimiento: '1990' + dia(0), organization_id: 'o2' }] })
const admin = { from: t => { const f = []; let uno = false, accion = 'leer', valor, cols = ''
  const q = { select: c => { cols = c || ''; return q }, eq: (c, v) => { f.push(r => r[c] === v); return q }, in: (c, v) => { f.push(r => v.includes(r[c])); return q }, not: () => q, order: () => q, limit: () => q, maybeSingle: () => { uno = true; return q },
    upsert: v => { accion = 'subir'; valor = v; return q }, delete: () => { accion = 'borrar'; return q },
    then: (ok, mal) => Promise.resolve().then(() => {
      if (t === 'cumple_saludos' && !w.sql) return { data: null, error: { code: 'PGRST205' } }
      const tabla = { members: w.members, organization_members: w.roles, cumple_saludos: w.saludos, teams: w.teams, team_members: w.team_members }[t]
      if (accion === 'subir') { const k = r => r.cumpleanero_id === valor.cumpleanero_id && r.anio === valor.anio && r.autor_id === valor.autor_id; const h = w.saludos.find(k); if (h) Object.assign(h, valor); else w.saludos.push({ id: id(100 + ++w.n), ...valor }); return { data: null, error: null } }
      const filas = tabla.filter(r => f.every(x => x(r)))
      if (accion === 'borrar') { for (const r of filas) w.saludos.splice(w.saludos.indexOf(r), 1); return { data: filas.map(r => ({ id: r.id })), error: null } }
      return { data: uno ? filas[0] || null : filas, error: null } }).then(ok, mal) }; return q } }
stubs['next/server'] = { NextResponse: { json: (b, i) => ({ status: (i && i.status) || 200, body: b }) } }
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => admin }
stubs['@/lib/auth/requirePortalIdentity'] = { portalJson: (b, s = 200) => ({ status: s, body: b }), requirePortalIdentity: async (_r, o) => { w.opciones.push(o); return w.yo ? { ok: true, identity: { memberId: w.yo, via: w.via } } : { ok: false, response: { status: 401, body: {} } } } }
const D = require(path.join(RAIZ, 'lib/comunidad/disponible.ts'))
const ruta = require(path.join(RAIZ, 'app/api/portal/comunidad/route.ts'))
const req = b => ({ json: async () => b })
const ver = async () => (await ruta.GET(req())).body
const saludar = (para, texto) => ruta.POST(req({ para, texto }))
const borrar = i => ruta.DELETE(req({ id: i }))
const reiniciar = () => { w = nuevo(); D.olvidarSaludos(); D.olvidarDisponibilidad() }

correr(async () => {
  await prueba('toda la iglesia, con apodo, y de las fechas solo día y mes (nunca el año, el apellido de otra iglesia ni nada más)', async () => {
    reiniciar(); const d = await ver(); assert.deepEqual(d.hoy.map(c => c.nombre), ['Pepa']); assert.deepEqual(d.proximos.map(c => [c.nombre, c.enDias]), [['Luis Rey', 3]])
    assert.deepEqual([d.hoy[0].iniciales, d.hoy[0].equipo, d.hoy[0].color], ['JS', 'Alabanza', 'rosa'], 'su primer equipo vigente, en el orden de la iglesia')
    const t = JSON.stringify(d); assert.ok(!/199\d|198\d|fecha_nacimiento|Otra/.test(t), t) })
  await prueba('saludo: uno por persona y año (se reemplaza), solo a quien cumple hoy y de la propia iglesia, con texto de 1 a 280', async () => {
    reiniciar(); assert.equal((await saludar(CUMPLE, '  ¡Feliz cumpleaños! ')).status, 200); await saludar(CUMPLE, 'Bendiciones'); assert.equal(w.saludos.length, 1); assert.equal(w.saludos[0].texto, 'Bendiciones'); assert.equal(w.saludos[0].autor_id, YO)
    for (const [p, tx, st] of [[PRONTO, 'x', 409], [OTRA, 'x', 409], [CUMPLE, '   ', 400], [CUMPLE, 'a'.repeat(281), 400], ['no-uuid', 'x', 400]]) assert.equal((await saludar(p, tx)).status, st, p + tx.slice(0, 5)) })
  await prueba('todos ven los saludos; quien cumple los ve y agradece; el «gracias» va aparte', async () => {
    reiniciar(); await saludar(CUMPLE, 'Bendiciones'); w.yo = CUMPLE; let d = await ver(); assert.equal(d.hoy[0].soyYo, true); assert.deepEqual(d.hoy[0].saludos.map(s => [s.autor, s.texto, s.mio]), [['Ana', 'Bendiciones', false]])
    assert.equal((await saludar(CUMPLE, 'Gracias')).status, 200); w.yo = ADMIN; d = await ver(); assert.equal(d.hoy[0].gracias.texto, 'Gracias'); assert.equal(d.hoy[0].saludos.length, 1) })
  await prueba('borrar: lo propio; el admin cualquiera, pero solo con sesión de Google', async () => {
    reiniciar(); await saludar(CUMPLE, 'hola'); const s = w.saludos[0].id
    w.yo = CUMPLE; assert.equal((await borrar(s)).status, 404); w.yo = ADMIN; w.via = 'acceso'; assert.equal((await borrar(s)).status, 404); assert.equal((await ver()).hoy[0].saludos[0].puedeBorrar, false)
    w.via = 'google'; assert.equal((await ver()).hoy[0].saludos[0].puedeBorrar, true); assert.equal((await borrar(s)).status, 200); assert.equal(w.saludos.length, 0) })
  await prueba('sin el SQL 072: «no disponible», sin escribir; sin identidad 401; el enlace de invitación nunca se acepta ni lo pide el Inicio', async () => {
    reiniciar(); w.sql = false; assert.deepEqual(await ver(), { disponible: false }); assert.equal((await saludar(CUMPLE, 'x')).status, 503); assert.equal(w.saludos.length, 0)
    reiniciar(); w.yo = null; assert.equal((await ruta.GET(req())).status, 401); assert.equal((await saludar(CUMPLE, 'x')).status, 401); assert.equal((await borrar(id(100))).status, 401)
    assert.ok(w.opciones.every(o => o === undefined)); assert.match(fs.readFileSync(path.join(RAIZ, 'app/portal/_components/PortalApp.tsx'), 'utf8'), /useComunidad\(telefonoYa && token===null && tab==='home'/) })
  terminar()
})
