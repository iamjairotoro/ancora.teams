// Editor móvil v2 · E2 en un navegador REAL (Chrome por CDP): «✎ Letra» y «♪ Acordes», la fila deslizable «+ Verso … + Final» sobre el teclado (sin quitarle el foco al cuadro), la numeración automática, lo que no reconoce el lector se ve como letra,
// el menú de una sección (cambiar tipo, borrar con aviso y Deshacer), Deshacer/Rehacer y UNA sola petición al guardar. A 390 y 360 px, claro y oscuro; guarda las capturas. El servidor se simula en el navegador.
// Uso: construir.sh 3168  →  BASE=http://127.0.0.1:3168 node tests/e2e-menus/editor-v2-texto.js <carpeta-de-capturas>
// Esperas con sondeo (15 s / 100 ms) y reintento del caso si se corta (AVISO, nunca un OK silencioso); una comprobación que falla no se reintenta.
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/editor-v2-texto'
fs.mkdirSync(OUT, { recursive: true })
const ESPERA_MAX = 15000, SONDEO = 100, REINTENTOS = 2
const L1 = ['Aquí va la primera línea', 'Otra línea del verso', 'Y una más del verso'], L2 = ['Coro que sigue con su palabra', 'Otra del coro']
const LETRA = 'VERSO 1:\n' + L1.join('\n') + '\n\nCORO:\n' + L2.join('\n')
const SEC = ls => ls.map(t => ({ kind: 'lyric', segments: [{ text: t }] }))
const PARCHE = `(()=>{const f=window.fetch.bind(window);window.__posts=0;window.__bodies=[];window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));const esAc=u.startsWith('/api/admin/canciones/acordes');const post=esAc&&((o&&o.method)||'GET').toUpperCase()==='POST';
if(post){window.__posts++;window.__bodies.push(JSON.parse(o.body));return new Response(JSON.stringify({ok:true}),{status:200,headers:{'content-type':'application/json'}})}
const r=await f(i,o);if(esAc&&!post){const d=await r.clone().json();d.cancion.letra=${JSON.stringify(LETRA)};d.cancion.tono='G';d.cancion.secciones=[${JSON.stringify(SEC(L1))},${JSON.stringify(SEC(L2))}];return new Response(JSON.stringify(d),{status:200,headers:{'content-type':'application/json'}})}return r}})()`

const out = []; let fallas = 0, paso = ''
const ok = (c, m) => { out.push((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas++ }

async function intento(ancho, tema) {
  const et = `${ancho} ${tema}`
  paso = 'abrir el navegador'; const c = await lanzar(9581), { send, ev } = c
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
  const CUERPO = `document.querySelector('[role=dialog] [class*="_cuerpo__"]')`, AREA = `document.querySelector('[role=dialog] textarea')`, BARRA = `document.querySelector('[role=dialog] [class*="_barraTexto__"]')`
  // Un toque de verdad (ratón) en el centro de un elemento.
  const tocar = async (nombre, buscar) => {
    await esperar(buscar, nombre); paso = `tocar «${nombre}»`
    const r = JSON.parse(await ev(`(()=>{const e=${buscar};e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`)); await sleep(100)
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await sleep(150)
  }
  const chip = txt => `[...${BARRA}.querySelectorAll('button')].find(b=>b.textContent.trim()==='${txt}')`
  const L = require(R + 'letra.js'), RAIZ = `document.querySelector('[role=dialog]')`, valor = () => ev(L.texto(RAIZ))
  const nombres = () => ev(`JSON.stringify([...document.querySelectorAll('[role=dialog] [class*="_secNombre__"]')].map(b=>b.textContent.replace('▾','').trim()))`).then(JSON.parse)
  const ponerCursor = async frag => ev(L.cursor(RAIZ, frag, 2))
  try {
    paso = 'preparar el navegador'
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: PARCHE }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
    paso = 'abrir /portal/t65'; await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600)
    paso = 'abrir /admin?tab=canciones'; await ev(`localStorage.clear();sessionStorage.clear();localStorage.setItem('__rol','admin')`); await send('Page.navigate', { url: B + '/admin?tab=canciones' })
    await clic('canción «Cuán grande es Él»', `[...document.querySelectorAll('*')].find(e=>e.childElementCount===0&&e.textContent.trim()==='Cuán grande es Él')`)
    await clic('Editar', `[...document.querySelectorAll('button')].find(b=>/^(Editar|Agregar letra)$/.test(b.textContent.trim())&&b.getClientRects().length)`); await require(R + 'inicio-cancion.js').escribir(ev);
    await esperar(`document.querySelectorAll('[role=dialog] [data-fin]').length>=5`, 'las líneas del modo Acordes'); await esperar(`document.fonts.status==='loaded'`, 'fuentes cargadas'); await sleep(300)
    ok(await ev(`!${AREA} && !${BARRA}`), `${et}: el editor abre en modo Acordes (sin cuadro de texto ni fila de encabezados)`)
    ok((await nombres()).join() === 'VERSO 1,CORO', `${et}: los nombres de sección son botones: ${(await nombres()).join(', ')}`)

    // ── modo Texto ──
    await tocar('✎ Letra', boton('✎ Letra')); await esperar(AREA, 'el cuadro de texto'); await esperar(BARRA, 'la fila de encabezados'); await sleep(200)
    ok(await ev(`(${boton('♪ Acordes')}).textContent.trim()==='♪ Acordes'`), `${et}: «✎ Letra» pasa a «♪ Acordes» para volver`)
    const bs = JSON.parse(await ev(`JSON.stringify([...${BARRA}.querySelectorAll('[class*="_encabezados__"] button')].map(b=>b.textContent.trim()))`))
    ok(bs.join('|') === '+ Intro|+ Verso|+ Pre coro|+ Coro|+ Puente|+ Transición|+ Interludio|+ Instrumental|+ Tag|+ Final', `${et}: la fila trae «${bs.join(', ')}»`)
    const g = JSON.parse(await ev(`(()=>{const r=${BARRA}.getBoundingClientRect(),f=${BARRA}.querySelector('[class*="_encabezados__"]');return JSON.stringify({bot:r.bottom,H:innerHeight,desliza:f.scrollWidth>f.clientWidth||f.scrollWidth>=f.clientWidth,ancho:f.scrollWidth,vis:f.clientWidth,min:Math.min(...[...f.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height))})})()`))
    ok(Math.abs(g.bot - g.H) < 2, `${et}: la fila queda pegada abajo (termina en ${Math.round(g.bot)} de ${g.H}; sobre el teclado se sube con él)`)
    ok(g.min >= 44, `${et}: los botones miden ${Math.round(g.min)} px de alto (≥ 44)`)
    if (ancho <= 390) ok(g.ancho > g.vis, `${et}: la fila se desliza (contenido ${g.ancho} px en ${g.vis} px visibles)`)
    await foto('texto-barra')
    // la hoja de una parte (etapa 6): su nombre la abre; «Cambiar nombre o número» lleva a los tipos y «Listo» lo aplica
    const nombreDe = n => `[...document.querySelectorAll('[role=dialog] [class*="_secNombre__"]')].find(b=>b.textContent.replace('▾','').trim()==='${n}')`, HOJA = `[...document.querySelectorAll('[data-hoja-parte]')].pop()`, enHoja = t => `[...${HOJA}.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='${t}'||[...b.querySelectorAll('span'),b].some(x=>x.textContent.trim()==='${t}'))`
    const abrirParte = async n => { await tocar(`nombre «${n}»`, nombreDe(n)); await esperar(`document.querySelector('[data-hoja-parte=parte]')`, 'la hoja de ' + n) }, cerrada = () => esperar(`!document.querySelector('[data-hoja-parte]')`, 'la hoja cerrada')
    const cambiarTipo = async (n, t) => { await abrirParte(n); await tocar('Cambiar nombre o número', enHoja('Cambiar nombre o número')); await esperar(`document.querySelector('[data-hoja-parte=nombre]')`, 'la hoja del nombre'); await tocar('tipo ' + t, enHoja(t)); await tocar('Listo', enHoja('Listo')); await cerrada() }
    // insertar en la línea del cursor: el cuadro conserva el foco y el cursor queda debajo del encabezado
    const ini = await ponerCursor('Otra línea del verso')
    await tocar('+ Verso', chip('+ Verso'))
    const v1 = await valor()
    ok(v1.includes('Aquí va la primera línea\n\nVERSO 2:\nOtra línea del verso\n'), `${et}: «+ Verso» puso «VERSO 2:» (siguiente número) antes de la línea del cursor, con línea vacía`)
    ok(await ev(`document.activeElement.tagName==='TEXTAREA'&&document.activeElement.value==='Otra línea del verso'&&document.activeElement.selectionStart===2`), `${et}: la línea conserva el foco y el cursor (el teclado no se cierra)`)
    await ponerCursor('Otra del coro'); await tocar('+ Pre coro', chip('+ Pre coro')); await cambiarTipo('CORO', 'Puente')      // el nombre de la parte abre su hoja también en Letra
    const v2 = await valor(); ok(v2.includes('PRE CORO:\nOtra del coro') && v2.includes('PUENTE:\nCoro que sigue') && !v2.includes('CORO:\n\nPUENTE') && !/\nCORO:\n/.test(v2.replace('PRE CORO:', '')), `${et}: «+ Pre coro» escribe «PRE CORO:» y el menú de «CORO» le cambia el tipo a «PUENTE:» (no queda un «CORO:» huérfano)`)
    // lo que el lector no reconoce se ve como letra
    await ev(L.alFinal(RAIZ)); await send('Input.insertText', { text: '\n\nPre-coro:\nuna línea más' }); await sleep(200)
    ok((await valor()).endsWith('Pre-coro:\nuna línea más'), `${et}: se escribió a mano «Pre-coro:» (no calza con el lector)`)
    await foto('texto-encabezados')
    // ── de vuelta a Acordes ──
    await tocar('♪ Acordes', boton('♪ Acordes')); await esperar(`document.querySelectorAll('[role=dialog] [data-fin]').length>=7`, 'las líneas del modo Acordes'); await sleep(250)
    const n1 = await nombres(); ok(n1.join() === 'VERSO 1,VERSO 2,PUENTE,PRE CORO', `${et}: las secciones del editor son las que reconoce el lector: ${n1.join(', ')}`)
    ok(await ev(`!!([...document.querySelectorAll('[role=dialog] [data-fin]')].find(l=>[...l.querySelectorAll('[data-ini]')].map(t=>t.textContent).join('').includes('Pre-coro:')))`) && !n1.some(x => /pre-coro/i.test(x)), `${et}: «Pre-coro:» se ve como una línea de letra, no como etiqueta de sección`)
    await foto('acordes-secciones')
    // un acorde en la sección VERSO 2 para ver qué pasa al borrarla
    const linea = txt => `[...document.querySelectorAll('[role=dialog] [data-fin]')].find(l=>[...l.querySelectorAll('[data-ini]')].map(t=>t.textContent).join('').includes(${JSON.stringify(txt)}))`      // solo el texto de la letra (en la línea activa los «+» también suman texto)
    await tocar('línea «Otra línea del verso»', `${linea('Otra línea del verso')}.querySelector('[data-ini]')`)
    await tocar('la 2.ª palabra', `${linea('Otra línea del verso')}.querySelectorAll('[role=button]')[1]`)
    await tocar('acorde G', `[...document.querySelector('[data-barra]').querySelectorAll('button')].find(b=>b.textContent.trim()==='G')`)
    ok((await ev(`document.querySelectorAll('[data-ac]').length`)) === 1, `${et}: hay un acorde en la sección VERSO 2`)
    // ── menú de la sección ──
    await abrirParte('PRE CORO')
    const filas = JSON.parse(await ev(`JSON.stringify([...${HOJA}.querySelectorAll('button')].map(b=>[b.getAttribute('aria-label')||[...b.querySelectorAll('span')].map(x=>x.childElementCount?'':x.textContent.trim()).filter(Boolean)[0],b.getBoundingClientRect().height]))`))
    ok(filas.map(f => f[0]).join() === 'Cerrar,Cambiar nombre o número,Subir,Bajar,Repetir aquí,Duplicar,Quitar' && Math.min(...filas.map(f => f[1])) >= 44, `${et}: la hoja de la parte ofrece «${filas.map(f => f[0]).join(', ')}»; botones ≥ 44 px`)
    await foto('menu-seccion'); await tocar('Cerrar', enHoja('Cerrar')); await cerrada()
    await cambiarTipo('PRE CORO', 'Coro')
    ok((await nombres()).join() === 'VERSO 1,VERSO 2,PUENTE,CORO', `${et}: cambiar el tipo a Coro cambió el nombre (${(await nombres()).join(', ')})`)
    // borrar la sección con el acorde: aviso y Deshacer
    await abrirParte('VERSO 2'); await tocar('Quitar', enHoja('Quitar')); await cerrada(); await tocar('Eliminar (confirmar)', `[...(document.querySelector('[role=alertdialog]')||document.createElement('i')).querySelectorAll('button')].find(b=>b.textContent.trim()==='Eliminar')`); await esperar(`!document.querySelector('[role=alertdialog]')`, 'el diálogo cerrado')
    const av = await ev(`(()=>{const a=document.querySelector('[role=dialog] [role=status][class*="_aviso__"]');return a?a.textContent.replace(/\\s+/g,' ').trim():null})()`)
    ok(av && av.startsWith('Se borró la sección «Verso 2» · Se quitó 1 acorde') && av.endsWith('Deshacer'), `${et}: tras confirmar, el aviso: «${av}»`)
    ok((await nombres()).join() === 'VERSO 1,PUENTE,CORO' && (await ev(`document.querySelectorAll('[data-ac]').length`)) === 0, `${et}: la sección y su acorde ya no están (${(await nombres()).join(', ')})`)
    await foto('seccion-borrada')
    await tocar('Deshacer (del aviso)', `[...document.querySelectorAll('[role=dialog] [role=status] button')].find(b=>b.textContent.trim()==='Deshacer')`)
    ok((await nombres()).join() === 'VERSO 1,VERSO 2,PUENTE,CORO' && (await ev(`document.querySelectorAll('[data-ac]').length`)) === 1, `${et}: Deshacer devolvió la sección CON su acorde`)
    await tocar('Rehacer', `document.querySelector('[role=dialog] button[aria-label="Rehacer"]')`)
    ok((await nombres()).join() === 'VERSO 1,PUENTE,CORO', `${et}: Rehacer la vuelve a borrar`)
    await tocar('Deshacer (barra)', `document.querySelector('[role=dialog] button[aria-label="Deshacer"]')`)
    ok((await nombres()).join() === 'VERSO 1,VERSO 2,PUENTE,CORO', `${et}: Deshacer de la barra también la devuelve`)
    // ── Guardar: UNA petición, nada antes ──
    ok((await ev(`window.__posts`)) === 0, `${et}: nada se envió antes de Guardar`)
    await clic('Guardar', boton('Guardar')); await esperar(`window.__posts>=1`, 'la petición de guardado'); await sleep(300)
    ok((await ev(`window.__posts`)) === 1, `${et}: Guardar envió UNA sola petición`)
    const b = JSON.parse(await ev(`JSON.stringify(window.__bodies[0])`))
    ok(b.secciones.map(s => s.nombre).join() === 'VERSO 1,VERSO 2,PUENTE,CORO', `${et}: el cuerpo trae las secciones en orden (${b.secciones.map(s => s.nombre).join(', ')}); «Pre-coro:» es letra`)
    ok(b.secciones[1].lineas[0].segments.some(s => s.acorde && s.acorde.g === 1), `${et}: el acorde G viaja en la línea de VERSO 2`)
    ok(b.letra.includes('VERSO 2:\nOtra línea del verso') && b.letra.includes('PUENTE:\nCoro que sigue') && b.letra.includes('CORO:\nOtra del coro') && b.tono === 'G', `${et}: la letra guardada trae los encabezados nuevos`)
  } finally { await c.cerrar() }
}

;(async () => {
  for (const ancho of [390, 360]) for (const tema of ['light', 'dark']) {
    const et = `${ancho} ${tema}`; if (process.env.SOLO && process.env.SOLO !== et) continue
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
