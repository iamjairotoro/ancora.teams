// Datos simulados para el inventario de TEXTO del área 1 (Servicio). Estados por localStorage: __vacio=1 (sin servicios), __error=1 (la carga de servicios falla), __lento=1 (la carga de servicios tarda 25 s).
const SESION = () => JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 99999, expires_at: Math.floor(Date.now() / 1000) + 99999, user: { id: 'u1', aud: 'authenticated', email: 'ana@ejemplo.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' } })
const MOCK = `(() => {
  /* RELOJ FIJO: lunes 19 de octubre de 2026, 12:00 en Chile */
  const RD = Date, T = new RD('2026-10-19T15:00:00Z').getTime(); window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(T) } static now() { return T } }
  const original = window.fetch.bind(window)
  const L = k => { try { return localStorage.getItem(k) } catch { return null } }
  const j = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/*' } })
  const ORG = '00000000-0000-0000-0000-000000000001'
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' })
  const dia = n => { const [y, m, d] = fmt.format(new Date()).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10) }
  const N = [['m1','Ana','Mora','ana@ejemplo.test'],['m2','Juan','Pérez','juan@ejemplo.test'],['m3','María','Castro','maria@ejemplo.test'],['m4','Pedro','Soto','pedro@ejemplo.test'],['m5','Luis','Muñoz','luis@ejemplo.test'],['m6','Sofía','Vera',''],['m7','Tomás','Paz','tomas@ejemplo.test'],['m8','Valentina','Rojas','vale@ejemplo.test']]
  const members = N.map(([id,nombre,apellido,email]) => ({ id, nombre, apellido, email, telefono: '', organization_id: ORG, avatar_url: null, instalado_pwa_at: null, last_seen: null, fecha_nacimiento: null }))
  const teams = L('__sinequipos') === '1' ? [] : [{ id:'t1', organization_id: ORG, name:'Alabanza', sort_order:1, archived_at:null, color:'cobalto', library_access:true }, { id:'t2', organization_id: ORG, name:'Producción', sort_order:2, archived_at:null, color:'naranja', library_access:false }]
  const positions = [['p1','t1','Voz principal','VX1'],['p2','t1','Coros','VX2'],['p3','t1','Guitarra acústica','AG1'],['p4','t1','Bajo','BA'],['p5','t2','Sonido','SON'],['p6','t2','Proyección','PRO']].map(([id,team_id,name,code],i) => ({ id, team_id, organization_id: ORG, name, code, sort_order:i, archived_at:null, default_slots:1, section_id:null }))
  const tm = [['x1','m1','t1',true],['x2','m2','t1',false],['x3','m3','t1',false],['x4','m4','t1',false],['x5','m5','t1',false],['x6','m6','t2',false],['x7','m7','t2',true],['x8','m5','t2',false]].map(([id,member_id,team_id,is_leader]) => ({ id, member_id, team_id, is_leader, organization_id: ORG }))
  const links = [['x1','p1'],['x2','p2'],['x3','p2'],['x4','p3'],['x5','p4'],['x6','p5'],['x7','p5'],['x8','p6']].map(([team_member_id,team_position_id]) => ({ team_member_id, team_position_id }))
  // ?__equipos=4|12 (localStorage __equipos): más equipos para las capturas de Personas › Equipos. 4 = los de producción (Logística vacío, Montaje con 8 integrantes); 12 = además nombres largos y cuentas variadas. Solo del arnés.
  const NE = Number(L('__equipos') || 0)
  if (NE >= 3 && teams.length) {
    const NOM = ['Alabanza','Producción','Logística','Montaje','Medios y comunicaciones','Niños','Jóvenes','Recepción y bienvenida','Intercesión','Cocina','Seguridad y estacionamiento','Cuidado pastoral y visitas hospitalarias de la congregación (nombre larguísimo de prueba)']
    const COL = ['cobalto','naranja','violeta','turquesa','cielo','fucsia','rosa']
    for (let i = 2; i < Math.min(NE, 12); i++) { const tid = 't' + (i + 1); teams.push({ id: tid, organization_id: ORG, name: NOM[i], sort_order: i + 1, archived_at: null, color: COL[i % 7], library_access: false })
      const np = i === 2 ? 0 : (i === 3 ? 3 : i % 4), ni = i === 2 ? 0 : (i === 3 ? 8 : (i % 5) + 1)
      for (let k = 0; k < np; k++) positions.push({ id: 'pp' + i + k, team_id: tid, organization_id: ORG, name: 'Posición ' + (k + 1), code: 'P' + k, sort_order: k, archived_at: null, default_slots: 1, section_id: null })
      for (let k = 0; k < ni; k++) tm.push({ id: 'xx' + i + k, member_id: 'm' + (k % 8 + 1), team_id: tid, is_leader: k < (i === 3 ? 2 : (ni > 1 ? 1 : 0)), organization_id: ORG }) }
  }
  // ?__detalle=1 (localStorage __detalle): detalle de equipo con muchos integrantes. Alabanza pasa a 20 integrantes con nombres y correos largos, una posicion Acoustic Guitar, una de nombre largo, 2 lideres y gente con 3 o mas posiciones. Solo del arnes.
  if (L('__detalle') === '1' && teams.length) {
    positions.push({ id: 'p7', team_id: 't1', organization_id: ORG, name: 'Acoustic Guitar', code: 'AG2', sort_order: 6, archived_at: null, default_slots: 1, section_id: null })
    positions.push({ id: 'p8', team_id: 't1', organization_id: ORG, name: 'Intercesión y acompañamiento espiritual en vivo', code: 'INT', sort_order: 7, archived_at: null, default_slots: 1, section_id: null })
    const LARGOS = [['Maximiliano Alejandro','Fernández de la Vega'],['Ana','Mora'],['Cristóbal','Ibáñez-Larraín'],['Jo','Li'],['Valentina Isabel','Rodríguez Echeverría'],['Camilo','Ñanco'],['Francisca','Guzmán'],['Sebastián Andrés','Contreras Villarroel'],['Isidora','Paz'],['Benjamín','Soto'],['Emilia','Carrasco'],['Tomás','Álvarez'],['Constanza','Tapia'],['Matías','Sepúlveda'],['Florencia','Navarro']]
    LARGOS.forEach(([n, a], i) => { const id = 'd' + (i + 1); members.push({ id, nombre: n, apellido: a, email: (n + '.' + a).toLowerCase().replace(/[^a-z.]/g, '') + '@correo-institucional-de-prueba.example.test', telefono: '', organization_id: ORG, avatar_url: null, instalado_pwa_at: null, last_seen: null, fecha_nacimiento: null })
      tm.push({ id: 'xd' + (i + 1), member_id: id, team_id: 't1', is_leader: i === 2, organization_id: ORG })
      const ps = i % 5 === 0 ? ['p1','p2','p3','p7'] : i % 3 === 0 ? ['p2','p8'] : i % 4 === 0 ? [] : [['p1','p2','p3','p4','p7'][i % 5]]
      ps.forEach(pid => links.push({ team_member_id: 'xd' + (i + 1), team_position_id: pid })) })
  }
  const tools = [['k1','t1','setlist',1],['k2','t1','checklist',2],['k3','t1','schedule',3],['k4','t1','notes',4],['k5','t1','file_upload',5],['k6','t2','setlist',1],['k7','t2','notes',2]].map(([id,team_id,tool_type,sort_order]) => ({ id, team_id, tool_type, sort_order, created_at: '2026-01-01' })).concat(L('__dosChecklist') === '1' ? [{ id: 'k2b', team_id: 't1', tool_type: 'checklist', sort_order: 6, created_at: '2026-01-01' }] : [])
  const sv = (id, n, extra = {}) => ({ id, fecha: dia(n), titulo: 'Servicio ' + id, hora_inicio: '10:00:00', hora_fin: '14:00:00', tipo: 'servicio', kind: 'service', parent_service_id: null, lugar: null, direccion: null, maps_link: null, organization_id: ORG, created_at: '2026-01-01', ...extra })
  const services = L('__vacio') === '1' ? [] : [sv('pasado', -7), sv('conv', 6), sv('ens', 8, { tipo: 'ensayo', kind: 'rehearsal', titulo: 'Ensayo conv', parent_service_id: 'conv', lugar: 'Sala de ensayo' }), sv('eq', 13), sv('sin', 20)]
  const inv = (service_id, member_id, team_id, status, extra = {}) => ({ id: 'i-'+service_id+member_id+team_id, service_id, member_id, team_id, status, declined_reason: null, superseded_by: null, sent_at: '2026-10-10', token: 'tk'+member_id, created_at: '2026-10-10', needs_reassignment_confirm: false, email_status: 'enviado', email_error: null, email_attempted_at: '2026-10-10', confirmed_posiciones: null, comentario: null, ...extra })
  const invitations = [inv('conv','m1','t1','confirmado'), inv('conv','m2','t1','confirmado'), inv('conv','m3','t1','pendiente', { email_status: 'falló', email_error: 'El servidor de correo rechazó la dirección.' }), inv('conv','m4','t1','declinado'), inv('conv','m5','t1','pendiente', { needs_reassignment_confirm: true }), inv('conv','m6','t2','pendiente'), inv('conv','m7','t2','confirmado'), inv('conv','m5','t2','declinado', { declined_reason: 'conflict', superseded_by: 'i-convm5t1' })]
  const b = (service_id, team_position_id, member_id, slot_index = 1) => ({ id: service_id+team_position_id+slot_index, service_id, team_position_id, member_id, slot_index, posicion: null })
  const banda = [b('conv','p1','m1'), b('conv','p2','m2'), b('conv','p2','m3',2), b('conv','p3','m4'), b('conv','p4','m5'), b('conv','p5','m6'), b('conv','p6','m7'), b('eq','p1','m1'), b('eq','p2','m2'), b('eq','p2','m3',2), b('eq','p3','m4'), b('eq','p5','m6'), b('eq','p6','m7')]
  const slots = [{ id:'sl1', service_id:'conv', team_position_id:'p2', slots_needed:2 }, { id:'sl2', service_id:'eq', team_position_id:'p2', slots_needed:3 }]
  // ?__grupos=1 (localStorage __grupos): Alabanza con los cinco grupos a la vez (2 confirmados, 1 por responder, 1 sin notificar, 1 no viene y 2 cupos vacíos). Solo del arnés.
  if (L('__grupos') === '1') { invitations.find(i => i.id === 'i-convm5t1').sent_at = null; slots.push({ id: 'sl3', service_id: 'conv', team_position_id: 'p1', slots_needed: 3 }) }
  // ?__casos=1 (localStorage __casos): un caso de cada estado en los DOS equipos. Alabanza: m1 confirmó, m2 confirmó y cambió de posición, m3 pendiente, m4 declinó, m5 sin notificar. Producción: m7 confirmó; m6 pendiente, m3 declinó, m4 confirmó y cambió, m2 sin convocatoria.
  if (L('__casos') === '1') { const i = id => invitations.find(x => x.id === id); i('i-convm2t1').needs_reassignment_confirm = true; i('i-convm5t1').sent_at = null; slots.push({ id: 'sl4', service_id: 'conv', team_position_id: 'p5', slots_needed: 5 })
    banda.push(b('conv','p5','m3',2), b('conv','p5','m4',3), b('conv','p5','m2',4)); invitations.push(inv('conv','m3','t2','declinado', { declined_reason: 'MOTIVO-PRIVADO' }), inv('conv','m4','t2','confirmado', { needs_reassignment_confirm: true })) }
  const songs = [['s1','Cuán grande es Él','Chris Tomlin','G',72],['s2','Sublime gracia','Hillsong','D',68],['s3','Tu fidelidad','Marcos Witt','C',80],['s4','Santo','Un artista','E',90]].map(([id,nombre,artista,tono_original,bpm]) => ({ id, nombre, artista, tono_original, bpm, organization_id: ORG, duracion_min: 4, tags: [], created_at: '2026-01-01' }))
  const blk = (service_id, orden, tipo, titulo, song_id, lead_id, extra = {}) => ({ id: 'bl'+service_id+orden, service_id, orden, tipo, titulo, song_id, lead_id, tono: song_id ? 'G' : null, duracion_min: tipo === 'cancion' ? 240 : 300, notas: null, ...extra })
  const blocks = [blk('conv',1,'bloque','Preroll',null,null), blk('conv',2,'bloque','MC / Bienvenida',null,null), blk('conv',3,'cancion','Cuán grande es Él','s1','m1'), blk('conv',4,'cancion','Sublime gracia','s2','m2',{ notas: 'Entra el coro en el segundo verso' }), blk('conv',5,'bloque','Prédica',null,null,{ duracion_min: 2700 }), blk('conv',6,'bloque','Ofrenda',null,null), blk('eq',1,'cancion','Tu fidelidad','s3','m1'), blk('eq',2,'bloque','Prédica',null,null,{ duracion_min: 2700 })]
  // Variantes del Orden del servicio para las capturas (?__blq=4 | vacio | largo en la ruta); sin el parámetro no cambia nada.
  const __blq = new URLSearchParams(location.search).get('__blq')
  if (__blq) {
    songs[0].duracion_min = 280; songs[1].duracion_min = 278
    const fuera = new Set(blocks.filter(x => x.service_id === 'conv' && (__blq === 'vacio' || (__blq !== 'largo' && x.orden === 1) || (__blq === '4' && x.orden === 6)) ).map(x => x.id)); blocks.splice(0, blocks.length, ...blocks.filter(x => !fuera.has(x.id)))
    if (__blq === 'largo') { songs[0].nombre = 'Cuán grande es Él (versión extendida con coro y puente final para la noche de adoración)'; const pr = blocks.find(x => x.id === 'blconv5'); pr.titulo = 'Prédica: la parábola del sembrador y los cuatro tipos de terreno'; blocks.find(x => x.id === 'blconv4').notas = 'Entra el coro en el segundo verso, bajamos la dinámica en el puente y volvemos a subir al último coro' }
  }
  const tpl = (id, tool, name, content, extra = {}) => ({ id, organization_id: ORG, team_id: null, tool, name, content, default_for_kind: null, archived_at: null, created_by: 'm1', created_at: '2026-01-01', ...extra })
  const templates = [tpl('tp1','order','Culto dominical',[{tipo:'bloque',titulo:'Preroll',duracion_min:180},{tipo:'cancion_marker'},{tipo:'bloque',titulo:'Prédica',duracion_min:2700}],{ default_for_kind:'service' }), tpl('tp2','checklist','Montaje',[{texto:'Afinar instrumentos'},{texto:'Probar micrófonos'}],{ team_id:'t1' }), tpl('tp3','schedule','Domingo',[{texto:'Llegada',offset_min:-90},{texto:'Prueba de sonido',offset_min:-60}],{ team_id:'t1' })]
  const checklists = [{ id:'ck1', service_id:'conv', team_id:'t1', team_tool_id:'k2', template_id:null, created_at:'2026-10-10' }]
  const checkItems = [{ id:'ci1', service_checklist_id:'ck1', texto:'Afinar instrumentos', checked:true, sort_order:1, assigned_member_id:'m4' }, { id:'ci2', service_checklist_id:'ck1', texto:'Probar micrófonos', checked:false, sort_order:2, assigned_member_id:null }]
  const sched = [{ id:'sc1', service_id:'conv', team_id:'t1', team_tool_id:'k3', hora:'08:30', texto:'Llegada', sort_order:1 }, { id:'sc2', service_id:'conv', team_id:'t1', team_tool_id:'k3', hora:'09:00', texto:'Prueba de sonido', sort_order:2 }]
  const notes = [{ id:'n1', service_id:'conv', team_id:'t1', team_tool_id:'k4', texto:'Traer cables extra.', updated_at:'2026-10-10' }]
  const tabla = { members, teams, team_positions: positions, team_members: tm, team_member_positions: links, team_tools: tools, services, invitations, banda_assignments: banda, service_position_slots: slots, songs, service_blocks: blocks, tool_templates: templates, service_applied_templates: new URLSearchParams(location.search).get('__apl') ? [{ id: 'ap1', service_id: 'conv', tool: 'order', team_tool_id: null, template_id: 'tp1', applied_at: '2026-01-01' }] : [], messages: [{ id: 'ms1', member_id: 'm1', recipient_member_id: null, service_id: null, content: 'Hola equipo', created_at: '2026-10-10T10:00:00Z', member: { nombre: 'Ana', apellido: 'Ruiz' }, recipient: null, service: null }], service_checklists: checklists, service_checklist_items: checkItems, service_schedule_items: sched, service_notes: notes, team_sections: [], organization_members: [{ person_id: 'm1', organization_id: ORG, role: 'owner', created_at: '2026-01-01' }] }
  // Las rutas del líder (/api/lider/*): el mismo recorte que hace el servidor (lib/lider/servicioLider.ts), sobre los datos de este simulador. Solo con ?__lider=1.
  const __lider = new URLSearchParams(location.search).get('__lider') === '1'
  const __enlace = new URLSearchParams(location.search).get('__enlace') === '1'
  const liderServicio = id => {
    const sv0 = services.find(x => x.id === id); if (!sv0) return null
    const propios = new Set(tm.filter(x => x.member_id === 'm1' && x.is_leader).map(x => x.team_id))
    if (new URLSearchParams(location.search).get('__dosl') === '1') propios.add('t2')      // ?__dosl=1: el líder lidera también Producción
    const eq = teams.slice().sort((a, b) => a.sort_order - b.sort_order).map(t => {
      const posT = positions.filter(p => p.team_id === t.id)
      const gente = banda.filter(x => x.service_id === id && x.member_id && positions.find(p => p.id === x.team_position_id)?.team_id === t.id)
        .map(x => ({ m: members.find(mm => mm.id === x.member_id), pos: positions.find(p => p.id === x.team_position_id), st: (invitations.find(i => i.service_id === id && i.member_id === x.member_id && i.team_id === t.id) || {}).status, cambio: !!(invitations.find(i => i.service_id === id && i.member_id === x.member_id && i.team_id === t.id) || {}).needs_reassignment_confirm,
          // ?__nuevos=1: las personas de Alabanza que aún no tienen la convocatoria (m1 queda notificada, el resto por notificar); ?__nadie=1: todas notificadas (por defecto, las que tienen invitación)
          notif: new URLSearchParams(location.search).get('__nuevos') === '1' ? x.member_id === 'm1' : !!(invitations.find(i => i.service_id === id && i.member_id === x.member_id && i.team_id === t.id) || {}).sent_at }))
      if (!propios.has(t.id)) return { id: t.id, nombre: t.name, color: t.color, tuEquipo: false, personas: gente.map(g => ({ nombre: g.m.nombre, apellido: g.m.apellido, posicion: g.pos.name, estado: g.st === 'confirmado' && !g.cambio ? 'confirmo' : 'sin-confirmar' })),
        posiciones: posT.map(p => ({ nombre: p.name, cupos: Math.max(1, (slots.find(s => s.service_id === id && s.team_position_id === p.id) || {}).slots_needed || 1) })), herramientas: ['checklist', 'schedule', 'notes'].filter(k => tools.some(x => x.team_id === t.id && x.tool_type === k)) }
      const estado = (st, cambio) => st === 'confirmado' && !cambio ? 'confirmo' : st === 'declinado' ? 'declino' : 'sin-responder'
      const posiciones = posT.map(p => { const cupos = Math.max(1, (slots.find(s => s.service_id === id && s.team_position_id === p.id) || {}).slots_needed || 1); const as = gente.filter(g => g.pos.id === p.id)
        const slotsP = []; for (let n = 1; n <= Math.max(cupos, as.length); n++) { const g = as[n - 1]; slotsP.push({ slot: n, persona: g ? { id: g.m.id, nombre: g.m.nombre, apellido: g.m.apellido, estado: estado(g.st, g.cambio), notificada: g.notif } : null }) }
        return { id: p.id, nombre: p.name, cupos, slots: slotsP } })
      const integrantes = tm.filter(x => x.team_id === t.id).map(x => ({ id: x.member_id, nombre: members.find(m => m.id === x.member_id).nombre, apellido: members.find(m => m.id === x.member_id).apellido, posiciones: links.filter(l => l.team_member_id === x.id).map(l => l.team_position_id), asignadaEn: banda.filter(b => b.service_id === id && b.member_id === x.member_id).map(b => positions.find(p => p.id === b.team_position_id)).filter(Boolean).map(p => p.team_id === t.id ? { posicion: p.id, nombre: p.name } : { posicion: null, nombre: teams.find(tt => tt.id === p.team_id).name }), bloqueo: x.member_id === 'm3' }))
      const nuevos = new Set(posiciones.flatMap(p => p.slots.flatMap(sl => sl.persona && !sl.persona.notificada ? [sl.persona.id] : []))).size
      return { id: t.id, nombre: t.name, color: t.color, tuEquipo: true, nuevos, posiciones, integrantes, herramientas: [{ id: 'k2', tipo: 'checklist', nombre: 'Checklist' }, { id: 'k3', tipo: 'schedule', nombre: 'Horario' }, ...(new URLSearchParams(location.search).get('__sinherr') === '1' ? [] : [{ id: 'k4', tipo: 'notes', nombre: 'Notas' }])] }
    })
    return { servicio: { id: sv0.id, fecha: sv0.fecha, titulo: (sv0.titulo || 'Servicio').split(' — ')[0], kind: sv0.kind || null, horas: '10:00 – 14:00' }, cerrado: new URLSearchParams(location.search).get('__cerrado') === '1', equipos: [...eq.filter(e => e.tuEquipo), ...eq.filter(e => !e.tuEquipo)] }
  }
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : (input.url || String(input))
    // La sesión y el Inicio salen hoy de dos rutas del servidor (antes el navegador preguntaba a la base): misma forma que app/api/sesion y app/api/lider/inicio.
    if (url.startsWith('/api/sesion')) return j({ email: 'ana@ejemplo.test', userId: 'u1', memberId: 'm1', isOrgAdmin: !__lider, isOrgOwner: !__lider, isAnyTeamLeader: true, incompleto: false })
    // El Inicio del LÍDER con el servicio «conv»: su equipo completo y los demás solo con el resultado (lib/lider/recorteInicio.ts). __sinrecorte=1 imita la respuesta de antes (todas las filas), para comparar el escritorio.
    if (__lider && url.startsWith('/api/lider/inicio')) { const eqDe = p => (positions.find(x => x.id === p) || {}).team_id, crudo = L('__sinrecorte') === '1', futuros = services.filter(x => x.fecha >= dia(0)), completa = x => ({ ...x, member: members.find(m => m.id === x.member_id), team_position: { name: (positions.find(p => p.id === x.team_position_id) || {}).name, team_id: eqDe(x.team_position_id) } })
      const de = id => { const invs = invitations.filter(i => i.service_id === id), ban = banda.filter(x => x.service_id === id), pend = new Set(), conf = new Set(), conv = new Set(); for (const i of invs) { if (i.sent_at) conv.add(i.member_id); if (i.status === 'confirmado') conf.add(i.member_id); else if (i.status === 'pendiente') pend.add(i.member_id) } conf.forEach(x => pend.delete(x))
        const ajenas = ban.filter(x => eqDe(x.team_position_id) !== 't1').map(x => { const i = invs.find(y => y.member_id === x.member_id && y.team_id === eqDe(x.team_position_id)); return { service_id: id, member_id: x.member_id, team_id: eqDe(x.team_position_id), resultado: i && i.status === 'confirmado' && !i.needs_reassignment_confirm ? 'confirmo' : 'sin-confirmar' } })
        return { servicioId: id, banda: ban.map(completa), slots: slots.filter(x => x.service_id === id), bloques: blocks.filter(x => x.service_id === id).map(x => ({ ...x, song: songs.find(y => y.id === x.song_id) || null })), ...(crudo ? { invitaciones: invs } : { invitaciones: [...invs.filter(i => i.team_id === 't1'), ...ajenas], personas: { convocadas: conv.size, confirmadas: conf.size, pendientes: pend.size, pendientesIds: [] } }) } }
      const r = j({ members, teams, teamPositions: positions, teamMembers: tm, teamMemberPositions: links, services: futuros, bloqueos: [], roles: [], conAcordes: [], proximo: de('conv'), segundo: de('eq'), ventana: { banda: [], invitaciones: [] } }); r.headers.set('X-Usuario-Id', 'u1'); return r }
    if (url.startsWith('/api/lider/inicio')) { const futuros = services.filter(x => x.fecha >= dia(0)); const r = j({ members, teams, teamPositions: positions, teamMembers: tm, teamMemberPositions: links, services: futuros, bloqueos: [], conAcordes: [], proximo: null, detalle: null, ventana: { banda: [], invitaciones: [] } }); r.headers.set('X-Usuario-Id', 'u1'); return r }
    if (url.startsWith('/api/admin/servicios-resumen')) {      // la lista de Servicios del admin en teléfono (lib/admin/resumenServicios.ts): conteos por equipo, sacados de estos mismos datos (antes no se respondía y la lista salía vacía)
      const hoy = dia(0), cupos = (sid, pid) => (slots.find(c => c.service_id === sid && c.team_position_id === pid) || {}).slots_needed || 1
      const gruposDe = (ban, invs) => { const g = { confirmados: 0, porResponder: 0, sinNotificar: 0, noVienen: 0 }; for (const id of new Set(ban.map(x => x.member_id))) { const i = invs.find(x => x.member_id === id); g[!i || !i.sent_at ? 'sinNotificar' : i.status === 'declinado' ? 'noVienen' : i.status === 'confirmado' && !i.needs_reassignment_confirm ? 'confirmados' : 'porResponder']++ } return g }      // la regla de lib/admin/estadoEquipoServicio.ts → grupoDePersona
      const lista = services.map(s => { const fin = s.fecha < hoy
        const equipos = teams.map(t => { const invs = invitations.filter(i => i.service_id === s.id && i.team_id === t.id), ban = banda.filter(x => x.service_id === s.id && (positions.find(p => p.id === x.team_position_id) || {}).team_id === t.id)
          if (!invs.length && !ban.length) return null
          const total = positions.filter(p => p.team_id === t.id).reduce((n, p) => n + cupos(s.id, p.id), 0)
          return { teamId: t.id, nombre: t.name, color: t.color, asignados: new Set(ban.map(x => x.member_id)).size, convocados: new Set(invs.map(i => i.member_id)).size, confirmados: invs.filter(i => i.status === 'confirmado').length, rechazos: invs.filter(i => i.status === 'declinado').length, sinResponder: fin ? 0 : invs.filter(i => i.status === 'pendiente').length, vacantes: Math.max(0, total - ban.length), grupos: gruposDe(ban, invs), estado: invs.length ? 'convocado' : 'sin-convocar' } }).filter(Boolean)
        return { id: s.id, fecha: s.fecha, titulo: s.titulo || '', horaInicio: s.hora_inicio, horaFin: s.hora_fin, tipo: s.tipo === 'ensayo' ? 'ensayo' : 'servicio', terminado: fin, equipos } })
      return j({ servicios: [...lista.filter(x => !x.terminado).sort((x, y) => x.fecha.localeCompare(y.fecha)), ...lista.filter(x => x.terminado).sort((x, y) => y.fecha.localeCompare(x.fecha))], generado: new Date().toISOString() })
    }
    if (url.startsWith('/api/admin/checklist')) {      // el checklist por posición del líder/admin (lib/admin/checklistLider.ts): la misma forma que devuelve el servidor
      const marca = { yo: false, nombre: 'Pedro Soto', hora: '2026-10-19T14:00:00Z' }
      return j({ checklistId: 'ck1', sinChecklist: false, listos: 1, total: 3, posiciones: [
        { positionId: 'p1', nombre: 'Voz principal', estado: 'confirmada', confirmadas: ['Ana Mora'], pendientes: [], listos: 1, total: 2, grupos: [{ id: 'g1', titulo: null, items: [{ id: 'ci1', texto: 'Afinar instrumentos', checked: true, marca }, { id: 'ci2', texto: 'Probar micrófonos', checked: false, marca: null }] }] },
        { positionId: 'p2', nombre: 'Coros', estado: 'pendiente', confirmadas: ['Juan Pérez'], pendientes: ['María Castro'], listos: 0, total: 1, grupos: [{ id: 'g2', titulo: 'Antes del culto', items: [{ id: 'ci3', texto: 'Repasar armonías', checked: false, marca: null }] }] },
        { positionId: null, nombre: 'General', estado: 'general', confirmadas: [], pendientes: [], listos: 0, total: 0, grupos: [] }] })
    }
    if (__enlace && url.includes('/api/admin/member-access-link')) {      // ?__enlace=1: el enlace de acceso de la ficha de persona (activo; generar y revocar responden bien)
      const m = (init && init.method) || 'GET'
      return m === 'POST' ? j({ url: 'https://ancora.example/acceso/K7Q2-X9M4-ZP3R', expiresAt: '2026-11-18T12:00:00Z' }) : m === 'DELETE' ? j({ ok: true }) : j({ status: 'active', createdAt: '2026-10-10T12:00:00Z', expiresAt: '2026-11-09T12:00:00Z', lastUsedAt: null })
    }
    if (url.includes('placeholder.supabase.co')) {
      const u = new URL(url)
      if (u.pathname.includes('/auth/v1/user')) return j({ id: 'u1', email: 'ana@ejemplo.test', aud: 'authenticated', app_metadata: {}, user_metadata: {} })
      if (__lider && (u.pathname.includes('/rpc/is_org_admin') || u.pathname.includes('/rpc/is_org_owner'))) return j(false)      // ?__lider=1: la sesión es la de un LÍDER que no es administrador (líder de Alabanza)
      if (u.pathname.includes('/rpc/is_org_admin') || u.pathname.includes('/rpc/is_org_owner') || u.pathname.includes('/rpc/is_any_team_leader')) return j(true)
      if (u.pathname.includes('/rpc/')) return j([])
      const t = (u.pathname.split('/rest/v1/')[1] || '').split('/')[0]
      if (t === 'services' && u.searchParams.get('select') === '*' && !u.searchParams.has('id')) {
        if (L('__error') === '1') return j({ message: 'boom' }, 500)
        if (L('__lento') === '1') await new Promise(r => setTimeout(r, 25000))
      }
      // escrituras (upsert) de la nómina y de los cupos: se guardan en memoria para que la recarga del servicio devuelva lo escrito
      // crear un servicio (insert + select + single): se guarda en memoria y se devuelve la fila nueva
      // equipos: crear (POST) y cambiar (PATCH: orden, archivar). ?__falla_orden=1: los cambios de sort_order no tocan ninguna fila (como RLS).
      if (t === 'teams' && init && init.method && init.method !== 'GET') {
        try { const b = JSON.parse(init.body || '{}')
          if (init.method === 'POST') { const f = { id: 'tn' + Date.now(), organization_id: ORG, archived_at: null, library_access: false, ...(Array.isArray(b) ? b[0] : b) }; tabla.teams.push(f); return j(f) }
          if (init.method === 'PATCH') { const id = (u.searchParams.get('id') || '').replace('eq.', ''), f = tabla.teams.find(r => r.id === id); if (!f || (L('__falla_orden') === '1' && 'sort_order' in b) || (L('__falla_equipo') === '1' && ('name' in b || 'color' in b))) return j([]); Object.assign(f, b); return j([{ id }]) }
        } catch { return j({}, 400) }
      }
      // agregar integrantes (insert en team_members): se guarda en memoria. ?__falla_miembro=m3,m4: esas personas fallan como por RLS (permiso denegado).
      if (t === 'team_members' && init && init.method === 'POST') {
        try { const b = JSON.parse(init.body || '{}'), fila = Array.isArray(b) ? b[0] : b
          if ((L('__falla_miembro') || '').split(',').includes(fila.member_id)) return j({ message: 'new row violates row-level security policy for table team_members', code: '42501' }, 403)
          const nueva = { id: 'tmn' + Date.now() + Math.floor(Math.random() * 1000), is_leader: false, ...fila }; tabla.team_members.push(nueva); return j([nueva]) } catch { return j({}, 400) }
      }
      // detalle de equipo: lideres, quitar del equipo, posiciones de una persona y posiciones del equipo. Fallos a pedido (como RLS, 0 filas): __falla_lider=1, __falla_quitar=1, __falla_posicion=<id de posicion>, __falla_orden=1 (tambien en posiciones), __falla_equipo=1 (guardar nombre o color).
      if (t === 'team_members' && init && (init.method === 'PATCH' || init.method === 'DELETE')) {
        const id = (u.searchParams.get('id') || '').replace('eq.', ''), i = tabla.team_members.findIndex(r => r.id === id)
        if (i < 0 || (init.method === 'PATCH' && L('__falla_lider') === '1') || (init.method === 'DELETE' && L('__falla_quitar') === '1')) return j([])
        if (init.method === 'PATCH') { Object.assign(tabla.team_members[i], JSON.parse(init.body || '{}')); return j([{ id }]) }
        tabla.team_members.splice(i, 1); for (let k = links.length - 1; k >= 0; k--) if (links[k].team_member_id === id) links.splice(k, 1); return j([{ id }])
      }
      if (t === 'team_member_positions' && init && (init.method === 'POST' || init.method === 'DELETE')) {
        if (init.method === 'POST') { const b = JSON.parse(init.body || '{}'), f = Array.isArray(b) ? b[0] : b
          if (L('__falla_posicion') === f.team_position_id) return j({ message: 'new row violates row-level security policy', code: '42501' }, 403)
          if (links.some(l => l.team_member_id === f.team_member_id && l.team_position_id === f.team_position_id)) return j({ message: 'duplicate key', code: '23505' }, 409)
          links.push({ team_member_id: f.team_member_id, team_position_id: f.team_position_id }); return j([f]) }
        const a = (u.searchParams.get('team_member_id') || '').replace('eq.', ''), b2 = (u.searchParams.get('team_position_id') || '').replace('eq.', ''), i = links.findIndex(l => l.team_member_id === a && l.team_position_id === b2)
        if (i < 0 || L('__falla_posicion') === b2) return j([]); links.splice(i, 1); return j([{ team_position_id: b2 }])
      }
      if (t === 'team_positions' && init && (init.method === 'POST' || init.method === 'PATCH')) {
        const b = JSON.parse(init.body || '{}')
        if (init.method === 'POST') { const f = Array.isArray(b) ? b[0] : b
          if (positions.some(p => p.team_id === f.team_id && p.code === f.code && !p.archived_at)) return j({ message: 'duplicate key value violates unique constraint', code: '23505' }, 409)
          const nueva = { id: 'pn' + Date.now(), archived_at: null, section_id: null, ...f }; positions.push(nueva); return j([nueva]) }
        const id = (u.searchParams.get('id') || '').replace('eq.', ''), f = positions.find(p => p.id === id)
        if (!f || (L('__falla_orden') === '1' && 'sort_order' in b)) return j([]); Object.assign(f, b); return j([{ id }])
      }
      if (t === 'services' && init && init.method === 'POST') {
        try { const b = JSON.parse(init.body); const fila = { id: 'nuevo-' + Date.now(), tipo: 'servicio', organization_id: ORG, created_at: '2026-10-21', ...(Array.isArray(b) ? b[0] : b) }; tabla.services.push(fila); return j(fila) } catch { return j({}, 400) }
      }
      if ((t === 'banda_assignments' || t === 'service_position_slots') && init && init.method && init.method !== 'GET') {
        try { const b = JSON.parse(init.body); const fila = Array.isArray(b) ? b[0] : b
          const i = tabla[t].findIndex(r => r.service_id === fila.service_id && r.team_position_id === fila.team_position_id && (t === 'service_position_slots' || (r.slot_index ?? 1) === (fila.slot_index ?? 1)))
          if (i >= 0) tabla[t][i] = { ...tabla[t][i], ...fila }; else tabla[t].push({ id: t + '-' + tabla[t].length + '-' + Date.now(), ...fila }) } catch {}
        return j([])
      }
      if (t && tabla[t]) {
        let rows = tabla[t].slice()
        for (const [k, v] of u.searchParams.entries()) { if (['select','order','limit'].includes(k)) continue
          if (v.startsWith('eq.')) rows = rows.filter(r => String(r[k]) === v.slice(3))
          else if (v.startsWith('in.(')) { const ids = v.slice(4, -1).split(','); rows = rows.filter(r => ids.includes(String(r[k]))) } }
        const sel = u.searchParams.get('select') || ''
        if (t === 'services') rows.sort((x, y) => x.fecha.localeCompare(y.fecha))
        if (t === 'team_positions' && u.searchParams.get('archived_at') === 'is.null') rows = rows.filter(r => !r.archived_at)
        if (t === 'teams') { if (u.searchParams.get('archived_at') === 'is.null') rows = rows.filter(r => !r.archived_at); rows.sort((x, y) => x.sort_order - y.sort_order) }
        if (t === 'service_blocks') rows = rows.sort((x, y) => x.orden - y.orden).map(r => ({ ...r, song: songs.find(s => s.id === r.song_id) || null, lead: members.find(m => m.id === r.lead_id) || null }))
        if (t === 'banda_assignments') rows = rows.map(r => ({ ...r, member: members.find(m => m.id === r.member_id) || null, team_position: positions.find(p => p.id === r.team_position_id) || null }))
        if (t === 'invitations' && sel.includes('member:members')) rows = rows.map(r => ({ ...r, member: members.find(m => m.id === r.member_id) || null }))
        if (t === 'team_members' && sel.includes('member:members')) rows = rows.map(r => ({ ...r, member: members.find(m => m.id === r.member_id) }))
        const unico = ((init && init.headers && JSON.stringify(init.headers)) || '').includes('vnd.pgrst.object')
        return j(unico ? (rows[0] || null) : rows)
      }
      if (u.pathname.includes('/rest/v1/')) return j([])
      return j({})
    }
    if (__lider && url.startsWith('/api/lider/servicios')) { const hoy = dia(0); return j({ servicios: services.filter(x => x.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(x => ({ id: x.id, fecha: x.fecha, titulo: (x.titulo || 'Servicio').split(' — ')[0], kind: x.kind || null, horas: '10:00 – 14:00' })), colorEquipo: (teams.find(t => tm.some(x => x.member_id === 'm1' && x.is_leader && x.team_id === t.id)) || {}).color || null }) }
    if (__lider && url.startsWith('/api/lider/horario')) return j({ cerrado: false, filas: sched.filter(x => x.team_tool_id === 'k3').map(x => ({ id: x.id, hora: x.hora, texto: x.texto, orden: x.sort_order })) })
    if (__lider && url.startsWith('/api/lider/notas')) return j({ cerrado: false, texto: 'Traer cables extra.' })
    if (__lider && url.startsWith('/api/lider/equipo')) return j({ posiciones: positions.filter(p => p.team_id === 't1').map(p => ({ id: p.id, nombre: p.name })), integrantes: tm.filter(x => x.team_id === 't1').map(x => ({ id: x.id, nombre: members.find(m => m.id === x.member_id).nombre, apellido: members.find(m => m.id === x.member_id).apellido, esLider: !!x.is_leader, posiciones: links.filter(l => l.team_member_id === x.id).map(l => l.team_position_id) })), candidatos: [{ id: 'm6', nombre: 'Sofía', apellido: 'Vera' }, { id: 'm8', nombre: 'Rosa', apellido: 'Díaz' }] })
    // SIMULADOR de la convocatoria: NO manda nada (la página corre contra este mock, nunca contra el servidor real). Responde como /api/send-invites.
    if (init && init.method === 'POST' && url.startsWith('/api/send-invites')) return j({ message: 'Se enviaron 2 correos', resumen: { enviados: 2, fallaron: 0, omitidos: 0 }, results: [] })
    if (__lider && init && init.method === 'POST' && url.startsWith('/api/lider/')) return j({ ok: true })
    if (__lider && url.startsWith('/api/lider/estadisticas')) {      // /home/resumen: ?__dosequipos=1 (lidera dos equipos), ?__resvacio=1 (sin servicios pasados), ?__resceros=1 (con servicios pero ningún cupo pedido)
      const sp = new URL(url, 'http://x').searchParams, per = sp.get('periodo') || 'mes', dos = new URLSearchParams(location.search).get('__dosequipos') === '1', vacio = new URLSearchParams(location.search).get('__resvacio') === '1', ceros = new URLSearchParams(location.search).get('__resceros') === '1'
      const lid = teams.filter(t => t.id === 't1' || (dos && t.id === 't2')), eqId = sp.get('equipoId') && lid.some(t => t.id === sp.get('equipoId')) ? sp.get('equipoId') : lid[0].id
      const mult = per === 'anio' ? 4 : per === '3m' ? 2 : 1, base = [6, 4, 3, 1, 0], ult = ['2026-11-01', '2026-11-01', '2026-10-25', '2026-10-04', null]
      const gente = tm.filter(x => x.team_id === eqId).map(x => members.find(m => m.id === x.member_id)), total = vacio ? 0 : 6 * mult
      const personas = gente.map((m, i) => ({ id: m.id, nombre: m.nombre, apellido: m.apellido, cantidad: vacio ? 0 : Math.min(total, (base[i] ?? 0) * mult), ultimaVez: vacio ? null : (ult[i] ?? null) })).sort((a, b) => b.cantidad - a.cantidad)
      const avisos = vacio ? [] : [...(personas[0] && personas[0].cantidad === total ? [{ tipo: 'todos', personaId: personas[0].id }] : []), ...(personas.filter(p => p.ultimaVez === '2026-10-04').map(p => ({ tipo: 'inactiva', personaId: p.id })))]
      return j({ equipos: lid.map(t => ({ id: t.id, nombre: t.name, color: t.color })), equipoId: eqId, periodo: per, servicios: total, personasQueSirvieron: personas.filter(p => p.cantidad > 0).length, cubiertasPct: vacio || ceros ? null : 83, personas, avisos }) }
    if (__lider && url.startsWith('/api/lider/personas/buscar')) { const sp = new URL(url, 'http://x').searchParams, q = (sp.get('q') || '').trim().toLowerCase(), dentro = new Set(tm.filter(x => x.team_id === sp.get('equipo')).map(x => x.member_id))
      return j({ personas: q.length < 2 ? [] : members.filter(m => !dentro.has(m.id) && (m.nombre + ' ' + m.apellido).toLowerCase().includes(q)).slice(0, 30).map(m => ({ id: m.id, nombre: m.nombre, apellido: m.apellido })) }) }
    if (__lider && url.startsWith('/api/lider/personas')) {
      const propios = new Set(tm.filter(x => x.member_id === 'm1' && x.is_leader).map(x => x.team_id))
      if (new URLSearchParams(location.search).get('__dosl') === '1') propios.add('t2')      // ?__dosl=1: también lidera Producción (Personas con dos tarjetas de su equipo)
      const posDe = x => links.filter(l => l.team_member_id === x.id).map(l => positions.find(p => p.id === l.team_position_id)).filter(Boolean)
      const eq = teams.slice().sort((a, b) => a.sort_order - b.sort_order).map(t => { const filas = tm.filter(x => x.team_id === t.id), mem = x => members.find(mm => mm.id === x.member_id)
        if (propios.has(t.id)) return { id: t.id, nombre: t.name, color: t.color, tuEquipo: true, catalogo: positions.filter(p => p.team_id === t.id).map(p => ({ id: p.id, nombre: p.name })),
          personas: filas.map((x, i) => ({ integrante: x.id, nombre: mem(x).nombre, apellido: mem(x).apellido, telefono: '+56 9 4000 ' + String(1000 + i), email: mem(x).email || null, esLider: !!x.is_leader, esYo: x.member_id === 'm1', posiciones: posDe(x).map(p => ({ id: p.id, nombre: p.name })) })) }
        return { id: t.id, nombre: t.name, color: t.color, tuEquipo: false, personas: filas.map(x => ({ nombre: mem(x).nombre, apellido: mem(x).apellido, posiciones: posDe(x).map(p => p.name) })) } })
      return j({ equipos: [...eq.filter(e => e.tuEquipo), ...eq.filter(e => !e.tuEquipo)] }) }
    if (__lider && url.startsWith('/api/lider/servicio?')) { const d = liderServicio(new URL(url, 'http://x').searchParams.get('id')); return d ? j(d) : j({ error: 'No autorizado' }, 403) }
    // Editor de acordes (etapa C2). Sin parámetro: canción con acordes en formato 2 y tono G. ?__edit=vacio → solo letra con tono; ?__edit=sintono → solo letra sin tono. El guardado responde bien y no escribe nada.
    if (url.startsWith('/api/admin/canciones/acordes')) {
      if (((init && init.method) || 'GET').toUpperCase() === 'POST') return j({ ok: true, huella: 'b'.repeat(32) })
      const ed = new URLSearchParams(location.search).get('__edit') || '', a = (g, cal, alt) => ({ g, cal: cal || '', ...(alt ? { alt } : {}) })
      const letra = 'VERSO 1:\\nEl esplendor de un rey\\nvestido en majestad\\n\\nCORO:\\nCuán grande es Él\\ncuán grande es Él\\ncantará mi corazón'
      const secciones = ed ? null : [
        [{ kind: 'lyric', segments: [{ text: 'El esplendor ', acorde: a(1) }, { text: 'de un rey', acorde: a(5) }] }, { kind: 'lyric', segments: [{ text: 'vestido en ', acorde: a(4) }, { text: 'majestad', acorde: a(1) }] }, { kind: 'bars', items: [{ acorde: a(1) }, { texto: '|' }, { acorde: a(4) }] }],
        [{ kind: 'lyric', segments: [{ text: 'Cuán grande es ', acorde: a(4) }, { text: 'Él', acorde: a(5) }] }, { kind: 'lyric', segments: [{ text: 'cuán grande es ', acorde: a(1) }, { text: 'Él' }] }, { kind: 'lyric', segments: [{ text: 'cantará mi corazón' }] }],
      ]
      return j({ cancion: { tono: ed === 'sintono' ? '' : 'G', letra, origen: ed ? 'ninguno' : 'formato2', secciones, sinConvertir: 0, huella: 'a'.repeat(32) } })
    }
    if (url.startsWith('/api/portal/preferencias')) return j({ theme: null, chart: {} })
    if (url.startsWith('/api/service-blocks')) { const id = new URL(url, 'http://x').searchParams.get('serviceId'); return j({ blocks: blocks.filter(x => x.service_id === id).map(r => ({ ...r, song: songs.find(s => s.id === r.song_id) || null, lead: members.find(m => m.id === r.lead_id) || null })) }) }
    return original(input, init)
  } })()`
module.exports = { MOCK, SESION }
