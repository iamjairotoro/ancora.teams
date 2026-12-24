// Las preferencias se piden una vez por apertura, un cambio se ve al momento y una falla no se recuerda.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript')
const codigo = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../lib/portal/preferencias.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
function cargar(servidor) {
  const pedidos = [], modulo = { exports: {} }; let dueno = 'u1'
  const falso = { './portalFetch': { portalFetch: async (token, url, init) => { pedidos.push(init?.method || 'GET'); return servidor(init?.method || 'GET') } }, '../cache/guardado': { duenoActual: () => dueno } }
  new Function('require', 'module', 'exports', codigo)(n => falso[n], modulo, modulo.exports)
  return { ...modulo.exports, pedidos, cambiarDueno: d => { dueno = d } }
}
const resp = (ok, d) => ({ ok, json: async () => d })
;(async () => {
  let m = cargar(() => resp(true, { theme: 'light', letra: { textScale: 1, fontFamily: 'a' } }))
  await Promise.all([m.leerPreferencias(null), m.leerPreferencias(null)]); await m.leerPreferencias(null)
  assert.deepStrictEqual(m.pedidos, ['GET']); console.log('  ok tres lecturas, un solo pedido')
  await m.cambiarPreferencias(null, { theme: 'dark', letra: { textScale: 2 } })
  assert.deepStrictEqual(await m.leerPreferencias(null), { theme: 'dark', letra: { textScale: 2, fontFamily: 'a' } }); assert.deepStrictEqual(m.pedidos, ['GET', 'PATCH']); console.log('  ok el cambio se ve al momento, sin volver a pedir')
  m.cambiarDueno('u2'); await m.leerPreferencias(null); assert.strictEqual(m.pedidos.length, 3); console.log('  ok otra cuenta no hereda lo recordado')
  m = cargar(x => resp(x === 'GET', { theme: 'light' })); await m.leerPreferencias(null); await m.cambiarPreferencias(null, { theme: 'dark' })
  assert.strictEqual((await m.leerPreferencias(null)).theme, 'light'); console.log('  ok si no se pudo guardar, se vuelve a preguntar')
  let veces = 0; m = cargar(() => resp(++veces > 1, { theme: 'dark' }))
  assert.strictEqual(await m.leerPreferencias(null), null); await new Promise(r => setTimeout(r, 0)); assert.strictEqual((await m.leerPreferencias(null)).theme, 'dark'); console.log('  ok una lectura fallida no se recuerda')
  console.log('5 comprobaciones OK')
})().catch(e => { console.error(e); process.exit(1) })
