// Arreglos de interfaz 11 a 16 en un navegador REAL (Chrome por CDP), teléfono, administrador: barra y texto de cada equipo, estado con palabra, relleno de etiquetas, «Bloque» en una fila, tarjeta de Inicio con teclado y lector de pantalla, «+» de Canciones, «Inicio».
// Datos INVENTADOS (inv5-mock.js); nada se escribe. Uso: scripts/verificacion/construir.sh 3177 → BASE=http://127.0.0.1:3177 node tests/e2e-menus/arreglos-interfaz.js [ancho] [light|dark]
const { lanzar, sleep } = require('./cdp.js'), M = require('./inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3177', [, , A = '390', TEMA = 'light'] = process.argv, et = `${A} ${TEMA}`
let fallas = 0; const ok = (m, v, d = '') => { console.log(`${v ? 'OK   ' : 'FALLA'} ${et} · ${m}${d === '' ? '' : ' → ' + d}`); if (!v) fallas++ }
let cerrar = async () => {}; const salir = async (cod, m) => { if (m) console.log(m); await Promise.race([cerrar(), sleep(3000)]); process.exit(cod) }
setTimeout(() => salir(2, 'FALLA tiempo agotado'), 80000)
// Las escrituras del checklist quedan anotadas y responden bien (o mal, con window.__falla).
const ESPIA = `(()=>{window.__post=[];const f=window.fetch.bind(window);window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));if(u.startsWith('/api/admin/checklist')&&((o&&o.method)||'GET')!=='GET'){__post.push(JSON.parse(o.body));await new Promise(r=>setTimeout(r,60));return window.__falla?new Response('{"error":"x"}',{status:500}):f(u.split('?')[0])}return f(i,o)}})()`
;(async () => {
  const c = await lanzar(9600 + (process.pid % 90)), { send, ev, consola } = c; cerrar = c.cerrar
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('__grupos','1')}catch{}` })
  for (const s of [M.MOCK, ESPIA]) await send('Page.addScriptToEvaluateOnNewDocument', { source: s })
  await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: +A, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: TEMA }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
  const hasta = async (x, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(`!!(${x})`)) return true } catch (_) {} await sleep(30) } return false }
  const ir = async (u, x) => { await send('Page.navigate', { url: B + u }); const v = await hasta(x); await sleep(500); return v }
  const tecla = async (key, code, n, text) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: n, ...(text ? { text } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: n }) }
  const boton = t => `[...document.querySelectorAll('main button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)}))`
  const TARJETA = `document.querySelector('main button[aria-describedby]')`
  // 11, 15 y 16 · Inicio
  await ir('/home', TARJETA); const nav = () => ev(`[...document.querySelectorAll('nav button')].filter(b=>b.getBoundingClientRect().width>0)[0].textContent.trim()`)
  ok('16 · la primera pestaña y el título dicen «Inicio»', await nav() === 'Inicio' && await ev(`document.querySelector('main h1').textContent.trim()`) === 'Inicio')
  const cob = await ev(`(()=>{const l=[...${TARJETA}.querySelectorAll('ul>li')][0],p=l.querySelector('[aria-hidden="true"][class*="pista"]');return{t:l.lastElementChild.textContent,w:[...p.children].map(s=>Math.round(s.getBoundingClientRect().width)),c:[...p.children].map(s=>getComputedStyle(s).backgroundColor),fila:[...l.lastElementChild.children].every(s=>new Set([...s.getClientRects()].map(r=>Math.round(r.top))).size===1)}})()`)
  ok('11 · el texto dice cada grupo que existe', cob.t === '2 confirmados · 1 por responder · 1 sin notificar · 1 no viene · 2 sin cubrir', cob.t); ok('11 · cinco segmentos, de ancho según cuántos son', cob.w.length === 5 && cob.w[0] > cob.w[1] && Math.abs(cob.w[1] - cob.w[2]) <= 1, cob.w.join())
  ok('11 · el verde solo en el primero; el vacío, hueco', new Set(cob.c).size === 5 && cob.c[4] === 'rgba(0, 0, 0, 0)', cob.c.join(' ')); ok('11 · ningún grupo se parte en dos líneas', cob.fila)
  ok('15 · sin «Abrir servicio» en la tarjeta y con «›»', await ev(`!${TARJETA}.parentElement.textContent.includes('Abrir servicio')&&!!${TARJETA}.querySelector('svg.lucide-chevron-right')`))
  await send('Accessibility.enable'); const { root } = await send('DOM.getDocument'), { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'main button[aria-describedby]' }), ax = (await send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes[0]
  ok('15 · el lector de pantalla recibe botón, nombre y gente', ax.role.value === 'button' && /Servicio conv/.test(ax.name.value) && /Convocado/.test(ax.description.value) && /5\/7 2 confirmados/.test(ax.description.value), `${ax.name.value} | ${ax.description.value}`)
  let llega = false; for (let i = 0; i < 200 && !llega; i++) { await tecla('Tab', 'Tab', 9); llega = await ev(`document.activeElement===${TARJETA}`) } ok('15 · se llega con Tab y el foco se ve', llega && await ev(`getComputedStyle(document.activeElement).outlineStyle`) === 'solid')
  await tecla('Enter', 'Enter', 13, '\r'); ok('15 · Enter abre el servicio', await hasta(`location.pathname==='/admin'&&/servicio=conv/.test(location.search)`), await ev('location.pathname+location.search'))
  // 12 y 13 · servicio y equipo
  await hasta(`[...document.querySelectorAll('main span')].some(s=>/^Faltan? /.test(s.textContent)&&/chipFalta/.test(s.className))`)
  const pads = await ev(`[...document.querySelectorAll('main [class*="chipFalta"],main [class*="chipOk"]')].map(s=>s.textContent+' '+getComputedStyle(s).paddingLeft+'/'+getComputedStyle(s).paddingRight)`); ok('13 · las etiquetas con fondo tienen 10 px a cada lado', pads.length > 1 && pads.every(x => x.endsWith('10px/10px')), pads.join(' | '))
  await ir('/admin?tab=setlist&servicio=conv&equipo=t1', `document.querySelector('[class*="estadoPersona"]')`)
  const est = await ev(`[...document.querySelectorAll('[class*="estadoPersona"]')].map(s=>[s.previousElementSibling.textContent,s.textContent,s.getBoundingClientRect().top>=s.previousElementSibling.getBoundingClientRect().bottom-1].join(':'))`); ok('12 · la palabra va bajo el nombre', est.join() === 'Ana Mora:Confirmado:true,Juan Pérez:Confirmado:true,María Castro:Por responder:true,Pedro Soto:No viene:true,Luis Muñoz:Sin notificar:true', est.join())
  // 14 · hoja «Editar ítem»
  await ev(`${boton('Checklist')}.click()`); await hasta(`[...document.querySelectorAll('main button')].some(b=>/Probar micr/.test(b.textContent))`); await ev(`[...document.querySelectorAll('main button')].find(b=>/Probar micr/.test(b.textContent)).click()`)
  const FILA = `document.querySelector('[data-hoja] button[aria-expanded]')`, OP = `[...document.getElementById(${FILA}.getAttribute('aria-controls')).querySelectorAll('button')]`
  await hasta(FILA); await sleep(400); ok('14 · una fila con el valor de hoy, plegada', await ev(`${FILA}.innerText.replace(/\\s+/g,' ').trim()`) === 'Bloque Voz principal · Sin bloque' && await ev(`${FILA}.getAttribute('aria-expanded')==='false'&&${OP}.every(b=>b.getClientRects().length===0)`), await ev(`${FILA}.innerText.replace(/\\s+/g,' ')`))
  await ev(`${FILA}.focus()`); await tecla('Enter', 'Enter', 13, '\r'); await sleep(150); const ops = await ev(`${OP}.map(b=>b.textContent)`); ok('14 · Enter despliega las cinco opciones de siempre', await ev(`${FILA}.getAttribute('aria-expanded')==='true'&&${OP}.every(b=>b.getBoundingClientRect().height>=44)`) && ops.length === 5, ops.join(' | '))
  await ev(`window.__falla=1;${OP}[3].click()`); await sleep(500); ok('14 · si no se guarda, sigue abierta', await ev(`${FILA}.getAttribute('aria-expanded')`) === 'true'); await ev(`window.__falla=0;__post.length=0;${OP}[3].click()`); await sleep(700)
  ok('14 · al elegir manda la acción de siempre, se pliega y el foco vuelve a la fila', await ev(`__post.length===1&&__post[0].accion==='mover-item'&&__post[0].positionId==='p2'&&${FILA}.getAttribute('aria-expanded')==='false'&&document.activeElement===${FILA}`), await ev('JSON.stringify(__post)'))
  // 16 · Canciones
  const MAS = `document.querySelector('main button[aria-label="Agregar canción"]')`; await ir('/admin?tab=canciones', MAS)
  const mas = await ev(`(()=>{const b=${MAS},r=b.getBoundingClientRect(),h=document.querySelector('main h1').getBoundingClientRect();return{w:r.width,h:r.height,r:getComputedStyle(b).borderRadius,c:Math.abs((r.top+r.height/2)-(h.top+h.height/2)),d:innerWidth-r.right,o:[...document.querySelectorAll('main button')].find(b=>/^Ordenar/.test(b.textContent)).getBoundingClientRect().right<=innerWidth}})()`)
  ok('16 · «+» redondo de 44 px o más, a la derecha y centrado con el título', mas.w >= 44 && mas.w === mas.h && mas.r === '50%' && mas.c < 3 && mas.d < 24, JSON.stringify(mas)); ok('16 · «Ordenar» cabe en la pantalla', mas.o)
  await ev(`${MAS}.click()`); ok('16 · abre «Nueva canción»', await hasta(`/Nueva canción/.test(document.body.innerText)`, 5000))
  const ex = consola.filter(x => x.includes('EXCEPCIÓN')); ok('ningún error de la página', ex.length === 0, ex.join(' ').slice(0, 300)); await salir(fallas ? 1 : 0)
})().catch(e => salir(2, 'ERROR ' + e.stack))
