// Recarga en segundo plano (foco/visibilidad) fallida con datos ya en pantalla: aviso discreto «No pudimos actualizar. Reintentar», no el bloque de error. Correr: `node tests/portal/recarga-aviso.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = f => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const { TEXTOS } = require(resolver(path.join(RAIZ, 'lib/textos/comun')))

correr(async () => {
  await prueba('el texto del aviso es «No pudimos actualizar.» y el botón es el «Reintentar» de siempre', async () => {
    assert.equal(TEXTOS.noPudimosActualizar, 'No pudimos actualizar.'); assert.equal(TEXTOS.reintentar, 'Reintentar') })
  await prueba('la carga INICIAL con error sigue igual: sin datos en pantalla (hayDatos), se marca errorCarga como antes; con datos (recarga, o lo guardado) solo avisa', async () => {
    const s = sinComentarios('app/portal/_components/PortalApp.tsx')
    assert.equal((s.match(/if\(hayDatos\.current\)\{ avisar\(true\); return \} setErrorCarga\('agenda'\);/g) || []).length, 2, 'los dos caminos de falla de la agenda: con datos en pantalla avisa y sale; si no, el bloque de error de siempre')
    assert.ok(/setErrorCarga\('agenda'\); setTab\(t=>pestanaTrasCarga\(t,'agenda',esRecarga\) as Tab\); setLoading\(false\)/.test(s), 'lo de después (pestaña y loading) no cambió')
    assert.ok(/useEffect\(\(\)=>\{loadData\(\)\},\[loadData\]\)/.test(s) && /const loadData = useCallback\(\(\)=>cargar\(false\),\[cargar\]\)/.test(s), 'la carga inicial y «Reintentar» del bloque de error siguen con esRecarga = false') })
  await prueba('con datos en pantalla, una recarga fallida conserva lo que había (agenda, canciones, favoritas, servicios) y enciende el aviso; una recarga completa lo apaga; solo cuenta la respuesta más reciente', async () => {
    const s = sinComentarios('app/portal/_components/PortalApp.tsx')
    assert.ok(/const parcial = hayDatos\.current /.test(s)); assert.ok(/if\(parcial\) fallo=true; else setErrorCarga\(p=>p\?\?'canciones'\)/.test(s), 'canciones: con datos, aviso; sin ellos, el error de siempre')
    assert.ok(/if\(songsRes\.ok\|\|!parcial\)/.test(s) && /if\(favRes\.ok\|\|!parcial\)/.test(s) && /if\(svcsRes\.ok\|\|!parcial\)/.test(s), 'una respuesta caída no vacía lo que ya había')
    assert.ok(/hayDatos\.current=true; avisar\(fallo\)/.test(s), 'una recarga completa apaga el aviso (y una parcial lo deja encendido)')
    assert.ok(/const mia = \+\+secuencia\.current/.test(s) && /if\(mia===secuencia\.current\) setAvisoRecarga\(v\)/.test(s), 'una respuesta vieja no enciende ni apaga el aviso') })
  await prueba('el aviso: role="status" (no bloquea ni roba el foco), con «Reintentar» que recarga en segundo plano; no se muestra con el menú oculto (chat o lectura abierta)', async () => {
    const s = sinComentarios('app/portal/_components/PortalApp.tsx')
    assert.ok(/\{avisoRecarga&&!menuOculto&&\(/.test(s)); assert.ok(/className=\{`\$\{ui\.avisoRecarga\}\$\{audioActivo\?` \$\{ui\.avisoRecargaConAudio\}`:''\}`\} role="status"/.test(s))
    assert.ok(/onClick=\{\(\)=>\{ setAvisoRecarga\(false\); void recargarAlVolver\(\) \}\}>\{TEXTOS\.reintentar\}/.test(s) && /\{TEXTOS\.noPudimosActualizar\}/.test(s)) })
  await prueba('el estilo no mueve nada cuando no hay aviso: solo clases nuevas (.avisoRecarga…), fijo, sin tocar reglas existentes', async () => {
    const css = leer('app/portal/_components/portal.module.css'), i = css.indexOf('.avisoRecarga{'); assert.ok(i > 0)
    assert.ok(/position:fixed; z-index:var\(--z-toast\)/.test(css.slice(i))); assert.ok(!/\.avisoRecarga/.test(css.slice(0, i)), 'nada del aviso antes de su bloque') })
  terminar()
})
