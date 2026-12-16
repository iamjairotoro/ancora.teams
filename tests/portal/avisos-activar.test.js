// «Activar avisos» (tarjeta de bienvenida): el orden que exige iOS (primero el permiso, dentro del toque), que solo diga «listo» si la suscripción quedó GUARDADA, que deshaga la suscripción si algo falla,
// y cómo se conecta con la pantalla. Todo con dispositivos y servidor SIMULADOS: NO pide ningún permiso real ni envía ningún aviso. Correr: `node tests/portal/avisos-activar.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), Module = require('module')
const RAIZ = path.resolve(__dirname, '..', '..'), ts = require(path.join(RAIZ, 'node_modules', 'typescript'))
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022' } }).outputText, file)
const origResolve = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { return req.startsWith('@/') ? origResolve.call(this, path.join(RAIZ, req.slice(2) + '.ts'), ...r) : origResolve.call(this, req, ...r) }
const { activarEnEsteDispositivo: activar } = require(path.join(RAIZ, 'lib/push/activar.ts'))
const sc = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), leer = f => sc(fs.readFileSync(path.join(RAIZ, f), 'utf8'))
let n = 0; const t = async (m, f) => { await f(); n++; console.log('  ok', m) }
// un dispositivo simulado: anota el orden de lo que pasa
const equipo = ({ permiso = 'granted', suscribirFalla = false, guardarOk = true, guardarLanza = false, unsubscribeLanza = false } = {}) => {
  const log = []; const sub = { toJSON: () => ({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => { log.push('desuscribir'); if (unsubscribeLanza) throw new Error('x'); return true } }
  return { log, sub, d: { pedirPermiso: async () => { log.push('permiso'); return permiso }, suscribir: async () => { log.push('suscribir'); if (suscribirFalla) throw new Error('sw'); return sub },
    guardar: async s => { log.push('guardar'); assert.equal(s.endpoint, 'https://web.push.apple.com/x'); if (guardarLanza) throw new Error('red'); return guardarOk } } }
}
;(async () => {
  console.log('activar los avisos')
  await t('camino feliz: permiso → suscribir → guardar, y solo entonces «ok»', async () => { const e = equipo(); const r = await activar(e.d); assert.deepEqual(r, { resultado: 'ok', permiso: 'granted' }); assert.deepEqual(e.log, ['permiso', 'suscribir', 'guardar']) })
  await t('el permiso se pide PRIMERO (iOS solo lo acepta dentro del toque, sin esperas antes)', async () => { const e = equipo(); await activar(e.d); assert.equal(e.log[0], 'permiso') })
  await t('si no da el permiso («denied» o «default»): no suscribe ni guarda nada y lo dice', async () => {
    for (const p of ['denied', 'default']) { const e = equipo({ permiso: p }); assert.deepEqual(await activar(e.d), { resultado: 'sin-permiso', permiso: p }); assert.deepEqual(e.log, ['permiso']) } })
  await t('si el servidor no guarda (o la red cae): «fallo» y se DESHACE la suscripción del navegador, para no dejarla creyendo que quedó activo', async () => {
    for (const o of [{ guardarOk: false }, { guardarLanza: true }]) { const e = equipo(o); assert.equal((await activar(e.d)).resultado, 'fallo'); assert.deepEqual(e.log, ['permiso', 'suscribir', 'guardar', 'desuscribir']) } })
  await t('si falla el service worker / la suscripción: «fallo» sin guardar nada; y si ni siquiera se puede deshacer, igual «fallo» (no revienta)', async () => {
    const e = equipo({ suscribirFalla: true }); assert.deepEqual(await activar(e.d), { resultado: 'fallo', permiso: 'granted' }); assert.deepEqual(e.log, ['permiso', 'suscribir'])
    const g = equipo({ guardarOk: false, unsubscribeLanza: true }); assert.equal((await activar(g.d)).resultado, 'fallo') })
  await t('si pedir el permiso lanza (navegador raro): «fallo», nada guardado', async () => { const e = equipo(); e.d.pedirPermiso = async () => { throw new Error('x') }; assert.equal((await activar(e.d)).resultado, 'fallo'); assert.deepEqual(e.log, []) })
  await t('usePush usa esa función con la ruta del servidor de siempre (la suscripción va con la sesión), nunca guarda sin el memberId ni sin clave, y «alternar» (Perfil) la reutiliza', async () => {
    const h = leer('app/portal/_components/perfil/usePush.ts')
    assert.ok(/activarEnEsteDispositivo\(\{[\s\S]*?pedirPermiso: \(\) => Notification\.requestPermission\(\)[\s\S]*?portalFetch\(token, '\/api\/portal\/push', \{ method: 'POST'[\s\S]*?\)\)\.ok/.test(h), 'dependencias reales')
    assert.ok(/if \(!memberId \|\| sinClave\) return 'fallo'/.test(h) && /if \(r\.resultado === 'ok'\) setActivadas\(true\)/.test(h) && /const r = await activar\(\)/.test(h) && !/body: JSON\.stringify\(\{[^}]*member/.test(h), 'sin persona o sin clave no hace nada; el cuerpo no lleva persona') })
  await t('la tarjeta se conecta en Inicio (teléfono): «Activar avisos» llama a activar, y muestra «Listo, te avisaremos» 4 s o el error; con permiso rechazado explica y no insiste', async () => {
    const hk = leer('app/portal/_components/perfil/useInvitacionAvisos.ts'), p = leer('app/portal/_components/PortalApp.tsx')
    assert.ok(/void push\.activar\(\)\.then\(r => setFase\(r === 'ok' \? 'listo' : r === 'sin-permiso' \? 'sin-permiso' : 'fallo'\)\)/.test(hk), 'fases según el resultado'); assert.ok(/setTimeout\(\(\) => setOculta\(true\), 4000\)/.test(hk), '4 segundos de confirmación')
    assert.ok(/const enCurso = fase === 'listo' \|\| fase === 'sin-permiso'/.test(hk) && /enCurso && !oculta \? 'tarjeta' : base/.test(hk), 'la tarjeta no desaparece a mitad de la confirmación'); assert.ok(/useTelefonoYa\(\)/.test(hk) && /telefono, sesion: !!memberId/.test(hk), 'solo teléfono y con sesión')
    assert.ok(/<Inicio avisos=\{avisos\.tipo&&<InvitacionAvisos tipo=\{avisos\.tipo\} fase=\{avisos\.fase\} onActivar=\{avisos\.activar\}/.test(p), 'montada en Inicio') })
  await t('«Ahora no» y «Entendido» se recuerdan en el dispositivo y por persona; el aviso de «no diste permiso» no cuenta como un «Ahora no»; no se muestra nada hasta leer lo recordado', async () => {
    const hk = leer('app/portal/_components/perfil/useInvitacionAvisos.ts')
    assert.ok(/setMemoria\(leerMemoria\(almacen\(\), memberId\)\)/.test(hk) && /memoria === null \|\| oculta \? null/.test(hk), 'se lee al abrir y no parpadea')
    assert.ok(/if \(memberId && memoria && fase !== 'sin-permiso'\) \{ const m = conAhoraNo\(memoria, Date\.now\(\)\); setMemoria\(m\); guardarMemoria\(almacen\(\), memberId, m\) \}/.test(hk), '«Ahora no» guarda')
    assert.ok(/tipo === 'ayuda-safari'\) \{ const m = conAyudaVista\(memoria\); setMemoria\(m\); guardarMemoria\(almacen\(\), memberId, m\) \}/.test(hk), '«Entendido» de la ayuda guarda')
    assert.ok(/memoria === null \? \{ ahoraNo: 0, ultimo: null, ayudaSafariVista: false \} : memoria, ahora\)/.test(hk), 'queMostrar recibe lo recordado') })
  console.log(`\n${n} comprobaciones OK`)
})().catch(e => { console.error('FALLÓ:', e); process.exit(1) })
