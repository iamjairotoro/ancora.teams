// El estado de las personas según quién mira, en un navegador REAL (Chrome por CDP), teléfono: administrador, líder en SU equipo y líder en un equipo que NO lidera, con los MISMOS datos y un caso de cada estado (inv5-mock.js, __casos).
// Datos INVENTADOS; nada se escribe. Uso: scripts/verificacion/construir.sh 3177 → BASE=http://127.0.0.1:3177 node tests/e2e-menus/estados-por-rol.js [ancho] [light|dark]
const { lanzar, sleep } = require('./cdp.js'), M = require('./inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3177', [, , A = '390', TEMA = 'light'] = process.argv, et = `${A} ${TEMA}`
let fallas = 0; const ok = (m, v, d = '') => { console.log(`${v ? 'OK   ' : 'FALLA'} ${et} · ${m}${d === '' ? '' : ' → ' + (typeof d === 'string' ? d : JSON.stringify(d))}`); if (!v) fallas++ }
let cerrar = async () => {}; const salir = async (cod, m) => { if (m) console.log(m); await Promise.race([cerrar(), sleep(3000)]); process.exit(cod) }
setTimeout(() => salir(2, 'FALLA tiempo agotado'), 80000)
const PROPIO = [['Ana', 'Confirmado'], ['Juan', 'Por responder'], ['María', 'Por responder'], ['Pedro', 'No viene'], ['Luis', 'Sin notificar']]
;(async () => {
  const c = await lanzar(9500 + (process.pid % 90)), { send, ev, consola } = c; cerrar = c.cerrar
  // Al navegar dentro de la app se conserva el rol del arnés.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('__casos','1')}catch{}` }); await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK })
  await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: +A, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: TEMA }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
  const hasta = async (x, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(`!!(${x})`)) return true } catch (_) {} await sleep(30) } return false }
  const ir = async (u, x) => { await send('Page.navigate', { url: B + u }); const v = await hasta(x); await sleep(400); if (!v) ok('abre ' + u, false); return v }
  const BARRA = `document.querySelector('main [class*="pista"]')`, LISTA = `document.querySelector('main [class*="estadoPersona"]')`
  // Cada barra: equipo, texto y [clase de color, ancho] de sus segmentos.
  const barras = () => ev(`[...document.querySelectorAll('main [class*="pista"]')].map(p=>({t:p.parentElement.lastElementChild.textContent,n:p.children.length,c:[...p.children].map(s=>getComputedStyle(s).backgroundColor)}))`)
  const personas = () => ev(`[...document.querySelectorAll('main [class*="estadoPersona"]')].map(s=>[s.previousElementSibling.textContent.split(' ')[0],s.textContent,getComputedStyle(s.firstElementChild).backgroundColor,s.firstElementChild.getAttribute('aria-hidden')])`)
  const arbol = async () => { await send('Accessibility.enable'); return (await send('Accessibility.getFullAXTree')).nodes.filter(n => !n.ignored).map(n => (n.name && n.name.value) || '').join('|') }
  const cabe = () => ev(`document.scrollingElement.scrollWidth<=innerWidth`)
  const palabras = l => l.map(x => [x[0], x[1]])

  await ir('/home', BARRA); const adm = await barras()
  ok('administrador · Inicio, los dos equipos', adm.length === 2 && adm[0].t === '1 confirmado · 2 por responder · 1 sin notificar · 1 no viene' && /^1 confirmado · 2 por responder · 1 sin notificar · 1 no viene/.test(adm[1].t), adm.map(x => x.t))
  await ir('/admin?tab=setlist&servicio=conv&equipo=t1', LISTA); const la = await personas(); ok('administrador · lista del equipo', JSON.stringify(palabras(la)) === JSON.stringify(PROPIO), palabras(la)); const GRIS = la.find(x => x[1] === 'Sin notificar')[2], VERDE = la.find(x => x[1] === 'Confirmado')[2]

  await ir('/home?__lider=1', BARRA); const lid = await barras(); ok('líder · Inicio: la barra y el texto de SU equipo son los del administrador; no hay otros equipos', lid.length === 1 && lid[0].t === adm[0].t && JSON.stringify(lid[0].c) === JSON.stringify(adm[0].c), lid.map(x => x.t)); ok('líder · Inicio cabe en la pantalla', await cabe())
  await ir('/home/servicios?__lider=1&servicio=conv&equipo=t1', LISTA); const lp = await personas(); ok('líder, SU equipo · las mismas palabras y colores que el administrador', JSON.stringify(lp) === JSON.stringify(la), palabras(lp)); ok('líder, SU equipo · cuenta 1 confirmado', await ev(`/1 de 5 confirmados/.test(document.querySelector('main').innerText)`))
  await ev(`(()=>{let e=[...document.querySelectorAll('main [class*="posPersonaNombre"]')].find(x=>/^Juan/.test(x.textContent));while(e&&!e.querySelector('button[class*="posAbrir"]')&&!e.matches('button'))e=e.parentElement;(e.matches('button')?e:e.querySelector('button[class*="posAbrir"]')).click()})()`); await hasta(`document.querySelector('[data-hoja]')`); await sleep(400)
  ok('líder, SU equipo · la hoja de la posición también dice «Por responder»', await ev(`/Juan[\\s\\S]*?Por responder/.test(document.querySelector('[data-hoja]').innerText)`), await ev(`document.querySelector('[data-hoja]').innerText.replace(/\\s+/g,' ').slice(0,200)`))

  await ir('/home/servicios?__lider=1&servicio=conv&equipo=t2', LISTA); const aj = await personas(), conf = aj.filter(x => x[1] === 'Confirmado'), sin = aj.filter(x => x[1] === 'Sin confirmar')
  ok('líder, equipo AJENO · 1 «Confirmado» en verde y 4 «Sin confirmar» en gris', aj.length === 5 && conf.length === 1 && conf[0][2] === VERDE && sin.length === 4 && sin.every(x => x[2] === GRIS && x[3] === 'true'), palabras(aj))
  const lee = await arbol(); ok('líder, equipo AJENO · el lector de pantalla oye «Sin confirmar» y ninguna otra causa', (lee.match(/Sin confirmar/g) || []).length >= 4 && !/Por responder|No viene|Sin notificar|MOTIVO/.test(lee))
  ok('líder, equipo AJENO · cabe en la pantalla y nada delata el motivo', await cabe() && await ev(`!/Por responder|No viene|Sin notificar|MOTIVO|cambió/.test(document.documentElement.innerHTML)`))
  const ex = consola.filter(x => x.includes('EXCEPCIÓN')); ok('ningún error de la página', ex.length === 0, ex.join(' ').slice(0, 300)); await salir(fallas ? 1 : 0)
})().catch(e => salir(2, 'ERROR ' + e.stack))
