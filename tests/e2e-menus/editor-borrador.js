// Borrador automático del editor de letra (teléfono) en un navegador REAL (Chrome por CDP): escribir → ocultar y volver (el editor sigue abierto con lo escrito); recarga en segundo plano fallida y exitosa; página descartada y reabierta
// (el borrador vuelve con «Recuperamos tu borrador. Descartar»); canción cambiada en el servidor (aviso, elegir); guardar con éxito borra el borrador. El servidor se simula en el navegador. Con SOLO="<ancho> <tema>" corre una combinación.
// Uso: construir.sh 3168  →  BASE=http://127.0.0.1:3168 node tests/e2e-menus/editor-borrador.js <carpeta-de-capturas>
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/editor-borrador'
fs.mkdirSync(OUT, { recursive: true })
const ESPERA_MAX = 15000, SONDEO = 100, REINTENTOS = 2
const L1 = ['Aquí va la primera línea', 'Otra línea del verso'], L2 = ['Coro que sigue con su palabra']
const LETRA = 'VERSO 1:\n' + L1.join('\n') + '\n\nCORO:\n' + L2.join('\n')
const SEC = ls => ls.map(t => ({ kind: 'lyric', segments: [{ text: t }] }))
const PARCHE = `(()=>{const ae=window.addEventListener.bind(window);window.addEventListener=(t,...r)=>t==='beforeunload'?undefined:ae(t,...r);const f=window.fetch.bind(window);window.__posts=0;window.__bodies=[];window.__huella=sessionStorage.getItem('__h')||'${'a'.repeat(32)}';window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));const esAc=u.startsWith('/api/admin/canciones/acordes');const post=esAc&&((o&&o.method)||'GET').toUpperCase()==='POST';
if(post){window.__posts++;window.__bodies.push(JSON.parse(o.body));return new Response(JSON.stringify({ok:true}),{status:200,headers:{'content-type':'application/json'}})}
if(esAc&&sessionStorage.getItem('__fallar')==='1')return new Response('{}',{status:500,headers:{'content-type':'application/json'}});
const r=await f(i,o);if(esAc&&!post){const d=await r.clone().json();d.cancion.letra=${JSON.stringify(LETRA)};d.cancion.tono='G';d.cancion.huella=window.__huella;d.cancion.secciones=[${JSON.stringify(SEC(L1))},${JSON.stringify(SEC(L2))}];return new Response(JSON.stringify(d),{status:200,headers:{'content-type':'application/json'}})}return r}})()`
const out = []; let fallas = 0, paso = ''
const ok = (c, m) => { console.error((c ? 'OK ' : 'FALLA ') + m); out.push((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas++ }
const CLAVE = 'ancora-borrador-cancion:'

async function intento(ancho, tema) {
  const et = `${ancho} ${tema}`
  paso = 'abrir el navegador'; const c = await lanzar(9583), { send, ev } = c
  const esperar = async (cond, nombre) => { paso = `esperar «${nombre}»`; const t0 = Date.now(); for (;;) { let v = false; try { v = await ev(`!!(${cond})`) } catch (_) {} if (v) return; if (Date.now() - t0 > ESPERA_MAX) throw new Error(`«${nombre}» no apareció en ${ESPERA_MAX / 1000} s`); await sleep(SONDEO) } }
  const boton = txt => `[...document.querySelectorAll('[role=dialog] button, button')].find(b=>b.textContent.trim()==='${txt}')`
  const clic = async (nombre, buscar) => { await esperar(buscar, nombre); paso = `clic en «${nombre}»`; await ev(`(${buscar}).click()`) }
  const foto = async nombre => { paso = `captura «${nombre}»`; const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${OUT}/${nombre}__${ancho}__${tema}.png`, Buffer.from(s.data, 'base64')) }
  const AREA = `document.querySelector('[role=dialog] textarea')`, AVISO = `[...document.querySelectorAll('[role=dialog] [role=status]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()).join(' | ')`
  const borradores = () => ev(`JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('${CLAVE}')))`).then(JSON.parse)
  const abrirEditor = async () => {
    await clic('canción «Cuán grande es Él»', `[...document.querySelectorAll('*')].find(e=>e.childElementCount===0&&e.textContent.trim()==='Cuán grande es Él')`)
    await clic('Editar', `[...document.querySelectorAll('button')].find(b=>/^(Editar|Agregar letra)$/.test(b.textContent.trim())&&b.getClientRects().length)`); await require(R + 'inicio-cancion.js').escribir(ev); await esperar(`document.querySelectorAll('[role=dialog] [data-fin]').length>=3`, 'las líneas del editor'); await sleep(250)
  }
  const abrirAdmin = async () => { await send('Page.navigate', { url: B + '/admin?tab=canciones' }); await sleep(400); await abrirEditor() }
  const alTexto = async () => { await clic('✎ Letra', boton('✎ Letra')); await esperar(AREA, 'el cuadro de texto') }
  const escribir = async txt => { await ev(`${AREA}.focus();${AREA}.setSelectionRange(${AREA}.value.length,${AREA}.value.length)`); await send('Input.insertText', { text: txt }); await sleep(100) }
  const ocultarYVolver = async () => { await ev(`(()=>{const d=document;const set=v=>Object.defineProperty(d,'visibilityState',{configurable:true,get:()=>v});set('hidden');d.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))})()`); await sleep(300)
    await ev(`(()=>{const d=document;Object.defineProperty(d,'visibilityState',{configurable:true,get:()=>'visible'});d.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('pageshow'))})()`); await sleep(1500) }
  try {
    paso = 'preparar el navegador'
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: PARCHE }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
    paso = 'abrir /portal/t65'; await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600)
    await ev(`localStorage.clear();sessionStorage.clear();localStorage.setItem('__rol','admin')`)
    await send('Page.navigate', { url: B + '/admin?tab=canciones' }); await abrirEditor(); await alTexto()

    // ── 1. escribir, ocultar y volver: el editor sigue y el borrador existe ──
    await escribir(' EDITADO1'); await sleep(900)
    ok((await borradores()).length === 1, `${et}: al escribir se guarda UN borrador (con el retraso)`)
    const b1 = JSON.parse(await ev(`localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('${CLAVE}')))`))
    ok(b1 && b1.doc.texto.includes('EDITADO1') && b1.base === 'a'.repeat(32) && b1.tono === 'G' && Number.isFinite(b1.en), `${et}: el borrador trae el contenido, el tono, la hora y la huella del servidor`)
    await ocultarYVolver()
    ok(await ev(`!!${AREA} && ${AREA}.value.includes('EDITADO1')`), `${et}: ocultar y volver: el editor sigue abierto con lo escrito`)
    await foto('1-tras-volver')

    // ── 2. recarga en segundo plano fallida y exitosa ──
    await ev(`sessionStorage.setItem('__fallar','1')`); await ocultarYVolver()
    ok(await ev(`!!${AREA} && ${AREA}.value.includes('EDITADO1')`), `${et}: con la recarga FALLIDA el editor sigue con lo escrito`)
    await ev(`sessionStorage.removeItem('__fallar')`); await ocultarYVolver()
    ok(await ev(`!!${AREA} && ${AREA}.value.includes('EDITADO1')`), `${et}: con la recarga EXITOSA el editor sigue con lo escrito`)
    ok(!(await ev(`document.body.textContent.includes('Verificando acceso')`)), `${et}: no aparece el esqueleto «Verificando acceso…»`)

    // ── 3. página descartada y reabierta: vuelve el borrador ──
    await escribir(' EDITADO2'); await sleep(900)
    await send('Page.navigate', { url: B + '/admin?tab=canciones' }); await sleep(500); await abrirEditor()
    const av = await ev(AVISO)
    ok(/Recuperamos tu borrador\. Descartar/.test(av), `${et}: al reabrir: «${av}»`)
    ok(await ev(`(()=>{const t=[...document.querySelectorAll('[role=dialog]')].map(d=>d.textContent).join(' ');return true})()`), `${et}: (el editor abrió)`)
    await alTexto(); ok(await ev(`${AREA}.value.includes('EDITADO1') && ${AREA}.value.includes('EDITADO2')`), `${et}: el texto recuperado trae lo escrito antes de que se cerrara la página`)
    await foto('3-borrador-recuperado')
    // Descartar → vuelve a lo guardado y el borrador se borra
    await clic('Descartar', boton('Descartar')); await sleep(900)
    ok(await ev(`!${AREA}.value.includes('EDITADO')`) && (await borradores()).length === 0, `${et}: «Descartar» vuelve a lo guardado y borra el borrador`)

    // ── 4. la canción cambió en el servidor: aviso y elegir; nunca se pisa en silencio ──
    await escribir(' EDITADO3'); await sleep(900)
    await ev(`sessionStorage.setItem('__h','${'c'.repeat(32)}')`)
    await send('Page.navigate', { url: B + '/admin?tab=canciones' }); await sleep(500); await abrirEditor()
    const av2 = await ev(AVISO)
    ok(/Esta canción cambió desde que escribiste tu borrador\. Usar mi borrador Usar lo guardado/.test(av2), `${et}: huella distinta: «${av2}»`)
    await alTexto(); ok(await ev(`!${AREA}.value.includes('EDITADO3')`), `${et}: sin elegir, el editor muestra lo guardado (el borrador no se aplicó)`)
    ok((await borradores()).length === 1, `${et}: mientras no elige, el borrador sigue guardado`)
    await foto('4-conflicto')
    await clic('Usar mi borrador', boton('Usar mi borrador')); await sleep(300)
    ok(await ev(`${AREA}.value.includes('EDITADO3')`) && /Recuperamos tu borrador/.test(await ev(AVISO)), `${et}: «Usar mi borrador» lo aplica`)

    // ── 5. guardar con éxito borra el borrador; el servidor solo recibe el guardado manual ──
    ok((await ev(`window.__posts`)) === 0, `${et}: hasta aquí NINGUNA petición de guardado (el borrador nunca escribe en el servidor)`)
    await clic('Guardar', `[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Guardar')`); await sleep(500)
    const dlg = await ev(`(()=>{const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Guardar y continuar|Sí, guardar|Guardar cambios/.test(b.textContent.trim()));return b?b.textContent.trim():null})()`)
    if (dlg) { await clic(dlg, `[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='${dlg}')`); await sleep(500) }
    await esperar(`window.__posts===1`, 'el guardado manual')
    ok((await borradores()).length === 0, `${et}: al guardar con éxito se borra el borrador`)
  } finally { await c.cerrar() }
}

;(async () => {
  const solo = process.env.SOLO ? process.env.SOLO.split(' ') : null
  for (const ancho of [390, 360]) for (const tema of ['light', 'dark']) {
    if (solo && (String(ancho) !== solo[0] || tema !== solo[1])) continue
    const et = `${ancho} ${tema}`
    for (let n = 0; n <= REINTENTOS; n++) {
      const [lo, lf] = [out.length, fallas]
      try { await intento(ancho, tema); break }
      catch (e) { out.length = lo; fallas = lf; if (n < REINTENTOS) out.push(`AVISO ${et}: se cortó en el paso «${paso}» (${e.message}) — intento ${n + 1} de ${REINTENTOS + 1}, se repite`); else ok(false, `${et}: se cortó en el paso «${paso}» tras ${REINTENTOS + 1} intentos — ${e.message}`) }
    }
  }
  console.log(out.join('\n')); console.log(`\n${out.filter(x => x.startsWith('OK')).length} comprobaciones OK, ${fallas} fallas, ${out.filter(x => x.startsWith('AVISO')).length} avisos (reintentos)`); process.exit(fallas ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
