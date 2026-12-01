// Acceso a /admin y /home SIN sesión y con el cliente de Supabase bajo demanda fallando o tardando (Chrome real, contra un build en marcha). Uso: BASE=http://127.0.0.1:3168 node tests/e2e-menus/acceso-sin-sesion.js
// Comprueba, por ruta: (1) sin sesión → termina en /login?next=<la ruta> y nunca pinta contenido de administración; (2) con el cliente BLOQUEADO (descarga fallida) y una sesión simulada → también a /login, sin contenido
// (falla cerrado; ojo: /admin y /home traen el cliente DENTRO de su propia página, así que bloquearlo impide que la página arranque: lo que se comprueba es que no se vea nada); (3) con el cliente RETENIDO 8 s → durante la espera solo «Verificando acceso…» o nada, sin contenido; no se muestra nada de administración en ningún momento.
const path = require('path'), http = require('http')
const { lanzar, sleep } = require('./cdp.js'), inv5 = require('./inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168'
const RUTAS = ['/admin', '/home', '/home/servicios', '/home/personas', '/home/resumen']
const CONTENIDO = /MODO ADMIN|Modo Usuario|Cerrar sesión|Personas y equipos|Servicios\s*\n|Canciones\s*\n/    // textos que solo existen con acceso concedido
const get = u => new Promise((res, rej) => http.get(u, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(d)) }).on('error', rej))
;(async () => {
  // Los chunks que traen el cliente de Supabase (se reconocen por su contenido: «GoTrue»), tomados del HTML de /login
  const html = await get(B + '/login'), srcs = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[^"' ]+\.js/g)].map(m => m[0]))], sb = []
  for (const s of srcs) if ((await get(B + s)).includes('GoTrue')) sb.push(s)
  console.log('chunks del cliente de Supabase:', sb.join(', ') || '(ninguno)')
  let fallos = 0; const ok = (c, m) => { console.log((c ? '  OK     ' : '  FALLA  ') + m); if (!c) fallos++ }
  for (const ruta of RUTAS) {
    // (1) sin sesión
    let c = await lanzar(9580)
    await c.send('Page.navigate', { url: B + ruta }); await sleep(4000)
    let u = new URL(await c.ev('location.href')), txt = await c.ev('document.body.innerText').catch(() => '')
    ok(u.pathname === '/login' && (u.searchParams.get('next') || '').startsWith(ruta), `${ruta} sin sesión → ${u.pathname}${u.search}`); ok(!CONTENIDO.test(txt) || u.pathname === '/login', `${ruta} sin sesión: sin contenido de administración`); await c.cerrar()
    // (2) cliente bloqueado + sesión simulada (cookie del simulador)
    c = await lanzar(9581); await c.send('Network.setBlockedURLs', { urls: sb.map(s => '*' + s) })
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: inv5.MOCK }); await c.send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: inv5.SESION(), url: B })
    let visto = false; await c.send('Page.navigate', { url: B + ruta })
    for (let i = 0; i < 40; i++) { await sleep(100); const t = await c.ev('document.body.innerText').catch(() => ''); if (CONTENIDO.test(t) && !/login/.test(await c.ev('location.pathname').catch(() => ''))) visto = true }
    await sleep(2500); u = new URL(await c.ev('location.href').catch(() => B + '/login'))
    ok(!visto, `${ruta} con el cliente bloqueado: nunca se vio contenido de administración`); ok(u.pathname === '/login' || !CONTENIDO.test(await c.ev('document.body.innerText').catch(() => '')), `${ruta} con el cliente bloqueado → ${u.pathname} (cerrado)`); await c.cerrar()
    // (3) cliente retenido 8 s
    c = await lanzar(9582); await c.send('Fetch.enable', { patterns: sb.map(s => ({ urlPattern: '*' + s, requestStage: 'Request' })) })
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: inv5.MOCK }); await c.send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: inv5.SESION(), url: B })
    const retenidas = new Set(); visto = false; await c.send('Page.navigate', { url: B + ruta })
    const t0 = Date.now(); let liberado = false
    while (Date.now() - t0 < 12000) { await sleep(200)
      for (const e of c.eventos) if (e.method === 'Fetch.requestPaused' && !retenidas.has(e.params.requestId)) retenidas.add(e.params.requestId)
      if (!liberado && Date.now() - t0 > 8000) { liberado = true; for (const id of retenidas) c.send('Fetch.continueRequest', { requestId: id }).catch(() => {}) }
      if (!liberado) { const t = await c.ev('document.body.innerText').catch(() => ''); if (CONTENIDO.test(t)) visto = true } }
    ok(retenidas.size > 0 ? !visto : true, `${ruta} con el cliente retenido 8 s: ${retenidas.size ? 'sin contenido mientras tarda' : '(no pidió el cliente: sin sesión que resolver)'}`); await c.cerrar()
  }
  console.log(fallos ? `\n${fallos} FALLAS` : '\nTodo cerrado y redirigido como se espera'); process.exit(fallos ? 1 : 0)
})()
