// El cliente de Supabase del navegador no viaja en el arranque del portal del músico (diagnóstico de rendimiento, B1): se carga bajo demanda para «Cerrar sesión» y «Continuar con Google».
// Se prueba: que nada de app/portal lo importe de forma estática, que la carga sea una sola y se pueda reintentar, que los dos botones lo precarguen (reposo, enfoque y toque) y esperen la carga antes de usarlo,
// y que el resto de la app (admin, home, /login) siga como estaba. Sin red. Correr: `node tests/portal/supabase-bajo-demanda.test.js`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs'), Module = require('module')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const archivos = d => fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? archivos(path.join(d, e.name)) : [path.join(d, e.name)])

correr(async () => {
  await prueba('nada de app/portal importa lib/supabase de forma estática (ni sus archivos de componentes compartidos con el portal importan el cliente en el arranque)', async () => {
    const malos = archivos('app/portal').filter(f => /\.(tsx?|ts)$/.test(f)).filter(f => /import[^;\n]*from\s+['"]@\/lib\/supabase['"]|import\s+['"]@\/lib\/supabase['"]|require\(['"]@\/lib\/supabase['"]\)/.test(leer(f)))
    assert.deepEqual(malos, [], 'importan el cliente de Supabase de forma estática: ' + malos.join(', '))
    assert.ok(/import\('@\/lib\/supabase'\)/.test(leer('lib/supabaseBajoDemanda.ts')), 'el único camino al cliente en el portal es la importación dinámica') })
  await prueba('cargarSupabase: una sola carga (compartida), reintenta tras un fallo y precargarSupabase nunca lanza', async () => {
    const anterior = Module._load; let cargas = 0, fallar = true
    const cliente = { auth: { signOut: async () => {} } }
    Module._load = function (req, ...r) { if (req === '@/lib/supabase') { cargas++; if (fallar) throw new Error('sin conexión'); return { supabase: cliente } } return anterior.call(this, req, ...r) }
    try {
      const B = require(resolver(path.join(RAIZ, 'lib/supabaseBajoDemanda')))
      await assert.rejects(B.cargarSupabase(), /sin conexión/); assert.equal(cargas, 1)
      B.precargarSupabase(); await new Promise(r => setTimeout(r, 20)); assert.equal(cargas, 2, 'tras el fallo vuelve a intentar')
      fallar = false
      const [a, b] = await Promise.all([B.cargarSupabase(), B.cargarSupabase()]); assert.equal(a, cliente); assert.equal(a, b); assert.equal(cargas, 3, 'una sola carga para varias llamadas')
      await B.cargarSupabase(); await B.cargarSupabase(); B.precargarSupabase(); assert.equal(cargas, 3, 'ya cargado: no vuelve a pedirlo')
    } finally { Module._load = anterior } })
  await prueba('«Continuar con Google»: precarga en reposo y al enfocar o tocar el botón; espera el cliente antes de abrir Google; si no se pudo cargar, avisa y deja intentar de nuevo', async () => {
    const x = leer('app/portal/_components/PortalLogin.tsx')
    assert.ok(/useEffect\(\(\) => precargarEnReposo\(\), \[\]\)/.test(x)); assert.ok(/onPointerEnter=\{precargarSupabase\} onFocus=\{precargarSupabase\} onTouchStart=\{precargarSupabase\}/.test(x))
    assert.ok(/supabase = await cargarSupabase\(\)/.test(x) && /No se pudo abrir Google\. Revisa tu conexión/.test(x) && x.indexOf('await cargarSupabase()') < x.indexOf('supabase.auth.signInWithOAuth'))
    assert.ok(x.includes("document.cookie = `ancora-next=${encodeURIComponent('/portal')}; path=/; max-age=600; samesite=lax`") && x.includes('redirectTo: `${window.location.origin}/auth/callback`') && x.includes("provider: 'google'"), 'el destino, la cookie de un solo uso y la URL de redirección siguen igual') })
  await prueba('«Cerrar sesión»: precarga igual; primero la ruta del servidor y luego signOut() del cliente; sin conexión no navega ni deja la sesión de Google a medias', async () => {
    const x = leer('app/portal/_components/perfil/Perfil.tsx')
    assert.equal((x.match(/onPointerEnter=\{precargarSupabase\} onFocus=\{precargarSupabase\} onTouchStart=\{precargarSupabase\}/g) || []).length, 2, 'los dos botones (teléfono y escritorio)'); assert.ok(/useEffect\(\(\) => precargarEnReposo\(\), \[\]\)/.test(x))
    const i = x.indexOf('async function cerrarSesion'), f = x.slice(i, x.indexOf('return (', i))
    assert.ok(f.indexOf("'/api/portal/salir'") < f.indexOf('await cargarSupabase()') && f.indexOf('await cargarSupabase()') < f.indexOf("window.location.href = esSesion ? '/portal' : '/login'"))
    assert.ok(/catch \{ await avisar\('No se pudo cerrar la sesión\./.test(f) && /\.auth\.signOut\(\)/.test(f)) })
  await prueba('NADA de lo que carga el layout raíz (todas las rutas) importa lib/supabase de forma estática: AuthGateProvider y findMemberByEmail lo bajan bajo demanda; dbErrorText vive aparte', async () => {
    const resolverImp = (desde, spec) => { const base = spec.startsWith('@/') ? path.join(RAIZ, spec.slice(2)) : spec.startsWith('.') ? path.join(path.dirname(path.join(RAIZ, desde)), spec) : null; if (!base) return null
      for (const c of [base + '.tsx', base + '.ts', path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) if (fs.existsSync(c)) return path.relative(RAIZ, c); return null }
    const vistos = new Set(), pendientes = ['app/layout.tsx'], malos = []
    while (pendientes.length) { const f = pendientes.pop(); if (vistos.has(f)) continue; vistos.add(f)
      for (const m of leer(f).matchAll(/(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;\n]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g)) { const spec = m[1] || m[2]; const r = resolverImp(f, spec); if (!r) continue
        if (r === 'lib/supabase.ts') malos.push(f); else pendientes.push(r) } }
    assert.deepEqual(malos, [], 'importan lib/supabase de forma estática en el camino del layout raíz: ' + malos.join(', '))
    assert.ok(vistos.has('lib/AuthGateContext.tsx') && vistos.has('lib/findMemberByEmail.ts'), 'el recorrido sí llega a AuthGateProvider y findMemberByEmail')
    const g = leer('lib/AuthGateContext.tsx'); assert.ok(/import \{ cargarSupabase \} from '\.\/supabaseBajoDemanda'/.test(g) && /if \(!armado\) return/.test(g) && /setArmado\(true\)/.test(g), 'el listener solo se arma cuando alguien pide la sesión')
    assert.ok(/const db = client \?\? \(await import\('\.\/supabase'\)\)\.supabase/.test(leer('lib/findMemberByEmail.ts')))
    const t = leer('lib/addToTeam.ts'); assert.ok(/export \{ dbErrorText \} from '\.\/dbErrorText'/.test(t), 'quien importaba dbErrorText de addToTeam no cambia') })
  await prueba('el resto de la app sigue como estaba: admin, home y /login importan el cliente directo (allí hace falta desde el principio)', async () => {
    for (const f of ['app/login/page.tsx', 'app/admin/page.tsx', 'app/home/page.tsx', 'app/home/servicios/page.tsx', 'app/home/personas/page.tsx', 'app/home/resumen/page.tsx']) assert.ok(/from '@\/lib\/supabase'/.test(leer(f)), f)
    assert.equal(leer('lib/supabase.ts').trim().split('\n').filter(l => l.trim()).length <= 8, true, 'lib/supabase.ts sin cambios de fondo (el cliente es el mismo; solo se añadió el aviso de cerrar sesión que borra los borradores de letra)') })
  terminar()
})
