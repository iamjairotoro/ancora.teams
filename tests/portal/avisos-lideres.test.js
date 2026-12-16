// Los avisos para líderes y administradores (/home y /admin, teléfono): la misma invitación, solo en teléfono y con la persona de la sesión; cada «Cerrar sesión» limpia primero la suscripción de este
// dispositivo (con tope), y el escritorio queda como estaba. Mira el código real de las pantallas; no hay base, ni permiso, ni avisos. Correr: `node tests/portal/avisos-lideres.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const RAIZ = path.resolve(__dirname, '..', '..'), sc = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), leer = f => sc(fs.readFileSync(path.join(RAIZ, f), 'utf8'))
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('avisos para líderes y administradores')
t('/home: la tarjeta va SOLO en la rama de teléfono, con la persona de la sesión; el escritorio (<Home/>) no cambió', () => {
  const h = leer('app/home/page.tsx'); assert.ok(/telefono \? <>\{memberId&&<AvisosDelLider memberId=\{memberId\}\/>\}\{homeMovil\}<\/> : <Home \{\.\.\.homeProps\} \/>/.test(h)); assert.ok(/import AvisosDelLider from '@\/app\/portal\/_components\/perfil\/AvisosDelLider'/.test(h)) })
t('/admin: la tarjeta va en la lista de servicios del teléfono (nada en escritorio)', () => {
  const a = leer('app/admin/page.tsx'); assert.ok(/listaMovil \? \(<>\s*\{memberId&&<AvisosDelLider memberId=\{memberId\}\/>\}\s*<ListaServicios/.test(a)) })
t('el componente usa la sesión (sin token: usePush(null, …)) y las mismas reglas que el portal', () => {
  const c = leer('app/portal/_components/perfil/AvisosDelLider.tsx'); assert.ok(/usePush\(null, memberId \|\| undefined\)/.test(c) && /useInvitacionAvisos\(push, memberId \|\| undefined\)/.test(c) && /if \(!avisos\.tipo\) return null/.test(c)) })
t('TODOS los «Cerrar sesión» de /home y /admin limpian la suscripción antes de cerrar la sesión', () => {
  let total = 0
  for (const f of ['app/home/page.tsx', 'app/home/personas/page.tsx', 'app/home/resumen/page.tsx', 'app/home/servicios/page.tsx', 'app/admin/page.tsx']) {
    const s = leer(f), cierres = (s.match(/auth\.signOut\(\)/g) || []).length, limpios = (s.match(/await limpiarAvisosAntesDeSalir\(\); await supabase\.auth\.signOut\(\)/g) || []).length
    assert.equal(limpios, cierres, f); assert.ok(/import \{ limpiarAvisosAntesDeSalir \} from '@\/lib\/push\/dispositivo'/.test(s), f); total += cierres }
  assert.equal(total, 10) })
t('no queda ningún cierre de sesión de Google sin limpiar en toda la app (salvo el Perfil del portal, que ya lo hace con su token)', () => {
  const sin = []; const rec = d => { for (const e of fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!['node_modules', '.next'].includes(e.name)) rec(p) } else if (/\.tsx?$/.test(e.name)) { const s = leer(p); if (/auth\.signOut\(\)/.test(s) && !/limpiarAvisosAntesDeSalir|quitarSuscripcionDeEsteDispositivo/.test(s)) sin.push(p) } } }
  rec('app'); rec('components'); assert.deepEqual(sin, []) })
console.log(`\n${n} comprobaciones OK`)
