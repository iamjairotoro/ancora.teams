// Editor de canciones de ESCRITORIO (paso 3, ver como músico y publicar) en un navegador REAL (Chrome por CDP): estados y comportamiento a 1280 y 1024 px, claro y oscuro. El servidor se SIMULA en el navegador: ninguna petición llega a la base (cero escrituras reales).
// Uso: construir.sh 3168  →  BASE=http://127.0.0.1:3168 node tests/e2e-menus/editor-publicar-escritorio.js <carpeta-de-capturas>   (CONTRASTE=1 guarda también las mediciones de contraste de cada estado)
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
  'window.__rest=[];window.__prefs=0;window.__PUB=false;window.fetch=async(i,o)=>{const u=typeof i===\'string\'?i:(i.url||String(i));const mt=((o&&o.method)||(i&&i.method)||\'GET\').toUpperCase();if(u.includes(\'/rest/v1/\')&&!u.includes(\'/rest/v1/rpc/\')&&/^(POST|PATCH|PUT|DELETE)$/.test(mt)){window.__rest.push({u:u.split(\'/rest/v1/\')[1],mt,b:(o&&o.body)||null});if(u.includes(\'/rest/v1/songs\')&&mt===\'PATCH\'){window.__PUB=true}return new Response(null,{status:204})}if(u.startsWith(\'/api/portal/preferencias\')&&mt!==\'GET\')window.__prefs++;if(u.includes(\'/rest/v1/songs\')&&mt===\'GET\'){const r=await f(i,o);try{const rows=await r.clone().json();if(Array.isArray(rows))return new Response(JSON.stringify(rows.map(x=>x&&x.nombre===\'Cuán grande es Él\'?{...x,publicada:window.__PUB}:x)),{status:r.status,statusText:r.statusText,headers:(()=>{const h=new Headers(r.headers);h.delete(\'content-length\');h.delete(\'content-encoding\');return h})()})}catch(_){}return r}const esAc=u.startsWith(\'/api/admin/canciones/acordes\');const post=esAc&&((o&&o.method)||\'GET\').toUpperCase()===\'POST\';const j=(d,s)=>new Response(JSON.stringify(d),{status:s||200,headers:{\'content-type\':\'application/json\'}});' +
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
  paso = 'abrir el navegador'; const c = await lanzar(9595), { send, ev } = c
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
      const hoja = "[...document.querySelectorAll('*')].filter(e=>e.childElementCount<=1&&/^Cuán grande es Él(Borrador)?$/.test(e.textContent.trim())).pop()"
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
    const aPaso = async txt => { await clic(txt, "[...document.querySelectorAll('button,[role=tab],[role=radio]')].find(b=>b.textContent.trim()==='" + txt + "')"); await sleep(400) }
    const PANEL = "document.querySelector('[role=region][aria-label=\"Revisión antes de publicar\"], aside[aria-label=\"Revisión antes de publicar\"]')"
    const estados = "JSON.parse(JSON.stringify([...document.querySelectorAll('aside[aria-label=\"Revisión antes de publicar\"] li')].map(l=>l.dataset.estado)))"
    const botonPub = "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Publicar canción')"
    const escrituras = "JSON.stringify(window.__rest)"

    // ── 1 · la canción es un borrador, está guardada y completa: se ve como el músico y se puede publicar ──
    await abrirEditor(est(LETRA3, CON))
    ok(await ev("!![...document.querySelectorAll('span')].find(s=>s.textContent.trim()==='Borrador')"), et + ': la canción de la prueba es un borrador')
    await aPaso('3 · Revisar y publicar'); await esperar("document.querySelectorAll('[data-a]').length>0&&[...document.querySelectorAll('[data-a]')].some(e=>e.textContent.trim())", 'la hoja del músico en la vista previa')
    ok(await ev("!![...document.querySelectorAll('h1')].find(h=>/CUÁN GRANDE ES ÉL/i.test(h.textContent))"), et + ': la vista previa es la hoja real del músico (con su título)')
    ok(JSON.stringify(await ev(estados)) === JSON.stringify(['ok', 'ok', 'ok', 'ok', 'ok']), et + ': todo el checklist en orden: ' + JSON.stringify(await ev(estados)))
    ok(await ev('(()=>{const b=' + botonPub + ';return !!b&&!b.disabled})()'), et + ': «Publicar canción» está disponible')
    await foto('12-revisar-listo')
    // ── 2 · un cambio sin guardar: se ve en la vista previa, pero no se puede publicar ──
    await aPaso('2 · Acordes'); await ev("[...document.querySelectorAll('[data-at]')].find(x=>/«rodea»/.test(x.getAttribute('aria-label')||'')).click()"); await esperar("document.querySelector('[role=dialog] input')", 'la caja'); await send('Input.insertText', { text: 'Am' }); await tecla('Enter', 0, 'Enter'); await sleep(250)
    await aPaso('3 · Revisar y publicar'); await sleep(300)
    ok(await ev("/Esta vista usa lo que tienes en pantalla/.test(document.body.textContent)"), et + ': con cambios sin guardar la vista previa avisa que usa lo que hay en pantalla')
    ok(await ev("[...document.querySelectorAll('[data-a]')].filter(e=>e.textContent.trim()).length")===6, et + ': y ya muestra el acorde nuevo (6 acordes)')
    ok((await ev(estados)).includes('falta') && await ev('(()=>{const b=' + botonPub + ';return !!b&&b.disabled})()'), et + ': «guardado» queda en «falta» y «Publicar canción» se apaga: ' + JSON.stringify(await ev(estados)))
    await foto('13-revisar-sin-guardar')
    ok(await ev('(()=>{const b=[...document.querySelectorAll(\'aside[aria-label="Revisión antes de publicar"] button\')].find(b=>b.textContent.trim()===\'Guardar\');return !!b})()'), et + ': y ofrece «Guardar» para arreglarlo')
    await tecla('z', CTRL); await sleep(300); ok(JSON.stringify(await ev(estados)) === JSON.stringify(['ok', 'ok', 'ok', 'ok', 'ok']), et + ': al deshacer vuelve a estar todo en orden')
    // ── 3 · publicar: botón → confirmación → Publicar ──
    ok((await ev(escrituras)) === '[]', et + ': hasta aquí no se escribió NADA (ni en songs ni en otra tabla)')
    await clic('Publicar canción', botonPub); await esperar("document.querySelector('[role=alertdialog]')", 'la confirmación'); await sleep(250)
    ok((await ev(escrituras)) === '[]', et + ': el botón solo abre la confirmación: todavía no se escribió nada'); await foto('14-confirmar-publicar')
    await clic('Cancelar', "[...document.querySelectorAll('[role=alertdialog] button')].find(b=>b.textContent.trim()==='Cancelar')"); await sleep(250)
    ok((await ev(escrituras)) === '[]' && !(await ev("!!document.querySelector('[role=alertdialog]')")), et + ': Cancelar no publica nada')
    await clic('Publicar canción', botonPub); await esperar("document.querySelector('[role=alertdialog]')", 'la confirmación'); await clic('Publicar (confirmar)', "[...document.querySelectorAll('[role=alertdialog] button')].find(b=>b.textContent.trim()==='Publicar')")
    await esperar("/Canción publicada/.test(document.body.textContent)", 'el aviso de publicada'); await sleep(400)
    const w = JSON.parse(await ev(escrituras)); ok(w.length === 1 && w[0].mt === 'PATCH' && /^songs\?/.test(w[0].u) && JSON.stringify(JSON.parse(w[0].b)) === '{"publicada":true}', et + ': lo único escrito fue UN cambio en songs con {"publicada":true} (' + JSON.stringify(w.map(x => [x.mt, x.u.split('?')[0], x.b])) + ')')
    ok((await ev('window.__posts')) === 0 && (await ev('window.__prefs')) === 0, et + ': no se guardó la letra ni los acordes (0 guardados) ni se tocó el perfil (ABC/123 de la vista previa es local)')
    ok(await ev("!![...document.querySelectorAll('span')].find(s=>s.textContent.trim()==='Publicada')") && !(await ev('!!' + botonPub)), et + ': el rótulo pasa a «Publicada» y el botón desaparece')
    await foto('15-publicada')
    // ── 4 · la vista previa también deja cambiar ABC/123 sin guardar nada ──
    await ev("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='123').click()"); await sleep(300)
    ok((await ev('window.__prefs')) === 0 && (await ev(escrituras)) === JSON.stringify(w), et + ': cambiar a 123 en la vista previa no escribe en ninguna parte')
    // ── 5 · sin tono, o sin letra: no se puede publicar y dice qué falta ──
    await nuevaSesion(); await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)]))
    await ev("(()=>{const s=document.querySelector('[role=region] select');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,'');s.dispatchEvent(new Event('change',{bubbles:true}))})()"); await sleep(300)
    await aPaso('3 · Revisar y publicar')
    ok(await ev('/Falta elegir el tono/.test(document.body.textContent)') && await ev('(()=>{const b=' + botonPub + ';return !!b&&b.disabled})()') && await ev("/aún no hay nada que mostrar|Aún no hay nada que mostrar/.test(document.body.textContent)"), et + ': sin tono: dice «Falta elegir el tono», no hay vista previa y no se puede publicar')
    await foto('16-sin-tono')
    await nuevaSesion(); await abrirEditor(est('', null)); await aPaso('3 · Revisar y publicar')
    ok(await ev('/Falta la letra/.test(document.body.textContent)') && await ev('(()=>{const b=' + botonPub + ';return !!b&&b.disabled})()'), et + ': sin letra: dice «Falta la letra» y no se puede publicar'); await foto('17-sin-letra')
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
