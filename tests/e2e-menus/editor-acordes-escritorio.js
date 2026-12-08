// Editor de canciones de ESCRITORIO (paso 2, acordes) en un navegador REAL (Chrome por CDP): estados y comportamiento a 1280 y 1024 px, claro y oscuro. El servidor se SIMULA en el navegador: ninguna petición llega a la base (cero escrituras reales).
// Uso: construir.sh 3168  →  BASE=http://127.0.0.1:3168 node tests/e2e-menus/editor-acordes-escritorio.js <carpeta-de-capturas>   (CONTRASTE=1 guarda también las mediciones de contraste de cada estado)
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js'), MEDIR = require(R + 'contraste-medir.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/editor-escritorio'
fs.mkdirSync(OUT, { recursive: true })
const ESPERA_MAX = 15000, SONDEO = 100, REINTENTOS = 2
const L1 = ['El esplendor de un rey', 'vestido en majestad', 'la luz lo rodea'], L2 = ['Cuán grande es Él', 'cuán grande es Él', 'cantará mi corazón'], L3 = ['Tú eres digno', 'de toda alabanza']
const LETRA3 = 'VERSO 1:\n' + L1.join('\n') + '\n\nCORO:\n' + L2.join('\n') + '\n\nPUENTE:\n' + L3.join('\n')
const LETRA_LARGA = Array.from({ length: 9 }, (_, i) => 'VERSO ' + (i + 1) + ':\n' + L1.map(l => l + ' ' + (i + 1)).join('\n')).join('\n\n')
const SEC = ls => ls.map(t => ({ kind: 'lyric', segments: [{ text: t }] }))
const CON = [   // lo mismo con acordes guardados (un acorde ancho sobre una sola letra pegado a otro, uno al medio de una palabra)
  [{ kind: 'lyric', segments: [{ text: 'El ' }, { text: 'esplendor', acorde: { g: 1, cal: '' } }, { text: ' de un ' }, { text: 'rey', acorde: { g: 5, cal: '' } }] }, { kind: 'lyric', segments: [{ text: 'ves' }, { text: 't', acorde: { g: 6, cal: 'm' } }, { text: 'ido en ', acorde: { g: 5, cal: '' } }, { text: 'majestad', acorde: { g: 4, cal: 'maj7' } }] }, { kind: 'lyric', segments: [{ text: 'la luz lo rodea' }] }], SEC(L2), SEC(L3)]
// El «servidor»: GET devuelve window.__EST; POST lo actualiza (como haría el guardado) salvo que __post409 esté puesto. Nada sale del navegador.
const PARCHE = '(()=>{const f=window.fetch.bind(window);window.__posts=0;window.__bodies=[];window.__EST=window.__EST||null;window.__post409=false;' +
  'window.fetch=async(i,o)=>{const u=typeof i===\'string\'?i:(i.url||String(i));const esAc=u.startsWith(\'/api/admin/canciones/acordes\');const post=esAc&&((o&&o.method)||\'GET\').toUpperCase()===\'POST\';const j=(d,s)=>new Response(JSON.stringify(d),{status:s||200,headers:{\'content-type\':\'application/json\'}});' +
  'if(post){window.__posts++;const b=JSON.parse(o.body);window.__bodies.push(b);if(window.__post409)return j({error:\'Alguien más guardó esta canción\',campo:\'base\'},409);const e=window.__EST;e.letra=b.letra;e.tono=b.tono;e.secciones=b.secciones.map(s=>s.lineas);e.origen=\'formato2\';e.actual={secciones:b.secciones.map((s,k)=>({id:\'x\'+k,codigo:s.codigo,nombre:s.nombre})),arreglo:[]};e.huella=String(Date.now()).padStart(32,\'f\');return j({ok:true,huella:e.huella})}' +
  'if(esAc){const e=window.__EST;if(!e)return j({error:\'sin estado\'},500);return j({cancion:e,hojaFicha:window.__HOJA?{hoja:window.__HOJA,otrasVersiones:0,desajuste:false}:null})}' +
  'return f(i,o)}})()'
const out = []; let fallas = 0, paso = ''
const ok = (c, m) => { out.push((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas++ }
const NOMBRES = ['VERSO 1', 'CORO', 'PUENTE'], CODIGOS = ['V1', 'C', 'P']
const est = (letra, secs, extra = {}) => ({ tono: letra ? 'G' : '', letra, origen: secs ? 'formato2' : 'ninguno', secciones: secs, sinConvertir: 0, huella: 'a'.repeat(32), guardadas: null, formatoAntiguo: false, arregloPropio: false, estructuraGuardada: null,
  actual: { secciones: (secs || []).map((_, k) => ({ id: 'x' + k, codigo: CODIGOS[k] || 'S' + k, nombre: NOMBRES[k] || 'S' + k })), arreglo: [] }, ...extra })

async function intento(ancho, tema) {
  const et = ancho + ' ' + tema, ALTO = ancho >= 1280 ? 860 : 768
  paso = 'abrir el navegador'; const c = await lanzar(9593), { send, ev } = c
  try {
    const esperar = async (cond, nombre) => { paso = 'esperar «' + nombre + '»'; const t0 = Date.now(); for (;;) { let v = false; try { v = await ev('!!(' + cond + ')') } catch (_) { /* la página cambia */ } if (v) return; if (Date.now() - t0 > ESPERA_MAX) throw new Error('«' + nombre + '» no apareció en ' + ESPERA_MAX / 1000 + ' s'); await sleep(SONDEO) } }
    const foto = async nombre => {
      paso = 'captura «' + nombre + '»'
      await ev('Promise.race([Promise.all(document.getAnimations().filter(a=>{try{return a.effect.getComputedTiming().iterations!==Infinity}catch{return false}}).map(a=>a.finished.catch(()=>0))),new Promise(r=>setTimeout(r,2000))]).then(()=>0)').catch(() => {}); await sleep(150)
      const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(OUT + '/' + nombre + '__' + ancho + '__' + tema + '.png', Buffer.from(s.data, 'base64'))
      if (process.env.CONTRASTE) fs.writeFileSync(OUT + '/' + nombre + '__' + ancho + '__' + tema + '.contraste.json', String(await ev(MEDIR).catch(() => '{}')))
    }
    const RG = '[role=region]', AREA = "document.querySelector('" + RG + " textarea')", TXT = "document.querySelector('" + RG + "').textContent"
    const porEtiqueta = e => 'document.querySelector(\'[aria-label="' + e + '"]\')', boton = t => "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='" + t + "')"
    const clic = async (nombre, buscar) => { await esperar(buscar, nombre); paso = 'clic en «' + nombre + '»'; await ev('(' + buscar + ').click()'); await sleep(120) }
    const escribir = async txt => { await ev('(()=>{const a=' + AREA + ';a.focus();a.setSelectionRange(a.value.length,a.value.length)})()'); await send('Input.insertText', { text: txt }); await sleep(150) }
    const poner = async estado => { await ev('window.__EST=' + JSON.stringify(estado)) }
    const secciones = n => "document.querySelectorAll('" + RG + " input[aria-label^=\"Código de la sección\"]').length===" + n
    const abrirEditor = async estado => {   // lista → ficha de «Cuán grande es Él» → Editar (escritorio, administración)
      const hoja = "[...document.querySelectorAll('*')].find(e=>e.childElementCount===0&&e.textContent.trim()==='Cuán grande es Él')"
      paso = 'abrir /admin?tab=canciones'; await send('Page.navigate', { url: B + '/admin?tab=canciones' }); await esperar('document.body && ' + hoja, 'la lista de canciones'); await poner(estado)
      await clic('canción «Cuán grande es Él»', hoja)
      await clic('Editar', "[...document.querySelectorAll('button.anc-btn')].find(b=>b.textContent.trim()==='Editar')")
      await esperar("document.querySelector('" + RG + "')&&document.querySelector('" + RG + " textarea')", 'el editor con su cuadro de letra'); await esperar("document.fonts.status==='loaded'", 'fuentes'); await sleep(250)
    }
    // El aviso del navegador al cerrar con cambios sin guardar (beforeunload) bloquea la navegación: se acepta y se cuenta (prueba que el editor lo pide).
    let avisosCierre = 0, vistos = 0
    const vigilante = setInterval(() => { while (vistos < c.eventos.length) { const e = c.eventos[vistos++]; if (e.method === 'Page.javascriptDialogOpening') { if (e.params.type === 'beforeunload') avisosCierre++; send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}) } } }, 100)
    const nuevaSesion = async () => { await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(450) }
    const tecla = async (key, mods, code) => { const k = code || ('Key' + key.toUpperCase()); await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: k, modifiers: mods || 0, windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: k, modifiers: mods || 0 }); await sleep(150) }
    const CTRL = 2, SHIFT = 8


    paso = 'preparar el navegador'
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: PARCHE }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: ALTO, deviceScaleFactor: 1, mobile: false }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
    paso = 'abrir /portal/t65'; await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600); await ev("localStorage.clear();sessionStorage.clear();localStorage.setItem('__rol','admin')")
    const aAcordes = async () => { await clic('2 · Acordes', "[...document.querySelectorAll('button,[role=tab],[role=radio]')].find(b=>b.textContent.trim()==='2 · Acordes')"); await esperar("document.querySelector('[role=region][aria-label=\"Acordes de la canción\"]')||document.querySelectorAll('[role=group]').length>2", 'el paso Acordes'); await sleep(300) }
    const celdaDe = (palabra, k) => "document.querySelector('[role=region] [data-at][aria-label*=\"«" + palabra + "»\"]')"
    const CAJA = "document.querySelector('[role=dialog][aria-label^=\"Acorde sobre\"]')", ENTRADA = "document.querySelector('[role=dialog] input')"

    // ── 1 · sin acordes ──
    await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)])); await aAcordes()
    const nCeldas = await ev("document.querySelectorAll('[data-at]').length"); ok(nCeldas > 40, et + ': cada carácter de la letra es una celda pulsable (' + nCeldas + ')')
    await foto('01-acordes-sin-poner')
    // ── 2 · clic en una palabra abre la caja con el foco ──
    const ref = await ev("(()=>{const b=[...document.querySelectorAll('[data-at]')].find(x=>/esplendor/.test(x.getAttribute('aria-label')||''));b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()"); const [cx, cy] = JSON.parse(ref)
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy }); await sleep(250); await foto('02-hover-palabra')
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 }); await sleep(300)
    await esperar(CAJA, 'la caja del acorde')
    ok(await ev('document.activeElement===' + ENTRADA), et + ': al pulsar una letra se abre la caja y el foco queda en su campo')
    await foto('03-caja-abierta')
    // ── 3 · texto que no se lee: «?» y no se puede poner ──
    await send('Input.insertText', { text: 'hola' }); await sleep(200)
    ok(await ev("!!document.querySelector('[role=alert]')&&[...document.querySelectorAll('[role=dialog] button')].some(b=>b.textContent.trim()==='Poner'&&b.disabled)"), et + ': «hola» se marca con «?», avisa y «Poner» queda apagado')
    await foto('04-acorde-dudoso')
    await tecla('Enter', 0, 'Enter'); ok((await ev('window.__posts')) === 0 && !!(await ev('!!' + CAJA)), et + ': Enter con un texto ilegible no pone nada')
    // ── 4 · escribir un acorde bueno y Enter ──
    await ev(ENTRADA + '.select()'); await send('Input.insertText', { text: 'D' }); await sleep(150); await tecla('Enter', 0, 'Enter'); await sleep(250)
    ok(!(await ev('!!' + CAJA)), et + ': Enter con «D» pone el acorde y cierra la caja')
    ok(await ev("[...document.querySelectorAll('[data-at]')].some(b=>/^Acorde D sobre/.test(b.getAttribute('aria-label')||''))"), et + ': el acorde D queda sobre «esplendor»')
    // ── 5 · Tab pone y pasa a la palabra siguiente ──
    await ev("[...document.querySelectorAll('[data-at]')].find(x=>/«vestido»/.test(x.getAttribute('aria-label')||'')).click()"); await esperar(CAJA, 'la caja de «vestido»')
    await send('Input.insertText', { text: 'Em' }); await tecla('Tab', 0, 'Tab'); await sleep(300)
    ok(await ev("/«en»|«majestad»/.test(" + CAJA + ".getAttribute('aria-label'))"), et + ': Tab pone «Em» y abre la caja de la palabra siguiente')
    await tecla('Escape', 0, 'Escape'); await sleep(250)
    ok(!(await ev('!!' + CAJA)), et + ': Esc cierra la caja')
    ok(await ev('document.querySelectorAll("[data-at][aria-label^=\\"Acorde \\"]").length')>=2, et + ': los acordes puestos se ven en su línea')
    ok(await ev('/Cambios sin guardar/.test(document.body.textContent)'), et + ': poner acordes marca «Cambios sin guardar»')
    await foto('05-acordes-puestos')
    // ── 5b · el acorde FLOTA: el texto no se corre al poner uno ──
    const xs = async () => JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('[data-linea]')].slice(0,2).map(l=>[...l.querySelectorAll('[data-at]')].map(b=>Math.round(b.getBoundingClientRect().left))))"))
    const antesX = await xs()
    await ev("[...document.querySelectorAll('[data-at]')].find(x=>/«cantará»|«rodea»/.test(x.getAttribute('aria-label')||'')).click()"); await esperar(CAJA, 'la caja de otra línea'); await send('Input.insertText', { text: 'Am' }); await tecla('Enter', 0, 'Enter'); await sleep(250)
    const despuesX = await xs(); ok(JSON.stringify(antesX) === JSON.stringify(despuesX), et + ': poner un acorde en otra línea no mueve el texto de las demás')
    await ev("[...document.querySelectorAll('[data-at]')].find(x=>/«en»/.test(x.getAttribute('aria-label')||'')).click()"); await esperar(CAJA, 'la caja de «en»'); await send('Input.insertText', { text: 'C' }); await tecla('Enter', 0, 'Enter'); await sleep(250)
    const trasC = await xs(); ok(JSON.stringify(trasC[0]) === JSON.stringify(antesX[0]), et + ': un acorde corto sobre su letra no abre hueco en el texto (primera línea idéntica)')
    // ── 5c · elegir, mover y quitar (clic y teclado) ──
    await ev("document.querySelector('[data-linea]').querySelector('span[data-elegido], span[class*=acordeTxt]').click()"); await sleep(250)
    ok(await ev("/Acorde elegido/.test(document.body.textContent)&&!![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Quitar')"), et + ': un clic en un acorde lo elige y el panel ofrece Cambiar, mover y Quitar')
    await foto('08-acorde-elegido')
    const atEleg = await ev("document.activeElement.dataset.at"); await tecla('ArrowRight', SHIFT, 'ArrowRight'); await sleep(250)
    ok(Number(await ev("document.activeElement.dataset.at")) === Number(atEleg) + 1, et + ': Mayús+→ mueve el acorde una letra y el foco lo sigue')
    await tecla('ArrowLeft', SHIFT, 'ArrowLeft'); await sleep(200); ok(Number(await ev("document.activeElement.dataset.at")) === Number(atEleg), et + ': Mayús+← lo devuelve')
    const nAntes = await ev('document.querySelectorAll("[data-at][aria-label^=\\"Acorde \\"]").length'); await tecla('Delete', 0, 'Delete'); await sleep(250)
    ok((await ev('document.querySelectorAll("[data-at][aria-label^=\\"Acorde \\"]").length')) === nAntes - 1, et + ': Supr quita el acorde elegido')
    await tecla('z', CTRL); await sleep(250); ok((await ev('document.querySelectorAll("[data-at][aria-label^=\\"Acorde \\"]").length')) === nAntes, et + ': Ctrl+Z (sin foco en un campo) deshace el quitar, también en el paso 2')
    await tecla('z', CTRL | SHIFT); await sleep(250); ok((await ev('document.querySelectorAll("[data-at][aria-label^=\\"Acorde \\"]").length')) === nAntes - 1, et + ': Ctrl+Mayús+Z lo rehace')
    await tecla('z', CTRL); await sleep(200)
    const a1 = await ev("document.activeElement.dataset.at"); await tecla('ArrowDown', 0, 'ArrowDown'); await sleep(150); ok(await ev("document.activeElement.dataset.at") !== a1, et + ': ↓ pasa a la línea de abajo')
    await tecla('ArrowRight', 0, 'ArrowRight'); await sleep(150); const a2 = await ev("document.activeElement.dataset.at"); await tecla('ArrowLeft', 0, 'ArrowLeft'); await sleep(150); ok(await ev("document.activeElement.dataset.at") !== a2, et + ': ←/→ pasan de una palabra a otra')
    ok(await ev("document.querySelectorAll('[data-at][tabindex=\"0\"]').length===1"), et + ': solo una letra es tope de tabulación (el resto con flechas)')
    ok((await ev('window.__posts')) === 0, et + ': elegir, mover, quitar y deshacer tampoco envían nada (0 peticiones de guardado)')
    // ── 5d · la guía de primera vez ──
    await nuevaSesion(); await ev("localStorage.removeItem('ancora.editorAcordes.guiaVista');localStorage.setItem('__rol','admin')"); await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)])); await aAcordes()
    ok(await ev("/Entendido/.test(document.body.textContent)"), et + ': la primera vez la guía está abierta'); await foto('09-guia-primera-vez')
    await clic('Entendido', "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Entendido')"); await sleep(200)
    ok(await ev("!/Entendido/.test(document.body.textContent)&&/Ver la guía/.test(document.body.textContent)&&localStorage.getItem('ancora.editorAcordes.guiaVista')==='1'"), et + ': «Entendido» la cierra, lo recuerda y deja «Ver la guía»')
    await nuevaSesion(); await ev("localStorage.setItem('__rol','admin')"); await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)])); await aAcordes()
    ok(await ev("!/Entendido/.test(document.body.textContent)"), et + ': la segunda vez ya no se abre sola')
    // vuelve el estado de antes para seguir con el resto
    // ── 5e · mismos acordes, dos pantallas: la hoja del músico (ficha) y el editor ──
    await nuevaSesion(); await ev("localStorage.setItem('__rol','admin')")
    {
      const hoja = "[...document.querySelectorAll('*')].find(e=>e.childElementCount===0&&e.textContent.trim()==='Cuán grande es Él')"
      paso = 'ficha con acordes'; await send('Page.navigate', { url: B + '/admin?tab=canciones' }); await esperar('document.body && ' + hoja, 'la lista'); await poner(est(LETRA3, CON)); await ev('window.__HOJA=' + JSON.stringify({ tono: 'G', secciones: CON.map((ls, k) => ({ code: CODIGOS[k], name: NOMBRES[k], repeat: 1, lineas: ls })) }))
      await clic('canción «Cuán grande es Él»', hoja); await esperar("document.querySelectorAll('[data-a]').length>0&&[...document.querySelectorAll('[data-a]')].some(e=>e.textContent.trim())", 'la hoja del músico con acordes'); await sleep(300)
      const medir = "(sel,lin)=>[...document.querySelectorAll(sel)].filter(a=>a.textContent.trim()).map(a=>{const pz=a.parentElement,t=pz.querySelector('[data-t],[class*=paso-acordes_tx__]'),r=t.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(t);const c=a.getBoundingClientRect(),fs=parseFloat(getComputedStyle(t).fontSize);return {txt:a.textContent.trim(),cx:(c.left-r.left)/fs,wc:c.width/fs,wt:rg.getBoundingClientRect().width/fs,fs}})"
      const enHoja = JSON.parse(await ev('JSON.stringify((' + medir + ")('[data-a]'))")); await foto('10-hoja-del-musico')
      await clic('Editar', "[...document.querySelectorAll('button.anc-btn')].find(b=>b.textContent.trim()==='Editar')"); await esperar("document.querySelector('" + RG + "')&&document.querySelector('" + RG + " textarea')", 'el editor'); await aAcordes(); await sleep(300)
      const enEditor = JSON.parse(await ev('JSON.stringify((' + medir + ")('[class*=paso-acordes_ac__]'))")); await foto('11-editor-mismos-acordes')
      ok(enHoja.length === 5 && enEditor.length === 5, et + ': los 5 acordes se ven en las dos pantallas')
      ok(enHoja.every((o, i) => o.txt === enEditor[i].txt), et + ': y son los mismos, en el mismo orden (' + enHoja.map(o => o.txt).join(' ') + ')')
      const dif = enHoja.map((o, i) => Math.abs(o.cx - enEditor[i].cx)); ok(dif.every(d => d < 0.05), et + ': cada acorde empieza sobre el inicio de su letra, igual que en la hoja (desvío en em: ' + dif.map(d => d.toFixed(2)).join(', ') + ')')
      // el carril solo ensancha su pieza cuando el acorde no cabe sobre su letra, y cuánto: lo mismo en las dos pantallas
      const sobra = o => Math.max(0, o.wc - o.wt); const ens = enHoja.map((o, i) => [sobra(o), sobra(enEditor[i])]); ok(ens.every(([a, b]) => Math.abs(a - b) < 0.1 || (a < 0.5 && b < 0.5)), et + ': el acorde solo ensancha la pieza lo que le falta, igual que en la hoja (em de más: ' + ens.map(([a, b]) => a.toFixed(2) + '/' + b.toFixed(2)).join(', ') + ')')
    }
    // ── 6 · lo que NO hace: nada se envía ──
    ok((await ev('window.__posts')) === 0, et + ': poner acordes no envía nada al servidor (0 peticiones de guardado)')
    // ── 7 · sin tono ──
    await nuevaSesion(); await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)])); await aAcordes()
    await ev("(()=>{const s=document.querySelector('[role=region] select');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,'');s.dispatchEvent(new Event('change',{bubbles:true}))})()"); await sleep(300)
    ok(await ev("/Elige el tono/.test(document.body.textContent)"), et + ': sin tono el paso avisa que hay que elegirlo')
    await foto('06-sin-tono')
    // ── 8 · sin letra ──
    await nuevaSesion(); await abrirEditor(est('', null)); await aAcordes()
    ok(await ev("document.querySelectorAll('[data-at]').length===0"), et + ': sin letra no hay celdas')
    await foto('07-sin-letra')
    const errs = (c.consola || []).filter(x => /EXCEPCIÓN|\[error\]/.test(x) && !/Failed to load resource|favicon|status of 4|status of 5/.test(x)); ok(errs.length === 0, et + ': sin errores en la consola' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ').slice(0, 200) : ''))
  } finally { clearInterval(typeof vigilante === 'undefined' ? 0 : vigilante); await c.cerrar() }
}

;(async () => {
  for (const ancho of (process.env.ANCHOS ? process.env.ANCHOS.split(',').map(Number) : [1280, 1024, 820])) for (const tema of (process.env.TEMAS ? process.env.TEMAS.split(',') : ['light', 'dark'])) {
    const et = ancho + ' ' + tema
    for (let n = 0; n <= REINTENTOS; n++) {
      const [lo, lf] = [out.length, fallas]
      try { await intento(ancho, tema); break } catch (e) {
        if (n < REINTENTOS) { out.length = lo; fallas = lf }   // en el último intento se conservan las comprobaciones que sí se hicieron
        if (n < REINTENTOS) out.push('AVISO ' + et + ': se cortó en el paso «' + paso + '» (' + e.message + ') — intento ' + (n + 1) + ' de ' + (REINTENTOS + 1) + ', se repite')
        else ok(false, et + ': se cortó en el paso «' + paso + '» tras ' + (REINTENTOS + 1) + ' intentos — ' + e.message)
      }
    }
  }
  console.log(out.join('\n')); console.log('\n' + out.filter(x => x.startsWith('OK')).length + ' comprobaciones OK, ' + fallas + ' fallas, ' + out.filter(x => x.startsWith('AVISO')).length + ' avisos (reintentos)'); process.exit(fallas ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
