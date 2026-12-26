// La apertura del teléfono: solo al abrir desde cero, nunca deja la capa puesta si algo falla, y sin verde.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript')
const RAIZ = path.resolve(__dirname, '..', '..'), leer = p => fs.readFileSync(path.join(RAIZ, p), 'utf8')
const modulo = p => { const m = { exports: {} }; new Function('module', 'exports', ts.transpileModule(leer(p), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(m, m.exports); return m.exports }
const G = modulo('lib/apertura/guion.ts'), guion = G.guionApertura(modulo('lib/apertura/logo.ts').LOGO_APERTURA)

function correr({ telefono = true, ruta = '/home', tipo = 'navigate', abierta = false, oculta = false, sinLienzo = false, cookie = '' } = {}) {
  const atributos = new Set(), memoria = new Map(abierta ? [['anc-abierta', '1']] : []), estado = { capa: true }
  const el = { firstChild: { getContext: () => { if (sinLienzo) throw new Error('sin lienzo'); return {} } }, getBoundingClientRect: () => ({ width: 390, height: 844 }), addEventListener() {}, parentNode: { removeChild() { estado.capa = false } }, style: {} }
  const documento = { cookie, documentElement: { setAttribute: a => atributos.add(a), removeAttribute: a => atributos.delete(a) }, getElementById: () => el, createElement: () => ({ getContext: () => ({}) }), addEventListener() {}, querySelector: () => null, visibilityState: oculta ? 'hidden' : 'visible' }
  const window = {}
  new Function('window', 'document', 'matchMedia', 'performance', 'sessionStorage', 'location', 'Image', 'Path2D', 'addEventListener', 'requestAnimationFrame', 'setTimeout', guion)(
    window, documento, q => ({ matches: q.includes('max-width') ? telefono : false }), { getEntriesByType: () => [{ type: tipo }], now: () => 0 },
    { getItem: k => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, v) }, { pathname: ruta }, function () {}, function () {}, () => {}, () => {}, () => {})
  return { capa: estado.capa, atributos, memoria, cookie: documento.cookie }
}
for (const ruta of ['/home', '/portal', '/admin', '/login']) assert.ok(correr({ ruta }).capa, ruta)
console.log('  ok al abrir desde cero en las pantallas de entrada se muestra')
for (const [nombre, caso] of [['escritorio', { telefono: false }], ['recarga', { tipo: 'reload' }], ['volver atrás', { tipo: 'back_forward' }], ['ya se abrió en esta pestaña', { abierta: true }], ['en segundo plano', { oculta: true }],
  ['enlace de invitación', { ruta: '/portal/abc' }], ['confirmar', { ruta: '/confirm/abc' }], ['otra pantalla', { ruta: '/home/servicios' }], ['falla del lienzo', { sinLienzo: true }]]) {
  const r = correr(caso); assert.ok(!r.capa && !r.atributos.has('data-apertura') && !r.atributos.has('data-abrio'), nombre)
}
console.log('  ok no se muestra al recargar, volver, cambiar de pestaña ni en escritorio; si algo falla se quita')
assert.ok(correr({ telefono: true, ruta: '/home/servicios' }).memoria.has('anc-abierta')); console.log('  ok la primera pantalla cuenta como apertura aunque no lleve animación')
assert.ok(!/#3[aAdD][4-9a-fA-F]4[0-9a-fA-F]3[0-9a-fA-F]|A9C4AC|logo-icon-green/i.test(guion + G.CSS_APERTURA)); assert.ok(guion.includes('#1b1b1b')); console.log('  ok fondo #1B1B1B y sin verde')
assert.ok(!guion.includes('</script') && !/fetch\(|XMLHttpRequest/.test(guion)); console.log('  ok el guion no pide nada ni puede cerrar su etiqueta')
const M = JSON.parse(leer('public/manifest.json')); assert.strictEqual(M.background_color, '#1B1B1B'); assert.strictEqual(M.theme_color, '#FAFAFA')
for (const i of modulo('lib/apertura/splash.ts').IMAGENES_DE_INICIO) assert.ok(fs.existsSync(path.join(RAIZ, 'public', i.url)), i.url)
console.log('  ok manifiesto e imágenes de inicio')
for (const p of ['app/login/page.tsx', 'app/portal/_components/PortalLogin.tsx']) { const s = leer(p); assert.ok(s.includes('useAperturaLista(true)') && s.includes('data-ingreso'), p) }
console.log('  ok las dos pantallas de ingreso avisan que están listas y piden el fundido de un solo logo')
assert.deepStrictEqual([...new Set(guion.match(/fillRect\([^)]*\)/g))], ['fillRect(0,0,W,H)']); console.log('  ok sin barra ni línea de carga: esperando datos solo se ven el fondo y el logo')
const vuelta = correr({ abierta: true, cookie: 'x=1; anc-entro=1' })
assert.ok(vuelta.capa && /^anc-entro=; Max-Age=0/.test(vuelta.cookie), 'al volver de Google se muestra y la marca se borra')
for (const caso of [{ abierta: true, cookie: 'x-anc-entro=1' }, { telefono: false, cookie: 'anc-entro=1' }, { tipo: 'reload', cookie: 'anc-entro=1' }]) assert.ok(!correr(caso).capa, JSON.stringify(caso))
const cb = leer('app/auth/callback/route.ts')
assert.ok(cb.includes("res.cookies.set(ENTRO_COOKIE, '1'") && cb.includes('return entrar(next)') && cb.includes('return entrar(await destinoDeEntrada(') && !/entrar\('\/login'\)/.test(cb))
console.log('  ok al volver de iniciar sesión la apertura se ve una vez, aunque la pestaña ya se hubiera abierto')
console.log('9 comprobaciones OK')
