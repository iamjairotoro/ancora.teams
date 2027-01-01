// Qué ve cada quien del estado de las personas, con LOS MISMOS datos y un caso de cada estado en cada equipo: confirmó, pendiente, declinó con motivo, sin convocatoria, convocatoria sin enviar, confirmó y cambió de posición, y aceptó en otro equipo.
//  · el administrador: el grupo exacto de cada persona; el líder en un equipo que NO lidera: solo «confirmó» o «sin confirmar».
//  · el líder en SU equipo: los mismos grupos y las mismas palabras que el administrador; quien confirmó y cambió de posición vuelve a «Por responder».
//  · se revisa la RESPUESTA del servidor (/api/lider/servicio y /api/lider/inicio), no solo la pantalla: cambiar la causa de quien no confirmó no puede cambiar ni un byte de sus filas, y el motivo no sale en ninguna parte.
//  · «N de M confirmados» y la carga que manda el servidor son los que salían de las filas completas; los PENDIENTES (total y aviso de 24 horas) y los datos de contacto, solo de los equipos que lidera. Correr: `npm run test:auth`.
const { assert, db, estado, prueba, terminar, correr, stubs, resolver, RAIZ, fijarReloj, soltarReloj } = require('../portal/_banco')
const path = require('path')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
const ORG = '00000000-0000-0000-0000-000000000001', lc = s => String(s || '').toLowerCase()
let correo = null
const persona = c => db.members.find(m => lc(m.email) === lc(c)) || {}
const RPC = { is_org_admin: a => db.organization_members.some(o => o.person_id === persona(a.p_email).id && ['owner', 'admin'].includes(o.role)), is_any_team_leader: a => db.team_members.some(t => t.member_id === persona(a.p_email).id && t.is_leader), team_blocks_in_range_v2: () => [] }
const servicioDb = stubs['@/lib/supabase/admin'].createAdminSupabase
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => ({ data: { user: correo ? { id: 'u', email: correo } : null } }) }, rpc: async (fn, a) => ({ data: RPC[fn](a), error: null }), from: t => servicioDb().from(t) }) }
const real = n => require(resolver(path.join(RAIZ, n)))
const detalle = real('app/api/lider/servicio/route'), inicio = real('app/api/lider/inicio/route')
const { resumenServicios } = real('lib/admin/resumenServicios'), { resumenPorPersona } = real('lib/resumenConvocatorias'), D = real('components/lider-movil/datosVista')
const { grupoDePersona } = real('lib/admin/estadoEquipoServicio'), { segmentosDe } = real('lib/home/cifrasAdmin'), { TEXTO_SEGMENTO } = real('lib/textos/homeNuevo')

const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, S1 = U(1), S2 = U(2), SP = U(3), MOTIVO = 'CANARIO-MOTIVO', ENVIO = '2031-07-07T07:07:07'
// Un caso de cada estado; null = no hay convocatoria.
const CASOS = {
  Confirma: { status: 'confirmado', sent_at: ENVIO }, Pendiente: { status: 'pendiente', sent_at: ENVIO }, Declina: { status: 'declinado', sent_at: ENVIO, declined_reason: MOTIVO }, SinFila: null,
  SinEnviar: { status: 'pendiente', sent_at: null }, Cambio: { status: 'confirmado', sent_at: ENVIO, needs_reassignment_confirm: true }, OtroEquipo: { status: 'declinado', sent_at: ENVIO, declined_reason: 'conflict' },
}
const NOMBRES = Object.keys(CASOS), id = (eq, n) => `${eq}-${n}`
const mundo = () => {
  estado.escrituras.length = 0; estado.fallan.clear()
  const m = (i, nombre, email) => ({ id: i, nombre, apellido: '', email, organization_id: ORG })
  db.members = [m('ana', 'Ana', 'ana@e.test'), m('beto', 'Beto', 'beto@e.test'), m('dani', 'Dani', 'dani@e.test'), ...['a', 'b'].flatMap(e => NOMBRES.map(n => m(id(e, n), n, `${e}${n}@e.test`)))]
  db.organization_members = [{ person_id: 'dani', organization_id: ORG, role: 'admin' }]
  db.teams = [{ id: 'a', name: 'Alabanza', color: 'cobalto', sort_order: 1, organization_id: ORG, archived_at: null }, { id: 'b', name: 'Producción', color: 'rosa', sort_order: 2, organization_id: ORG, archived_at: null }]
  db.team_positions = [{ id: 'pa', name: 'Voz', team_id: 'a', sort_order: 1, organization_id: ORG, archived_at: null }, { id: 'pb', name: 'Luces', team_id: 'b', sort_order: 1, organization_id: ORG, archived_at: null }]
  const tm = (member_id, team_id, is_leader = false) => ({ id: `tm-${member_id}-${team_id}`, member_id, team_id, organization_id: ORG, is_leader })
  // Ana lidera Alabanza y es integrante (sin liderar) de Producción: Producción sigue siendo un equipo que no lidera.
  db.team_members = [tm('ana', 'a', true), tm('ana', 'b'), tm('beto', 'b', true), ...['a', 'b'].flatMap(e => NOMBRES.map(n => tm(id(e, n), e)))]
  db.team_member_positions = []; db.team_tools = []; db.date_blocks = []; db.service_blocks = []; db.song_sections = []
  db.services = [[SP, '2026-10-25'], [S1, '2026-11-01'], [S2, '2026-11-08']].map(([i, fecha]) => ({ id: i, fecha, titulo: 'Servicio', kind: 'service', tipo: 'servicio', hora_inicio: '10:00:00', hora_fin: '14:00:00', organization_id: ORG }))
  db.service_position_slots = [S1, S2, SP].flatMap(s => ['pa', 'pb'].map(p => ({ id: s + p, service_id: s, team_position_id: p, slots_needed: 8 })))
  db.banda_assignments = [S1, S2, SP].flatMap(s => ['a', 'b'].flatMap(e => NOMBRES.map((n, k) => ({ id: `${s}${e}${n}`, service_id: s, member_id: id(e, n), team_position_id: 'p' + e, slot_index: k + 1 }))))
  db.invitations = [S1, S2, SP].flatMap(s => ['a', 'b'].flatMap(e => NOMBRES.filter(n => CASOS[n]).map(n => ({ id: `inv-${s}-${e}-${n}`, service_id: s, member_id: id(e, n), team_id: e, declined_reason: null, superseded_by: null, needs_reassignment_confirm: false, token: 'CANARIO-TOKEN', ...CASOS[n] }))))
  // «a-OtroEquipo» aceptó en Producción (su convocatoria propia apunta a la otra) y «a-Pendiente» fue convocado y confirmó en Producción en el servicio pasado
  for (const s of [S1, SP]) { db.invitations.push({ id: `inv-${s}-b-extra`, service_id: s, member_id: 'a-OtroEquipo', team_id: 'b', status: 'confirmado', sent_at: ENVIO, declined_reason: null, superseded_by: null }); db.invitations.find(i => i.id === `inv-${s}-a-OtroEquipo`).superseded_by = `inv-${s}-b-extra` }
  db.invitations.push({ id: 'inv-pasado-b-declina', service_id: SP, member_id: 'a-Declina', team_id: 'b', status: 'declinado', sent_at: ENVIO, declined_reason: MOTIVO, superseded_by: null })
  db.invitations.push({ id: 'inv-pasado-b-pend', service_id: SP, member_id: 'a-Pendiente', team_id: 'b', status: 'confirmado', sent_at: ENVIO, declined_reason: null, superseded_by: null })
}
const verServicio = async c => { correo = c; const u = new URL(`http://x/?id=${S1}`); const r = await detalle.GET({ nextUrl: u, url: String(u) }); assert.equal(r.status, 200); return r.body }
const verInicio = async (c, ahora = '2026-10-29T12:00:00') => { correo = c; const u = new URL('http://x/'); for (const [k, v] of Object.entries({ ahora, desde: '2026-07-29', hasta: '2026-10-29', bloqueosDesde: '2026-01-01', bloqueosHasta: '2027-01-01' })) u.searchParams.set(k, v); const r = await inicio.GET({ nextUrl: u }); assert.equal(r.status, 200); return r.body }
const grupos = (b, teamId, sv = 'proximo') => resumenServicios({ services: b.services.filter(s => s.id === b[sv].servicioId), invitations: b[sv].invitaciones, assignments: b[sv].banda, positions: b.teamPositions, slots: b[sv].slots, teams: b.teams })[0].equipos.find(e => e.teamId === teamId)
const texto = e => segmentosDe(e).map(s => TEXTO_SEGMENTO[s.clave](s.n)).join(' · ')
const vista = (b, nombre) => Object.fromEntries(D.posicionesVista(b.equipos.find(e => e.nombre === nombre)).flatMap(p => p.personas.map(x => [x.nombre, x.estadoTexto])))
const NO_CONFIRMAN = NOMBRES.filter(n => n !== 'Confirma' && n !== 'Cambio')
// Otra causa para cada persona sin confirmar (la siguiente de la lista).
const rotarCausas = eq => { for (const s of [S1, S2]) { db.invitations = db.invitations.filter(i => !(i.service_id === s && i.team_id === eq && NO_CONFIRMAN.some(n => i.member_id === id(eq, n))))
  NO_CONFIRMAN.forEach((n, k) => { const c = CASOS[NO_CONFIRMAN[(k + 1) % NO_CONFIRMAN.length]]; if (c) db.invitations.push({ id: `rot-${s}-${n}`, service_id: s, member_id: id(eq, n), team_id: eq, declined_reason: null, superseded_by: null, ...c }) }) } }

correr(async () => {
  fijarReloj('2026-10-29T15:00:00Z')
  try {
    console.log('administrador')
    await prueba('cada caso cae en su grupo, en los dos equipos, y el texto lo dice', async () => { mundo()
      const b = await verInicio('dani@e.test'); for (const t of ['a', 'b']) { const e = grupos(b, t); assert.deepEqual(e.grupos, { confirmados: 2, porResponder: 1, sinNotificar: 2, noVienen: 2 }, t); assert.equal(texto(e), '2 confirmados · 1 por responder · 2 sin notificar · 2 no vienen · 1 sin cubrir') }
      assert.ok(!('personas' in b.proximo) && !('convocados' in b.ventana) && b.proximo.invitaciones.every(i => !('resultado' in i)), 'al administrador no se le recorta nada') })

    console.log('líder, SU equipo')
    await prueba('Inicio: los mismos grupos y el mismo texto que ve el administrador, en el próximo servicio y en el siguiente', async () => { mundo()
      const l = await verInicio('ana@e.test'), a = await verInicio('dani@e.test'); for (const sv of ['proximo', 'segundo']) { assert.deepEqual(grupos(l, 'a', sv), grupos(a, 'a', sv)); assert.equal(texto(grupos(l, 'a', sv)), '2 confirmados · 1 por responder · 2 sin notificar · 2 no vienen · 1 sin cubrir') } })
    await prueba('la lista del equipo: quien cambió de posición sigue «Confirmado» y cuenta como tal; cada palabra es la del administrador, y la cuenta de la lista es la de la barra', async () => { mundo()
      const b = await verServicio('ana@e.test'), v = vista(b, 'Alabanza'), P = { confirmados: 'Confirmado', porResponder: 'Por responder', sinNotificar: 'Sin notificar', noVienen: 'No viene' }
      assert.deepEqual(v, { Confirma: 'Confirmado', Pendiente: 'Por responder', Declina: 'No viene', SinFila: 'Sin notificar', SinEnviar: 'Sin notificar', Cambio: 'Confirmado', OtroEquipo: 'No viene' })
      for (const n of NOMBRES) assert.equal(v[n], P[grupoDePersona(CASOS[n] ?? undefined)], n); assert.equal(D.cuentasDe(b.equipos.find(e => e.tuEquipo)).confirmados, 2)
      const hoja = b.equipos.find(e => e.tuEquipo).posiciones.flatMap(p => p.slots).find(s => s.persona?.nombre === 'Cambio').persona; assert.deepEqual(hoja, { id: 'a-Cambio', nombre: 'Cambio', apellido: '', estado: 'confirmo', notificada: true }, 'la hoja de la posición lee el mismo estado; el dato crudo no viaja') })
    await prueba('cuando esa persona ya vio el cambio, sigue «Confirmado» en los dos lugares', async () => { mundo()
      for (const i of db.invitations) if (i.member_id === 'a-Cambio') i.needs_reassignment_confirm = false
      assert.equal(vista(await verServicio('ana@e.test'), 'Alabanza').Cambio, 'Confirmado'); assert.equal(grupos(await verInicio('ana@e.test'), 'a').grupos.confirmados, 2) })

    console.log('líder, equipo que NO lidera')
    await prueba('la pantalla: solo «Confirmado» o «Sin confirmar», con punto gris; en los dos sentidos', async () => { mundo()
      for (const [c, ajeno] of [['ana@e.test', 'Producción'], ['beto@e.test', 'Alabanza']]) { const b = await verServicio(c), v = vista(b, ajeno); assert.equal(v.Confirma, 'Confirmado'); for (const n of NO_CONFIRMAN) assert.equal(v[n], 'Sin confirmar', n)
        for (const p of D.posicionesVista(b.equipos.find(e => e.nombre === ajeno))) for (const x of p.personas) assert.equal(x.estado, ['Confirma', 'Cambio'].includes(x.nombre) ? 'confirmado' : 'sin-confirmar') } })
    await prueba('la barra y el texto de Inicio dicen «2 confirmados · 5 sin confirmar», en el próximo servicio y en el siguiente', async () => { mundo()
      const b = await verInicio('ana@e.test'); for (const sv of ['proximo', 'segundo']) { b[sv].slots = db.service_position_slots.filter(s => s.service_id === b[sv].servicioId); assert.equal(texto(grupos(b, 'b', sv)), '2 confirmados · 5 sin confirmar · 1 sin cubrir') } })
    await prueba('RESPUESTA de /api/lider/servicio: cambiar la causa de quien no confirmó no cambia ni un byte del equipo ajeno', async () => { mundo()
      const antes = JSON.stringify((await verServicio('ana@e.test')).equipos.find(e => !e.tuEquipo)); rotarCausas('b'); assert.equal(JSON.stringify((await verServicio('ana@e.test')).equipos.find(e => !e.tuEquipo)), antes); assert.ok(!/reassignment|declin|sent_at|notificada|pendiente|conflict/.test(antes)) })
    await prueba('RESPUESTA de /api/lider/inicio: las filas ajenas traen exactamente persona, equipo, servicio y resultado; cambiar la causa no cambia ni un byte; el motivo, la fecha de envío y el cambio de posición no salen', async () => { mundo()
      const ajenas = b => ['proximo', 'segundo'].flatMap(k => b[k].invitaciones.filter(i => i.team_id !== 'a')), b = await verInicio('ana@e.test'), f = ajenas(b)
      assert.equal(f.length, 15, 'una por persona asignada en cada servicio, más la convocatoria a la que apunta «aceptó en otro equipo»')
      for (const i of f) assert.deepEqual(Object.keys(i).sort(), i.id ? ['id', 'member_id', 'resultado', 'service_id', 'team_id'] : ['member_id', 'resultado', 'service_id', 'team_id'])
      assert.deepEqual(f.filter(i => i.id).map(i => i.id), [`inv-${S1}-b-extra`]); assert.deepEqual([...new Set(f.filter(i => i.resultado === 'confirmo').map(i => i.member_id))].sort(), ['a-OtroEquipo', 'b-Cambio', 'b-Confirma'])
      rotarCausas('b'); assert.equal(JSON.stringify(ajenas(await verInicio('ana@e.test'))), JSON.stringify(f))
      mundo(); for (const i of db.invitations) if (i.team_id === 'a') i.declined_reason = null; const t = JSON.stringify(await verInicio('ana@e.test')); assert.ok(!t.includes(MOTIVO) && !t.includes('conflict'), 'ningún motivo de otro equipo, tampoco en la ventana de tres meses')
      const v = (await verInicio('ana@e.test')).ventana.invitaciones.filter(i => i.team_id !== 'a'); assert.ok(v.length > 0); for (const i of v) { assert.deepEqual(Object.keys(i).sort(), ['member_id', 'service_id', 'status', 'team_id']); assert.equal(i.status, 'confirmado'); assert.ok(i.member_id.startsWith('a-')) } })
    await prueba('los ids de quienes faltan (el aviso de escritorio «a menos de 24 horas») solo viajan cuando ese aviso puede salir', async () => { mundo()
      assert.deepEqual((await verInicio('ana@e.test')).proximo.personas.pendientesIds, []); const cerca = await verInicio('ana@e.test', '2026-10-31T12:00:00'); assert.deepEqual(cerca.proximo.personas.pendientesIds, resumenPorPersona(db.invitations.filter(i => i.service_id === S1 && i.team_id === 'a')).pendientesIds); assert.ok(cerca.proximo.personas.pendientesIds.length > 0 && cerca.proximo.personas.pendientesIds.every(x => x.startsWith('a-')), 'nadie de Producción'); assert.deepEqual(cerca.segundo.personas.pendientesIds, []) })
    await prueba('quien es administrador Y líder ve todo; una persona repetida (dos fichas con el mismo correo) no sabe qué lidera: todo recortado', async () => { mundo()
      db.organization_members.push({ person_id: 'ana', organization_id: ORG, role: 'admin' }); assert.ok((await verInicio('ana@e.test')).proximo.invitaciones.every(i => i.status))
      mundo(); db.members.push({ id: 'ana2', nombre: 'Ana', email: 'ANA@e.test', organization_id: ORG }); assert.ok((await verInicio('ana@e.test')).proximo.invitaciones.every(i => i.resultado && !i.status)) })

    console.log('el escritorio del líder cuenta lo mismo que antes')
    await prueba('los totales por persona y la carga son los que salían de las filas completas', async () => { mundo()
      const l = await verInicio('ana@e.test'), a = await verInicio('dani@e.test')
      for (const k of ['proximo', 'segundo']) { const t = resumenPorPersona(a[k].invitaciones), n = l[k].personas; assert.deepEqual([n.convocadas, n.confirmadas], [t.convocadas, t.confirmadas], k); assert.equal(n.pendientes, resumenPorPersona(a[k].invitaciones.filter(i => i.team_id === 'a')).pendientes); assert.ok(n.pendientes < t.pendientes, 'solo los de su equipo') }
      const mias = new Set(l.teamMembers.filter(t => t.team_id === 'a').map(t => t.member_id)), claves = v => v.filter(i => i.status === 'confirmado' && mias.has(i.member_id)).map(i => `${i.service_id}_${i.member_id}`).sort()
      assert.deepEqual(claves(l.ventana.invitaciones), claves(a.ventana.invitaciones)); assert.deepEqual(l.ventana.convocados, [...new Set(a.ventana.invitaciones.filter(i => i.sent_at && mias.has(i.member_id)).map(i => i.member_id))])
      const propias = v => v.filter(i => i.team_id === 'a'); assert.deepEqual(propias(l.ventana.invitaciones), propias(a.ventana.invitaciones)) })

    console.log('datos de las personas: contacto solo de su gente')
    const CONTACTO = ['email', 'telefono', 'avatar_url', 'fecha_nacimiento', 'last_seen', 'instalado_pwa_at']
    const marcar = () => { mundo(); for (const m of db.members) Object.assign(m, { telefono: 'TEL-' + m.id, avatar_url: 'AV-' + m.id, fecha_nacimiento: '1990-01-01', last_seen: 'VISTO-' + m.id, instalado_pwa_at: 'APP-' + m.id, direccion: 'DIR-' + m.id, organization_id: ORG }) }
    const suGente = ids => new Set(db.team_members.filter(t => ids.includes(t.team_id)).map(t => t.member_id))
    await prueba('líder: datos completos de la gente de SU equipo; de los demás no sale ni una marca de contacto en TODA la respuesta, tampoco dentro de cada asignación', async () => { marcar()
      const b = await verInicio('ana@e.test', '2026-10-31T12:00:00'), t = JSON.stringify(b), mia = suGente(['a']); assert.deepEqual(new Set(b.members.map(m => m.id)), mia); for (const m of b.members) for (const c of CONTACTO) assert.ok(m[c], `${m.id}.${c}`)
      for (const m of db.members) if (!mia.has(m.id)) for (const x of ['TEL-', 'AV-', 'VISTO-', 'APP-', 'DIR-']) assert.ok(!t.includes(`"${x}${m.id}"`), x + m.id); assert.ok(!/bConfirma@e|beto@e|DIR-/.test(t))
      for (const k of ['proximo', 'segundo']) for (const x of b[k].banda) { if (x.team_position_id === 'pa') assert.deepEqual(Object.keys(x.member).sort(), ['apellido', 'id', 'nombre']); else assert.ok(!('member' in x)); assert.ok(x.member_id, 'el lugar sigue contando como cubierto') } })
    await prueba('cumpleaños: de su gente el líder recibe día y mes, nunca el año; la suya la recibe completa', async () => { marcar()
      for (const m of db.members) m.fecha_nacimiento = '1987-02-28'
      const l = await verInicio('ana@e.test'); for (const m of l.members) if (m.fecha_nacimiento !== undefined) assert.equal(m.fecha_nacimiento, m.id === 'ana' ? '1987-02-28' : '0000-02-28', m.id)
      assert.ok(l.members.some(m => m.id !== 'ana' && m.fecha_nacimiento), 'hay gente de su equipo para comprobarlo'); assert.equal(JSON.stringify(l).split('1987').length, 2, 'un solo año en toda la respuesta: el suyo') })
    await prueba('quien ocupa un lugar en su equipo sin ser integrante: su nombre sí (no queda en blanco), su contacto no; tampoco quien tiene una convocatoria de su equipo', async () => { marcar()
      db.banda_assignments.push({ id: 'reemplazo', service_id: S1, member_id: 'b-Confirma', team_position_id: 'pa', slot_index: 8 }); db.invitations.push({ id: 'inv-suelta', service_id: S1, member_id: 'beto', team_id: 'a', status: 'pendiente', sent_at: ENVIO, declined_reason: null, superseded_by: null })
      const b = await verInicio('ana@e.test'); for (const i of ['b-Confirma', 'beto']) assert.deepEqual(Object.keys(b.members.find(m => m.id === i)).sort(), ['apellido', 'id', 'nombre'], i); assert.equal(b.proximo.banda.find(x => x.id === 'reemplazo').member.nombre, 'Confirma') })
    await prueba('quien lidera DOS equipos recibe el contacto y los pendientes de los dos; un equipo archivado no cuenta, y quien solo lidera uno archivado no recibe a nadie', async () => { marcar()
      db.team_members.find(t => t.id === 'tm-ana-b').is_leader = true; let b = await verInicio('ana@e.test'); assert.deepEqual(new Set(b.members.map(m => m.id)), suGente(['a', 'b'])); assert.equal(b.proximo.personas.pendientes, resumenPorPersona(db.invitations.filter(i => i.service_id === S1)).pendientes)
      db.teams.find(t => t.id === 'b').archived_at = '2026-01-01'; b = await verInicio('ana@e.test'); assert.deepEqual(new Set(b.members.map(m => m.id)), suGente(['a']))
      marcar(); db.teams.find(t => t.id === 'a').archived_at = '2026-01-01'; b = await verInicio('ana@e.test'); assert.deepEqual(b.members.map(m => m.id), ['ana'], 'solo su propia ficha'); assert.equal(b.proximo.personas.pendientes, 0) })
    await prueba('el administrador recibe lo mismo que siempre: todas las personas con sus datos y cada asignación con la suya', async () => { marcar()
      const b = await verInicio('dani@e.test'); assert.equal(b.members.length, db.members.length); assert.ok(b.members.every(m => m.telefono) && b.proximo.banda.every(x => x.member && x.member.email)) })
  } finally { soltarReloj() }
  terminar()
})
