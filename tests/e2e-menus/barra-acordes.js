// Canciones en el teléfono · etapa 3 en un navegador REAL (Chrome por CDP): la barra de acordes. Tocar palabra → acorde → avanza solo (de línea y de parte), variantes al último acorde, mover, quitar, saltar, Deshacer/Rehacer con el avance, letras grandes, dos acordes en una
// palabra, antes y después de la línea, «Otro», bajo, 123, tonos con sostenidos y bemoles, alto de la barra, áreas de toque, la palabra elegida siempre a la vista y UNA petición al guardar. Letra INVENTADA; el servidor se simula en el navegador: nada llega a una base.
// Uso: construir.sh 3168  →  BASE=http://127.0.0.1:3168 [SOLO="390 light"] node tests/e2e-menus/barra-acordes.js <carpeta-de-capturas>      (sin SOLO: 360, 390 y 430, claro y oscuro)
// Esperas con sondeo (15 s / 100 ms) y reintento del caso si se corta (AVISO, nunca un OK silencioso); una comprobación que falla no se reintenta.
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/barra-acordes', SOLO = process.env.SOLO || ''
fs.mkdirSync(OUT, { recursive: true })
const ESPERA_MAX = 15000, SONDEO = 100, REINTENTOS = 2
const L1 = ['Y a la luz de abril', 'Así canté, corazón: ¡mañana!', 'Una línea larguísima que sigue y sigue por el camino del río hasta la orilla', ...Array.from({ length: 9 }, (_, i) => `Otra línea inventada número ${i + 4}`)]
const L2 = [...Array.from({ length: 11 }, (_, i) => `Coro inventado que vuelve ${i + 1}`), 'Fin']
const LETRA = 'VERSO 1:\n' + L1.join('\n') + '\n\nCORO:\n' + L2.join('\n')
const SEC = ls => ls.map(t => ({ kind: 'lyric', segments: [{ text: t }] }))
const PARCHE = tono => `(()=>{const f=window.fetch.bind(window);window.__posts=0;window.__bodies=[];window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));const esAc=u.startsWith('/api/admin/canciones/acordes');const post=esAc&&((o&&o.method)||'GET').toUpperCase()==='POST';
if(post){window.__posts++;window.__bodies.push(JSON.parse(o.body));return new Response(JSON.stringify({ok:true}),{status:200,headers:{'content-type':'application/json'}})}
const r=await f(i,o);if(esAc&&!post){const d=await r.clone().json();d.cancion.letra=${JSON.stringify(LETRA)};d.cancion.tono='${tono}';d.cancion.secciones=[${JSON.stringify(SEC(L1))},${JSON.stringify(SEC(L2))}];return new Response(JSON.stringify(d),{status:200,headers:{'content-type':'application/json'}})}return r}})()`

const out = []; let fallas = 0, paso = ''
const ok = (c, m) => { out.push((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas++ }

async function intento(ancho, tema) {
  const TONO = ancho === 390 ? 'E' : ancho === 360 ? 'Eb' : 'G', ESC = { E: ['E', 'F♯m', 'G♯m', 'A', 'B', 'C♯m', 'D♯°'], Eb: ['E♭', 'Fm', 'Gm', 'A♭', 'B♭', 'Cm', 'D°'], G: ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯°'] }[TONO]
  const et = `${ancho} ${tema}`
  paso = 'abrir el navegador'; const c = await lanzar(9580), { send, ev } = c
  const esperar = async (cond, nombre) => {
    paso = `esperar «${nombre}»`; const t0 = Date.now()
    for (;;) {
      let v = false; try { v = await ev(`!!(${cond})`) } catch (_) { /* la página está cambiando */ }
      if (v) return
      if (Date.now() - t0 > ESPERA_MAX) throw new Error(`«${nombre}» no apareció en ${ESPERA_MAX / 1000} s`)
      await sleep(SONDEO)
    }
  }
  const boton = txt => `[...document.querySelectorAll('[role=dialog] button, button')].find(b=>b.textContent.trim()==='${txt}')`
  const clic = async (nombre, buscar) => { await esperar(buscar, nombre); paso = `clic en «${nombre}»`; await ev(`(${buscar}).click()`) }
  const foto = async nombre => { paso = `captura «${nombre}»`; const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${OUT}/${nombre}__${ancho}__${tema}.png`, Buffer.from(s.data, 'base64')) }
  const CUERPO = `document.querySelector('[role=dialog] [class*="_cuerpo__"]')`, PANEL = `document.querySelector('[data-barra]')`
  // Un toque de verdad (ratón en la página emulada como teléfono) en el centro de un elemento; antes se trae a la vista por encima del panel.
  const tocar = async (nombre, buscar, traer = true) => {
    await esperar(buscar, nombre); paso = `tocar «${nombre}»`
    if (traer) { await ev(`(()=>{const e=${buscar};const p=${PANEL};const r=e.getBoundingClientRect();const tope=p?p.getBoundingClientRect().top:innerHeight;if(r.bottom>tope-8||r.top<130)${CUERPO}.scrollBy(0,r.top-300)})()`); await sleep(150) }
    const r = JSON.parse(await ev(`(()=>{const r=(${buscar}).getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`))
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await sleep(150)
  }
  const linea = n => `document.querySelectorAll('[role=dialog] [data-fin]')[${n}]`
  const palabra = (n, k) => `${linea(n)}.querySelectorAll('[role=button]')[${k}]`
  const rotulo = () => ev(`${PANEL}.querySelector('[role=status]').textContent`)
  const btn = txt => `[...${PANEL}.querySelectorAll('button')].find(b=>b.textContent.trim()==='${txt}')`
  const nombre = txt => `${PANEL}.querySelector('button[aria-label="${txt}"]')`
  const chips = n => ev(`JSON.stringify([...${linea(n)}.querySelectorAll('[data-ac]')].map(b=>[b.textContent.trim(),${linea(n)}.textContent.length&&b.closest('[data-pz]').querySelector('[data-ini]').textContent.trim()]))`).then(JSON.parse)
  const elegida = () => ev(`(()=>{const e=document.querySelector('[role=dialog] [role=button][aria-pressed="true"]');return e?e.getAttribute('aria-label').split(',')[0]:null})()`)
  const tecla = async i => tocar(ESC[i], btn(ESC[i]), false)
  const deshacer = () => tocar('Deshacer', `document.querySelector('[role=dialog] button[aria-label="Deshacer"]')`, false), rehacer = () => tocar('Rehacer', `document.querySelector('[role=dialog] button[aria-label="Rehacer"]')`, false)
  const quieta = async () => { let a = -1; for (let i = 0; i < 30; i++) { const y = await ev(`${CUERPO}.scrollTop`); if (y === a) return; a = y; await sleep(120) } }
  const visible = async () => { await quieta(); return JSON.parse(await ev(`(()=>{const m=document.querySelector('[role=dialog] [data-sel="1"]').getBoundingClientRect(),p=${PANEL}.getBoundingClientRect(),c=${CUERPO}.getBoundingClientRect();return JSON.stringify({ok:m.top>=c.top-1&&m.bottom<=p.top+1,t:m.top,b:m.bottom,p:p.top})})()`)) }
  try {
    paso = 'preparar el navegador'
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: PARCHE(TONO) }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }, { name: 'prefers-reduced-motion', value: tema === 'dark' ? 'reduce' : 'no-preference' }] })
    paso = 'abrir /portal/t65'; await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600)
    paso = 'abrir /admin?tab=canciones'; await ev(`localStorage.clear();sessionStorage.clear();localStorage.setItem('__rol','admin')`); await send('Page.navigate', { url: B + '/admin?tab=canciones' })
    await clic('canción «Cuán grande es Él»', `[...document.querySelectorAll('*')].find(e=>e.childElementCount===0&&e.textContent.trim()==='Cuán grande es Él')`)
    await clic('Editar', `[...document.querySelectorAll('button')].find(b=>/^(Editar|Agregar letra)$/.test(b.textContent.trim())&&b.getClientRects().length)`); await require(R + 'inicio-cancion.js').escribir(ev);
    await esperar(`document.fonts.status==='loaded'`, 'fuentes cargadas')
    await esperar(`document.querySelectorAll('[role=dialog] [data-fin]').length>=24`, 'las 24 líneas del modo Acordes'); await sleep(300)

    // 1. la barra: siempre está, dice qué hacer, mide unos 130 px y todo lo que se toca llega a 44
    ok((await rotulo()) === 'Toca una palabra para ponerle un acorde' && (await ev(`${btn(ESC[0])}.disabled`)), `${et}: sin nada elegido, dice qué hacer y las teclas están apagadas`)
    ok(JSON.stringify(JSON.parse(await ev(`JSON.stringify([...${PANEL}.querySelectorAll('button')].slice(0,8).map(b=>b.textContent))`))) === JSON.stringify([...ESC, 'Otro']), `${et}: los siete acordes de ${TONO} y «Otro»`)
    const alto = await ev(`${PANEL}.getBoundingClientRect().height`); ok(alto >= 125 && alto <= 136, `${et}: la barra mide ${alto} px`)
    const chicos = () => ev(`JSON.stringify([...${PANEL}.querySelectorAll('button')].map(b=>[b.textContent,b.getBoundingClientRect()]).filter(([,r])=>r.width<43.9||r.height<43.9).map(([t,r])=>t+' '+r.width+'x'+r.height))`)
    ok((await chicos()) === '[]', `${et}: todos los botones miden 44 px o más (${await chicos()})`)
    const cortadas = () => ev(`JSON.stringify([...${PANEL}.querySelectorAll('button')].filter(b=>{const s=b.querySelector('span');return s&&s.scrollWidth>s.clientWidth+1}).map(b=>b.textContent))`); ok((await cortadas()) === '[]', `${et}: ningún nombre de acorde se corta (${await cortadas()})`)
    ok((await ev(`${PANEL}.scrollWidth<=innerWidth&&${CUERPO}.scrollWidth<=${CUERPO}.clientWidth+1`)), `${et}: nada se sale de ancho`)
    await foto('1-inicio')
    // 2. tocar palabra, tocar acorde, avanza solo
    await tocar('«Y»', palabra(0, 0)); ok((await rotulo()) === 'Acorde para «Y»' && (await elegida()) === 'Y', `${et}: palabra de una letra elegida (${await rotulo()})`)
    await tecla(0); ok((await rotulo()) === `Cambias ${ESC[0]} en «Y» · sigue «a»` && (await elegida()) === 'a', `${et}: pone y avanza (${await rotulo()})`)
    await tecla(3); await tecla(4); ok(JSON.stringify(await chips(0)) === JSON.stringify([[ESC[0], 'Y'], [ESC[3], 'a'], [ESC[4], 'la']].map(x => x)) || (await chips(0)).map(x => x[0]).join() === [ESC[0], ESC[3], ESC[4]].join(), `${et}: tres toques, tres acordes seguidos (${JSON.stringify(await chips(0))})`)
    await foto('2-avance')
    // 3. variantes: al último puesto, y se ve a cuál
    await tocar('variante 7', btn('7'), false); ok((await chips(0))[2][0] === ESC[4] + '7' && (await elegida()) === 'luz', `${et}: la variante cambia el último acorde y no mueve el lugar (${(await chips(0)).map(x => x[0])}; ${await elegida()})`); ok((await ev(`[...document.querySelectorAll('[role=dialog] [class*="_acSel__"]')].map(e=>e.textContent).join()`)) === ESC[4] + '7', `${et}: el acorde que se cambia está marcado en la letra`)
    await foto('3-variante')
    // 4. Deshacer un paso completo, con el avance
    await deshacer(); ok((await chips(0))[2][0] === ESC[4] && (await elegida()) === 'luz', `${et}: Deshacer quita solo la variante`)
    await deshacer(); ok((await chips(0)).length === 2 && (await elegida()) === 'la' && (await rotulo()) === `Cambias ${ESC[3]} en «a» · sigue «la»`, `${et}: Deshacer quita el acorde y vuelve a su palabra (${await rotulo()})`)
    await rehacer(); ok((await chips(0)).length === 3 && (await elegida()) === 'luz', `${et}: Rehacer lo pone y vuelve a avanzar`)
    // 5. saltar, mover y quitar
    await tocar('Saltar', nombre('Saltar a la palabra siguiente'), false); ok((await elegida()) === 'de' && (await rotulo()) === 'Acorde para «de»' && (await ev(`${btn('7')}.disabled`)), `${et}: Saltar avanza sin poner nada`)
    await tecla(1); await tocar('›', nombre('Mover el acorde a la palabra siguiente'), false); ok((await rotulo()).startsWith(`Cambias ${ESC[1]} en «abril»`) && (await elegida()) === 'Así', `${et}: › lleva el acorde a la palabra siguiente (${await rotulo()})`)
    await tocar('›', nombre('Mover el acorde a la palabra siguiente'), false); ok((await rotulo()).startsWith(`Cambias ${ESC[1]} después de la línea`) && (await ev(`${nombre('Mover el acorde a la palabra siguiente')}.disabled`)), `${et}: y después de la línea, donde ya no hay más (${await rotulo()})`)
    await foto('4-despues-de-la-linea')
    await tocar('Quitar', btn('Quitar'), false); ok((await chips(0)).length === 3 && (await rotulo()) === 'Acorde después de la línea', `${et}: Quitar lo quita y deja el lugar listo (${await rotulo()})`)
    await tecla(5); ok((await chips(0)).length === 4 && (await elegida()) === 'Así', `${et}: acorde después de la línea; al final de la línea pasa a la siguiente`)
    // 6. letras grandes: otra sílaba y dos acordes en una palabra
    await tocar('«corazón»', palabra(1, 2)); await tecla(0); await tocar('«corazón»', palabra(1, 2)); ok((await rotulo()) === `Cambias ${ESC[0]} en «corazón»`, `${et}: tocar una palabra con acorde lo elige para cambiarlo`)
    await tocar('«corazón» otra vez', palabra(1, 2)); await esperar(`!!document.querySelector('[data-letras]')`, 'las letras grandes'); ok((await rotulo()) === `Toca la letra donde va ${ESC[0]}` && (await chicos()) === '[]', `${et}: tocar otra vez la palabra abre las letras grandes, de 44 px o más (${await chicos()})`); ok((await visible()).ok, `${et}: con las letras abiertas la palabra sigue a la vista`)
    await foto('5-letras')
    await tocar('letra ó', nombre('Letra ó, 6 de 7'), false); ok((await chips(1))[0][1] === 'ón:' && !(await ev(`!!document.querySelector('[data-letras]')`)), `${et}: el acorde pasa a la «ó» (${JSON.stringify(await chips(1))})`)
    await deshacer(); ok((await chips(1))[0][1] === 'corazón:', `${et}: Deshacer lo devuelve al inicio`); await rehacer()
    await tocar('«corazón»', palabra(1, 2)); if (!(await ev(`!!document.querySelector('[data-letras]')`))) await tocar('«corazón»', palabra(1, 2)); await tocar('Agregar otro acorde', btn('Agregar otro acorde'), false); await tocar('letra c', nombre('Letra c, 1 de 7'), false); ok((await rotulo()) === 'Acorde para «corazón»', `${et}: «Agregar otro acorde» elige la letra`); await tecla(3)
    ok(JSON.stringify(await chips(1)) === JSON.stringify([[ESC[3], 'coraz'], [ESC[0], 'ón:']]), `${et}: dos acordes en una palabra (${JSON.stringify(await chips(1))})`)
    // 7. antes de la línea
    await tocar('«Así»', palabra(1, 0)); await tocar('«Así» otra vez', palabra(1, 0)); await tocar('Antes', nombre('Acorde antes de la línea'), false); ok((await rotulo()) === 'Acorde antes de la línea', `${et}: «Antes» elige el lugar`); await tecla(5); ok((await chips(1))[0][0] === ESC[5] && (await chips(1))[0][1] === '' && (await elegida()) === 'Así', `${et}: acorde antes de la línea; sigue la primera palabra (${JSON.stringify(await chips(1))})`)
    await foto('6-antes-y-dos-acordes')
    // 8. fuera del tono y bajo
    await tocar('Otro', btn('Otro'), false); ok((await rotulo()) === 'Fuera del tono: elige el acorde' && (await ev(`${PANEL}.querySelectorAll('button').length`)) === 13 && (await chicos()) === '[]', `${et}: «Otro» ofrece las doce notas (${await chicos()})`); ok(Math.abs((await ev(`${PANEL}.getBoundingClientRect().height`)) - alto) < 1, `${et}: sin cambiar de alto`); await foto('7-otro')
    const fuera = await ev(`${PANEL}.querySelectorAll('button')[1].textContent`); await tocar('la 2.ª nota', `${PANEL}.querySelectorAll('button')[1]`, false); ok((await chips(1))[1][0] === fuera && (await rotulo()).startsWith(`Cambias ${fuera} en «Así»`), `${et}: ${fuera}, fuera del tono, queda sobre «Así» y avanza`)
    await tocar('m', nombre('Menor'), false); ok((await chips(1))[1][0] === fuera + 'm', `${et}: y su variante menor`)
    await ev(`${nombre('Cambiar el bajo')}.scrollIntoView({inline:'center',block:'nearest'})`); await sleep(200); await tocar('/ bajo', nombre('Cambiar el bajo'), false); ok((await rotulo()) === `Bajo de ${fuera}m` && (await chicos()) === '[]', `${et}: el bajo dice de qué acorde es`); await tocar('Volver', btn('Volver'), false)
    // 9. 123 y ABC
    const todos = () => ev(`[...document.querySelectorAll('[role=dialog] [data-ac]')].map(e=>e.textContent).join(' ')`), abc = await todos(); ok(!/^[1-7♭♯]*[1-7]|\[/.test(abc), `${et}: sin grados ni corchetes en ABC (${abc})`)
    await tocar('123', `[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='123')`, false); ok((await ev(`${PANEL}.querySelector('button').textContent`)) === '1' && /^1 /.test(await todos()), `${et}: con 123, la barra y la letra muestran grados (${await todos()})`); await tocar('ABC', `[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='ABC')`, false)
    // 10. avanzar por líneas largas y hasta el fondo: la palabra elegida siempre a la vista
    await tocar('primera de la línea larga', palabra(2, 0)); let mal = 0, pasos = 0; for (; pasos < 34; pasos++) { await tecla(pasos % 6); if (!(await visible()).ok) mal++ }
    ok(mal === 0, `${et}: ${pasos} acordes seguidos y la palabra elegida siempre se vio encima de la barra (${mal} veces no)`); await foto('8-linea-larga')
    const larga = JSON.parse(await ev(`JSON.stringify([...${linea(2)}.querySelectorAll('[data-pz]')].map(e=>e.getBoundingClientRect().right))`)); ok(Math.max(...larga) <= ancho, `${et}: la línea larga no se sale de la pantalla`)
    await tocar('«Fin»', `[...document.querySelectorAll('[role=dialog] [role=button]')].pop()`); await tecla(0); ok((await elegida()) === 'Fin' && (await rotulo()) === `Cambias ${ESC[0]} en «Fin»` && (await ev(`${nombre('Saltar a la palabra siguiente')}.disabled`)) && (await visible()).ok, `${et}: en la última palabra de la canción se queda ahí (${await rotulo()})`); await foto('9-final')
    // 11. girar el teléfono
    await send('Emulation.setDeviceMetricsOverride', { width: 740, height: ancho, deviceScaleFactor: 2, mobile: true }); await sleep(400); ok((await visible()).ok, `${et}: al girar, la palabra elegida sigue a la vista`); await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(300)
    // 12. Guardar: UNA petición con cada acorde en su letra
    ok((await ev(`window.__posts`)) === 0, `${et}: nada se envió antes de Guardar`); await clic('Guardar', boton('Guardar')); await sleep(400); if (await ev(`!!document.querySelector('[role=alertdialog]')`)) await ev(`[...document.querySelectorAll('[role=alertdialog] button')].pop().click()`); await esperar(`window.__posts>=1`, 'la petición de guardado'); await sleep(300)
    ok((await ev(`window.__posts`)) === 1, `${et}: Guardar envió UNA sola petición`)
    const b = JSON.parse(await ev(`JSON.stringify(window.__bodies[0])`)), seg = n => JSON.stringify(b.secciones[0].lineas[n].segments.map(x => [x.text, x.acorde ? (x.acorde.alt || '') + x.acorde.g + x.acorde.cal : '']))
    ok(seg(0) === JSON.stringify([['Y ', '1'], ['a ', '4'], ['la luz de abril', '5'], ['', '6m']]), `${et}: línea 1 guardada (${seg(0)})`)
    ok(seg(1) === JSON.stringify([['  ', '6m'], ['Así canté, ', 'b2m'], ['coraz', '4'], ['ón: ¡mañana!', '1']]), `${et}: línea 2 guardada (${seg(1)})`)
    ok(b.tono === TONO && b.letra === LETRA.replace('Así', '  Así'), `${et}: la letra viaja igual, salvo la sangría del acorde «antes de la línea»`)
  } finally { await c.cerrar() }
}

;(async () => {
  for (const ancho of [390, 360, 430]) for (const tema of ['light', 'dark']) {
    const et = `${ancho} ${tema}`; if (SOLO && SOLO !== et) continue
    for (let n = 0; n <= REINTENTOS; n++) {
      const [lo, lf] = [out.length, fallas]
      try { await intento(ancho, tema); break }
      catch (e) {
        out.length = lo; fallas = lf
        if (n < REINTENTOS) out.push(`AVISO ${et}: se cortó en el paso «${paso}» (${e.message}) — intento ${n + 1} de ${REINTENTOS + 1}, se repite`)
        else ok(false, `${et}: se cortó en el paso «${paso}» tras ${REINTENTOS + 1} intentos — ${e.message}`)
      }
    }
  }
  const avisos = out.filter(x => x.startsWith('AVISO')).length
  console.log(out.join('\n')); console.log(`\n${out.filter(x => x.startsWith('OK')).length} comprobaciones OK, ${fallas} fallas, ${avisos} avisos (reintentos)`); process.exit(fallas ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
