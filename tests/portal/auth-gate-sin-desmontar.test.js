// Volver de segundo plano NO desmonta la pantalla: Supabase emite SIGNED_IN al volver a estar visible la app, y la puerta (lib/AuthGateContext.tsx) pasaba por 'loading', con lo que /admin reemplazaba todo por el esqueleto y el editor de letra perdía lo escrito. Montaje REAL del provider con un DOM mínimo y un cliente simulado; sin red.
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
const mundo = { cargar: null, sesion: null, aviso: null }      // cargar: () => Promise<cliente>
const cliente = () => ({ auth: { getSession: async () => ({ data: { session: mundo.sesion } }), onAuthStateChange: cb => { mundo.aviso = cb; return { data: { subscription: { unsubscribe() {} } } } } },
  rpc: async nombre => ({ data: nombre === 'is_org_admin' || nombre === 'is_org_owner' }), from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: () => ({ single: async () => ({ data: { token: 't' } }) }) }) }) }) }) })
const anterior = Module._load
Module._load = function (req, ...r) {
  if (/(^|\/)supabaseBajoDemanda$/.test(req)) return { cargarSupabase: () => mundo.cargar() }
  if (/(^|\/)findMemberByEmail$/.test(req)) return { findMemberByEmail: async () => ({ status: 'found', id: 'm1' }) }
  return anterior.call(this, req, ...r)
}
const React = require(path.join(RAIZ, 'node_modules/react')), { createRoot } = require(path.join(RAIZ, 'node_modules/react-dom/client')), { act } = React
const { AuthGateProvider, useAuthGate } = require(path.join(RAIZ, 'lib/AuthGateContext.tsx'))

async function montar() {
  const vistos = []; const Sonda = () => { const g = useAuthGate(); vistos.push(g.status); return null }
  const raiz = createRoot(new Nodo('div')); await act(async () => { raiz.render(React.createElement(AuthGateProvider, null, React.createElement(Sonda))) })
  return { vistos, estado: () => vistos[vistos.length - 1], desmontar: () => act(async () => raiz.unmount()) }
}
correr(async () => {
  await prueba('SIGNED_IN al volver de segundo plano con la sesión ya lista: el estado NUNCA pasa por «loading» ni «denied» y sigue «ready» (nada se desmonta)', async () => {
    mundo.cargar = () => Promise.resolve(cliente()); mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    const m = await montar(); await act(async () => { await dormir(100) }); assert.equal(m.estado(), 'ready'); const antes = m.vistos.length
    mundo.cargar = () => new Promise(r => setTimeout(() => r(cliente()), 300))      // lenta: si pasara por «loading», el render intermedio ocurre y se ve
    await act(async () => { mundo.aviso('SIGNED_IN', mundo.sesion) }); await act(async () => { await dormir(150) }); await act(async () => { await dormir(400) })
    const despues = m.vistos.slice(antes); assert.ok(despues.every(s => s === 'ready'), 'vistos tras volver: ' + despues.join(',')); await m.desmontar() })
  await prueba('SIGNED_IN con una falla pasajera (sin señal: el cliente no carga) no saca a nadie de su pantalla', async () => {
    mundo.cargar = () => Promise.resolve(cliente()); mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    const m = await montar(); await act(async () => { await dormir(100) }); assert.equal(m.estado(), 'ready')
    mundo.cargar = () => Promise.reject(new Error('sin señal')); const antes = m.vistos.length
    await act(async () => { mundo.aviso('SIGNED_IN', mundo.sesion); await dormir(1500) })
    assert.ok(m.vistos.slice(antes).every(s => s === 'ready')); assert.equal(m.estado(), 'ready'); await m.desmontar() })
  await prueba('SIGNED_OUT sí revisa de verdad (pasa por «loading» y termina «denied» sin sesión); un SIGNED_IN con la sesión perdida también termina «denied»', async () => {
    mundo.cargar = () => Promise.resolve(cliente()); mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    let m = await montar(); await act(async () => { await dormir(100) }); mundo.sesion = null
    await act(async () => { mundo.aviso('SIGNED_OUT', null); await dormir(100) }); assert.ok(m.vistos.includes('loading')); assert.equal(m.estado(), 'denied'); await m.desmontar()
    mundo.sesion = { user: { email: 'admin@ejemplo.test' } }; m = await montar(); await act(async () => { await dormir(100) }); mundo.sesion = null
    await act(async () => { mundo.aviso('SIGNED_IN', null); await dormir(100) }); assert.equal(m.estado(), 'denied'); await m.desmontar() })
  await prueba('SIGNED_IN antes de que haya sesión lista (el arranque) sigue siendo la revisión completa con «loading»', async () => {
    mundo.cargar = () => Promise.resolve(cliente()); mundo.sesion = { user: { email: 'admin@ejemplo.test' } }
    const m = await montar(); assert.ok(m.vistos.includes('loading')); await act(async () => { await dormir(100) }); assert.equal(m.estado(), 'ready'); await m.desmontar() })
  terminar(); process.exit(0)
})
