// Editor de canciones de ESCRITORIO (paso 1) en un navegador REAL (Chrome por CDP): estados y comportamiento a 1280 y 1024 px, claro y oscuro. El servidor se SIMULA en el navegador: ninguna petición llega a la base (cero escrituras reales).
// Uso: construir.sh 3168  →  BASE=http://127.0.0.1:3168 node tests/e2e-menus/editor-escritorio.js <carpeta-de-capturas>   (CONTRASTE=1 guarda también las mediciones de contraste de cada estado)
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js'), MEDIR = require(R + 'contraste-medir.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/editor-escritorio'
fs.mkdirSync(OUT, { recursive: true })
const ESPERA_MAX = 15000, SONDEO = 100, REINTENTOS = 2
const L1 = ['El esplendor de un rey', 'vestido en majestad', 'la luz lo rodea'], L2 = ['Cuán grande es Él', 'cuán grande es Él', 'cantará mi corazón'], L3 = ['Tú eres digno', 'de toda alabanza']
const LETRA3 = 'VERSO 1:\n' + L1.join('\n') + '\n\nCORO:\n' + L2.join('\n') + '\n\nPUENTE:\n' + L3.join('\n')
const LETRA_LARGA = Array.from({ length: 9 }, (_, i) => 'VERSO ' + (i + 1) + ':\n' + L1.map(l => l + ' ' + (i + 1)).join('\n')).join('\n\n')
const SEC = ls => ls.map(t => ({ kind: 'lyric', segments: [{ text: t }] }))
// El «servidor»: GET devuelve window.__EST; POST lo actualiza (como haría el guardado) salvo que __post409 esté puesto. Nada sale del navegador.
const PARCHE = '(()=>{const f=window.fetch.bind(window);window.__posts=0;window.__bodies=[];window.__EST=window.__EST||null;window.__post409=false;' +
  'window.fetch=async(i,o)=>{const u=typeof i===\'string\'?i:(i.url||String(i));const esAc=u.startsWith(\'/api/admin/canciones/acordes\');const post=esAc&&((o&&o.method)||\'GET\').toUpperCase()===\'POST\';const j=(d,s)=>new Response(JSON.stringify(d),{status:s||200,headers:{\'content-type\':\'application/json\'}});' +
  'if(post){window.__posts++;const b=JSON.parse(o.body);window.__bodies.push(b);if(window.__post409)return j({error:\'Alguien más guardó esta canción\',campo:\'base\'},409);const e=window.__EST;e.letra=b.letra;e.tono=b.tono;e.secciones=b.secciones.map(s=>s.lineas);e.origen=\'formato2\';e.actual={secciones:b.secciones.map((s,k)=>({id:\'x\'+k,codigo:s.codigo,nombre:s.nombre})),arreglo:[]};e.huella=String(Date.now()).padStart(32,\'f\');return j({ok:true,huella:e.huella})}' +
  'if(esAc){const e=window.__EST;if(!e)return j({error:\'sin estado\'},500);return j({cancion:e})}' +
  'return f(i,o)}})()'
const out = []; let fallas = 0, paso = ''
const ok = (c, m) => { out.push((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas++ }
const NOMBRES = ['VERSO 1', 'CORO', 'PUENTE'], CODIGOS = ['V1', 'C', 'P']
const est = (letra, secs, extra = {}) => ({ tono: letra ? 'G' : '', letra, origen: secs ? 'formato2' : 'ninguno', secciones: secs, sinConvertir: 0, huella: 'a'.repeat(32), guardadas: null, formatoAntiguo: false, arregloPropio: false, estructuraGuardada: null,
  actual: { secciones: (secs || []).map((_, k) => ({ id: 'x' + k, codigo: CODIGOS[k] || 'S' + k, nombre: NOMBRES[k] || 'S' + k })), arreglo: [] }, ...extra })

async function intento(ancho, tema) {
  const et = ancho + ' ' + tema, ALTO = ancho >= 1280 ? 860 : 768
  paso = 'abrir el navegador'; const c = await lanzar(9591), { send, ev } = c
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

    // ── 1 · canción nueva: letra vacía ──
    await abrirEditor(est('', null))
    ok(await ev('!!' + AREA + ' && ' + AREA + ".value===''"), et + ': el editor abre con la letra vacía')
    ok(await ev('(()=>{const b=' + boton('Guardar') + ';return !!b&&b.disabled})()'), et + ': Guardar está apagado mientras no hay cambios')
    await foto('01-letra-vacia')

    // ── 2 · escribir con secciones ──
    await escribir(LETRA3)
    ok((await ev(AREA + '.value')) === LETRA3, et + ': lo escrito queda exacto en el cuadro')
    await esperar(secciones(3), 'las 3 secciones detectadas')
    ok(await ev('/Cambios sin guardar/.test(' + TXT + ')'), et + ': el estado dice «Cambios sin guardar»')
    ok(JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('" + RG + " input[aria-label^=\"Nombre de la sección\"]')].map(i=>i.value))")).join('|') === 'VERSO 1|CORO|PUENTE', et + ': la lista de la derecha muestra VERSO 1, CORO y PUENTE')
    await foto('02-letra-con-secciones')
    // pegar: el pegado se limpia (sin NBSP, espacios de ancho cero ni tabuladores)
    await ev("(()=>{const a=" + AREA + ";a.focus();a.setSelectionRange(a.value.length,a.value.length);const dt=new DataTransfer();dt.setData('text/plain','\\n\\nTAG:\\nfin\\u00a0de\\u200bla\\tcanción');a.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))})()"); await sleep(200)
    const v = await ev(AREA + '.value'); ok(/TAG:\nfin ?dela? +canción$/.test(v) && !/[ ​\t]/.test(v), et + ': al pegar se quitan NBSP, espacios de ancho cero y tabuladores (' + JSON.stringify(v.slice(-26)) + ')')
    // deshacer / rehacer con el teclado
    const antes = await ev(AREA + '.value'); await ev(AREA + '.focus()'); await tecla('z', CTRL); const trasZ = await ev(AREA + '.value')
    ok(trasZ !== antes && antes.startsWith(trasZ.slice(0, 20)), et + ': Ctrl+Z deshace el último cambio')
    await tecla('z', CTRL | SHIFT); ok((await ev(AREA + '.value')) === antes, et + ': Ctrl+Mayús+Z lo rehace')

    // ── 3 · guardar con Ctrl+S: una sola petición con la letra exacta ──
    const exacta = await ev(AREA + '.value'); await tecla('s', CTRL); await esperar('window.__posts>=1', 'la petición de guardado'); await sleep(300)
    ok((await ev('window.__posts')) === 1, et + ': Ctrl+S manda UNA sola petición')
    const cuerpo = JSON.parse(await ev('JSON.stringify(window.__bodies[0])')); ok(cuerpo.letra === exacta && cuerpo.secciones.length >= 3 && cuerpo.tono === 'G', et + ': el cuerpo lleva la letra exacta (' + cuerpo.secciones.length + ' secciones, tono ' + (cuerpo.tono || '—') + ')')
    await esperar('/Guardado/.test(' + TXT + ')', 'el estado «Guardado»'); await foto('03-guardado')

    // ── 4 · letra larga ──
    await nuevaSesion(); await abrirEditor(est(LETRA_LARGA, null)); await esperar(secciones(9), '9 secciones'); await foto('04-letra-larga')
    const g = JSON.parse(await ev('JSON.stringify({sx:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})'))
    ok(g.sx <= g.cw + 1, et + ': sin desplazamiento horizontal (contenido ' + g.sx + ' px en ' + g.cw + ' px)')

    // ── 5 · errores de código y de nombre ──
    const cod = n => "document.querySelector('" + RG + ' input[aria-label="Código de la sección ' + n + "\"]')", nom = n => "document.querySelector('" + RG + ' input[aria-label="Nombre de la sección ' + n + "\"]')"
    const editarCampo = async (buscar, valor) => { await ev('(()=>{const e=' + buscar + ';e.focus();e.select()})()'); await send('Input.insertText', { text: valor }); await tecla('Enter', 0, 'Enter'); await sleep(200) }
    await editarCampo(cod(1), 'mal!'); ok(await ev('/Solo letras, números/.test(' + TXT + ')'), et + ': un código con símbolos muestra su error')
    await editarCampo(cod(1), 'ZZ'); await editarCampo(cod(2), 'ZZ'); ok(await ev('/Otra sección ya usa ese código/.test(' + TXT + ')'), et + ': un código repetido muestra su error')
    await editarCampo(nom(3), 'Verso 2'); ok(await ev('/Otra sección ya se llama así/.test(' + TXT + ')'), et + ': un nombre repetido muestra su error')
    await foto('05-errores-seccion')

    // ── 6 · salir con cambios ──
    await nuevaSesion(); await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)])); await escribir('\n\nFINAL:\nAmén')
    await clic('Volver', porEtiqueta('Volver a la lista de canciones')); await esperar("document.querySelector('[role=alertdialog]')", 'el aviso de salir'); await sleep(200)
    ok(await ev("/¿Salir sin guardar\\?/.test(document.querySelector('[role=alertdialog]').textContent)"), et + ': salir con cambios pregunta «¿Salir sin guardar?»')
    ok(await ev("document.querySelector('[role=alertdialog]').contains(document.activeElement)"), et + ': el foco entra al aviso')
    await foto('06-salir-sin-guardar')
    await tecla('Escape', 0, 'Escape'); await sleep(250); ok(await ev("!document.querySelector('[role=alertdialog]')"), et + ': Esc cierra el aviso'); const vE = await ev(AREA + '.value'); ok(vE.endsWith('Amén'), et + ': y la letra sigue ahí (' + JSON.stringify(vE.slice(-30)) + ')')

    // ── 7 · conflicto (409): el texto no se pierde ──
    await ev('window.__post409=true'); await clic('Guardar', boton('Guardar')); await clic('confirmar el resumen', "[...document.querySelectorAll('[role=alertdialog] button')].pop()"); await esperar('/Alguien más cambió/.test(' + TXT + ')', 'el aviso de conflicto'); await sleep(350)
    const vv = await ev(AREA + '.value'); ok(vv.endsWith('FINAL:\nAmén'), et + ': con el 409 la letra del usuario sigue en pantalla, intacta (' + JSON.stringify(vv.slice(-30)) + ')')
    ok(await ev('!!' + boton('Copiar mi letra') + ' && !!' + boton('Usar la versión guardada') + ' && !!' + boton('Guardar mi versión encima')), et + ': el aviso ofrece copiar, usar la guardada o guardar la propia')
    await foto('07-conflicto-409')
    await clic('Copiar mi letra', boton('Copiar mi letra')); await sleep(300); ok(await ev('/copiada|No se pudo copiar/.test(' + TXT + ')'), et + ': «Copiar mi letra» responde (copia, o deja el texto para copiarlo a mano)')
    await clic('Usar la versión guardada', boton('Usar la versión guardada')); await sleep(350); ok(!(await ev(AREA + '.value')).endsWith('Amén'), et + ': «Usar la versión guardada» carga lo guardado')
    await ev(AREA + '.focus()'); await tecla('z', CTRL); ok((await ev(AREA + '.value')).endsWith('FINAL:\nAmén'), et + ': Deshacer devuelve el texto del usuario')
    await ev('window.__post409=false')

    // ── 8 · resumen antes de guardar (cambia contenido existente) ──
    await nuevaSesion()
    await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)], { actual: { secciones: [{ id: 'a', codigo: 'V1', nombre: 'VERSO 1' }, { id: 'b', codigo: 'C', nombre: 'CORO' }, { id: 'c', codigo: 'P', nombre: 'PUENTE' }], arreglo: ['a', 'b', 'c'] } }))
    await ev("(()=>{const a=" + AREA + ";a.focus();const i=a.value.indexOf('PUENTE:');a.setSelectionRange(i,a.value.length)})()"); await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Delete', code: 'Delete' }); await sleep(250)
    await clic('Guardar', boton('Guardar')); await esperar("document.querySelector('[role=alertdialog]')", 'el resumen'); await sleep(250)
    ok((await ev('window.__posts')) === 0, et + ': el resumen sale ANTES de enviar nada')
    await foto('08-resumen-antes-de-guardar')
    await tecla('Escape', 0, 'Escape'); await sleep(250)

    // ── 9 · datos de la canción y accesibilidad ──
    await nuevaSesion(); await abrirEditor(est(LETRA3, [SEC(L1), SEC(L2), SEC(L3)])); await clic('Más datos', "[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Más datos'))"); await sleep(300)
    ok(await ev("!!document.querySelector('" + RG + " select')&&document.querySelectorAll('" + RG + " input').length>=6"), et + ': los datos (título, artista, tono, BPM, compás) están en la cabecera')
    await foto('09-mas-datos')
    const sinNombre = await ev("[...document.querySelectorAll('" + RG + " button, " + RG + " input, " + RG + " select, " + RG + " textarea')].filter(e=>!(e.getAttribute('aria-label')||(e.labels&&e.labels.length)||e.textContent.trim()||e.title)).length"); ok(sinNombre === 0, et + ': todos los controles tienen nombre accesible (' + sinNombre + ' sin nombre)')
    const errs = (c.consola || []).filter(x => /EXCEPCIÓN|\[error\]/.test(x) && !/Failed to load resource|favicon|status of 4|status of 5/.test(x)); ok(errs.length === 0, et + ': sin errores en la consola' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ').slice(0, 200) : ''))
    ok(avisosCierre >= 1, et + ': con cambios sin guardar, cerrar o recargar la pestaña pide confirmación al navegador (' + avisosCierre + ' aviso/s)')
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
