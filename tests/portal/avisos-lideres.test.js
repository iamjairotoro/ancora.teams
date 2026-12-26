// Los avisos para líderes y administradores (/home y /admin, teléfono): la misma invitación, solo en teléfono y con la persona de la sesión; cada «Cerrar sesión» limpia primero la suscripción de este
// dispositivo (con tope), y el escritorio queda como estaba. Mira el código real de las pantallas; no hay base, ni permiso, ni avisos. Correr: `node tests/portal/avisos-lideres.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const RAIZ = path.resolve(__dirname, '..', '..'), sc = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), leer = f => sc(fs.readFileSync(path.join(RAIZ, f), 'utf8'))
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('avisos para líderes y administradores')
t('/home: la franja va DEBAJO de la tira de días y ANTES del servicio (por una ranura de HomeAdminMovil); el escritorio (<Home/>) no cambió', () => {
  const h = leer('app/home/page.tsx'), m = leer('components/home/HomeAdminMovil.tsx')
  assert.ok(/<HomeAdminMovil\s+orgName=\{NOMBRE_MARCA\} avisos=\{memberId \? <AvisosDelLider memberId=\{memberId\}\/> : null\}/.test(h) && /telefono \? <SoloLectura activo=\{deGuardado \|\| resumenAdmin\.deGuardado\}>\{homeMovil\}<\/SoloLectura> : <Home \{\.\.\.homeProps\} \/>/.test(h), 'solo la rama de teléfono; escritorio igual'); assert.ok(/import AvisosDelLider from '@\/app\/portal\/_components\/perfil\/AvisosDelLider'/.test(h))
  assert.ok(m.indexOf('<TiraDias') < m.indexOf('{p.avisos}') && m.indexOf('{p.avisos}') < m.indexOf('{carga ?? ('), 'tira de días → franja → servicio') })
t('/admin (teléfono): la franja va bajo el título de la lista de servicios y antes de la lista; nada en escritorio', () => {
  const a = leer('app/admin/page.tsx'), l = leer('components/servicio-movil/ListaServicios.tsx')
  assert.ok(/listaMovil \? \(<>\s*<ListaServicios avisos=\{memberId \? <AvisosDelLider memberId=\{memberId\}\/> : null\} servicios=/.test(a)); assert.ok(l.indexOf('<h1 className={ui.titulo}>') < l.indexOf('{p.avisos}') && l.indexOf('{p.avisos}') < l.indexOf('{p.error ? (')) })
t('portal: la franja va debajo de la tira de días y antes de «Mis equipos» y del próximo servicio (Inicio → InicioTelefono); PortalApp ya no la pone aparte', () => {
  const t0 = leer('app/portal/_components/inicio/InicioTelefono.tsx'), i = leer('app/portal/_components/inicio/Inicio.tsx'), p = leer('app/portal/_components/PortalApp.tsx')
  assert.ok(t0.indexOf('<TiraDias') < t0.indexOf('{avisos}') && t0.indexOf('{avisos}') < t0.indexOf('<MisEquipos') && t0.indexOf('{avisos}') < t0.indexOf('T.proximos'), 'orden'); assert.ok(/avisos=\{avisos\} \/>/.test(i), 'Inicio la pasa al teléfono')
  assert.ok(/<Inicio avisos=\{avisos\.tipo&&<InvitacionAvisos tipo=\{avisos\.tipo\} fase=\{avisos\.fase\} onActivar=\{avisos\.activar\} onAhoraNo=\{avisos\.ahoraNo\} onEntendido=\{avisos\.entendido\}\/>\}/.test(p) && !/tabC==='home'&&avisos\.tipo/.test(p), 'una sola vez, dentro de Inicio') })
t('las tres pantallas usan UN solo componente (InvitacionAvisos): ninguna dibuja su propia versión', () => {
  const todos = ['app/portal/_components/PortalApp.tsx', 'app/portal/_components/perfil/AvisosDelLider.tsx'].map(leer).join('\n'); assert.equal((todos.match(/<InvitacionAvisos /g) || []).length, 2, 'portal y líderes montan el mismo componente'); assert.ok(!/Activa los avisos/.test(leer('app/home/page.tsx') + leer('app/admin/page.tsx'))) })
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
