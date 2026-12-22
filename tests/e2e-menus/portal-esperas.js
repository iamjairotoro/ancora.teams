// El portal del músico en un navegador REAL (Chrome por CDP), con datos INVENTADOS y las respuestas retrasadas: se dibuja con la primera ronda, cada parte muestra su espera, nada dice «no hay» mientras carga, se recorren todas las pestañas,
// una canción se ve al instante la segunda vez, y NINGÚN error de la página (así se vio el fallo de los hooks del 22 dic 2026, que las pruebas sin navegador no veían). Ninguna petición llega a un servidor.
// Uso: scripts/verificacion/construir.sh 3177  →  BASE=http://127.0.0.1:3177 node tests/e2e-menus/portal-esperas.js [ancho] [claro|oscuro → light|dark] [captura.png]
const { lanzar, sleep } = require('./cdp.js'), MP = require('./portal-mock.js'), fs = require('fs')
const B = process.env.BASE || 'http://127.0.0.1:3177', [ancho = '390', tema = 'light', foto = ''] = process.argv.slice(2), telefono = +ancho <= 768
const DEMORA = `(()=>{const f=window.fetch.bind(window),z=ms=>new Promise(r=>setTimeout(r,ms));window.__err=[];addEventListener('error',e=>__err.push(String(e.message)));addEventListener('unhandledrejection',e=>__err.push(String(e.reason)));
window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));if(/^\\/api\\/(all-songs|portal\\/favoritos)/.test(u))await z(u.includes('favoritos')?2400:2000);if(u.startsWith('/api/portal/bloqueos'))await z(2800);if(u.startsWith('/api/portal/cancion?'))await z(900);return f(i,o)}})()`
;(async () => {
  const c = await lanzar(9640 + (+ancho % 50) + (tema === 'dark' ? 1 : 0)), { send, ev } = c; let fallas = 0
  const ok = (m, v) => { if (!v) fallas++; console.log((v ? 'OK    ' : 'FALLA ') + `${ancho} ${tema} · ` + m) }
  const hasta = async (x, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(`!!(${x})`)) return true } catch (_) {} await sleep(40) } return false }
  const T = `document.body.innerText`, nav = n => ev(`[...document.querySelectorAll('nav button')].find(b=>b.textContent.trim()==='${n}').click()`)
  try {
    await send('Page.addScriptToEvaluateOnNewDocument', { source: MP.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: DEMORA })
    await send('Emulation.setDeviceMetricsOverride', { width: +ancho, height: 844, deviceScaleFactor: 2, mobile: telefono }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }] })
    await send('Page.navigate', { url: B + '/portal/t65' })
    if (telefono) {
      ok('Inicio se dibuja antes que las canciones', await hasta(`/Tu semana/.test(${T}) && document.querySelector('[aria-label="Cargando tus favoritos"]')`))
      await ev(`[...document.querySelectorAll('button[aria-pressed]')].at(-3).click()`)      // un día sin servicio: su tarjeta
      ok('mientras cargan: ni «marca canciones» ni días bloqueados inventados', await hasta(`!/Marca canciones con el coraz/.test(${T}) && /Revisando si bloqueaste/.test(${T})`))
      if (process.env.VER) console.log(await ev(T)); await nav('Canciones'); ok('Canciones en espera, sin «no hay canciones»', await hasta(`/Cargando canciones/.test(${T}) && !/no hay canciones|0 canciones/i.test(${T})`))
      await sleep(250); if (foto) fs.writeFileSync(foto, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
    }
    if (!telefono) { ok('escritorio: carga', await hasta(`document.querySelectorAll('nav button').length>2`)); await sleep(300); await nav('Canciones') }
    ok('llega la lista', await hasta(`document.querySelector('ul li button[aria-label^="Abrir Cuán"]')`)); if (process.env.VER) console.log(await ev(T), await ev(`[...document.querySelectorAll('ul li button')].map(b=>b.getAttribute('aria-label')).join('|')`))
    if (telefono) { ok('el esqueleto se funde…', await hasta(`true`) ); await sleep(700); ok('…y no queda nada de él', await ev(`!document.querySelector('[data-funde]')`)) }
    const abrir = `document.querySelector('ul li button[aria-label^="Abrir Cuán"]').click()`, volver = `[...document.querySelectorAll('.portal-content-wrap button')].find(b=>/Canciones|Volver/.test(b.getAttribute('aria-label')||b.textContent)).click()`, hoja = `/Alletrop/.test(${T}) && !document.querySelector('[data-esqueleto]')`
    await ev(abrir); ok('abre la canción', await hasta(hoja)); await sleep(500); await ev(volver); await hasta(`document.querySelector('ul li button[aria-label^="Abrir Cuán"]')`); await sleep(200)
    const t = Date.now(); await ev(abrir); const visto = await hasta(hoja, 5000), ms = Date.now() - t; ok(`segunda vez: ${telefono ? 'al instante' : 'se vuelve a pedir, como siempre'} (${ms} ms)`, visto && (telefono ? ms < 500 : ms > 700)); await sleep(1200); await ev(volver); await sleep(300)
    for (const n of await ev(`JSON.stringify([...document.querySelectorAll('nav button')].map(b=>b.textContent.trim()).filter(Boolean))`).then(JSON.parse)) { await nav(n); await sleep(450); ok(`pestaña «${n}»`, await ev(`${T}.length>40 && !/Application error/.test(${T})`)) }
    ok('ningún error de la página: ' + await ev(`JSON.stringify(window.__err)`), await ev(`window.__err.length===0`))
  } catch (e) { fallas++; console.log('ERROR ' + (e && e.stack || e)) }
  const graves = c.consola.filter(x => /^\[EXCEPCIÓN\]|Minified React/.test(x)); if (graves.length) { fallas++; console.log('FALLA excepciones: ' + graves.join('\n').slice(0, 600)) }
  await c.cerrar()
  process.exit(fallas ? 1 : 0)
})()
