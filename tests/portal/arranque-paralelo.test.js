// Arranque del portal (rendimiento, Fase 1): los bloqueos de fecha salen EN PARALELO con la agenda y los servicios, no en serie al final. Nada más cambia: el spinner sigue cayendo cuando todo terminó
// (así el enlace directo a una canción y la lista de canciones no se ven vacíos), y los fallos de bloqueos se siguen tratando igual (cargarBloqueos los atrapa).
// Correr: `node tests/portal/arranque-paralelo.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const s = leer('app/portal/_components/PortalApp.tsx')
const i = s.indexOf('const cargar = useCallback'), j = s.indexOf('const loadData = useCallback'), cuerpo = s.slice(i, j)

correr(async () => {
  await prueba('los bloqueos se lanzan ANTES de pedir la agenda y los servicios, y se esperan al final', async () => {
    assert.ok(i > 0 && j > i)
    const lanza = cuerpo.indexOf('const bloqueosListos = soloAgenda ? null : cargarBloqueos()'), primera = cuerpo.indexOf('await Promise.all(['), espera = cuerpo.indexOf('await bloqueosListos')
    assert.ok(lanza > 0, 'se lanza sin esperar')
    assert.ok(lanza < primera, 'antes de /me y /all-services')
    assert.ok(espera > cuerpo.indexOf('/api/portal/visita'), 'se espera al final, tras el resto de la carga')
    assert.equal((cuerpo.match(/await cargarBloqueos\(\)/g) || []).length, 0, 'ya no hay una espera en serie de cargarBloqueos dentro de la carga')
    assert.equal((cuerpo.match(/cargarBloqueos\(\)/g) || []).length, 1, 'se pide UNA vez por carga (sin duplicados)')
  })
  await prueba('el spinner sigue cayendo al final (setLoading(false) después de esperar los bloqueos), como antes', async () => {
    assert.ok(cuerpo.indexOf('await bloqueosListos') < cuerpo.lastIndexOf('setLoading(false)'))
    assert.ok(/hayDatos\.current=true; avisar\(fallo\)/.test(cuerpo.slice(cuerpo.indexOf('await bloqueosListos'))))
  })
  await prueba('cargarBloqueos sigue atrapando sus fallos (si no, una promesa suelta rompería la carga)', async () => {
    const k = s.indexOf('const cargarBloqueos=useCallback'), f = s.slice(k, s.indexOf('[token])', k))
    assert.ok(/\.catch\(\(\)=>null\)/.test(f) && /res\.json\(\)\.catch\(\(\)=>null\)/.test(f))
  })
  terminar()
})
