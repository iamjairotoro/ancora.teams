// Quitar la suscripción de avisos de ESTE dispositivo al cerrar sesión y cuando el permiso se revoca: que borre solo la de este dispositivo en el servidor, que desuscriba el navegador aunque el servidor no
// responda, que cerrar sesión no se frene ni se rompa, y que se haga ANTES de cerrar la sesión (hace falta para identificarse). Todo con navegador y servidor SIMULADOS: no envía ningún aviso. Correr: `node tests/portal/avisos-limpieza.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), Module = require('module')
const RAIZ = path.resolve(__dirname, '..', '..'), ts = require(path.join(RAIZ, 'node_modules', 'typescript'))
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022' } }).outputText, file)
const origResolve = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { return req.startsWith('@/') ? origResolve.call(this, path.join(RAIZ, req.slice(2) + '.ts'), ...r) : origResolve.call(this, req, ...r) }
const D = require(path.join(RAIZ, 'lib/push/dispositivo.ts')), sc = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), leer = f => sc(fs.readFileSync(path.join(RAIZ, f), 'utf8'))
let n = 0; process.on('exit', c => { if (c === 0 && n !== 7) { console.error('FALLÓ: la prueba no terminó (algo se quedó esperando)'); process.exitCode = 1 } }); const t = async (m, f) => { await f(); n++; console.log('  ok', m) }
const equipo = ({ hay = true, servidorOk = true, servidorLanza = false, desuscribirLanza = false, suscripcionLanza = false } = {}) => {
  const log = []; const sub = hay ? { endpoint: 'https://web.push.apple.com/este', unsubscribe: async () => { log.push('desuscribir'); if (desuscribirLanza) throw new Error('x'); return true } } : null
  return { log, d: { suscripcion: async () => { if (suscripcionLanza) throw new Error('sw'); return sub }, quitarEnServidor: async e => { log.push('servidor:' + e); if (servidorLanza) throw new Error('red'); return servidorOk } } }
}
;(async () => {
  console.log('limpiar la suscripción de este dispositivo')
  await t('quita la de este dispositivo en el servidor (con su endpoint) y desuscribe el navegador', async () => { const e = equipo(); assert.equal(await D.quitarDeEsteDispositivo(e.d), 'quitada'); assert.deepEqual(e.log, ['servidor:https://web.push.apple.com/este', 'desuscribir']) })
  await t('si este dispositivo no tenía suscripción, no llama al servidor', async () => { const e = equipo({ hay: false }); assert.equal(await D.quitarDeEsteDispositivo(e.d), 'sin-suscripcion'); assert.deepEqual(e.log, []); assert.equal(await D.quitarDeEsteDispositivo(equipo({ suscripcionLanza: true }).d), 'sin-suscripcion') })
  await t('si el servidor no responde o rechaza, el navegador IGUAL se desuscribe (el servidor limpiará la fila al primer 404/410) y nada lanza', async () => {
    for (const o of [{ servidorOk: false }, { servidorLanza: true }]) { const e = equipo(o); assert.equal(await D.quitarDeEsteDispositivo(e.d), 'solo-en-este-dispositivo'); assert.ok(e.log.includes('desuscribir')) }
    assert.equal(await D.quitarDeEsteDispositivo(equipo({ desuscribirLanza: true }).d), 'quitada') })
  await t('con el navegador y el servidor reales (simulados): DELETE de /api/portal/push solo con el endpoint de ESTE dispositivo y el token de la persona; sin soporte devuelve sin-suscripcion sin pedir nada', async () => {
    const llamadas = []; const sub = { endpoint: 'https://web.push.apple.com/este', unsubscribe: async () => { llamadas.push('desuscribir'); return true } }
    Object.defineProperty(globalThis, 'navigator', { value: { serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => sub } }) } }, configurable: true }); globalThis.window = { PushManager: function () {} }; globalThis.PushManager = globalThis.window.PushManager
    globalThis.fetch = async (url, init) => { llamadas.push([url, init.method, init.body, new Headers(init.headers).get('x-portal-token')]); return { ok: true } }
    assert.equal(await D.quitarSuscripcionDeEsteDispositivo('TOKEN-DE-PRUEBA'), 'quitada'); assert.deepEqual(llamadas[0], ['/api/portal/push', 'DELETE', JSON.stringify({ endpoint: 'https://web.push.apple.com/este' }), 'TOKEN-DE-PRUEBA']); assert.equal(llamadas[1], 'desuscribir'); assert.equal(llamadas.length, 2)
    llamadas.length = 0; await D.quitarSuscripcionDeEsteDispositivo(null); assert.equal(llamadas[0][3], null, 'sin token (sesión de Google): sin cabecera')
    llamadas.length = 0; Object.defineProperty(globalThis, 'navigator', { value: { serviceWorker: { getRegistration: async () => undefined } }, configurable: true }); assert.equal(await D.quitarSuscripcionDeEsteDispositivo('T'), 'sin-suscripcion', 'sin service worker registrado: responde y no pide nada'); assert.equal(llamadas.length, 0)
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true }); llamadas.length = 0; assert.equal(await D.quitarSuscripcionDeEsteDispositivo('T'), 'sin-suscripcion'); assert.equal(llamadas.length, 0) })
  await t('conLimite no espera más de lo debido (cerrar sesión no se cuelga si el servidor no contesta)', async () => { const t0 = Date.now(); assert.equal(await D.conLimite(new Promise(() => {}), 30), 'tiempo'); assert.ok(Date.now() - t0 < 500); assert.equal(await D.conLimite(Promise.resolve('x'), 1000), 'x') })
  await t('«Cerrar sesión» limpia la suscripción ANTES de cerrar la sesión (con 4 s de tope) y no se frena si falla', async () => {
    const p = leer('app/portal/_components/perfil/Perfil.tsx'), i = p.indexOf('await conLimite(quitarSuscripcionDeEsteDispositivo(token), 4000)'); assert.ok(i > 0, 'se limpia con tope de 4 s')
    assert.ok(i < p.indexOf("'/api/portal/salir'") && i < p.indexOf('auth.signOut()'), 'antes de salir y de cerrar la de Google') })
  await t('al abrir y al volver a la app, si el permiso ya no es «granted» y el dispositivo seguía suscrito, se limpia y las «Activadas» pasan a «Desactivadas»', async () => {
    const h = leer('app/portal/_components/perfil/usePush.ts')
    assert.ok(/if \(Notification\.permission === 'granted'\) return\s*void quitarSuscripcionDeEsteDispositivo\(token\)\.then\(r => \{ if \(r !== 'sin-suscripcion'\) setActivadas\(false\) \}\)/.test(h), 'limpia y apaga')
    assert.ok(/document\.addEventListener\('visibilitychange', alVolver\)/.test(h) && /removeEventListener\('visibilitychange', alVolver\)/.test(h) && /if \(!memberId \|\| !\('Notification' in window\)\) return/.test(h), 'al volver; y solo con persona') })
  console.log(`\n${n} comprobaciones OK`)
})().catch(e => { console.error('FALLÓ:', e); process.exit(1) })
