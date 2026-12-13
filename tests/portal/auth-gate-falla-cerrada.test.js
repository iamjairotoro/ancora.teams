// La puerta de acceso de /home y /admin FALLA CERRADA con el cliente de Supabase bajo demanda (lib/AuthGateContext.tsx). Se monta el AuthGateProvider REAL con React y un DOM mínimo, y se simula
// que la importación del cliente tarda, nunca llega o falla, y que la sesión falta o existe. Regla: el estado solo llega a 'ready' si el cliente cargó Y la sesión tiene correo;
// mientras tanto es 'idle'/'loading' (las páginas muestran «Verificando acceso…», sin contenido) y si no se pudo cargar es 'denied' (las páginas redirigen a /login). Nunca 'ready' por defecto.
// Además se comprueba, en el código de las páginas, que sin 'ready' no se pinta contenido ni se leen datos, y que 'denied' redirige a /login con «next». Sin red. Correr: `node tests/portal/auth-gate-falla-cerrada.test.js`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs'), Module = require('module')
const ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const dormir = ms => new Promise(r => setTimeout(r, ms))

// ── un DOM mínimo para react-dom/client ──
class Nodo { constructor(t, tipo = 1) { this.nodeType = tipo; this.nodeName = (t || '#text').toUpperCase(); this.tagName = this.nodeName; this.childNodes = []; this.parentNode = null; this.style = {}; this.ownerDocument = doc; this.attributes = {} }
  get firstChild() { return this.childNodes[0] || null } get lastChild() { return this.childNodes[this.childNodes.length - 1] || null } get nextSibling() { const i = this.parentNode ? this.parentNode.childNodes.indexOf(this) : -1; return i >= 0 ? this.parentNode.childNodes[i + 1] || null : null }
  appendChild(n) { if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; this.childNodes.push(n); return n } insertBefore(n, ref) { if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; const i = ref ? this.childNodes.indexOf(ref) : -1; if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n); return n }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; return n } setAttribute(k, v) { this.attributes[k] = String(v) } getAttribute(k) { return this.attributes[k] ?? null } removeAttribute(k) { delete this.attributes[k] }
  addEventListener() {} removeEventListener() {} get textContent() { return this.childNodes.map(c => c.nodeType === 3 ? c.nodeValue : c.textContent).join('') } set textContent(v) { this.childNodes = v ? [Object.assign(new Nodo('', 3), { nodeValue: String(v) })] : [] } }
const doc = { nodeType: 9, createElement: t => new Nodo(t), createTextNode: v => Object.assign(new Nodo('', 3), { nodeValue: String(v) }), createComment: v => Object.assign(new Nodo('', 8), { nodeValue: String(v) }), addEventListener() {}, removeEventListener() {}, documentElement: null, body: null, defaultView: null }
doc.documentElement = new Nodo('html'); doc.body = new Nodo('body'); doc.activeElement = doc.body; globalThis.HTMLIFrameElement = class {}; globalThis.HTMLElement = Nodo; globalThis.Element = Nodo; globalThis.Node = Nodo; globalThis.document = doc; globalThis.window = globalThis; doc.defaultView = globalThis
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true }); globalThis.IS_REACT_ACT_ENVIRONMENT = true

// ── el cliente de Supabase y lo de afuera, simulados y controlables ──
const mundo = { cargar: null, sesion: null }      // cargar: () => Promise<cliente>
const cliente = () => ({ auth: { getSession: async () => ({ data: { session: mundo.sesion } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  rpc: async nombre => ({ data: nombre === 'is_org_admin' || nombre === 'is_org_owner' }), from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: () => ({ single: async () => ({ data: { token: 't' } }) }) }) }) }) }) })
const anterior = Module._load
Module._load = function (req, ...r) {
  if (/(^|\/)supabaseBajoDemanda$/.test(req)) return { cargarSupabase: () => mundo.cargar() }
  if (/(^|\/)findMemberByEmail$/.test(req)) return { findMemberByEmail: async () => ({ status: 'found', id: 'm1' }) }
  return anterior.call(this, req, ...r)
}
globalThis.fetch = async () => { const u = mundo.sesion && mundo.sesion.user; return { ok: true, status: 200, json: async () => ({ email: u && u.email, userId: u && u.id, memberId: 'm1', isOrgAdmin: true, isOrgOwner: true, isAnyTeamLeader: false, incompleto: false }) } }      // /api/sesion simulado: la sesión de la persona, administrador y dueño
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React
const { AuthGateProvider, useAuthGate } = require(path.join(RAIZ, 'lib/AuthGateContext.tsx'))

async function montar() {
  const vistos = []; const Sonda = () => { const g = useAuthGate(); vistos.push(g.status); return null }
  const raiz = createRoot(new Nodo('div')); await act(async () => { raiz.render(React.createElement(AuthGateProvider, null, React.createElement(Sonda))) })
  return { vistos, estado: () => vistos[vistos.length - 1], desmontar: () => act(async () => raiz.unmount()) }
}

correr(async () => {
  await prueba('cliente que NO llega (la descarga se queda colgada): el estado se queda en «loading» (la página muestra «Verificando acceso…»); nunca «ready»', async () => {
    mundo.cargar = () => new Promise(() => {}); mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    const m = await montar(); await act(async () => { await dormir(1200) })
    assert.equal(m.estado(), 'loading'); assert.ok(!m.vistos.includes('ready') && !m.vistos.includes('denied')); await m.desmontar() })
  await prueba('cliente lento (tarda 500 ms) con sesión válida: mientras tarda NO es «ready»; al llegar y confirmarse la sesión, sí (el camino feliz sigue funcionando)', async () => {
    mundo.cargar = () => new Promise(r => setTimeout(() => r(cliente()), 500)); mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    const m = await montar(); await act(async () => { await dormir(150) }); assert.equal(m.estado(), 'loading', 'a los 150 ms todavía no hay acceso'); assert.ok(!m.vistos.includes('ready'))
    await act(async () => { await dormir(900) }); assert.equal(m.estado(), 'ready'); await m.desmontar() })
  await prueba('descarga FALLIDA (sin conexión): reintenta una vez y termina en «denied» (la página redirige a /login); en ningún momento «ready», aunque haya una sesión guardada', async () => {
    let intentos = 0; mundo.cargar = () => { intentos++; return Promise.reject(new Error('sin conexión')) }; mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    const m = await montar(); await act(async () => { await dormir(1500) })
    assert.equal(m.estado(), 'denied'); assert.equal(intentos >= 2, true, 'reintenta antes de rendirse'); assert.ok(!m.vistos.includes('ready')); await m.desmontar() })
  await prueba('la primera descarga falla y la segunda llega: se recupera (con sesión válida llega a «ready»); sin sesión, «denied»', async () => {
    let n = 0; mundo.cargar = () => (++n === 1 ? Promise.reject(new Error('x')) : Promise.resolve(cliente())); mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    let m = await montar(); await act(async () => { await dormir(1500) }); assert.equal(m.estado(), 'ready'); await m.desmontar()
    n = 0; mundo.sesion = null; m = await montar(); await act(async () => { await dormir(1500) }); assert.equal(m.estado(), 'denied'); assert.ok(!m.vistos.includes('ready')); await m.desmontar() })
  await prueba('sin sesión (cliente cargado a tiempo): «denied» y nunca «ready»; con una sesión sin correo también «denied»', async () => {
    mundo.cargar = () => Promise.resolve(cliente()); for (const s of [null, { user: {} }, { user: { email: '' } }]) { mundo.sesion = s; const m = await montar(); await act(async () => { await dormir(60) }); assert.equal(m.estado(), 'denied', JSON.stringify(s)); assert.ok(!m.vistos.includes('ready')); await m.desmontar() } })
  await prueba('«idle» (nadie pidió la sesión, p. ej. /login o el portal): el provider no descarga ni consulta nada', async () => {
    let pedidos = 0; mundo.cargar = () => { pedidos++; return Promise.resolve(cliente()) }
    const raiz = createRoot(new Nodo('div')); await act(async () => { raiz.render(React.createElement(AuthGateProvider, null, React.createElement('span'))) }); await act(async () => { await dormir(100) }); assert.equal(pedidos, 0); await act(async () => raiz.unmount()) })
  await prueba('las páginas: sin «ready» no pintan contenido (solo «Verificando acceso…» o nada) ni leen datos; «denied» redirige a /login con «next»; la lógica vive en lib/AuthGateContext.tsx y en el render de cada página', async () => {
    const a = leer('app/admin/page.tsx'); assert.ok(/const isOrgAdmin = gate\.status === 'ready' && gate\.isOrgAdmin/.test(a)); assert.ok(/useEffect\(\(\)=>\{ if\(isOrgAdmin\) loadAllData\(\) \},\[isOrgAdmin\]\)/.test(a), 'los datos del administrador solo se leen con acceso')
    assert.ok(/if \(!isOrgAdmin\) \{\s*const verifying = gate\.status === 'idle' \|\| gate\.status === 'loading'/.test(a), 'sin acceso, solo el esqueleto'); assert.ok(/if \(gate\.status === 'denied'\) \{\s*window\.location\.href = `\/login\?next=/.test(a))
    const h = leer('app/home/page.tsx'); assert.ok(/const allowed = gate\.status === 'ready' && \(gate\.isOrgAdmin \|\| gate\.isAnyTeamLeader\)/.test(h) && /if \(gate\.status !== 'ready' \|\| !allowed\) \{\s*const verifying/.test(h) && /if \(gate\.status === 'denied'\) \{/.test(h))
    for (const [f, ruta] of [['app/home/servicios/page.tsx', '/home/servicios'], ['app/home/personas/page.tsx', '/home/personas'], ['app/home/resumen/page.tsx', '/home/resumen']]) { const x = leer(f)
      assert.ok(x.includes("const permitido = gate.status === 'ready' && (gate.isOrgAdmin || gate.isAnyTeamLeader)"), f); assert.ok(x.includes(`if (gate.status === 'denied') window.location.href = \`/login?next=\${encodeURIComponent('${ruta}')}\``), f) }
    const g = leer('lib/AuthGateContext.tsx'); assert.ok(/setState\(\{ status: 'denied' \}\); return/.test(g) && /let supabase: Awaited<ReturnType<typeof cargarSupabase>>/.test(g) && !/status: 'ready'[\s\S]{0,80}catch/.test(g), 'el único camino a «ready» pasa por el cliente cargado y una sesión con correo') })
  terminar(); process.exit(0)
})
