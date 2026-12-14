// Responder una convocatoria (Confirmo / No puedo / cambiar / quitar) recarga SOLO la agenda (/api/portal/me), no todo el portal (rendimiento, Fase 1). La carga inicial, «Reintentar» y la recarga al volver a la app siguen completas.
// Correr: `node tests/portal/rsvp-solo-agenda.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const s = leer('app/portal/_components/PortalApp.tsx')
const i = s.indexOf('const cargar = useCallback'), j = s.indexOf('const loadData = useCallback'), cuerpo = s.slice(i, j)

correr(async () => {
  await prueba('las convocatorias recargan con recargarAgenda = cargar(true, true) (recarga que no cambia de pestaña, solo la agenda); lo demás sigue como estaba', async () => {
    assert.ok(/const recargarAgenda = useCallback\(\(\)=>cargar\(true,true\),\[cargar\]\)/.test(s))
    assert.ok(/useConvocatorias\(\{ token, entradas: services, recargar: recargarAgenda,/.test(s))
    assert.ok(/const loadData = useCallback\(\(\)=>cargar\(false\),\[cargar\]\)/.test(s) && /const recargarAlVolver = useCallback\(\(\)=>cargar\(true\),\[cargar\]\)/.test(s), 'carga inicial y recarga al volver: completas')
  })
  await prueba('con soloAgenda NO se piden los servicios, ni los bloqueos, ni (más abajo) el catálogo, las favoritas ni la visita: la carga sale justo después de aplicar la agenda', async () => {
    assert.ok(/async\(esRecarga:boolean, soloAgenda=false\)/.test(s))
    assert.ok(/soloAgenda \? null : cargarBloqueos\(\)/.test(cuerpo) && /soloAgenda \? Promise\.resolve\(null\) : portalFetch\(token,'\/api\/all-services'\)/.test(cuerpo))
    const salida = cuerpo.indexOf('if(soloAgenda||!svcsRes) return'), cumple = cuerpo.indexOf('setCumpleanos('), canciones = cuerpo.indexOf("/api/all-songs"), visita = cuerpo.indexOf('/api/portal/visita')
    assert.ok(cumple > 0 && salida > cumple, 'después de aplicar member, servicios de la persona, equipos, administración y cumpleaños')
    assert.ok(salida < canciones && salida < visita, 'antes de canciones, favoritas y visita')
  })
  await prueba('la carga de solo agenda no toca la pestaña si falla (usa la rama de recarga con datos): sigue habiendo exactamente tres setTab, todos con pestanaTrasCarga', async () => {
    assert.equal((cuerpo.match(/setTab\(/g) || []).length, 3)
    assert.equal((cuerpo.match(/setTab\(t=>pestanaTrasCarga\(t,'(agenda|sin-biblioteca)',esRecarga\) as Tab\)/g) || []).length, 3)
  })
  terminar()
})
