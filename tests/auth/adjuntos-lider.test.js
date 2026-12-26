// Adjuntos de una canción en teléfono (/api/admin/canciones/adjuntos): la ruta REAL con la autorización real y las siete personas, sobre una base y un almacenamiento simulados. Lo central: la fila y el archivo van juntos aunque falle o se corte CUALQUIER paso. Datos inventados; sin red. Correr: `npm run test:auth`.
const { assert, db, ID, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
const real = n => require(resolver(path.join(RAIZ, n))), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ORG2 = U(900), ARCH = U(23), CANCION = U(700), OTRA = U(702), AJENA = U(701), T2 = U(901), FILA = U(800), MB = 1024 * 1024
const QUIEN = { alabanza: 'lider.alabanza@ejemplo.test', otro: 'lider.otro@ejemplo.test', archivado: 'lider.archivado@ejemplo.test', voluntario: 'voluntario@ejemplo.test', admin: 'admin@ejemplo.test', ajeno: 'lider.ajeno@ejemplo.test', nadie: null }
let sesion = null, paso = 0, corte = null      // corte = { en, modo }: 'antes' = ese paso falla sin hacerse; 'despues' = se hace y se pierde la respuesta; 'muere' = desde ahí nada más corre
const caja = new Map(), clave = (b, r) => b + '|' + r, FALLO = { data: null, error: { message: 'se cortó' } }
const externo = async hacer => { const n = ++paso; if (corte) { if (corte.modo === 'muere' && n >= corte.en) throw Error('murió'); if (corte.modo === 'antes' && n === corte.en) return FALLO; if (corte.modo === 'despues' && n === corte.en) { await hacer(); return FALLO } } return hacer() }
const NO = { data: null, error: { message: 'Object not found', statusCode: '404' } }, base = stubs['@/lib/supabase/admin'].createAdminSupabase
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => ({
  from: t => { const q = base().from(t); if (t !== 'song_attachments') return q
    q.insert = v => ({ then: (a, b) => externo(async () => v.id && db.song_attachments.some(f => f.id === v.id) ? { data: null, error: { code: '23505', message: 'dup' } } : (db.song_attachments.push({ id: U(5000 + db.song_attachments.length), ...v }), estado.escrituras.push({ tabla: t, op: 'insert' }), { data: null, error: null })).then(a, b) })
    const del = q.delete; q.delete = () => { const d = del(), then = d.then.bind(d); d.then = (a, b) => externo(() => new Promise((x, y) => then(x, y))).then(a, b); return d }
    return q },
  storage: { from: b => ({
    createSignedUploadUrl: r => externo(async () => ({ data: { signedUrl: `https://almacen.test/subir/${b}/${r}`, token: 't', path: r }, error: null })),
    createSignedUrl: (r, ttl) => externo(async () => caja.has(clave(b, r)) ? { data: { signedUrl: `https://almacen.test/${b}|${r}?ttl=${ttl}` }, error: null } : NO),
    move: (a, z) => externo(async () => { if (!caja.has(clave(b, a)) || caja.has(clave(b, z))) return NO; caja.set(clave(b, z), { ...caja.get(clave(b, a)), t: Date.now() }); caja.delete(clave(b, a)); return { data: {}, error: null } }),
    remove: rs => externo(async () => { rs.forEach(r => caja.delete(clave(b, r))); return { data: [], error: null } }),
    list: d => externo(async () => ({ data: Array.from(caja).filter(([k]) => k.startsWith(`${b}|${d}/`)).map(([k, v]) => ({ name: k.split('/').pop(), updated_at: new Date(v.t).toISOString() })), error: null })),
  }) } }) }
global.fetch = async (u, o) => { const k = decodeURIComponent(String(u).replace('https://almacen.test/', '').split('?')[0]), f = caja.get(k); if (!f) return new Response('', { status: 404 }); assert.equal(o.headers.Range, 'bytes=0-1023'); let dado = false; const cuerpo = new ReadableStream({ pull(c) { if (dado) c.close(); else { dado = true; c.enqueue(new Uint8Array(f.bytes)) } }, cancel: () => new Promise(() => {}) }, { highWaterMark: 0 })      // cancelar no termina nunca, como en Next
  if (f.bytes.length < 1024) f.bytes = Buffer.concat([f.bytes, Buffer.alloc(2000)])
  return new Response(cuerpo, { status: 206, headers: { 'content-range': `bytes 0-1023/${f.tamano}`, 'content-type': f.tipo } }) }
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => ({ data: { user: sesion ? { email: sesion } : null } }) }, rpc: async (_f, a) => ({ data: db.organization_members.some(o => o.organization_id === a.p_organization_id && ['owner', 'admin'].includes(o.role) && (db.members.find(m => m.id === o.person_id) || {}).email === a.p_email) }) }) }
const Ruta = real('app/api/admin/canciones/adjuntos/route'), L = real('lib/admin/adjuntosCancion')
const BYTES = { pdf: Buffer.from('%PDF-1.7 inventado'), mp3: Buffer.from('ID3 inventado'), png: Buffer.concat([Buffer.from([0x89]), Buffer.from('PNG inventado')]) }, TIPO = { pdf: 'application/pdf', mp3: 'audio/mpeg', png: 'image/png' }
const poner = (b, r, ext = 'pdf', o = {}) => caja.set(clave(b, r), { bytes: BYTES[ext], tamano: 5000, tipo: TIPO[ext], t: Date.now(), ...o })
const VIEJO = `${CANCION}/1700000000000-hoja.pdf`
function preparar() {
  mundo(); estado.fallan.clear(); estado.escrituras.length = 0; sesion = null; corte = null; paso = 0; caja.clear()
  db.teams.forEach(t => { t.library_access = t.id === ID.TA || t.id === ARCH }); db.teams.push({ id: T2, name: 'Alabanza', organization_id: ORG2, archived_at: null, library_access: true })
  const p = (k, org, team, lider) => { db.members.push({ id: 'm-' + k, nombre: k, apellido: 'Prueba', email: QUIEN[k], organization_id: org }); if (team) db.team_members.push({ id: 'tm-' + k, member_id: 'm-' + k, team_id: team, is_leader: lider, organization_id: org }) }
  p('alabanza', ID.ORG, ID.TA, true); p('otro', ID.ORG, ID.TT, true); p('archivado', ID.ORG, ARCH, true); p('voluntario', ID.ORG, ID.TA, false); p('admin', ID.ORG, null, false); p('ajeno', ORG2, T2, true)
  db.organization_members.push({ person_id: 'm-admin', organization_id: ID.ORG, role: 'admin' })
  db.songs = [[CANCION, ID.ORG], [OTRA, ID.ORG], [AJENA, ORG2]].map(([id, org]) => ({ id, organization_id: org, nombre: 'Canción inventada', tono_original: 'G', letra: '', publicada: true, archived_at: null, default_arrangement: null })); db.song_sections = []; db.song_section_variants = []; db.song_text_backups = []
  db.song_attachments = [{ id: FILA, song_id: CANCION, kind: 'pdf', url: VIEJO, filename: 'hoja.pdf', size: 5000, bucket: 'song-attachments', uploaded_by: null, created_at: '2026-01-01' }]; poner('song-attachments', VIEJO)
}
const pedir = async (quien, cuerpo) => { sesion = QUIEN[quien]; const r = await Ruta.POST({ json: async () => cuerpo }); sesion = null; return r }, lista = async (quien, id = CANCION) => { sesion = QUIEN[quien]; const r = await Ruta.GET({ nextUrl: new URL('https://x.test/?id=' + id) }); sesion = null; return r }
const subir = async (nombre = 'partitura nueva.pdf', o = {}) => { const ext = nombre.split('.').pop(), f = await pedir('alabanza', { accion: 'firmar', songId: CANCION, nombre, tamano: 5000 }); assert.equal(f.status, 200, JSON.stringify(f.body)); poner(ext === 'mp3' ? 'song-audio' : 'song-attachments', f.body.ruta, ext, o); return { accion: 'confirmar', songId: CANCION, ruta: f.body.ruta, nombre } }
const pendientes = () => Array.from(caja.keys()).filter(k => k.includes('/pendiente/')), enSuLugar = () => Array.from(caja.keys()).filter(k => !k.includes('/pendiente/')).sort(), filas = () => db.song_attachments.filter(f => f.kind !== 'link').map(f => clave(f.bucket || 'song-attachments', f.url)).sort()
const juntos = t => { assert.deepEqual(enSuLugar(), filas(), t); assert.equal(pendientes().length, 0, t + ': nada a medias') }
const TARDE = () => Date.now() + 4 * 3600 * 1000, foto = () => JSON.stringify([db.song_attachments, Array.from(caja.keys())])

correr(async () => {
  for (const quien of ['alabanza', 'admin']) await prueba(`${quien}: ve la lista, abre, sube, agrega un enlace y quita`, async () => {
    preparar(); let r = await lista(quien); assert.equal(r.status, 200); assert.deepEqual(r.body.adjuntos.map(a => [a.id, a.url]), [[FILA, '']], 'la ruta del archivo no sale del servidor')
    r = await pedir(quien, { accion: 'abrir', songId: CANCION, id: FILA }); assert.equal(r.status, 200); assert.ok(r.body.url.includes('hoja.pdf') && r.body.url.includes('ttl=300')); assert.equal(estado.escrituras.length, 0)
    r = await pedir(quien, { accion: 'firmar', songId: CANCION, nombre: 'Canción (final).PDF', tamano: 5000 }); assert.equal(r.status, 200); assert.match(r.body.ruta, new RegExp(`^${CANCION}/pendiente/\\d+-Cancion-final\\.pdf$`)); poner('song-attachments', r.body.ruta)
    r = await pedir(quien, { accion: 'confirmar', songId: CANCION, ruta: r.body.ruta, nombre: 'Canción (final).PDF' }); assert.equal(r.status, 200, JSON.stringify(r.body)); juntos('subir'); const f = db.song_attachments[1]; assert.equal(f.uploaded_by, 'm-' + quien); assert.equal(f.filename, 'Canción (final).PDF'); assert.equal(f.size, 5000); assert.equal(f.kind, 'pdf')
    assert.equal((await pedir(quien, { accion: 'enlace', songId: CANCION, url: 'https://ejemplo.test/x', nombre: 'Referencia' })).status, 200); assert.equal((await pedir(quien, { accion: 'abrir', songId: CANCION, id: db.song_attachments[2].id })).body.url, 'https://ejemplo.test/x')
    assert.equal((await pedir(quien, { accion: 'quitar', songId: CANCION, id: FILA })).status, 200); juntos('quitar'); assert.ok(!caja.has(clave('song-attachments', VIEJO)))
  })
  for (const [quien, espera] of [['otro', 403], ['archivado', 403], ['voluntario', 403], ['ajeno', 403], ['nadie', 401]]) await prueba(`${quien}: el servidor lo rechaza (${espera}) en todo y no cambia nada`, async () => {
    const p = `${CANCION}/pendiente/1700000000001-x.pdf`
    for (const c of [{ accion: 'firmar', nombre: 'x.pdf', tamano: 10 }, { accion: 'confirmar', ruta: p, nombre: 'x.pdf' }, { accion: 'descartar', ruta: p }, { accion: 'enlace', url: 'https://ejemplo.test', nombre: 'x' }, { accion: 'abrir', id: FILA }, { accion: 'quitar', id: FILA }, null]) {
      preparar(); poner('song-attachments', p); const h = foto(), r = c ? await pedir(quien, { songId: CANCION, ...c }) : await lista(quien); assert.equal(r.status, espera, JSON.stringify(c)); assert.deepEqual(Object.keys(r.body), ['error']); assert.equal(foto(), h); assert.equal(paso, 0, 'ni siquiera se tocó el almacenamiento')
    }
  })
  await prueba('un adjunto de otra canción no se abre ni se quita; una ruta que no es de esta canción se rechaza', async () => {
    preparar(); const h = foto(); assert.equal((await pedir('alabanza', { accion: 'abrir', songId: OTRA, id: FILA })).status, 404); assert.equal((await pedir('alabanza', { accion: 'quitar', songId: OTRA, id: FILA })).status, 200); assert.equal(foto(), h, 'quitar el de otra canción no hace nada')
    for (const ruta of [VIEJO, `${AJENA}/pendiente/1700000000001-x.pdf`, `${CANCION}/pendiente/../${AJENA}/x.pdf`, `${CANCION}/pendiente/1700000000001-x.mp3`, `${ORG2}/${CANCION}/pendiente/1700000000001-x.mp3`, `${CANCION}/pendiente/a/1700000000001-x.pdf`, `${CANCION}/pendiente/nombre raro.pdf`, 'x']) for (const accion of ['confirmar', 'descartar']) { const r = await pedir('alabanza', { accion, songId: CANCION, ruta, nombre: 'x.' + ruta.split('.').pop() }); assert.equal(r.status, 400, accion + ' ' + ruta); assert.equal(foto(), h) }
    for (const malo of [null, {}, { accion: 'borrar' }, { accion: 'constructor' }, { accion: 'quitar', id: 'x' }, { accion: 'firmar', nombre: 'x.pdf', tamano: 0 }, { accion: 'firmar', nombre: '', tamano: 5 }, { accion: 'enlace', url: 'javascript:alert(1)', nombre: 'x' }, { accion: 'enlace', url: 'nada', nombre: 'x' }]) { const r = await pedir('alabanza', malo && { songId: CANCION, ...malo }); assert.equal(r.status, 400, JSON.stringify(malo)); assert.equal(foto(), h) }
  })
  await prueba('los mismos límites, comprobados con el archivo GUARDADO: tamaño, tipo y contenido; lo rechazado se borra', async () => {
    preparar(); for (const [nombre, tamano, st] of [['x.pdf', 25 * MB, 200], ['x.pdf', 25 * MB + 1, 413], ['x.mp3', 20 * MB, 200], ['x.mp3', 20 * MB + 1, 413], ['x.exe', 10, 400], ['x.svg', 10, 400], ['x', 10, 400]]) assert.equal((await pedir('alabanza', { accion: 'firmar', songId: CANCION, nombre, tamano })).status, st, nombre + tamano)
    for (const [n, o] of [['x.pdf', { tamano: 25 * MB + 1 }], ['x.pdf', { bytes: Buffer.from('<html>') }], ['x.pdf', { tipo: 'text/html' }], ['x.mp3', { tamano: 20 * MB + 1 }], ['x.png', { bytes: BYTES.pdf }]]) { preparar(); const r = await pedir('alabanza', await subir(n, o)); assert.equal(r.status, 400, n); juntos(n); assert.equal(db.song_attachments.length, 1) }
    preparar(); assert.equal((await pedir('alabanza', await subir('ensayo.mp3'))).status, 200); juntos('audio'); const a = db.song_attachments[1]; assert.equal(a.bucket, 'song-audio'); assert.ok(a.url.startsWith(`${ID.ORG}/${CANCION}/`)); assert.ok((await pedir('alabanza', { accion: 'abrir', songId: CANCION, id: a.id })).body.url.includes('ttl=3600'))
  })
  await prueba('confirmar dos veces no duplica; cancelar borra lo que llegó; confirmar algo que no subió responde 410', async () => {
    preparar(); const c = await subir(); for (let i = 0; i < 3; i++) assert.equal((await pedir('alabanza', c)).status, 200); assert.equal(db.song_attachments.length, 2); juntos('repetido')
    preparar(); const e = await subir(); sesion = QUIEN.alabanza; const dos = await Promise.all([1, 2].map(() => Ruta.POST({ json: async () => e }))); sesion = null; assert.deepEqual(dos.map(r => r.status), [200, 200]); assert.equal(db.song_attachments.length, 2, 'a la vez, tampoco'); juntos('a la vez')
    const d = await subir('otra.pdf'); assert.equal((await pedir('alabanza', { ...d, accion: 'descartar' })).status, 200); juntos('cancelado'); const r = await pedir('alabanza', d); assert.equal(r.status, 410); assert.equal(r.body.campo, 'archivo'); juntos('410')
  })
  await prueba('SUBIR: si falla o se corta cualquier paso, reintentar deja la fila y el archivo juntos, sin duplicar; y sin reintentar, el repaso lo arregla', async () => {
    let probados = 0
    for (const modo of ['antes', 'despues', 'muere']) for (let en = 1; en <= 12; en++) for (const reintenta of [true, false]) {
      preparar(); const c = await subir(); paso = 0; corte = { en, modo }; const r = await pedir('alabanza', c), hubo = paso >= en; corte = null; if (!hubo) continue; probados++
      const t = `${modo} ${en} ${reintenta}`; if (r.status === 200) assert.equal(db.song_attachments.length, 2, t); else if (modo !== 'muere') assert.equal(db.song_attachments.length, 1, t + ': si dice que falló, no quedó una fila')
      if (reintenta) { const r2 = await pedir('alabanza', c); assert.equal(r2.status, 200, t); assert.equal(db.song_attachments.length, 2, t); juntos(t) }
      else { sesion = null; await L.repasar(stubs['@/lib/supabase/admin'].createAdminSupabase(), { songId: CANCION, orgId: ID.ORG }, TARDE()); juntos(t + ' repaso') }
    }
    assert.equal(probados, 18, String(probados))
  })
  await prueba('QUITAR: si falla o se corta cualquier paso, nunca queda la fila sin su archivo ni el archivo sin su fila; reintentar termina', async () => {
    let probados = 0
    for (const modo of ['antes', 'despues', 'muere']) for (let en = 1; en <= 12; en++) for (const reintenta of [true, false]) {
      preparar(); const c = { accion: 'quitar', songId: CANCION, id: FILA }; corte = { en, modo }; const r = await pedir('alabanza', c), hubo = paso >= en; corte = null; if (!hubo) continue; probados++
      const t = `${modo} ${en} ${reintenta}`; if (r.status === 200) assert.equal(db.song_attachments.length, 0, t); else if (modo !== 'muere') { assert.equal(db.song_attachments.length, 1, t); assert.ok(caja.has(clave('song-attachments', VIEJO)), t + ': «sigue aquí» es verdad') }
      if (db.song_attachments.length) { const a = await pedir('alabanza', { accion: 'abrir', songId: CANCION, id: FILA }); assert.equal(a.status, 200, t + ': si la fila sigue, el archivo abre'); assert.ok(caja.has(clave('song-attachments', VIEJO))) }
      if (reintenta) { assert.equal((await pedir('alabanza', c)).status, 200, t); assert.equal(db.song_attachments.length, 0, t) }
      await L.repasar(stubs['@/lib/supabase/admin'].createAdminSupabase(), { songId: CANCION, orgId: ID.ORG }, TARDE()); juntos(t)
    }
    assert.ok(probados >= 18, String(probados))
  })
  await prueba('un archivo que ya no estaba se puede quitar; uno que otra fila usa no se borra; un enlace no toca el almacenamiento', async () => {
    preparar(); caja.clear(); assert.equal((await pedir('alabanza', { accion: 'quitar', songId: CANCION, id: FILA })).status, 200); assert.equal(db.song_attachments.length, 0)
    preparar(); db.song_attachments.push({ ...db.song_attachments[0], id: U(801), song_id: OTRA }); assert.equal((await pedir('alabanza', { accion: 'quitar', songId: CANCION, id: FILA })).status, 200); assert.ok(caja.has(clave('song-attachments', VIEJO))); assert.equal(db.song_attachments.length, 1)
    preparar(); db.song_attachments.push({ id: U(802), song_id: CANCION, kind: 'link', url: 'https://ejemplo.test', filename: 'x' }); assert.equal((await pedir('alabanza', { accion: 'quitar', songId: CANCION, id: U(802) })).status, 200); juntos('enlace'); assert.equal(paso, 1, 'solo borrar la fila')
  })
  await prueba('el repaso no toca una subida en curso ni otras carpetas; si no puede leer las filas, no borra nada', async () => {
    preparar(); await subir(); const admin = stubs['@/lib/supabase/admin'].createAdminSupabase(), l = { songId: CANCION, orgId: ID.ORG }; poner('song-attachments', `${OTRA}/pendiente/1700000000001-x.pdf`, 'pdf', { t: 1 }); poner('song-attachments', `${CANCION}/suelto.pdf`, 'pdf', { t: 1 }); const h = foto()
    await L.repasar(admin, l); assert.equal(foto(), h, 'subida reciente'); estado.fallan.add('song_attachments'); await L.repasar(admin, l, TARDE()); assert.equal(foto(), h, 'sin poder leer'); estado.fallan.clear()
    await L.repasar(admin, l, TARDE()); assert.equal(pendientes().length, 1, 'la de otra canción sigue'); assert.ok(caja.has(clave('song-attachments', `${CANCION}/suelto.pdf`)), 'un archivo fuera de «pendiente/» nunca se toca')
  })
  await prueba('pantalla: en teléfono todo va por el servidor, quitar pide confirmar y no se puede tocar dos veces; el escritorio sigue como estaba', async () => {
    const p = leer('components/canciones/CancionesPanel.tsx'), c = leer('lib/adjuntosCliente.ts'), i = leer('components/canciones/importar/ImportarCancion.tsx')
    assert.match(p, /cliente: porServidor \? undefined : supabase as any/); assert.match(p, /if \(!it \|\| quitandoId \|\| !\(await confirmar\(TA\.quitarPregunta\(it\.filename \|\| 'archivo'\), \{ accion: TA\.quitar, peligro: true \}\)\)\) return\s+setQuitandoId\(id\)/)
    for (const [f, sigue] of [['async function abrir(', 'supabase.storage'], ['async function addLink(', "supabase.from('song_attachments').insert"], ['async function remove(', "supabase.from('song_attachments').delete"]]) { const x = p.slice(p.indexOf(f)); assert.ok(x.indexOf('if (porServidor) {') > 0 && x.indexOf('if (porServidor) {') < x.indexOf(sigue), f) }
    assert.ok(!/supabase/i.test(c.replace(/\/\/.*/g, '')) && !/supabase/.test(i.replace(/SUPABASE/g, ''))); assert.ok(!/cliente:/.test(i))
  })
  terminar(); process.exit(0)
})
