// scripts/backup.js, corrido DE VERDAD como proceso aparte contra un servidor de mentira en este computador (nunca contra la base real). Reglas:
//  · sin llave de servicio, o con la pública en su lugar: se detiene antes de crear la carpeta y sin hacer ni una petición;
//  · cualquier fallo deja la carpeta con la marca -INCOMPLETO y código de salida 1; solo si todo cuadra la marca desaparece;
//  · la lista se compara con las tablas reales; las páginas van en orden de la clave primaria; el script solo lee; la llave no aparece en la salida ni en los archivos.
// El script se copia a una carpeta temporal con su propio .env.local inventado, así que no puede leer el del proyecto. Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, RAIZ } = require('../portal/_banco')
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http')
const { spawn, execFileSync } = require('child_process')

const fuente = fs.readFileSync(path.join(RAIZ, 'scripts/backup.js'), 'utf8')
const LISTA = Array.from(fuente.slice(fuente.indexOf('const TABLES'), fuente.indexOf(']', fuente.indexOf('const TABLES'))).matchAll(/'([a-z_]+)'/g), m => m[1])
const LLAVE = 'sb_secret_de_mentira_para_la_prueba'
const jwt = role => ['x', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'y'].join('.')

let w, puerto
const nuevo = () => ({
  tablas: new Map([...LISTA, 'song_text_backups'].map(t => [t, { pk: ['id'], filas: [{ id: 'a' }, { id: 'b' }] }])),
  sinDescripcion: false, falla: {}, conteoFinal: {}, tope: 1000, pedidos: [], metodos: new Set(),
})
const servidor = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), t = u.pathname.replace('/rest/v1/', '')
  w.metodos.add(req.method); w.pedidos.push({ t, orden: u.searchParams.get('order'), metodo: req.method })
  const json = (code, b, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(req.method === 'HEAD' ? undefined : JSON.stringify(b)) }
  if (t === '') return w.sinDescripcion ? json(401, { message: 'no' })
    : json(200, { definitions: Object.fromEntries(Array.from(w.tablas, ([n, d]) => [n, { properties: Object.fromEntries(d.pk.map(c => [c, { description: 'Note:\nThis is a Primary Key.<pk/>' }])) }])) })
  const d = w.tablas.get(t)
  if (!d || w.falla[t]) return json(400, { message: 'fallo de prueba' })
  const desde = Number(u.searchParams.get('offset') || 0), pide = Number(u.searchParams.get('limit') || 1e9)
  const pagina = d.filas.slice(desde, desde + Math.min(pide, w.tope))
  const total = req.method === 'HEAD' && w.conteoFinal[t] ? w.conteoFinal[t]() : d.filas.length
  json(200, pagina, { 'content-range': `${pagina.length ? `${desde}-${desde + pagina.length - 1}` : '*'}/${total}` })
})

const temporales = []
function preparar(env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ancora-respaldo-')); temporales.push(dir)
  fs.mkdirSync(path.join(dir, 'scripts')); fs.copyFileSync(path.join(RAIZ, 'scripts/backup.js'), path.join(dir, 'scripts/backup.js'))
  fs.symlinkSync(path.join(RAIZ, 'node_modules'), path.join(dir, 'node_modules'))
  fs.writeFileSync(path.join(dir, '.env.local'), Object.entries({ NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puerto}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_x', ...env }).map(([k, v]) => `${k}=${v}`).join('\n'))
  return dir
}
const correrRespaldo = (env = { SUPABASE_SERVICE_ROLE_KEY: LLAVE }) => new Promise(ok => {
  const dir = preparar(env), p = spawn(process.execPath, ['scripts/backup.js'], { cwd: dir, env: { PATH: process.env.PATH, HOME: dir } })
  let salida = ''; p.stdout.on('data', x => { salida += x }); p.stderr.on('data', x => { salida += x })
  p.on('close', codigo => {
    const b = path.join(dir, 'backup'), carpetas = fs.existsSync(b) ? fs.readdirSync(b) : null
    const c = carpetas && carpetas[0] && path.join(b, carpetas[0])
    ok({ codigo, salida, carpetas, c, resumen: c && fs.existsSync(path.join(c, '_resumen.json')) ? JSON.parse(fs.readFileSync(path.join(c, '_resumen.json'), 'utf8')) : null })
  })
})
const incompleto = (r, texto) => {
  assert.equal(r.codigo, 1, r.salida); assert.equal(r.carpetas.length, 1); assert.ok(/-INCOMPLETO$/.test(r.carpetas[0]), r.carpetas[0])
  assert.equal(r.resumen.completo, false); assert.ok(/RESPALDO INCOMPLETO/.test(r.salida) && !/RESPALDO COMPLETO/.test(r.salida)); assert.ok(texto.test(r.salida), r.salida)
}

correr(async () => {
  await new Promise(ok => servidor.listen(0, '127.0.0.1', ok)); puerto = servidor.address().port

  await prueba('sin llave de servicio, vacía, pública u otra: se detiene sin crear la carpeta y sin pedir nada a la base', async () => {
    for (const env of [{}, { SUPABASE_SERVICE_ROLE_KEY: '' }, { SUPABASE_SERVICE_ROLE_KEY: 'sb_publishable_x' }, { SUPABASE_SERVICE_ROLE_KEY: jwt('anon') }, { SUPABASE_SERVICE_ROLE_KEY: 'cualquiera' }]) {
      w = nuevo(); const r = await correrRespaldo(env)
      assert.equal(r.codigo, 1); assert.equal(r.carpetas, null); assert.equal(w.pedidos.length, 0); assert.ok(/RESPALDO NO HECHO/.test(r.salida))
      if (env.SUPABASE_SERVICE_ROLE_KEY === 'sb_publishable_x') assert.ok(/llave PÚBLICA/.test(r.salida), 'dice qué está mal')
    } })

  await prueba('todo bien: la marca desaparece, código 0, un archivo por tabla, permisos solo del usuario, solo lecturas y la llave en ningún lado', async () => {
    w = nuevo(); const r = await correrRespaldo()
    assert.equal(r.codigo, 0, r.salida); assert.ok(!/INCOMPLETO/.test(r.carpetas[0])); assert.ok(/✓ RESPALDO COMPLETO/.test(r.salida))
    assert.deepEqual(fs.readdirSync(r.c).sort(), [...w.tablas.keys()].map(t => t + '.json').concat('_resumen.json').sort())
    assert.equal(r.resumen.completo, true); assert.equal(r.resumen.filas, w.tablas.size * 2)
    assert.equal(fs.statSync(r.c).mode & 0o077, 0); assert.equal(fs.statSync(path.join(r.c, 'members.json')).mode & 0o077, 0)
    assert.deepEqual(Array.from(w.metodos).sort(), ['GET', 'HEAD'])
    assert.ok(!r.salida.includes(LLAVE)); for (const f of fs.readdirSync(r.c)) assert.ok(!fs.readFileSync(path.join(r.c, f), 'utf8').includes(LLAVE)) })

  await prueba('también acepta la llave de servicio del formato antiguo', async () => { w = nuevo(); const r = await correrRespaldo({ SUPABASE_SERVICE_ROLE_KEY: jwt('service_role') }); assert.equal(r.codigo, 0, r.salida) })

  await prueba('song_text_backups es opcional: si no existe, el respaldo igual queda completo', async () => { w = nuevo(); w.tablas.delete('song_text_backups'); const r = await correrRespaldo(); assert.equal(r.codigo, 0, r.salida); assert.ok(!r.salida.includes('song_text_backups')) })

  await prueba('una tabla nueva de la base que no está en la lista se copia y se avisa', async () => { w = nuevo(); w.tablas.set('tabla_nueva', { pk: ['id'], filas: [{ id: '1' }] }); const r = await correrRespaldo()
    assert.equal(r.codigo, 0, r.salida); assert.ok(/no estaban en la lista.*tabla_nueva/.test(r.salida)); assert.ok(fs.existsSync(path.join(r.c, 'tabla_nueva.json'))) })

  await prueba('fallos: tabla que falta, lectura con error, conteo final que no cuadra o sin descripción de tablas → INCOMPLETO y código 1, y las demás tablas se copian igual', async () => {
    w = nuevo(); w.tablas.delete('messages'); let r = await correrRespaldo(); incompleto(r, /✗ messages: .*no la muestra/); assert.ok(fs.existsSync(path.join(r.c, 'teams.json')))
    w = nuevo(); w.falla.members = true; r = await correrRespaldo(); incompleto(r, /✗ members: fallo de prueba/); assert.ok(!fs.existsSync(path.join(r.c, 'members.json')))
    w = nuevo(); w.conteoFinal.songs = () => 3; r = await correrRespaldo(); incompleto(r, /✗ songs: la base dice 3 fila\(s\) y se leyeron 2/)
    w = nuevo(); w.sinDescripcion = true; r = await correrRespaldo(); incompleto(r, /No se pudo comprobar qué tablas tiene la base/); assert.ok(fs.existsSync(path.join(r.c, 'members.json'))) })

  await prueba('si algo cambia mientras se lee, vuelve a leer la tabla y queda completo', async () => { w = nuevo(); let n = 0; w.conteoFinal.songs = () => (n++ === 0 ? 3 : 2); const r = await correrRespaldo(); assert.equal(r.codigo, 0, r.salida); assert.equal(n, 2) })

  await prueba('tablas grandes: todas las filas, en orden de la clave primaria, aunque la base entregue páginas más cortas; filas repetidas o sin clave conocida son un error', async () => {
    const muchas = Array.from({ length: 2300 }, (_, i) => ({ id: i }))
    w = nuevo(); w.tope = 700; w.tablas.get('messages').filas = muchas; let r = await correrRespaldo(); assert.equal(r.codigo, 0, r.salida)
    assert.equal(JSON.parse(fs.readFileSync(path.join(r.c, 'messages.json'), 'utf8')).length, 2300); assert.ok(w.pedidos.filter(p => p.t && p.metodo === 'GET').every(p => /^id/.test(p.orden)))
    w = nuevo(); w.tablas.get('messages').filas = [...muchas.slice(1), { id: 5 }]; incompleto(await correrRespaldo(), /✗ messages: .*distintas/)
    w = nuevo(); w.tablas.set('messages', { pk: [], filas: muchas }); incompleto(await correrRespaldo(), /✗ messages: .*clave primaria/) })

  await prueba('la carpeta backup está en .gitignore, con y sin la marca', () => { for (const c of ['backup/2026-01-01/members.json', 'backup/2026-01-01-INCOMPLETO/members.json']) assert.ok(execFileSync('git', ['check-ignore', c], { cwd: RAIZ, encoding: 'utf8' }).trim()) })

  await prueba('la lista cubre todas las tablas creadas en las migraciones y usadas en el código', () => {
    const leer = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? leer(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [fs.readFileSync(path.join(d, e.name), 'utf8')] : []))
    const usadas = ['app', 'lib', 'components'].flatMap(d => leer(path.join(RAIZ, d))).flatMap(s => Array.from(s.matchAll(/\.from\('([a-z_]+)'\)/g), m => m[1]))
    const creadas = fs.readdirSync(path.join(RAIZ, 'migrations')).filter(f => f.endsWith('.sql')).flatMap(f => Array.from(fs.readFileSync(path.join(RAIZ, 'migrations', f), 'utf8').replace(/--.*/g, '').matchAll(/create table (?:if not exists )?(?:public\.)?([a-z_]+)/gi), m => m[1]))
    const faltan = Array.from(new Set([...usadas, ...creadas])).filter(t => !LISTA.includes(t) && !['song_text_backups', 'cumple_saludos'].includes(t)); assert.deepEqual(faltan, []); assert.match(fuente, /const OPCIONALES = \[[^\]]*'cumple_saludos'/) })

  servidor.close(); for (const d of temporales) fs.rmSync(d, { recursive: true, force: true })
  terminar()
})
