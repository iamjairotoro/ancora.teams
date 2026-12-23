// Canciones en el teléfono · etapa 4 en un navegador REAL (Chrome por CDP): el modo Letra. Una línea a la vez: corregir, Intro, Borrar al principio, pegar varias, quitar y agregar, acordes «por revisar» (verlos, ir a ellos, confirmarlos, guardar con ellos), sangría invisible,
// el lugar al cambiar de modo, Deshacer en los dos modos, parte repetida, y el teclado sin tapar la línea. Letra INVENTADA; el servidor se simula en el navegador: nada llega a una base.
// Uso: construir.sh 3168  →  BASE=http://127.0.0.1:3168 [SOLO="390 light"] node tests/e2e-menus/editor-letra.js <carpeta-de-capturas>      (sin SOLO: 360, 390 y 430, claro y oscuro)
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/editor-letra', SOLO = process.env.SOLO || ''
fs.mkdirSync(OUT, { recursive: true })
const ESPERA_MAX = 15000, SONDEO = 100, REINTENTOS = 2
const A = g => ({ g, cal: '' }), S = (text, g) => (g ? { text, acorde: A(g) } : { text }), L = (...segments) => ({ kind: 'lyric', segments }), N = n => Array.from({ length: n }, (_, i) => `Renglón inventado número ${i + 1} para llenar`)
const V = [L(S('luna clara '), S('sobre el ', 4), S('rio', 5)), L(S('  ', 1), S('canta el viento su'), S('ave', 2)), L(S('una línea larguísima que sigue y sigue por el camino del agua hasta la orilla', 6)), ...N(9).map(t => L(S(t)))], C = [L(S('vuelve la ', 1), S('tarde', 4)), ...N(12).map(t => L(S(t)))]
const texto = ls => ls.map(l => l.segments.map(s => s.text).join('')).join('\n'), LETRA = 'VERSO 1:\n' + texto(V) + '\n\nCORO:\n' + texto(C)
const PARCHE = `(()=>{const f=window.fetch.bind(window);window.__posts=0;window.__bodies=[];window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));const esAc=u.startsWith('/api/admin/canciones/acordes');const post=esAc&&((o&&o.method)||'GET').toUpperCase()==='POST';
if(post){window.__posts++;window.__bodies.push(JSON.parse(o.body));return new Response(JSON.stringify({ok:true}),{status:200,headers:{'content-type':'application/json'}})}
const r=await f(i,o);if(esAc&&!post){const d=await r.clone().json();d.cancion.letra=${JSON.stringify(LETRA)};d.cancion.tono='G';d.cancion.secciones=[${JSON.stringify(V)},${JSON.stringify(C)}];d.cancion.arregloPropio=true;d.cancion.estructuraGuardada=[{indice:0,repeat:1},{indice:1,repeat:2},{indice:1,repeat:1}];return new Response(JSON.stringify(d),{status:200,headers:{'content-type':'application/json'}})}return r}})()`
// Chrome no tiene teclado en pantalla: `visualViewport` se sustituye por uno controlable (como en editor-teclado.js).
const VV = `(()=>{const et=new EventTarget(),st={};window.__teclado=h=>{st.height=innerHeight-h;st.width=innerWidth;st.offsetTop=0;st.scale=1;et.dispatchEvent(new Event('resize'))};const vv=new Proxy(et,{get(t,k){if(k in st)return st[k];if(k==='height')return innerHeight;if(k==='width')return innerWidth;if(k==='offsetTop')return 0;if(k==='scale')return 1;const v=t[k];return typeof v==='function'?v.bind(t):v}});Object.defineProperty(window,'visualViewport',{get:()=>vv,configurable:true})})()`

const out = []; let fallas = 0, paso = ''
const ok = (c, m) => { out.push((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas++ }

async function intento(ancho, tema) {
  const TONO = 'G', et = `${ancho} ${tema}`
  paso = 'abrir el navegador'; const c = await lanzar(9590), { send, ev } = c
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
  const deshacer = () => tocar('Deshacer', `document.querySelector('[role=dialog] button[aria-label="Deshacer"]')`, false), rehacer = () => tocar('Rehacer', `document.querySelector('[role=dialog] button[aria-label="Rehacer"]')`, false)
  const quieta = async () => { let a = -1; for (let i = 0; i < 30; i++) { const y = await ev(`${CUERPO}.scrollTop`); if (y === a) return; a = y; await sleep(120) } }
  const visible = async () => { await quieta(); return JSON.parse(await ev(`(()=>{const m=document.querySelector('[role=dialog] [data-sel="1"]').getBoundingClientRect(),p=${PANEL}.getBoundingClientRect(),c=${CUERPO}.getBoundingClientRect();return JSON.stringify({ok:m.top>=c.top-1&&m.bottom<=p.top+1,t:m.top,b:m.bottom,p:p.top})})()`)) }
  try {
    paso = 'preparar el navegador'
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: PARCHE }); await send('Page.addScriptToEvaluateOnNewDocument', { source: VV }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }, { name: 'prefers-reduced-motion', value: tema === 'dark' ? 'reduce' : 'no-preference' }] })
    paso = 'abrir /portal/t65'; await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600)
    paso = 'abrir /admin?tab=canciones'; await ev(`localStorage.clear();sessionStorage.clear();localStorage.setItem('__rol','admin')`); await send('Page.navigate', { url: B + '/admin?tab=canciones' })
    await clic('canción «Cuán grande es Él»', `[...document.querySelectorAll('*')].find(e=>e.childElementCount===0&&e.textContent.trim()==='Cuán grande es Él')`)
    await clic('Editar', `[...document.querySelectorAll('button')].find(b=>/^(Editar|Agregar letra)$/.test(b.textContent.trim())&&b.getClientRects().length)`); await require(R + 'inicio-cancion.js').escribir(ev);
    await esperar(`document.fonts.status==='loaded'`, 'fuentes cargadas')
    await esperar(`document.querySelectorAll('[role=dialog] [data-fin]').length>=6`, 'las líneas del modo Acordes'); await sleep(300)

    const D = `document.querySelector('[role=dialog]')`, campo = i => `${D}.querySelector('textarea[data-campo="${i}"]')`, foco = () => ev(`(()=>{const a=document.activeElement;return a&&a.tagName==='TEXTAREA'?JSON.stringify([a.value,a.selectionStart,Number(a.dataset.campo)]):'null'})()`).then(JSON.parse)
    const teclear = async (key, code, texto) => { await send('Input.dispatchKeyEvent', { type: texto ? 'keyDown' : 'rawKeyDown', key, code: key, windowsVirtualKeyCode: code, ...(texto ? { text: texto } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code }); await sleep(60) }
    const intro = () => teclear('Enter', 13, '\r'), borrar = () => teclear('Backspace', 8), escribir = async t => { await send('Input.insertText', { text: t }); await sleep(80) }
    const abrir = async (i, a, b = a) => { await tocar(`línea ${i}`, campo(i)); await ev(`(()=>{const x=${campo(i)};x.focus();const f=v=>v<0?x.value.length:v;x.setSelectionRange(f(${a}),f(${b}))})()`); await sleep(60) }
    const lineas = () => ev(`JSON.stringify([...${D}.querySelectorAll('textarea')].map(a=>a.value))`).then(JSON.parse)
    const pildora = () => ev(`(()=>{const b=${D}.querySelector('[class*="_pildora__"]');return b?b.textContent:null})()`), aviso = () => ev(`[...${D}.querySelectorAll('[class*="_franja__"] [role=status]')].map(x=>x.textContent).join('|')`)
    const aLetra = () => tocar('✎ Letra', boton('✎ Letra'), false), aAcordes = () => tocar('♪ Acordes', `[...${D}.querySelectorAll('button')].find(b=>b.textContent.trim()==='♪ Acordes')`, false)
    const pinta = () => ev(`JSON.stringify([...${D}.querySelectorAll('[data-fin]')].slice(0,5).map(l=>[...l.querySelectorAll('[data-ac]')].map(b=>b.getAttribute('aria-label'))))`).then(JSON.parse)
    const arriba = i => ev(`Math.round(${D}.querySelector('[data-linea="${i}"]').getBoundingClientRect().top)`)
    const barraBtn = t => `[...${D}.querySelectorAll('[class*="_encabezados__"] button')].find(b=>b.textContent.trim()==='${t}')`

    // 1. el modo Letra: un campo por línea, sin la sangría que sostiene un acorde, sin acordes a la vista
    await aLetra(); await esperar(campo(1), 'los campos')
    const l0 = await lineas(); ok(l0.length === 25 && l0[1] === 'canta el viento suave', `${et}: un campo por línea (${l0.length}) y la sangría no se ve`)
    ok(await ev(`[...${D}.querySelectorAll('textarea')].every(a=>a.getBoundingClientRect().height>=46&&a.scrollHeight<=a.clientHeight+1&&getComputedStyle(a).fontSize==='16px')`), `${et}: cada campo mide 46 px o más, a 16 px, y ninguno corta su texto`)
    ok(await ev(`${CUERPO}.scrollWidth<=${CUERPO}.clientWidth+1`), `${et}: nada se sale de ancho`)
    ok(await ev(`[...${D}.querySelectorAll('[role=note]')].map(x=>x.textContent).join('|')`) === 'Esta parte se repite: lo que cambies se verá en sus 3 lugares.', `${et}: solo la parte repetida avisa que cambia en todos sus lugares`)
    ok(await ev(`document.activeElement.tagName!=='TEXTAREA'`), `${et}: entrar en Letra no abre el teclado`); await foto('1-letra')
    // 2. borrar una palabra letra a letra y escribir otra: el acorde queda en la nueva, sin marcas a medias
    await abrir(1, 16); for (let k = 0; k < 5; k++) await borrar(); ok((await pildora()) === null, `${et}: a medio escribir no aparece ninguna marca`); for (const x of 'bajo') await escribir(x)
    ok((await foco())[0] === 'luna clara bajo el rio' && (await foco())[1] === 15, `${et}: el cursor no salta (${JSON.stringify(await foco())})`); await foto('2-escribiendo')
    await aAcordes(); let p = await pinta(); ok(p[0].join() === 'C en «bajo»,D en «rio»' && (await pildora()) === null, `${et}: el acorde quedó en la palabra nueva (${p[0]})`)
    ok(await ev(`(()=>{const e=${D}.querySelector('[role=button][aria-pressed="true"]');return e&&e.textContent.trim()})()`) === 'bajo', `${et}: Acordes abre en la palabra donde estaba el cursor`)
    await tocar('Deshacer', `${D}.querySelector('button[aria-label="Deshacer"]')`, false); p = await pinta(); ok(p[0].join() === 'C en «sobre»,D en «rio»', `${et}: Deshacer en Acordes deshace la línea escrita en Letra, en un paso`); await tocar('Rehacer', `${D}.querySelector('button[aria-label="Rehacer"]')`, false)
    await aLetra(); await sleep(150); ok((await lineas())[0] === 'luna clara bajo el rio', `${et}: Rehacer la devuelve`)
    // 3. Intro divide, Borrar al principio junta; el foco no se pierde
    await abrir(1, 11); await intro(); ok(JSON.stringify(await foco()) === '["bajo el rio",0,2]', `${et}: Intro divide y el cursor queda en la segunda (${JSON.stringify(await foco())})`); ok((await lineas()).slice(0, 2).join('|') === 'luna clara|bajo el rio', `${et}: dos líneas`)
    await borrar(); ok(JSON.stringify(await foco()) === '["luna clara bajo el rio",11,1]', `${et}: Borrar al principio las junta donde estaban (${JSON.stringify(await foco())})`)
    // 4. Intro al final abre una por escribir; vacía no deja nada; con letra, entra
    await abrir(1, -1); await intro(); ok(JSON.stringify(await foco()) === '["",0,2]', `${et}: Intro al final abre una línea por escribir`); await borrar(); ok((await foco())[0] === 'luna clara bajo el rio' && (await lineas()).length === 25, `${et}: Borrar en ella la quita y vuelve arriba`)
    await intro(); await escribir('otra estrella'); await escribir(' más'); ok(JSON.stringify(await foco()) === '["otra estrella más",17,2]' && (await lineas()).length === 26, `${et}: al escribir entra en la parte, sin perder el foco`)
    // 5. pegar varias líneas dentro de una
    await abrir(3, 9); await escribir('uno dos\n\n  tres cuatro\ncinco '); let ls = await lineas(); ok(ls.slice(2, 5).join('|') === 'canta el uno dos|tres cuatro|cinco viento suave' && JSON.stringify(await foco()) === '["cinco viento suave",6,5]', `${et}: pegar tres líneas las separa (${ls.slice(2, 5).join(' | ')})`)
    ok(await ev(`${D}.querySelectorAll('section[class*="_sec__"]').length`) === 2, `${et}: la parte no se partió`); await aAcordes(); p = await pinta(); ok(p[2].join() === 'G antes de la línea' && p[4].join() === 'A en «suave»', `${et}: sus acordes siguen en su sitio (${JSON.stringify(p.slice(2))})`); await aLetra()
    // 6. una palabra borrada con su acorde → por revisar; la píldora lleva a él, se confirma
    await abrir(1, 0, -1); await escribir('hoy todo suena muy distinto'); await ev(`document.activeElement.blur()`); await sleep(150)
    ok((await pildora()) === '2 por revisar' && await ev(`${D}.querySelector('[data-linea="1"]').textContent.includes('2 acordes por revisar')`), `${et}: la línea reescrita dice cuántos acordes hay que revisar`); await foto('3-por-revisar')
    ok(await ev(`(()=>{const r=${D}.querySelector('[class*="_herr__"]');return r.scrollWidth<=r.clientWidth+1})()`), `${et}: la fila de herramientas cabe con la cuenta`)
    await tocar('por revisar', `${D}.querySelector('[class*="_pildora__"]')`, false); const rot = () => ev(`${PANEL}.querySelector('[role=status]').textContent`); ok(/^¿C va en «\S+»\? Muévelo o confírmalo$/.test(await rot()), `${et}: la cuenta lleva al primero (${await rot()})`); await foto('4-dudoso')
    ok(await ev(`(()=>{const b=[...${PANEL}.querySelectorAll('button')].find(b=>b.textContent==='✓ Está bien').getBoundingClientRect();return b.height>=44&&b.width>=44&&b.left>=0&&b.right<=innerWidth})()`), `${et}: «Está bien» se ve entero y mide 44 px`)
    await tocar('✓ Está bien', boton('✓ Está bien'), false); ok((await pildora()) === '1 por revisar', `${et}: confirmarlo baja la cuenta`)
    // 7. guardar con uno por revisar: avisa y viaja la marca
    await tocar('Guardar', boton('Guardar'), false); await esperar(`document.querySelector('[role=alertdialog]')`, 'el aviso'); ok(/Queda 1 acorde por revisar/.test(await ev(`document.querySelector('[role=alertdialog]').textContent`)), `${et}: al guardar avisa cuántos quedan`); await foto('5-guardar'); await ev(`document.querySelector('[role=alertdialog] button').click()`); await sleep(200)
    // 8. quitar una línea con acordes y deshacer
    if (await ev(`!${campo(1)}`)) await aLetra(); await abrir(1, 0); ok(await ev(`(()=>{const b=${barraBtn('Quitar línea')}.getBoundingClientRect();return b.height>=44&&b.left>=0&&b.right<=innerWidth})()`), `${et}: «Quitar línea» a la vista`)
    await tocar('Quitar línea', barraBtn('Quitar línea'), false); ok(/Se quitó la línea con 2 acordes/.test(await aviso()), `${et}: quitar la línea lo dice (${await aviso()})`); await foto('6-quitada'); await tocar('Deshacer del aviso', `${D}.querySelector('[class*="_franja__"] button')`, false); ok((await lineas())[0] === 'hoy todo suena muy distinto' && (await pildora()) === '1 por revisar', `${et}: y Deshacer la devuelve con sus acordes`)
    // 9. vaciar una línea y salir la quita, con aviso; nunca queda un hueco que parta la parte
    const antes9 = (await lineas()).length; await abrir(6, 0, -1); await borrar(); ok((await lineas()).length === antes9, `${et}: vacía, el campo sigue ahí para escribir`); await ev(`document.activeElement.blur()`); await sleep(150); ok((await lineas()).length === antes9 - 1 && /Se quitó la línea con 1 acorde/.test(await aviso()), `${et}: al salir vacía se quita y lo dice`)
    await tocar('Deshacer', `${D}.querySelector('button[aria-label="Deshacer"]')`, false); ok((await lineas()).length === antes9, `${et}: un solo Deshacer la devuelve entera`)
    // 10. el lugar al cambiar de modo
    await ev(`${CUERPO}.scrollTop=600`); await sleep(200); const ref = await ev(`(()=>{const c=${CUERPO}.getBoundingClientRect();return Number([...${D}.querySelectorAll('[data-linea]')].find(e=>e.getBoundingClientRect().top>=c.top-4).dataset.linea)})()`), y0 = await arriba(ref)
    await aAcordes(); await quieta(); const y1 = await arriba(ref); await aLetra(); await quieta(); const y2 = await arriba(ref); ok(Math.abs(y1 - y0) <= 2 && Math.abs(y2 - y0) <= 2, `${et}: la línea ${ref} no se mueve de sitio al ir y volver (${y0}, ${y1}, ${y2})`)
    // 11. con el teclado abierto, la línea activa y la barra quedan sobre él
    const ult = await ev(`Number([...${D}.querySelectorAll('textarea')].pop().dataset.campo)`); await abrir(ult, -1); await ev(`window.__teclado(336)`); await sleep(400)
    const g = async () => JSON.parse(await ev(`(()=>{const a=document.activeElement.getBoundingClientRect(),b=${D}.querySelector('[class*="_barraTexto__"]').getBoundingClientRect(),c=${CUERPO}.getBoundingClientRect();return JSON.stringify({ok:a.top>=c.top-1&&a.bottom<=b.top+1&&b.bottom<=innerHeight-336+1,a:[a.top,a.bottom],c:[c.top,c.bottom],b:[b.top,b.bottom]})})()`))
    let v = await g(); ok(v.ok, `${et}: la última línea se ve sobre el teclado (${JSON.stringify(v)})`); await escribir(' y sigue y sigue creciendo hasta ocupar varias líneas del campo sin quedar tapada'); v = await g(); ok(v.ok, `${et}: y al crecer también`); await intro(); await escribir('una más abajo'); v = await g(); ok(v.ok && (await foco())[0] === 'una más abajo', `${et}: y la línea nueva también`); await foto('7-teclado')
    // 12. «+ Pre coro» con el cursor al principio de una línea la vuelve la primera de esa parte
    await ev(`window.__teclado(0)`); await sleep(200); await abrir(ult, 0); await ev(`${barraBtn('+ Tag')}.scrollIntoView({inline:'center'})`); await tocar('+ Tag', barraBtn('+ Tag')); ok(await ev(`${D}.querySelectorAll('section[class*="_sec__"]').length`) === 3 && (await foco())[2] === ult + 2, `${et}: «+ Tag» empieza una parte en esa línea y el cursor sigue en ella (${JSON.stringify(await foco())})`)
    await tocar('Deshacer', `${D}.querySelector('button[aria-label="Deshacer"]')`, false)
    // 13. Guardar así: una petición, con la marca puesta en su acorde y sin perder ninguno
    await tocar('Guardar', boton('Guardar'), false); await esperar(`document.querySelector('[role=alertdialog]')`, 'el aviso'); await ev(`[...document.querySelectorAll('[role=alertdialog] button')].pop().click()`); await sleep(400); if (await ev(`!!document.querySelector('[role=alertdialog]')`)) await ev(`[...document.querySelectorAll('[role=alertdialog] button')].pop().click()`); await esperar(`window.__posts>=1`, 'la petición de guardado'); await sleep(200)
    const cu = JSON.parse(await ev(`JSON.stringify(window.__bodies)`)), segs = cu[0].secciones.flatMap(s => s.lineas.flatMap(l => l.segments ?? [])); ok(cu.length === 1 && segs.filter(s => s.acorde).length === 7 && segs.filter(s => s.revisar === true).length === 1, `${et}: una petición, los 7 acordes y 1 marca (${segs.filter(s => s.acorde).length}, ${segs.filter(s => s.revisar).length})`)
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
