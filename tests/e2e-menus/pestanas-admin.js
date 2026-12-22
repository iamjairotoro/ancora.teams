// Punto 7 de «Movimiento» en un navegador REAL (Chrome por CDP): las pestañas de /home, /admin y el líder entran con el fundido del portal, una sola vez por cambio, sin bloquear toques y sin dejar `translate`. Datos INVENTADOS (inv5-mock.js); nada se escribe.
// Uso: scripts/verificacion/construir.sh 3177 → BASE=http://127.0.0.1:3177 node tests/e2e-menus/pestanas-admin.js [ancho] [light|dark] [admin|lider] [reducir]
const { lanzar, sleep } = require('./cdp.js'), M = require('./inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3177', [, , A = '390', TEMA = 'light', QUIEN = 'admin', REDUCIR] = process.argv, ancho = +A, tel = ancho <= 768, lider = QUIEN === 'lider', et = `${A} ${TEMA} ${QUIEN}${REDUCIR ? ' reducir' : ''}`
let fallas = 0; const ok = (m, v, d = '') => { console.log(`${v ? 'OK   ' : 'FALLA'} ${et} · ${m}${d === '' ? '' : ' ' + d}`); if (!v) fallas++ }
// Cuenta los fundidos de pestaña que empiezan de cero y toma la opacidad de la capa en cada cuadro.
const ESPIA = `(()=>{window.__an=[];addEventListener('animationstart',e=>{if(/^anc-pestana/.test(e.animationName))__an.push(e.animationName+(e.target.style.getPropertyValue('--anc-avance')?':sigue':''))},true);
window.__op=[];const m=()=>{const c=document.querySelector('[data-pestana]');if(c)__op.push(+getComputedStyle(c).opacity);requestAnimationFrame(m)};requestAnimationFrame(m)})()`
let cerrar = async () => {}      // pase lo que pase (error o tiempo agotado) se cierra el navegador: uno abierto por corrida termina ahogando el computador
const salir = async (cod, m) => { if (m) console.log(m); await Promise.race([cerrar(), sleep(3000)]); process.exit(cod) }
setTimeout(() => salir(2, 'FALLA tiempo agotado'), 75000)
;(async () => {
  const c = await lanzar(9700 + (process.pid % 90)), { send, ev, consola } = c; cerrar = c.cerrar
  if (lider) await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const u=new URL(location.href);if(!u.searchParams.has('__lider')){u.searchParams.set('__lider','1');history.replaceState(null,'',u)}})()` })
  for (const s of [M.MOCK, ESPIA]) await send('Page.addScriptToEvaluateOnNewDocument', { source: s })
  await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 1, mobile: tel }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: TEMA }, { name: 'prefers-reduced-motion', value: REDUCIR ? 'reduce' : 'no-preference' }] })
  const hasta = async (x, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(`!!(${x})`)) return true } catch (_) {} await sleep(30) } return false }
  const h1 = t => `[...document.querySelectorAll('main h1')].some(x=>x.textContent.trim().startsWith(${JSON.stringify(t)}))`
  const nav = t => `[...document.querySelectorAll('nav button')].find(b=>b.getBoundingClientRect().width>0&&b.textContent.trim()===${JSON.stringify(t)})`
  const limpiar = () => ev(`__an.length=0;__op.length=0`), an = () => ev('__an.join()'), reposo = `(()=>{const c=document.querySelector('[data-pestana]'),s=getComputedStyle(c);return s.translate==='none'&&s.opacity==='1'&&s.transform==='none'&&!c.hasAttribute('data-entra')})()`
  await send('Page.navigate', { url: B + '/home' }); await hasta(tel ? `${nav('Inicio')}&&!document.querySelector('main [aria-busy="true"]')` : `document.querySelector('main')`); await sleep(1200)
  if (!tel) { await send('Page.navigate', { url: B + '/admin?tab=setlist' }); await hasta(`document.querySelector('[data-pestana]')`); await sleep(1500)
    ok('escritorio: la envoltura no cuenta para el diseño', await ev(`getComputedStyle(document.querySelector('[data-pestana]')).display`) === 'contents'); ok('escritorio: sin fundido', await an() === '') }
  else {
    const NOMBRE = REDUCIR ? 'anc-pestana-fundido' : 'anc-pestana-entra'
    ok('al abrir la app no hay fundido de pestaña', await an() === '', await an())
    for (const p of lider ? ['Servicios', 'Personas', 'Resumen', 'Inicio'] : ['Servicios', 'Personas', 'Canciones', 'Admin', 'Servicios', 'Inicio']) {
      await limpiar(); await ev(`${nav(p)}.click()`); await sleep(900)
      const a = (await an()).split(',').filter(Boolean), op = await ev('__op'), i = op.findIndex(x => x < 1), baja = i < 0 ? 0 : op.slice(i).reduce((m, x, k, l) => k ? Math.max(m, l[k - 1] - x) : 0, 0)
      ok(`«${p}» entra con un solo fundido`, a.length > 0 && a.filter(x => x === NOMBRE).length <= 1 && a.filter(x => x === NOMBRE + ':sigue').length <= 1 && a.every(x => x.startsWith(NOMBRE))      /* si la ruta llega antes del segundo cuadro (~30 ms) solo se ve la parte que «sigue»; que no salte lo mide la opacidad, abajo */, a.join() || 'ninguno'); ok(`«${p}»: la opacidad no vuelve atrás`, baja < 0.12, baja.toFixed(2)); ok(`«${p}»: en reposo sin translate`, await hasta(reposo, 1500)) }
    await limpiar(); await sleep(1500); ok('quieto: no se repite', await an() === '')
    await limpiar(); await ev(`${nav('Personas')}.click()`); await sleep(50); await ev(`${nav('Servicios')}.click()`); ok('dos toques seguidos: gana el último', await hasta(h1('Servicios'), 4000)); await sleep(700); ok('…y sigue ahí', await ev(h1('Servicios')))
    await ev(`${nav('Inicio')}.click()`); await hasta(`location.pathname==='/home'`); await sleep(900); await limpiar(); await ev('history.back()'); await hasta(`location.pathname!=='/home'||location.search.includes('x')`, 4000); await sleep(700); ok('atrás del sistema: sin fundido nuestro', await an() === '', await an())
  }
  const ex = consola.filter(x => x.includes('EXCEPCIÓN')); ok('ningún error de la página', ex.length === 0, ex.join(' ').slice(0, 300)); await c.cerrar(); process.exit(fallas ? 1 : 0)
})().catch(e => salir(2, 'ERROR ' + e.stack))
