// Ningún componente ni hook llama a un hook (useState, useEffect…) DESPUÉS de una salida temprana ni dentro de un if, un bucle o una condición: React se cae al cambiar de estado («#310»), y ni tsc ni la compilación lo avisan.
// Pasó en dev el 22 dic 2026: el portal se caía al terminar de cargar. Revisa todos los archivos de app, components y lib. Correr: `node tests/portal/reglas-de-hooks.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
const esHook = n => ts.isCallExpression(n) && /^use[A-Z]/.test(ts.isIdentifier(n.expression) ? n.expression.text : ts.isPropertyAccessExpression(n.expression) && n.expression.expression.getText() === 'React' ? n.expression.name.text : '')
const esFuncion = n => ts.isFunctionLike(n) && !!n.body
function revisar(codigo, nombre) {
  const sf = ts.createSourceFile(nombre, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), mal = []
  const hay = (n, f) => { if (f(n)) return true; if (esFuncion(n)) return false; let r = false; ts.forEachChild(n, c => { r = r || hay(c, f) }); return r }
  const enCondicion = n => { let p = n.parent, h = n; while (p && !esFuncion(p)) { if (ts.isIfStatement(p) && h !== p.expression || ts.isConditionalExpression(p) && h !== p.condition || ts.isIterationStatement(p, false) || ts.isBinaryExpression(p) && h === p.right && ['&&', '||', '??'].includes(p.operatorToken.getText())) return true; h = p; p = p.parent } return false }
  const anota = n => mal.push(`${nombre}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${n.expression.getText()}`)
  const hooks = (n, f) => { if (esHook(n)) f(n); if (!esFuncion(n)) ts.forEachChild(n, c => hooks(c, f)) }
  const visita = n => {
    if (esFuncion(n)) { let salio = false; for (const s of ts.isBlock(n.body) ? n.body.statements : [n.body]) { hooks(s, h => { if (salio || enCondicion(h)) anota(h) }); if (!ts.isReturnStatement(s) && hay(s, ts.isReturnStatement)) salio = true } }
    ts.forEachChild(n, visita)
  }
  visita(sf); return mal
}
const archivos = d => fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? archivos(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : [])

correr(async () => {
  await prueba('el revisor reconoce los casos malos y deja pasar los buenos', () => {
    const v = c => revisar(c, 'x.tsx').length
    assert.equal(v('function A(){ const [a]=useState(0); if(a) return null; useEffect(()=>{},[]); return null }'), 1); assert.equal(v('function A(){ if(b){ useEffect(()=>{}) } }'), 1); assert.equal(v('function A(){ const x = b ? useMemo(()=>1) : 2 }'), 1); assert.equal(v('function A(){ const x = b && React.useMemo(()=>1) }'), 1)
    assert.equal(v('function A(){ useEffect(()=>{ if(a) return; b() },[]); const x=useMemo(()=>{ if(a) return 1; return 2 },[]); if(x) return null; return null }'), 0) })
  await prueba('toda la app: ningún hook después de una salida temprana ni dentro de una condición', () => {
    const lista = ['app', 'components', 'lib'].flatMap(archivos); assert.ok(lista.length > 200); assert.deepEqual(lista.flatMap(f => revisar(fs.readFileSync(path.join(RAIZ, f), 'utf8'), f)), []) })
  terminar()
})
