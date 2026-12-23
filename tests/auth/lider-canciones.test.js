// Etapa 8: quién edita las canciones. Las RUTAS reales con la AUTORIZACIÓN real (lib/auth/authorize.ts) y una base simulada con datos inventados. Siete personas: líder de un equipo activo con biblioteca, líder de otro equipo, líder de un equipo
// archivado, voluntario del equipo con biblioteca, administrador, líder de otra organización y nadie con sesión. Correr: `npm run test:auth`.
const { assert, db, ID, mundo, estado, prueba, terminar, correr, stubs, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder'
const real = n => require(resolver(path.join(RAIZ, n))), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
stubs['next/server'].NextResponse.json = (b, init) => ({ status: (init && init.status) || 200, body: JSON.parse(JSON.stringify(b)), headers: (init && init.headers) || {} })
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ORG2 = U(900), ARCH = U(23), CANCION = U(700), AJENA = U(701), NO_HAY = U(799), T2 = U(901)
const QUIEN = { alabanza: 'lider.alabanza@ejemplo.test', otro: 'lider.otro@ejemplo.test', archivado: 'lider.archivado@ejemplo.test', voluntario: 'voluntario@ejemplo.test', admin: 'admin@ejemplo.test', ajeno: 'lider.ajeno@ejemplo.test', nadie: null }
let sesion = null, rpcRoto = false; const subidas = []
const dbAdmin = () => { const { createAdminSupabase } = base; return { ...createAdminSupabase(), storage: { from: b => ({ upload: async (r, _x, o) => { subidas.push({ b, r, o }); return { error: null } }, getPublicUrl: r => ({ data: { publicUrl: `https://archivos.test/${b}/${r}` } }) }) } } }
const base = stubs['@/lib/supabase/admin']; stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => { const a = dbAdmin(), from = a.from; return { ...a, from: t => { const q = from(t); if (t !== 'songs') return q; const ins = q.insert; q.insert = v => db.songs.some(s => s.id === v.id) ? { select: () => ({ single: async () => ({ data: null, error: { code: '23505' } }) }) } : ins(v); return q } } } }
stubs['@/lib/supabase-server'] = { createServerSupabase: () => ({ auth: { getUser: async () => ({ data: { user: sesion ? { email: sesion } : null } }) }, rpc: async (fn, a) => { assert.equal(fn, 'is_org_admin'); if (rpcRoto) return { data: null, error: { message: 'x' } }; return { data: db.organization_members.some(o => o.organization_id === a.p_organization_id && ['owner', 'admin'].includes(o.role) && (db.members.find(m => m.id === o.person_id) || {}).email === a.p_email) } } }) }
const R = { lista: real('app/api/admin/canciones/route'), publicar: real('app/api/admin/canciones/publicar/route'), caratula: real('app/api/admin/canciones/caratula/route'), datos: real('app/api/admin/canciones/datos/route'), acordes: real('app/api/admin/canciones/acordes/route'), versiones: real('app/api/admin/canciones/versiones/route'), youtube: real('app/api/admin/youtube-oembed/route') }
const { CAMPOS_DATOS } = real('lib/admin/datosCancion')
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)])
const fila = (id, org, extra) => ({ ...Object.fromEntries(CAMPOS_DATOS.map(k => [k, null])), id, organization_id: org, nombre: 'Canción inventada', artista: '', tono_original: 'G', letra: '[Verso]\nuna línea inventada', publicada: false, archived_at: null, default_arrangement: null, ...extra })
function preparar() {
  mundo(); estado.fallan.clear(); estado.escrituras.length = 0; subidas.length = 0; rpcRoto = false; sesion = null
  db.teams.forEach(t => { t.library_access = t.id === ID.TA || t.id === ARCH }); db.teams.push({ id: T2, name: 'Alabanza', organization_id: ORG2, archived_at: null, library_access: true })
  const p = (k, org, team, lider) => { db.members.push({ id: 'm-' + k, nombre: k, apellido: 'Prueba', email: QUIEN[k], organization_id: org }); if (team) db.team_members.push({ id: 'tm-' + k, member_id: 'm-' + k, team_id: team, is_leader: lider, organization_id: org }) }
  p('alabanza', ID.ORG, ID.TA, true); p('otro', ID.ORG, ID.TT, true); p('archivado', ID.ORG, ARCH, true); p('voluntario', ID.ORG, ID.TA, false); p('admin', ID.ORG, null, false); p('ajeno', ORG2, T2, true)
  db.organization_members.push({ person_id: 'm-admin', organization_id: ID.ORG, role: 'admin' })
  db.songs = [fila(CANCION, ID.ORG), fila(AJENA, ORG2), fila(U(702), ID.ORG, { nombre: 'Archivada', archived_at: '2026-01-01' })]; db.song_sections = []; db.song_section_variants = []; db.song_text_backups = []
}
const req = (body, url = 'https://x.test/?id=' + CANCION) => ({ json: async () => body, nextUrl: new URL(url), url, headers: { get: () => null }, formData: async () => ({ get: () => body }) })
const datosDe = id => { const c = db.songs.find(s => s.id === id) || fila(id, ID.ORG); return { songId: id, antes: Object.fromEntries(CAMPOS_DATOS.map(k => [k, c[k]])), cambios: { artista: 'Artista nuevo' } } }
const PEDIDOS = {
  'ver la lista': () => R.lista.GET(), crear: () => R.lista.POST(req({ datos: { nombre: 'Nueva inventada', tono_original: 'Bb' } })), publicar: () => R.publicar.POST(req({ songId: CANCION })),
  'guardar los datos': () => R.datos.POST(req(datosDe(CANCION))), 'subir la carátula': () => R.caratula.POST(req(new Blob([PNG]))), 'leer para editar': () => R.acordes.GET(req(null)), 'ver las versiones': () => R.versiones.GET(req(null)),
}
const con = async (quien, f) => { sesion = QUIEN[quien]; const r = await f(); sesion = null; return r }
correr(async () => {
  for (const quien of ['alabanza', 'admin']) await prueba(`${quien}: todo lo de editar le responde 200`, async () => {
    for (const [n, f] of Object.entries(PEDIDOS)) { preparar(); const r = await con(quien, f); assert.equal(r.status, 200, `${n}: ${r.status} ${JSON.stringify(r.body)}`) }
  })
  for (const [quien, estado_] of [['otro', 403], ['archivado', 403], ['voluntario', 403], ['ajeno', 403], ['nadie', 401]]) await prueba(`${quien}: el servidor lo rechaza (${estado_}) y no se escribe nada`, async () => {
    for (const [n, f] of Object.entries(PEDIDOS)) {
      if (quien === 'ajeno' && ['ver la lista', 'crear', 'subir la carátula'].includes(n)) continue      // en SU organización sí puede: se comprueba aparte
      preparar(); const r = await con(quien, f); assert.equal(r.status, estado_, n); assert.deepEqual(Object.keys(r.body), ['error'], n); assert.equal(estado.escrituras.length, 0, n); assert.equal(subidas.length, 0, n)
    }
    preparar(); const v = await con(quien, () => R.versiones.POST(req({ songId: CANCION, version: U(1), base: null, baseOrden: [] }))); assert.ok(v.status === estado_ || v.status === 400, 'versiones'); const y = await con(quien, () => R.youtube.POST(req({ url: 'x' }))); assert.equal(y.status, estado_, 'youtube')
  })
  await prueba('otra organización: cada quien ve y crea solo en la suya; la canción ajena responde 403 y una que no existe también', async () => {
    preparar(); assert.deepEqual((await con('ajeno', PEDIDOS['ver la lista'])).body.canciones.map(c => c.id), [AJENA])
    const c = await con('ajeno', PEDIDOS.crear); assert.equal(c.status, 200); assert.equal(db.songs.find(s => s.id === c.body.cancion.id).organization_id, ORG2)
    for (const id of [AJENA, NO_HAY]) { preparar(); for (const f of [() => R.publicar.POST(req({ songId: id })), () => R.datos.POST(req(datosDe(id)))]) { const r = await con('alabanza', f); assert.ok([403, 404].includes(r.status), String(r.status)); assert.equal(estado.escrituras.length, 0) } }
    preparar(); assert.equal((await con('alabanza', () => R.publicar.POST(req({ songId: AJENA })))).status, 403)
  })
  await prueba('la regla es la marca del equipo, no su nombre: sin `library_access` el líder de «Alabanza» no entra; con otro nombre y la marca, sí', async () => {
    preparar(); db.teams.find(t => t.id === ID.TA).library_access = false; assert.equal((await con('alabanza', PEDIDOS.publicar)).status, 403)
    preparar(); const t = db.teams.find(x => x.id === ID.TT); t.library_access = true; t.name = 'Cualquiera'; assert.equal((await con('otro', PEDIDOS.publicar)).status, 200)
  })
  await prueba('si no se puede comprobar el rol, se cierra: 503 y nada escrito', async () => {
    for (const tabla of ['team_members', 'teams']) { preparar(); estado.fallan.add(tabla); const r = await con('alabanza', PEDIDOS.publicar); assert.equal(r.status, 503, tabla); assert.equal(estado.escrituras.length, 0) }
    preparar(); rpcRoto = true; assert.equal((await con('voluntario', PEDIDOS.publicar)).status, 403)
  })
  await prueba('la lista trae los borradores y no las archivadas', async () => { preparar(); const l = (await con('alabanza', PEDIDOS['ver la lista'])).body.canciones; assert.deepEqual(l.map(c => c.id), [CANCION]); assert.equal(l[0].publicada, false) })
  await prueba('crear: siempre borrador, sin letra y en la organización de la sesión; no se cuelan otras columnas', async () => {
    preparar(); const r = await con('alabanza', () => R.lista.POST(req({ id: U(710), datos: { nombre: 'Nueva', bpm: 72 } }))); assert.equal(r.status, 200)
    const s = db.songs.find(x => x.id === U(710)); assert.equal(s.publicada, false); assert.equal(s.letra, null); assert.equal(s.organization_id, ID.ORG); assert.equal(s.bpm, 72)
    for (const malo of [{ datos: { nombre: 'x', publicada: true } }, { datos: { nombre: 'x', organization_id: ORG2 } }, { datos: { nombre: 'x', archived_at: 'y' } }, { datos: { nombre: ' ' } }, { datos: {} }, { datos: { nombre: 'x', tono_original: 'H' } }, { datos: { nombre: 'x' }, organization_id: ORG2 }, { id: 'no', datos: { nombre: 'x' } }, { reintento: true, datos: { nombre: 'x' } }, null]) { preparar(); assert.equal((await con('alabanza', () => R.lista.POST(req(malo)))).status, 400, JSON.stringify(malo)); assert.equal(estado.escrituras.length, 0) }
  })
  await prueba('crear dos veces con el mismo id no duplica: 409 «existe»; el reintento pone al día los datos, y nunca los de otra organización', async () => {
    preparar(); const pide = (id, extra) => con('alabanza', () => R.lista.POST(req({ id, datos: { nombre: 'Otra vez' }, ...extra }))), n = db.songs.length
    const r = await pide(CANCION); assert.equal(r.status, 409); assert.equal(r.body.campo, 'existe'); assert.equal(db.songs.length, n)
    assert.equal((await pide(CANCION, { reintento: true })).status, 200); assert.equal(db.songs.find(s => s.id === CANCION).nombre, 'Otra vez'); assert.equal(db.songs.length, n)
    assert.equal((await pide(AJENA, { reintento: true })).status, 409); assert.equal(db.songs.find(s => s.id === AJENA).nombre, 'Canción inventada')
  })
  await prueba('publicar solo cambia `publicada`; la carátula se guarda con nombre nuevo, en la carpeta de su organización, y solo si es una imagen', async () => {
    preparar(); await con('alabanza', PEDIDOS.publicar); assert.deepEqual(estado.escrituras.map(e => [e.tabla, e.op, e.valor]), [['songs', 'update', { publicada: true }]])
    preparar(); const r = await con('alabanza', PEDIDOS['subir la carátula']); assert.equal(subidas[0].b, 'song-covers'); assert.ok(subidas[0].r.startsWith(ID.ORG + '/') && subidas[0].r.endsWith('.png')); assert.equal(subidas[0].o.upsert, false); assert.ok(r.body.url.includes(subidas[0].r))
    assert.equal((await con('alabanza', () => R.caratula.POST(req(new Blob([Buffer.from('<svg></svg>')]))))).status, 400); assert.equal((await con('alabanza', () => R.caratula.POST(req(new Blob([Buffer.alloc(3 * 1024 * 1024 + 1)]))))).status, 413); assert.equal(subidas.length, 1)
  })
  await prueba('ninguna ruta de canciones archiva, elimina ni despublica', async () => {
    for (const r of ['', 'publicar/', 'caratula/', 'datos/', 'acordes/', 'versiones/']) { const t = leer(`app/api/admin/canciones/${r}route.ts`); assert.ok(!/export async function (DELETE|PUT|PATCH)/.test(t), r); assert.ok(!/archived_at:|from\('songs'\)\.delete/.test(t), r) }
  })
  await prueba('pantalla del líder: la de Canciones, en modo líder; sin archivar, eliminar ni adjuntar; el botón de Inicio sale solo si el servidor lo dice; el escritorio no la tiene', async () => {
    const pag = leer('app/home/canciones/page.tsx'), panel = leer('components/canciones/CancionesPanel.tsx'), home = leer('app/home/page.tsx')
    assert.match(pag, /<CancionesPanel lider isAdmin /); assert.match(pag, /else if \(telefono === false\) router\.replace\('\/home'\)/); assert.match(pag, /r\.status === 401 \|\| r\.status === 403\) \{ setNegado\(true\)/); assert.match(pag, /\{listo && !negado && /); assert.ok(!/supabase\.from/.test(pag))
    assert.match(panel, /onArchivar=\{lider \? undefined/); assert.match(panel, /onEliminar=\{lider \? undefined/); assert.match(panel, /\{!lider && <>\s*<div className="anc-rowMenuSep"\/>[\s\S]{0,260}archiveSong[\s\S]{0,160}deleteSong/); assert.match(panel, /isAdmin=\{isAdmin && !lider\} soloLeer=\{lider\}/); assert.match(panel, /\{!soloLeer && <button className=\"anc-rowMore\"/); assert.match(panel, /\{!soloLeer && \(\(\) => \{\s*const invite/); assert.match(panel, /\{!soloLeer && <div style=\{\{display:'flex',gap:8,marginTop:10\}\}>\s*<label/); assert.match(panel, /onSubirArchivos=\{lider \? undefined/); assert.match(panel, /sinAdjuntos=\{lider\}/)
    assert.match(home, /onCanciones: detalle\?\.editaCanciones \? /); assert.match(leer('app/api/lider/inicio/route.ts'), /if \(yo\?\.status === 'found' && await lideraConBiblioteca\(.*\.catch\(\(\) => false\)\) entrega\.editaCanciones = true/)
  })
  await prueba('en teléfono, crear, publicar, los datos y la carátula no escriben directo en la base', async () => {
    for (const f of ['NuevaCancionMovil', 'FichaDatosHoja', 'importar/ImportarCancion']) assert.ok(!/supabase\.(from|storage)/.test(leer(`components/canciones/${f}.tsx`)), f)
    assert.match(leer('components/canciones/CancionesPanel.tsx'), /const bien = telefono \? await publicarCancion\(id\) : /)
  })
  terminar(); process.exit(0)
})
