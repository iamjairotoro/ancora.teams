// Etapa C3d: la hoja «Previsualizar tonalidad» (los doce tonos de su modo, «Original X», «Tono del servicio X», aviso y «Guardar»), solo tonos del mismo modo. Datos inventados; sin red. Correr: `node tests/portal/lectura-c3d.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const Module = require('module'), path = require('path'), fs = require('fs'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
Module._extensions['.tsx'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
Module._extensions['.css'] = mod => { mod.exports = new Proxy({}, { get: (_, k) => (k === '__esModule' ? false : String(k)) }) }
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.tsx', b + '.ts', path.join(b, 'index.tsx'), b]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const React = require(path.join(RAIZ, 'node_modules/react')), { renderToStaticMarkup: R } = require(path.join(RAIZ, 'node_modules/react-dom/server')), h = React.createElement
const Tn = require(path.join(RAIZ, 'lib/tonos.ts')), { TEXTOS_ACORDES: T } = require(path.join(RAIZ, 'lib/textos/acordesLectura.ts'))
const Hoja = require(path.join(RAIZ, 'app/portal/_components/lectura/HojaTonalidad.tsx')).default
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const dibujar = (o = {}) => R(h(Hoja, { original: 'G', servicio: null, actual: 'G', onElegir() {}, onCerrar() {}, ...o }))

correr(async () => {
  await prueba('la hoja: título, «Original G», «Tono del servicio A» solo si hay servicio, los doce tonos de su modo en su orden, aviso y «Guardar»; sin Cejilla', () => {
    const sin = dibujar(), con = dibujar({ servicio: 'A', actual: 'A' })
    assert.ok(sin.includes('Previsualizar tonalidad') && sin.includes('>Original G<') && !sin.includes('Tono del servicio') && sin.includes('Si cambias aquí, solo cambia lo que ves tú.') && sin.includes('>Guardar<'))
    assert.ok(con.includes('>Tono del servicio A<') && con.includes('El servicio usa A. Si cambias aquí, solo cambia lo que ves tú.'))
    assert.deepEqual([...sin.matchAll(/role="radio" aria-checked="(\w+)"[^>]*>([^<]+)</g)].map(m => m[2]), ['A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab']); assert.deepEqual([...dibujar({ original: 'Em', actual: 'Em' }).matchAll(/role="radio"[^>]*>([^<]+)</g)].map(m => m[1]), [...Tn.TONOS_MENORES], 'una canción menor solo ofrece menores')
    assert.ok(!/Cejilla|capo/i.test(con), 'la cejilla se deja para después');
  })
  await prueba('estado de la hoja: el tono actual queda marcado; «Original»/«Servicio» marcan el que se lee', () => {
    const marcadas = html => [...html.matchAll(/role="radio" aria-checked="true"[^>]*>([^<]+)</g)].map(m => m[1])
    for (const t of Tn.TONOS) assert.deepEqual(marcadas(dibujar({ actual: t })), [t], 'exactamente uno marcado')
    for (const t of Tn.TONOS_MENORES) assert.deepEqual(marcadas(dibujar({ original: 'Em', actual: t })), [t])
    const s = dibujar({ servicio: 'A', actual: 'A' }); assert.ok(/aria-pressed="true"[^>]*>Tono del servicio A</.test(s) && /aria-pressed="false"[^>]*>Original G</.test(s))
    assert.ok(/aria-pressed="true"[^>]*>Original G</.test(dibujar({ servicio: 'A', actual: 'G' })))
  })
  await prueba('la pantalla: la píldora abre la hoja; los toques cambian el tono de lectura al instante; «Guardar» lo deja y cerrar de otra forma lo revierte; elegir el tono del servicio quita la elección local; la hoja de C1 conserva su selector (revisión del código fuente)', () => {
    const l = leer('app/portal/_components/lectura/LecturaCancion.tsx'), hj = leer('app/portal/_components/lectura/HojaTonalidad.tsx')
    assert.ok(l.includes('onTono={() => setTonoAbierto({ alAbrir: tonoLocal })}') && l.includes('<HojaTonalidad original={acordes.tono} servicio={servicio} actual={tono} onElegir={elegirTono}'))
    assert.ok(l.includes('if (!guardado && ta) setTonoLocal(ta.alAbrir)') && l.includes('setTonoLocal(t === base.tono ? null : t)') && l.includes("const servicio = base.origen === 'servicio' ? base.tono : null"))
    assert.ok(hj.includes('guardado.current = true; cerrar()') && hj.includes('onCerrar={() => onCerrar(guardado.current)}')); assert.ok(!/fetch\(|localStorage|portalFetch/.test(hj), 'no guarda nada: solo vale en esta pantalla')
  })
  await prueba('CSS: tokens de la app, sin colores fijos, rem salvo las zonas táctiles (44 px)', () => {
    const css = leer('app/portal/_components/lectura/hoja-tonalidad.module.css')
    assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css)); assert.deepEqual([...css.matchAll(/(?<![\w.-])(\d*\.?\d+)px/g)].filter(m => parseFloat(m[1]) > 2 && parseFloat(m[1]) !== 44).map(m => m[0]), [])
    assert.ok(/\.letra\{[^}]*min-height:max\(44px, 3\.25rem\)/.test(css) && /\.guardar\{[^}]*min-height:max\(44px, 3\.25rem\)/.test(css) && /\.enlace\{[^}]*min-height:max\(44px, 2\.75rem\)/.test(css))
  })
  terminar()
})
