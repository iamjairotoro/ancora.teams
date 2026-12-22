// Punto 8 de «Movimiento» en un navegador REAL (Chrome por CDP): servicio, equipo y herramienta entran desde la derecha y «‹» los saca hacia la derecha; con el atrás del sistema no se anima; la lista vuelve a su lugar; en reposo no queda ningún translate.
// Datos INVENTADOS (inv5-mock.js); nada se escribe. Uso: scripts/verificacion/construir.sh 3177 → BASE=http://127.0.0.1:3177 node tests/e2e-menus/deslizar.js [ancho] [light|dark] [admin|lider] [reducir] [carpeta-de-capturas]
const { lanzar, sleep } = require('./cdp.js'), M = require('./inv5-mock.js'), fs = require('fs')
const B = process.env.BASE || 'http://127.0.0.1:3177', [, , A = '390', TEMA = 'light', QUIEN = 'admin', MOV = '', OUT] = process.argv, ancho = +A, tel = ancho <= 768, lider = QUIEN === 'lider', reducir = MOV === 'reducir', et = `${A} ${TEMA} ${QUIEN}${reducir ? ' reducir' : ''}`
let fallas = 0; const ok = (m, v, d = '') => { console.log(`${v ? 'OK   ' : 'FALLA'} ${et} · ${m}${d === '' ? '' : ' ' + d}`); if (!v) fallas++ }
// Anota qué animaciones de pantalla empiezan y, en cada cuadro, si el documento se ensancha y cuántas copias hay.
const ESPIA = `(()=>{window.__an=[];window.__w=0;window.__c=0;window.__escr=[];addEventListener('animationstart',e=>{if(/^anc-pantalla/.test(e.animationName))__an.push(e.animationName)},true);
const m=()=>{__w=Math.max(__w,document.documentElement.scrollWidth);__c=Math.max(__c,document.querySelectorAll('[data-desliza-copia]').length);requestAnimationFrame(m)};requestAnimationFrame(m);
const f=window.fetch.bind(window);window.fetch=(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i)),k=((o&&o.method)||'GET').toUpperCase();if(k!=='GET'&&k!=='HEAD'&&!u.includes('/rpc/'))__escr.push(k+' '+u);return f(i,o)}})()`
let cerrar = async () => {}      // pase lo que pase (error o tiempo agotado) se cierra el navegador: uno abierto por corrida termina ahogando el computador
const salir = async (cod, m) => { if (m) console.log(m); await Promise.race([cerrar(), sleep(3000)]); process.exit(cod) }
setTimeout(() => salir(2, 'FALLA tiempo agotado'), 75000)
;(async () => {
  const c = await lanzar(9800 + (process.pid % 90)), { send, ev, consola } = c; cerrar = c.cerrar
  if (lider) await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const u=new URL(location.href);if(!u.searchParams.has('__lider')){u.searchParams.set('__lider','1');history.replaceState(null,'',u)}})()` })
  for (const s of [M.MOCK, ESPIA]) await send('Page.addScriptToEvaluateOnNewDocument', { source: s })
  await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: lider ? 440 : 560, deviceScaleFactor: OUT ? 2 : 1, mobile: tel }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: TEMA }, { name: 'prefers-reduced-motion', value: reducir ? 'reduce' : 'no-preference' }] })
  const hasta = async (x, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(`!!(${x})`)) return true } catch (_) {} await sleep(25) } return false }
  const foto = async n => { if (!OUT) return; fs.mkdirSync(OUT, { recursive: true }); const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${OUT}/${n}-${A}-${TEMA}-${QUIEN}.png`, Buffer.from(s.data, 'base64')) }
  const viva = `[...document.querySelectorAll('main button')].filter(b=>!b.closest('[data-desliza-copia]'))`, atras = `${viva}.find(b=>/_atras__/.test(b.className))`, equipo = `${viva}.find(b=>/tarjetaEquipo/.test(b.className)&&/Alabanza/.test(b.textContent))`, herr = `${viva}.find(b=>/^Checklist/.test(b.textContent.trim()))`
  const limpiar = () => ev(`__an.length=0;__w=0;__c=0`), an = () => ev('__an.join()'), y = () => ev('Math.round(scrollY)')
  const reposo = `!document.querySelector('[data-desliza],[data-desliza-copia]')&&[...document.querySelectorAll('[data-desliza-marco],[data-desliza-marco]>*,[data-pestana]')].every(e=>{const s=getComputedStyle(e);return s.translate==='none'&&s.transform==='none'&&s.filter==='none'&&s.willChange==='auto'})`
  const LISTA = lider ? '/home/servicios' : '/admin?tab=setlist', ENTRA = reducir ? 'anc-pantalla-aparece' : 'anc-pantalla-entra', SALE = reducir ? 'anc-pantalla-desaparece' : 'anc-pantalla-sale'
  await send('Page.navigate', { url: B + LISTA }); const fila = `${viva}.filter(b=>/ficha_abrir/.test(b.className))`
  if (!tel) { await sleep(5000); ok('escritorio: sin envoltura ni animación', await ev(`!document.querySelector('[data-desliza-marco]')&&!!document.querySelector('main button')`) && await an() === '') }
  else {
    ok('aparece la lista', await hasta(`${fila}.length>2`)); await sleep(500)
    if (!lider) { await ev(`${viva}.find(b=>b.getAttribute('aria-expanded')==='false').click()`); await sleep(200) }
    await ev('scrollTo(0,170)'); await sleep(150); const y0 = await y(); ok('la lista está desplazada', y0 > 60, y0)
    const paso = async (nombre, accion, llega, anim, foto1) => { await limpiar(); await ev(accion); if (foto1) { await sleep(70); await foto(foto1) } const l = await hasta(llega); const r = await hasta(reposo, 2500); await sleep(120)
      const a = await an(), w = await ev('__w'), n = await ev('__c'); ok(nombre, l && r && a === anim, `[${a || 'sin animación'}]`); ok(`${nombre}: no ensancha la página ni deja más de una copia`, w <= ancho && n <= 1, `${w}/${n}`) }
    await paso('abrir un servicio entra desde la derecha', `${fila}[0].click()`, equipo, ENTRA, 'entra'); ok('…y empieza arriba', await y() === 0, await y())
    await paso('abrir un equipo', `${equipo}.click()`, herr, ENTRA); await paso('abrir el checklist', `${herr}.click()`, `/0 de|listos/.test(document.querySelector('main').innerText)`, ENTRA)
    await paso('«‹» al equipo sale hacia la derecha', `${atras}.click()`, herr, SALE, 'sale'); await paso('«‹» al servicio', `${atras}.click()`, equipo, SALE)
    await paso('«‹» a la lista', `${atras}.click()`, `${fila}.length>2`, SALE); ok('la lista vuelve a su lugar', await hasta(`Math.abs(scrollY-${y0})<3`, 3000), `${await y()} / ${y0}`)
    await paso('abrir de nuevo', `${fila}[0].click()`, equipo, ENTRA); await paso('atrás del sistema: sin animación nuestra', 'history.back()', `${fila}.length>2`, ''); ok('…y la lista en su lugar', await hasta(`Math.abs(scrollY-${y0})<3`, 3000), `${await y()} / ${y0}`)
    await limpiar(); await ev(`${fila}[0].click()`); await hasta(equipo); await ev(`${atras}.click()`); ok('«‹» a mitad de la entrada responde y no deja nada', await hasta(`${fila}.length>2`, 3000) && await hasta(reposo, 2500))
    if (!lider) { await ev(`${fila}[0].click()`); await hasta(`${viva}.find(b=>b.getAttribute('aria-label')==='Más acciones')`); await ev(`${viva}.find(b=>b.getAttribute('aria-label')==='Más acciones').click()`); await sleep(700)
      ok('una hoja abierta en plena entrada queda pegada abajo', await ev(`(()=>{const h=document.querySelector('[data-hoja]');if(!h)return false;const r=h.getBoundingClientRect();return Math.abs(r.bottom-innerHeight)<2&&r.left<=1&&Math.abs(r.right-innerWidth)<2})()`)) }
    // Con la lista desplazada, lo que entra tapa también la franja entre la barra de arriba y el contenido.
    ok('el fondo de lo que entra llega hasta la barra de arriba', await ev(`(()=>{const m=document.querySelector('[data-desliza-marco]>*');m.setAttribute('data-desliza','');const t=parseFloat(getComputedStyle(m,'::before').top),p=parseFloat(getComputedStyle(document.querySelector('main')).paddingTop);m.removeAttribute('data-desliza');return Math.abs(t+p)<1})()`))
    await send('Page.navigate', { url: B + LISTA + (lider ? '?servicio=conv&equipo=t1' : '&servicio=conv&equipo=t1') }); await hasta(herr); await sleep(600); ok('por enlace directo: sin animación', await an() === '', await an())
    await limpiar(); await ev(`${atras}.click()`); ok('…y «‹» sube al servicio', await hasta(equipo, 3000) && await hasta(`__an.join()==='${SALE}'`, 1500) && await hasta(reposo, 2500))
  }
  const ex = consola.filter(x => x.includes('EXCEPCIÓN')), w = await ev('__escr.join()'); ok('ningún error de la página', ex.length === 0, ex.join(' ').slice(0, 300)); ok('nada se escribió', w === '', w); await c.cerrar(); process.exit(fallas ? 1 : 0)
})().catch(e => salir(2, 'ERROR ' + e.stack))
