// Editor móvil v2, E1: las reglas puras del carril (lib/editorAcordes.ts), que también usa el editor de escritorio. La barra de acordes del teléfono está en tests/portal/barra-acordes.test.js y, en un navegador real, en tests/e2e-menus/barra-acordes.js
// Correr: `node tests/portal/editor-v2-carril.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const BASE = '499ac8d'      // el commit de main justo antes del editor v2: «igual que antes» se compara contra él (no contra `main`, que cambia al fusionar)
const hayBase = require('fs').existsSync(require('path').join(RAIZ, '.git')) && require('child_process').spawnSync('git', ['cat-file', '-e', BASE + '^{commit}'], { cwd: RAIZ }).status === 0
const path = require('path'), fs = require('fs')
const Module = require('module'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const E = require(path.join(RAIZ, 'lib/editorAcordes.ts'))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const G = { g: 1, cal: '' }, D = { g: 5, cal: '' }
const TEXTO = 'VERSO 1:\nAquí va la primera\nOtra línea\n\nCORO:\nCoro uno\n\nINTERLUDIO:\n(instrumental)'
const doc = (anclas = []) => ({ ...E.docVacio(TEXTO), anclas })
const L = txt => TEXTO.indexOf(txt)

correr(async () => {
  await prueba('iniciosDePalabra: el inicio de cada palabra, sin contar los espacios, como índice del texto completo', () => {
    const l = E.estructura(TEXTO).lineas.find(x => x.txt === 'Aquí va la primera')
    assert.deepEqual(E.iniciosDePalabra(l).map(i => TEXTO.slice(i).split(' ')[0].split('\n')[0]), ['Aquí', 'va', 'la', 'primera'])
    assert.deepEqual(E.iniciosDePalabra({ ini: 10, txt: '  dos   palabras ' }), [12, 18])
    assert.deepEqual(E.iniciosDePalabra({ ini: 0, txt: '' }), [])
  })
  await prueba('palabraEn: la palabra donde está el ancla (su final cuenta); null en un espacio suelto, un encabezado o «(instrumental)»', () => {
    const d = doc(), p = L('primera')
    assert.equal(E.palabraEn(d, p), 'primera'); assert.equal(E.palabraEn(d, p + 3), 'primera'); assert.equal(E.palabraEn(d, p + 'primera'.length), 'primera')
    assert.equal(E.palabraEn(d, L('Aquí va') + 'Aquí'.length + 0), 'Aquí', 'el final de «Aquí» sigue siendo «Aquí»')
    assert.equal(E.palabraEn(E.docVacio('a  b'), 2), null, 'dos espacios seguidos: el lugar del medio no es palabra')
    assert.equal(E.palabraEn(d, 2), null, 'sobre el encabezado'); assert.equal(E.palabraEn(d, L('(instrumental)') + 2), null)
  })
  await prueba('siguientePalabra: avanza por la línea, salta a la primera palabra de la línea siguiente y se salta encabezados, líneas vacías e «(instrumental)»; null al final', () => {
    const d = doc(), a = L('Aquí')
    assert.equal(E.siguientePalabra(d, a), L('va la'), 'dentro de la línea')
    assert.equal(E.siguientePalabra(d, a + 2), L('va la'), 'desde mitad de palabra va a la siguiente palabra')
    assert.equal(E.siguientePalabra(d, L('primera')), L('Otra'), 'al final de la línea pasa a la siguiente')
    assert.equal(E.siguientePalabra(d, L('Otra línea') + 5), L('Coro uno'), 'salta línea vacía y encabezado de otra sección')
    assert.equal(E.siguientePalabra(d, L('Coro uno') + 5), null, 'después de la última palabra con letra no hay más (el «(instrumental)» no acepta acordes)')
    assert.equal(E.siguientePalabra(E.docVacio('hola'), 4), null)
  })
  await prueba('moverAcorde: ‹ › mueven el acorde una letra; no se sale de su línea ni pisa a otro acorde; sin acorde no hace nada; el resultado es un documento nuevo y las anclas siguen en orden', () => {
    const p = L('va la'), d = doc([{ at: p, acorde: G }, { at: p + 3, acorde: D }])
    const r = E.moverAcorde(d, p, 1); assert.ok(r && r !== d); assert.deepEqual(r.anclas.map(a => a.at), [p + 1, p + 3]); assert.deepEqual(d.anclas.map(a => a.at), [p, p + 3], 'no cambia el original')
    assert.deepEqual(E.moverAcorde(d, p, -1).anclas.map(a => a.at), [p - 1, p + 3])
    assert.equal(E.moverAcorde(doc([{ at: p, acorde: G }, { at: p + 1, acorde: D }]), p, 1), null, 'no pisa al vecino')
    const ini = L('Aquí'); assert.equal(E.moverAcorde(doc([{ at: ini, acorde: G }]), ini, -1), null, 'no pasa al inicio de otra línea')
    const fin = L('primera') + 'primera'.length; assert.equal(E.moverAcorde(doc([{ at: fin, acorde: G }]), fin, 1), null, 'no pasa de su línea')
    assert.equal(E.moverAcorde(d, p + 1, 1), null, 'sin acorde en ese lugar')
    const x = E.moverAcorde(doc([{ at: p, acorde: { ...G, cal: 'm7', bajo: { g: 5 } } }]), p, 1); assert.deepEqual(x.anclas[0].acorde, { ...G, cal: 'm7', bajo: { g: 5 } }, 'el acorde viaja entero')
    const s = E.aSecciones(x); assert.equal(s[0].lineas[0].segments.length, 2, 'y se guarda en su nueva letra')
  })
  await prueba('fuente: la pantalla usa el módulo compartido sin tocarlo (LineaConAcordes y palabrasConAcordes igual que antes del editor v2)', () => {
    if (hayBase) for (const f of ['components/canciones/LineaConAcordes.tsx', 'lib/palabrasConAcordes.ts', 'components/canciones/linea-con-acordes.module.css']) {      // hoja-acordes.module.css lleva el pre-wrap de los espacios: lo vigila tests/portal/compas-espacios.test.js
      const dif = require('child_process').spawnSync('git', ['diff', '--quiet', BASE, '--', f], { cwd: RAIZ }); assert.equal(dif.status, 0, `${f} debe quedar igual que antes del editor v2`)
    }
  })
  terminar()
})
