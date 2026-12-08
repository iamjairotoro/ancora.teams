// Portal del músico simulado (Inicio / Servicios): servicios con fechas relativas a hoy (Chile), convocatorias de dos equipos, un ensayo, un día bloqueado, favoritas y un cumpleaños de la semana. Interruptores en localStorage: __sinbiblioteca=1, __sinfav=1, __sincumple=1, __vacio=1, __modo=admin|lider (botón «Modo Admin» / «Modo Líder»).
exports.SESION = () => 'x'
exports.MOCK = `(() => {
  const L = (k, d = '') => { try { const v = localStorage.getItem(k); return v === null ? d : v } catch { return d } }
  const j = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json' } })
  const original = window.fetch.bind(window)
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' })
  const diaChile = n => { const [y, m, d] = f.format(new Date()).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10) }
  const dow = iso => (new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7
  const sv = (id, n, extra = {}) => ({ id, fecha: diaChile(n), tipo: 'servicio', titulo: 'Servicio Ancora — x', hora_inicio: '10:00:00', hora_fin: '14:00:00', lugar: 'Templo', ...extra })
  const tA = { id: 'tA', name: 'Alabanza', color: 'rosa' }, tM = { id: 'tM', name: 'Montaje', color: 'turquesa' }, tP = { id: 'tP', name: 'Producción', color: 'cobalto' }
  const inv = (id, status, extra = {}) => ({ id, status, token: 't' + id, sent_at: '2026-01-01', needs_reassignment_confirm: false, declined_reason: null, ...extra })
  const tarjeta = (s, team, i, pos) => ({ service: s, team, posiciones: pos, invitation: i, reemplazadaPor: null, cerrada: false, banda: [], setlist: [], nominaSent: true })
  const b = (id, n, ap, pos, sec, so, po, est, team = tA) => ({ member_id: id, member: { nombre: n, apellido: ap, avatar_url: null }, posicion: pos, teamId: team.id, teamName: team.name, teamColor: team.color, seccion: sec, seccionOrden: so, posOrden: po, estado: est })
  const bandaS2 = [b('m1', 'Claudia', 'Ruiz', 'Voz', 'Voces', 0, 0, 'confirmo'), b('m5', 'Manuel', 'Burgos', 'Voz', 'Voces', 0, 1, 'sin-confirmar'), b('m6', 'pepe', 'diaz', 'Coro', 'Voces', 0, 2, 'sin-confirmar'), b('m7', 'Ana', 'Contreras', 'Guitarra eléctrica', 'Banda', 1, 0, 'confirmo'), b('m8', 'Jairo', 'Toro', 'Bass', 'Banda', 1, 1, 'confirmo'), b('m9', 'Luis', 'Mora', 'Cámara', 'Cámaras', 5, 0, 'confirmo', tM), b('m10', 'Eva', 'Sol', 'Luces', 'Cámaras', 5, 1, 'sin-confirmar', tM)]
  const vacS2 = [{ teamId: 'tA', teamName: 'Alabanza', teamColor: 'rosa', posicion: 'Keys', seccion: 'Banda', seccionOrden: 1, posOrden: 3 }, { teamId: 'tA', teamName: 'Alabanza', teamColor: 'rosa', posicion: 'Drums', seccion: 'Banda', seccionOrden: 1, posOrden: 4 }]
  // __acordes=1 → la canción trae la hoja con acordes en formato 2 (tono G); __acordes=menor → la misma en Em (grados medidos contra el relativo mayor, G). Sin la marca: null (solo letra, como hoy).
  const acordesMock = () => {
    const m = L('__acordes'); if (m !== '1' && m !== 'menor') return null
    const A = (g, cal, alt) => ({ g, cal: cal || '', ...(alt ? { alt } : {}) }), ly = (...segs) => ({ kind: 'lyric', segments: segs.map(([text, acorde]) => ({ text, ...(acorde ? { acorde } : {}) })) })
    const menor = m === 'menor'
    return { tono: menor ? 'Em' : 'G', secciones: [
      { code: 'V1', name: 'Verso 1', repeat: 1, lineas: [ly(['El esplendor ', A(menor ? 6 : 1, menor ? 'm' : '')], ['de un rey', A(5)]), ly(['vestido en ', A(4)], ['majestad', A(menor ? 6 : 1, menor ? 'm' : '')])] },
      { code: 'C', name: 'Coro', repeat: 2, lineas: [ly(['Cuán grande es ', A(4)], ['Él', A(5)]), ly(['cuán grande es ', A(menor ? 6 : 1, menor ? 'm' : '')], ['Él', A(5, '', 'b')]), { kind: 'bars', items: [{ acorde: A(menor ? 6 : 1, menor ? 'm' : '') }, { acorde: A(4) }, { texto: '|' }, { acorde: A(5) }] }] },
    ] }
  }
  const bl = (o, id, nombre, art, tono, bpm, lead, notas) => ({ id: 'b' + o, orden: o, tipo: 'cancion', titulo: nombre, tono, song_id: id, lead_id: lead ? lead[0] : null, lead_es_yo: !!lead && lead[0] === 'm1', lead: lead ? { nombre: lead[1] } : null, notas: notas || null, song: { id, nombre, artista: art, bpm } })
  const setlistS2 = [bl(1, 'sg1', 'All Hail King Jesus', 'Bethel Music', 'G', 72, ['m2', 'Claudia Coilla'], 'Entrar solo con piano. Repetir el coro dos veces.'), bl(2, 'sg2', 'Cornerstone', 'Hillsong Worship', 'C', 71.5, ['m1', 'Claudia Ruiz']), bl(3, 'sg3', 'Great Are You Lord', 'All Sons & Daughters', 'A', 72, ['m5', 'Manuel Burgos'], 'Cierre en silencio, sin banda.'), bl(4, 'sg4', 'Otra canción', '', null, null, null)]
  const sinBib = sl => L('__sinbiblioteca') === '1' ? sl.map(({ lead_id, ...r }) => ({ ...r, song: r.song && { id: r.song.id, nombre: r.song.nombre, artista: r.song.artista } })) : sl      // como el servidor: sin biblioteca no viaja el BPM ni lead_id
  const S1 = sv('s1', 4), S2 = sv('s2', 11), E1 = sv('e1', 2, { tipo: 'ensayo', titulo: 'Ensayo', hora_inicio: '19:30:00', hora_fin: '21:00:00' }), S3 = sv('s3', 18)
  // __doble=1: convocado a DOS equipos en el mismo servicio (Alabanza · Bass y Producción · Sonido), las dos sin responder (punto 4: «Convocado a dos equipos»)
  const doble = L('__doble') === '1'
  const servicios = L('__vacio') === '1' ? [] : [tarjeta(S1, tA, inv('i1', 'pendiente'), [doble ? 'Bass' : 'Voces']), ...(doble ? [tarjeta(S1, tP, inv('i1b', 'pendiente'), ['Sonido'])] : []), { ...tarjeta(S2, tA, inv('i2', 'confirmado'), ['Voz']), banda: bandaS2, vacantes: vacS2, setlist: sinBib(setlistS2) }, tarjeta(S3, tM, inv('i3', 'pendiente'), ['Montaje'])]
  const ensayos = L('__vacio') === '1' || L('__sinensayo') === '1' ? [] : [tarjeta(E1, tA, inv('i4', 'confirmado'), ['Voces'])]
  const hoy = diaChile(0), manana = diaChile(1), cumple = dow(manana) > dow(hoy) ? manana : hoy
  const cumpleanos = L('__sincumple') === '1' ? [] : [{ id: 'c1', nombre: 'Beto', apellido: null, avatar_url: null, dia: +cumple.slice(8), mes: +cumple.slice(5, 7), enDias: cumple === hoy ? 0 : 1 }]
  const songs = [['sg1', 'Cuán grande es Él', 'G', 72], ['sg2', 'Sublime gracia', 'D', 68], ['sg3', 'Tú eres roca', 'A', null], ['sg4', 'Otra canción', 'C', 80]].map(([id, nombre, t, b]) => ({ id, nombre, artista: 'Artista', tono_original: t, bpm: b }))
  window.fetch = async (input, init) => {
    const u = typeof input === 'string' ? input : (input.url || String(input)), m = ((init && init.method) || 'GET').toUpperCase()
    // «Confirmo» / «No puedo» (con la regla de la base 037c): confirmar declina las PENDIENTES del mismo servicio que chocan, con motivo «conflict» y el equipo por el que se declinaron
    if (u.startsWith('/api/confirm-rsvp') && m === 'POST') {
      const b = JSON.parse(init.body), e = servicios.find(x => x.invitation && x.invitation.token === b.token)
      if (!e) return j({ error: 'Invitación no encontrada' }, 404)
      if (b.respuesta === 'si') { e.invitation = { ...e.invitation, status: 'confirmado', declined_reason: null }; e.reemplazadaPor = null
        servicios.filter(x => x !== e && x.service.id === e.service.id && x.invitation && x.invitation.status === 'pendiente').forEach(x => { x.invitation = { ...x.invitation, status: 'declinado', declined_reason: 'conflict' }; x.reemplazadaPor = { id: e.team.id, name: e.team.name } }) }
      else e.invitation = { ...e.invitation, status: 'declinado', declined_reason: null }
      return j({ ok: true })
    }
    if (u.startsWith('/api/portal/me')) { const lento = +L('__lento', '0'); if (lento) await new Promise(r => setTimeout(r, lento)); return j({ member: { id: 'm1', nombre: L('__nombre', 'Claudia'), apellido: 'Ruiz', email: "c@x.cl" }, services: servicios, ensayos, equipos: [{ ...tA, posiciones: ['Voces'] }, { ...tM, posiciones: ['Montaje'] }], libraryAccess: L('__sinbiblioteca') !== '1', administracion: L('__modo') === 'admin' ? { destino: '/admin', rol: 'admin' } : L('__modo') === 'lider' ? { destino: '/home', rol: 'lider' } : null, cumpleanos }) }      // __lento=ms: la respuesta tarda (pantalla de arranque)
    if (u.startsWith('/api/all-services')) return j({ services: L('__vacio') === '1' ? [] : [S1, S2, E1, S3] })
    if (u.startsWith('/api/all-songs')) return j({ songs })
    if (u.startsWith('/api/portal/favoritos')) return j({ songIds: L('__sinfav') === '1' ? [] : ['sg1', 'sg2', 'sg3'] })
    if (u.startsWith('/api/portal/bloqueos')) {
      // __equipos=N (1, 3 o 6): cuántos equipos tiene la persona en la hoja «Bloquear fecha»; sin él, los dos de siempre
      const N = +L('__equipos', '0'), mas = [{ id: 'tX1', name: 'Multimedia', color: 'naranja' }, { id: 'tX2', name: 'Sonido', color: 'violeta' }, { id: 'tX3', name: 'Bienvenida', color: 'fucsia' }, { id: 'tX4', name: 'Cámaras', color: 'cielo' }]
      const equiposB = N === 1 ? [tA] : N === 3 ? [tA, tM, tP] : N === 6 ? [tA, tM, tP, mas[0], mas[1], mas[2]] : [tA, tM]
      return j({ blocks: [{ id: 'b1', blocked_date: diaChile(1), team_id: 'tA', member_id: 'm1' }], teams: equiposB })
    }
    if (u.startsWith('/api/portal/cancion?')) return j({ song: { id: 'sg1', nombre: 'Cuán grande es Él', original_title: 'How Great Is Our God', autor: 'Chris Tomlin', traductor: 'Ana Ruiz', ccli: '4348399', copyright: '© 2004 Alletrop Music', letra: 'VERSO 1:\\nEl esplendor de un rey\\nvestido en majestad\\nla tierra alegre está\\n\\nCORO:\\nCuán grande es Él\\ncuán grande es Él\\ncantará mi corazón\\n\\nVERSO 2:\\nDía a día él nos da\\nsu luz y su verdad' }, adjuntos: [], audios: [], acordes: acordesMock() })
    // Chats (estilo de chats): resumen, hilos, envío y presencia, con datos de ejemplo. Sin esto la pestaña Chats saldría vacía en las capturas.
    if (u.startsWith('/api/portal/chat/presencia')) return j({ ok: true })
    if (u.startsWith('/api/portal/chat')) {
      const a = (dia, hhmm) => new Date(diaChile(dia) + 'T' + hhmm + ':00Z').toISOString()      // horas fijas (UTC) para que las capturas no dependan del reloj
      const ana = { nombre: 'Ana', avatar_url: null }, jairo = { nombre: 'Jairo', avatar_url: null }, yo = { nombre: 'Claudia', avatar_url: null }
      const hilos = {
        team: [{ id: 'g1', member_id: 'm2', content: 'Buen domingo familia, recuerden llegar a las 9:30 para la pasada de sonido', created_at: a(-1, '13:00'), member: ana },
               { id: 'g2', member_id: 'm3', content: 'Yo llevo los cables extra', created_at: a(-1, '13:05'), member: jairo },
               { id: 'g3', member_id: 'm1', content: 'Perfecto, gracias a los dos', created_at: a(-1, '13:10'), member: yo },
               { id: 'g4', member_id: 'm3', content: 'asdad', created_at: a(0, '12:00'), member: jairo }],
        s1: [{ id: 's1a', member_id: 'm2', content: '¿Quién trae el cable del bajo?', created_at: a(0, '11:00'), member: ana },
             { id: 's1b', member_id: 'm3', content: 'Yo lo llevo', created_at: a(0, '11:05'), member: jairo }],
        e1: [{ id: 'e1a', member_id: 'm1', content: 'Listo, nos vemos en el ensayo', created_at: a(-1, '20:00'), member: yo }],
        dm_m1_m2: [{ id: 'd1', member_id: 'm2', content: 'Gracias por avisar', created_at: a(-2, '14:00'), member: ana },
                   { id: 'd2', member_id: 'm1', content: 'De nada, nos vemos el domingo', created_at: a(-2, '14:05'), member: yo }],
      }
      const url = new URL(u, 'http://x'), q = url.searchParams.get('chat')
      if (init && init.method === 'POST') return j({ message: { id: 'nuevo', member_id: 'm1', content: 'enviado', created_at: new Date().toISOString() } })
      if (q) return j({ messages: hilos[q] || [] })
      const ult = id => { const l = hilos[id]; const m = l && l[l.length - 1]; return m ? { content: m.content, created_at: m.created_at, memberId: m.member_id, memberName: m.member.nombre } : null }
      return j({ orgNombre: 'Áncora', people: [{ id: 'm2', nombre: 'Ana', apellido: 'Mora', avatar_url: null }, { id: 'm3', nombre: 'Jairo', apellido: 'Toro', avatar_url: null }, { id: 'm4', nombre: 'Pedro', apellido: 'Soto', avatar_url: null }],
        chats: [{ id: 'team', kind: 'team', partnerId: null, last: ult('team') }, { id: 's1', kind: 'service', partnerId: null, last: ult('s1') }, { id: 'e1', kind: 'service', partnerId: null, last: ult('e1') }, { id: 'dm_m1_m2', kind: 'dm', partnerId: 'm2', last: ult('dm_m1_m2') }] })
    }
    if (u.startsWith('/api/portal/')) return j({ ok: true })
    return original(input, init)
  }
})()`
