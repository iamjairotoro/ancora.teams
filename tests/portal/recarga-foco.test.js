// La recarga al volver a la app (visibilitychange / focus) no cambia la pestaña; la carga inicial se mantiene como hoy. Correr: `node tests/portal/recarga-foco.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const R = require(resolver(path.join(RAIZ, 'lib/portal/recarga')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const TABS = ['home', 'canciones', 'servicios', 'chats', 'perfil']

correr(async () => {
  await prueba('carga inicial: igual que antes (agenda caída → Inicio salvo en Servicios; sin biblioteca → «Canciones» cae a Inicio)', async () => {
    for (const t of TABS) assert.equal(R.pestanaTrasCarga(t, 'agenda', false), t === 'servicios' ? t : 'home', `agenda caída desde ${t}`)
    for (const t of TABS) assert.equal(R.pestanaTrasCarga(t, 'sin-biblioteca', false), t === 'canciones' ? 'home' : t, `sin biblioteca desde ${t}`) })
  await prueba('recarga al volver con la agenda caída o tardía: NUNCA cambia la pestaña', async () => {
    for (const t of TABS) assert.equal(R.pestanaTrasCarga(t, 'agenda', true), t, `recarga con agenda caída desde ${t}`) })
  await prueba('recarga que RESPONDE «sin biblioteca»: «Canciones» ya no existe en el menú, así que va a Inicio (como la carga inicial); las demás pestañas no se tocan', async () => {
    for (const t of TABS) assert.equal(R.pestanaTrasCarga(t, 'sin-biblioteca', true), t === 'canciones' ? 'home' : t, `recarga sin biblioteca desde ${t}`) })
  await prueba('PortalApp: visibilitychange y focus llaman a la recarga (esRecarga = true); la carga inicial, «Reintentar» y las convocatorias a la normal; ya no queda ningún setTab suelto dentro de la carga', async () => {
    const s = leer('app/portal/_components/PortalApp.tsx')
    assert.ok(/const loadData = useCallback\(\(\)=>cargar\(false\),\[cargar\]\)/.test(s) && /const recargarAlVolver = useCallback\(\(\)=>cargar\(true\),\[cargar\]\)/.test(s))
    assert.ok(/recargarAlVolver\(\)\)\.catch/.test(s) && /\},\[recargarAlVolver\]\)/.test(s), 'el aviso de «volví a la app» usa la recarga (una sola por vuelta: tests/portal/recarga-una-vez.test.js)')
    assert.ok(/useEffect\(\(\)=>\{loadData\(\)\},\[loadData\]\)/.test(s), 'la carga inicial se mantiene'); assert.ok(/onClick=\{\(\)=>\{ void loadData\(\) \}\}/.test(s), '«Reintentar» se mantiene')
    const i = s.indexOf('const cargar = useCallback'), j = s.indexOf('const loadData = useCallback'), cuerpo = s.slice(i, j)
    assert.ok(i > 0 && j > i); assert.equal((cuerpo.match(/setTab\(/g) || []).length, 3, 'tres cambios de pestaña dentro de la carga…'); assert.equal((cuerpo.match(/setTab\(t=>pestanaTrasCarga\(t,'(agenda|sin-biblioteca)',esRecarga\) as Tab\)/g) || []).length, 3, '…y los tres pasan por pestanaTrasCarga con esRecarga') })
  terminar()
})
