// El menú del líder en teléfono navega SIN recargar el documento (router.push, como el administrador): no vuelve a bajar el cliente ni a resolver la sesión. Los permisos siguen validándose: cada página exige la puerta (AuthGate: 'ready' y rol)
// y cada ruta /api/lider/* vuelve a validar la sesión en el servidor. El recorrido real (0 documentos nuevos) lo hace tests/e2e-menus/lider-nav.js. Correr: `node tests/portal/lider-nav-sin-recarga.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const fs = require('fs'), path = require('path')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), plano = t => t.replace(/\s+/g, ' ')
correr(async () => {
  await prueba('los onSelect del menú del líder (Home, Servicios, Personas, Resumen) usan router.push, no window.location.href', async () => {
    for (const f of ['app/home/personas/page.tsx', 'app/home/resumen/page.tsx', 'app/home/servicios/page.tsx', 'app/home/page.tsx']) {
      const x = plano(leer(f)); const m = x.match(/<MenuLiderMovil[^>]*onSelect=\{[^}]*\}[^}]*\}/); assert.ok(m, f + ': tiene el menú del líder')
      assert.ok(m[0].includes('router.push(destinoDeMenuLider(k))') || /salir\([^;]*destinoDeMenuLider\(k\)\)/.test(x), f + ': navega sin recargar'); assert.ok(!m[0].includes('window.location'), f) }
    assert.ok(/setSaliendo\(titulo\); router\.push\(href\)/.test(leer('lib/salidaInmediata.ts')), 'salir() también es router.push') })
  await prueba('cada pantalla del líder sigue exigiendo la puerta y el servidor sigue validando', async () => {
    for (const f of ['app/home/personas/page.tsx', 'app/home/resumen/page.tsx', 'app/home/servicios/page.tsx']) { const x = plano(leer(f)); assert.ok(x.includes("gate.status === 'ready' && (gate.isOrgAdmin || gate.isAnyTeamLeader)") && x.includes('const listo = permitido && !esAdmin'), f + ': puerta de acceso') }
    for (const r of ['servicios', 'servicio', 'personas', 'estadisticas', 'asignar', 'cupos']) assert.ok(/requireLiderDeLaSesion|entrar\(|entrarLectura\(/.test(leer(`app/api/lider/${r}/route.ts`)), r + ': valida la sesión en el servidor') })
  terminar(); process.exit(0)
})
