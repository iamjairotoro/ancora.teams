// DOM mínimo para montar componentes de React sin navegador en las pruebas (copiado de auth-gate-falla-cerrada.test.js; esa prueba conserva su propia copia). Pone los globales que react-dom/client necesita.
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

module.exports = { Nodo, doc }
