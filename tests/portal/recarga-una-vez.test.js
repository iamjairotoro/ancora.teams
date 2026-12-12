// Al volver a la app, visibilitychange y focus llegan pegados: debe salir UNA recarga completa, no dos (rendimiento, Fase 1). Una recarga en curso no se duplica; pasada la ventana, volver otra vez recarga como siempre.
// Correr: `node tests/portal/recarga-una-vez.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const R = require(resolver(path.join(RAIZ, 'lib/portal/recarga')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')

correr(async () => {
  await prueba('la primera vuelta recarga; el focus pegado al visibilitychange NO', async () => {
    assert.equal(R.debeRecargarAlVolver(1000, null, false), true)
    assert.equal(R.debeRecargarAlVolver(1004, 1000, false), false, 'a los 4 ms: el segundo aviso de la misma vuelta')
    assert.equal(R.debeRecargarAlVolver(1000 + R.VENTANA_VOLVER_MS - 1, 1000, false), false)
  })
  await prueba('pasada la ventana, volver otra vez recarga como siempre', async () => {
    assert.equal(R.debeRecargarAlVolver(1000 + R.VENTANA_VOLVER_MS, 1000, false), true)
    assert.equal(R.debeRecargarAlVolver(60000, 1000, false), true)
  })
  await prueba('con una recarga en curso no se lanza otra, aunque haya pasado la ventana (mala señal: tarda más)', async () => {
    assert.equal(R.debeRecargarAlVolver(999999, 1000, true), false)
  })
  await prueba('PortalApp: ambos avisos pasan por la misma puerta y la bandera de «en curso» se baja siempre (también si falla)', async () => {
    const s = leer('app/portal/_components/PortalApp.tsx')
    const i = s.indexOf('function onVisible()'), cuerpo = s.slice(i, s.indexOf('},[recargarAlVolver])', i))
    assert.ok(i > 0)
    assert.ok(/addEventListener\('visibilitychange', onVisible\)/.test(cuerpo) && /addEventListener\('focus', onVisible\)/.test(cuerpo), 'siguen escuchando los dos eventos')
    assert.ok(/!debeRecargarAlVolver\(Date\.now\(\), volverUltimo\.current, volverEnCurso\.current\)\) return/.test(cuerpo), 'la puerta')
    assert.ok(/\.catch\(\(\)=>\{\}\)\.finally\(\(\)=>\{ volverEnCurso\.current = false \}\)/.test(cuerpo), 'la bandera se baja al terminar o fallar')
    assert.equal((cuerpo.match(/recargarAlVolver\(\)/g) || []).length, 1, 'una sola llamada a la recarga en el aviso')
  })
  terminar()
})
