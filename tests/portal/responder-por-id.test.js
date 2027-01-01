// Etapa A de seguridad: el navegador responde por el ID de la convocatoria y ya no recibe su token. La identidad es la REAL (requirePortalIdentity: sesión de Google, enlace de acceso o cabecera x-portal-token) y la
// convocatoria tiene que ser de la persona identificada: con un id ajeno, de otra organización o sin sesión no se escribe nada. Correr: `node tests/portal/responder-por-id.test.js`
const { assert, db, estado, ID, S, from, stubs, mundo, me, mp, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const real = n => require(resolver(path.join(RAIZ, n)))
let correo = null, cookie = null; const rpcs = []
// La base: lee del mundo de prueba y `responder_convocatoria` escribe como la de verdad (vuelve a comprobar que la convocatoria sea de la persona).
let choca = false      // true: la base dice que ya hay otra confirmada ese día
const rpc = async (f, a) => { rpcs.push({ f, a }); if (choca && f === 'responder_convocatoria') return { data: { resultado: 'conflicto', equipo: 'Otro', invitacion_en_conflicto: MIA2 }, error: null }; if (f === 'aceptar_aqui_en_su_lugar') { db.invitations.find(x => x.id === a.p_invitacion_id).status = 'confirmado'; return { data: { resultado: 'ok', desplazadas: [MIA2] }, error: null } }
  const i = db.invitations.find(x => x.id === a.p_invitacion_id && x.member_id === a.p_member_id)
  if (!i) return { data: { resultado: 'no_existe' }, error: null }; i.status = a.p_respuesta === 'si' ? 'confirmado' : 'declinado'; return { data: { resultado: 'ok', desplazadas: [] }, error: null } }
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => ({ from, rpc }) }
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => ({ data: { user: correo ? { email: correo } : null } }) } }) }
stubs['next/headers'] = { cookies: () => ({ get: n => (cookie && n === 'ancora-portal' ? { value: cookie } : undefined) }) }
stubs['@/lib/auth/secrets'] = { newSecret: () => 's', hashSecret: v => 'h:' + v }
delete stubs['@/lib/auth/requirePortalIdentity']; delete stubs['@/lib/portal/rsvp']
const ruta = real('app/api/confirm-rsvp/route'), confirmar = require(path.join(RAIZ, 'app/api/confirm/[token]/route.ts'))
const U = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`
const MIA = U(901), DE_OTRO = U(902), DE_OTRA_ORG = U(903), SIN_ENVIAR = U(904), MIA2 = U(905)
const preparar = () => { mundo(); correo = null; cookie = null; rpcs.length = 0
  const base = { comentario: null, needs_reassignment_confirm: false, declined_reason: null, superseded_by: null, status: 'pendiente', sent_at: '2026-10-01', team_id: ID.TA }
  db.invitations = [{ ...base, id: MIA, token: 'tok-mia', member_id: ID.ME, service_id: S(1), email_error: 'SECRETO_CORREO' }, { ...base, id: MIA2, token: 'tok-mia-2', member_id: ID.ME, service_id: S(6), team_id: null }, { ...base, id: DE_OTRO, token: 'tok-otro', member_id: ID.O1, service_id: S(1) },
    { ...base, id: DE_OTRA_ORG, token: 'tok-org2', member_id: ID.AJ.member, service_id: ID.AJ.service, team_id: ID.AJ.team }, { ...base, id: SIN_ENVIAR, token: 'tok-sin', member_id: ID.ME, service_id: S(2), sent_at: null }]
  db.member_portal_sessions = []; db.member_access_links = [] }
const pedir = (cuerpo, cabeceras = {}) => ruta.POST({ json: async () => cuerpo, headers: new Headers(cabeceras) })
const nadaCambio = que => { assert.ok(db.invitations.every(i => i.status === 'pendiente'), que); assert.equal(rpcs.length, 0, que + ': ni se llamó a la función de la base') }
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')

correr(async () => {
  await prueba('sesión de Google: responde la suya por id; la base recibe a la persona de la SESIÓN, aunque la petición diga otra', async () => {
    preparar(); correo = 'ana@ejemplo.test'; const r = await pedir({ invitacion: MIA, respuesta: 'si', member_id: ID.O1, memberId: ID.O1 }); assert.equal(r.status, 200)
    assert.deepEqual(rpcs[0].a, { p_member_id: ID.ME, p_invitacion_id: MIA, p_respuesta: 'si', p_comentario: null }); assert.equal(db.invitations[0].status, 'confirmado'); assert.ok(db.invitations.slice(1).every(i => i.status === 'pendiente')) })
  await prueba('portal por el enlace del correo: la cabecera identifica a la persona y puede responder cualquiera de LAS SUYAS', async () => {
    preparar(); assert.equal((await pedir({ invitacion: MIA2, respuesta: 'no' }, { 'x-portal-token': 'tok-mia' })).status, 200); assert.equal(db.invitations[1].status, 'declinado') })
  for (const [que, id] of [['de otra persona', DE_OTRO], ['de otra organización', DE_OTRA_ORG], ['que no existe', U(999)]])
    await prueba(`id ${que}: 404 y no se escribe nada (con sesión y con enlace), y las tres respuestas son iguales`, async () => {
      for (const como of ['sesion', 'enlace']) { preparar(); if (como === 'sesion') correo = 'ana@ejemplo.test'
        const r = await pedir({ invitacion: id, respuesta: 'si' }, como === 'enlace' ? { 'x-portal-token': 'tok-mia' } : {}); assert.equal(r.status, 404); assert.deepEqual(r.body, { error: real('lib/textos/mensajes').MSG.invitacionNoEncontrada }); nadaCambio(que) } })
  await prueba('sin sesión, con un correo que no es de nadie, con una cabecera inventada (aunque haya sesión) o con un enlace revocado: 401 y no se escribe nada', async () => {
    preparar(); assert.equal((await pedir({ invitacion: MIA, respuesta: 'si' })).status, 401); nadaCambio('sin sesión')
    correo = 'nadie@ejemplo.test'; assert.equal((await pedir({ invitacion: MIA, respuesta: 'si' })).status, 401); nadaCambio('correo ajeno')
    correo = 'ana@ejemplo.test'; assert.equal((await pedir({ invitacion: MIA, respuesta: 'si' }, { 'x-portal-token': 'inventado' })).status, 401); nadaCambio('cabecera inventada')
    correo = null; cookie = 'c1'; const futuro = '2099-01-01T00:00:00Z'; stubs_rel({ revoked_at: '2026-01-01', expires_at: futuro }); assert.equal((await pedir({ invitacion: MIA, respuesta: 'si' })).status, 401); nadaCambio('enlace revocado') })
  await prueba('id que no es un id, respuesta rara o convocatoria sin enviar: 400 / 403 y no se escribe nada', async () => {
    preparar(); correo = 'ana@ejemplo.test'
    for (const invitacion of ['x', null, 7, {}, [MIA], "' or 1=1"]) assert.equal((await pedir({ invitacion, respuesta: 'si', token: 'tok-mia' })).status, 400, 'con `invitacion` presente nunca se cae al token')
    assert.equal((await pedir({ invitacion: MIA, respuesta: 'quizás' })).status, 400); assert.equal((await pedir({ invitacion: SIN_ENVIAR, respuesta: 'si' })).status, 403); assert.equal((await pedir(null)).status, 400); nadaCambio('no válido') })
  await prueba('si la base no responde al buscar la convocatoria, es un error (500), no «no encontrada»', async () => {
    const { applyRsvpPorId, rsvpFailure } = real('lib/portal/rsvp'); const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: { message: 'x' } }) }
    const r = await applyRsvpPorId({ from: () => q }, ID.ME, MIA, 'si', null); assert.equal(r.status, 'error'); assert.equal(rsvpFailure(r).status, 500) })

  await prueba('lo ya enviado sigue: el enlace del correo (/api/confirm/<token>) y una pestaña vieja ({ token, respuesta }) responden sin sesión; un token inventado, no', async () => {
    preparar(); assert.equal((await confirmar.POST({ json: async () => ({ respuesta: 'si' }) }, { params: { token: 'tok-mia' } })).status, 200); assert.equal(db.invitations[0].status, 'confirmado')
    preparar(); assert.equal((await pedir({ token: 'tok-mia', respuesta: 'no' })).status, 200); assert.equal(db.invitations[0].status, 'declinado')
    preparar(); assert.equal((await pedir({ token: 'inventado', respuesta: 'si' })).status, 404); nadaCambio('token inventado') })

  const datos = async (v, por) => por === 'me' ? me.GET({ headers: new Headers(), nextUrl: { searchParams: new URLSearchParams(v ? 'v=2' : '') } }) : mp.GET({ nextUrl: { searchParams: new URLSearchParams('token=tok-mia' + (v ? '&v=2' : '')) } })
  await prueba('el portal actual (v=2) no recibe NINGÚN token ni datos del correo, y cada convocatoria (ensayos incluidos) trae su id', async () => {
    for (const por of ['me', 'enlace']) { preparar(); correo = 'ana@ejemplo.test'; db.banda_assignments.push({ id: 'bz', service_id: S(1), member_id: ID.ME, team_position_id: ID.P1, slot_index: 1 })
      const r = await datos(true, por), t = JSON.stringify(r.body); assert.equal(r.status, 200, por); assert.ok(!/tok-|"token"|SECRETO_CORREO|currentInvitation/.test(t), por)
      const inv = [...r.body.services, ...(r.body.ensayos || [])].map(x => x.invitation).filter(Boolean); assert.deepEqual(inv.map(i => i.id).sort(), [MIA, MIA2].sort(), por) } })
  await prueba('una pestaña abierta antes del cambio (sin v=2) recibe el token de SUS convocatorias y de nadie más: sus botones siguen sirviendo', async () => {
    for (const por of ['me', 'enlace']) { preparar(); correo = 'ana@ejemplo.test'; const r = await datos(false, por)
      const inv = [...r.body.services, ...(r.body.ensayos || [])].map(x => x.invitation).filter(Boolean); assert.deepEqual(inv.map(i => i.token).sort(), ['tok-mia', 'tok-mia-2'], por); assert.ok(!/tok-otro|tok-org2|tok-sin/.test(JSON.stringify(r.body)), por) } })
  await prueba('en el navegador: el portal pide v=2 y responde por id; ninguna pantalla lee todas las columnas de invitations ni la columna token', async () => {
    const app = leer('app/portal/_components/PortalApp.tsx'), u = leer('app/portal/_components/convocatorias/useConvocatorias.ts'); assert.equal((app.match(/\$\{MARCA_VERSION\}/g) || []).length, 2)
    assert.ok(!/invitation\?\.token|\{ token, respuesta/.test(u)); assert.equal((u.match(/portalFetch\(ultimo\.current\.token, '\/api\/confirm-rsvp'/g) || []).length, 2); assert.ok(!/[^l]fetch\('\/api\/confirm-rsvp/.test(u.replace(/portalFetch/g, 'portal')))
    const archivos = d => fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? archivos(d + '/' + e.name) : /\.tsx?$/.test(e.name) ? [d + '/' + e.name] : [])
    for (const f of ['app', 'components', 'lib'].flatMap(archivos)) { const s = leer(f); if (!/@\/lib\/supabase'|supabaseBajoDemanda|^'use client'/m.test(s)) continue
      for (const m of s.matchAll(/from\('invitations'\)\s*\.select\(([^)]*)/g)) assert.ok(!/['"`]\*|token/.test(m[1]), `${f}: ${m[1]}`) }
    assert.ok(!/token|\*/.test(real('lib/admin/columnasInvitacion').COLUMNAS_INVITACION_ADMIN)) })
  await prueba('pasó de un equipo a otro: si la confirmada del equipo anterior ya no tiene posición, «Confirmo» basta con un toque; si todavía tiene una, pregunta como siempre', async () => {
    const armar = conPosicion => { preparar(); correo = 'ana@ejemplo.test'; choca = true; Object.assign(db.invitations[1], { service_id: S(1), team_id: ID.TT, status: 'confirmado' }); const delTT = db.team_positions.find(p => p.team_id === ID.TT).id
      db.banda_assignments = db.banda_assignments.filter(b => !(b.service_id === S(1) && b.member_id === ID.ME && db.team_positions.find(p => p.id === b.team_position_id)?.team_id === ID.TT)); if (conPosicion) db.banda_assignments.push({ id: 'bt', service_id: S(1), member_id: ID.ME, team_position_id: delTT, slot_index: 1 }) }
    try { armar(false); assert.equal((await pedir({ invitacion: MIA, respuesta: 'si' })).status, 200); assert.deepEqual(rpcs.map(r => r.f), ['responder_convocatoria', 'aceptar_aqui_en_su_lugar']); assert.deepEqual(rpcs[1].a, { p_member_id: ID.ME, p_invitacion_id: MIA })
      armar(true); assert.equal((await pedir({ invitacion: MIA, respuesta: 'si' })).status, 409); assert.deepEqual(rpcs.map(r => r.f), ['responder_convocatoria']); assert.equal(db.invitations[0].status, 'pendiente')
      armar(false); estado.fallan.add('banda_assignments'); assert.equal((await pedir({ invitacion: MIA, respuesta: 'si' })).status, 409, 'ante la duda, pregunta') } finally { choca = false; estado.fallan.clear() } })
  terminar()
})
// La sesión del enlace de acceso (cookie) con su enlace embebido: el emulador del banco no conoce esa relación, así que se simula aquí la fila ya unida.
function stubs_rel(link) { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { member_id: ID.ME, expires_at: '2099-01-01T00:00:00Z', link }, error: null }) }
  stubs['@/lib/supabase/admin'].createAdminSupabase = () => ({ from: t => t === 'member_portal_sessions' ? q : from(t), rpc }) }
