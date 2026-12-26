// «Pegar» en canción nueva y en «Agregar letra» (etapa 7B) en un navegador REAL (Chrome por CDP), a 390, 360 y 430 px, claro y oscuro. El servidor se simula en la página; letra INVENTADA (tests/portal/pegados); ninguna escritura real.
// Qué comprueba: el recuadro y sus avisos (vacío, solo menús, demasiado largo); texto simple y texto con HTML (que no se ejecuta); «¿Letra o acorde?»; lo de la web aparte; el tono sugerido; la misma revisión por partes, sin corchetes a la vista; cerrar a mitad y recuperar;
// UNA sola canción aunque se toque dos veces; no ofrece guardar un adjunto; en una publicada que ya tiene datos, se pregunta.
// Uso: construir.sh 3168  →  SOLO="390 light" BASE=http://127.0.0.1:3168 node tests/e2e-menus/pegar-cancion.js <carpeta-de-capturas>
const os = require('os'), path = require('path')
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/pegar-cancion'
fs.mkdirSync(OUT, { recursive: true })
const ESPERA_MAX = Number(process.env.ESPERA_MAX) || 15000, SONDEO = 100, REINTENTOS = 2
const SIN_ID = '55555555-5555-4555-8555-555555555555', BORRADOR_ID = '44444444-4444-4444-8444-444444444444'
const PARCHE = `(()=>{const f=window.fetch.bind(window);window.__escrituras=[];window.__posts=[];window.__subidas=[];
const j=(b,s)=>new Response(JSON.stringify(b),{status:s||200,headers:{'content-type':'application/json','Content-Range':'0-0/*'}});
const CARGA=id=>({tono:id==='${BORRADOR_ID}'?'D':'F',letra:'',origen:'ninguno',secciones:null,sinConvertir:0,huella:'a'.repeat(32),formatoAntiguo:false,guardadas:null,actual:{secciones:[],arreglo:[]}});
window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));if(u.includes('/storage/v1/')&&((o&&o.method)||'GET')!=='GET'){window.__subidas.push(u);return j({error:'x',message:'prueba'},400)}if(u.includes('/api/admin/canciones/datos')){window.__escrituras.push({m:'DATOS',b:JSON.parse(o.body)});return j({ok:true})}const m=((o&&o.method)||(i&&i.method)||'GET').toUpperCase();const url=new URL(u,location.href);
if(url.pathname.endsWith('/rest/v1/songs')&&m!=='GET'){let b=null;try{b=JSON.parse(o&&o.body||'null')}catch{}
 window.__escrituras.push({m,b,q:url.search});
 if(m==='POST')return j({created_at:'2026-11-10',...b},201);
 if(m==='PATCH'){const id=(url.searchParams.get('id')||'').replace('eq.','');return j({id,created_at:'2026-11-09',...b},200)}}
if(m!=='GET'&&m!=='HEAD'&&url.pathname.includes('/rest/v1/')&&!url.pathname.includes('/rpc/')){window.__escrituras.push({m,otra:url.pathname});return j([])}
if(url.pathname.startsWith('/api/admin/canciones/acordes')){if(m==='GET')return j({cancion:CARGA(url.searchParams.get('id')),hojaFicha:null});window.__posts.push(JSON.parse(o.body));return j({ok:true,huella:'b'.repeat(32)})}
const r=await f(i,o);
if(url.pathname.endsWith('/rest/v1/songs')&&m==='GET'&&(url.searchParams.get('select')||'')==='*'){const rows=await r.clone().json();if(Array.isArray(rows)){rows.push({id:'${SIN_ID}',nombre:'ZZ Publicada sin letra',artista:'Grupo Inventado',tono_original:'G',bpm:70,publicada:true,letra:null,created_at:'2026-11-08'});rows.push({id:'${BORRADOR_ID}',nombre:'ZZ Borrador de prueba',artista:'Grupo Inventado',tono_original:'D',bpm:70,publicada:false,letra:null,created_at:'2026-11-09'});return j(rows)}}
return r}})()`

const FMT = require('../portal/pegados/formatos.js'), CANCION = FMT.base()
const out = []; let fallas = 0, paso = ''
const ok = (c, m) => { out.push((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas++ }

async function intento(ancho, tema) {
  const et = `${ancho} ${tema}`
  paso = 'abrir el navegador'; const c = await lanzar(9640), { send, ev } = c
  const esperar = async (cond, nombre) => {
    paso = `esperar «${nombre}»`; const t0 = Date.now()
    for (;;) { let v = false; try { v = await ev(`!!(${cond})`) } catch (_) { /* cambiando */ } if (v) return; if (Date.now() - t0 > ESPERA_MAX) { let resto = ''; try { resto = String(await ev(`[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map(d=>d.getAttribute('aria-label')+':'+d.innerText.replace(/\\s+/g,' ').slice(0,80)).join(' | ')`)) } catch (_) { /* sin página */ } throw new Error(`«${nombre}» no apareció en ${ESPERA_MAX / 1000} s (diálogos: «${resto}»)`) } await sleep(SONDEO) }
  }
  const foto = async nombre => { paso = `captura «${nombre}»`; const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${OUT}/${nombre}__${ancho}__${tema}.png`, Buffer.from(s.data, 'base64')) }
  const tocar = async (nombre, buscar) => {
    paso = `tocar «${nombre}»`; let r = null
    for (let k = 0; k < 20 && !r; k++) { await esperar(buscar, nombre); r = JSON.parse(await ev(`(()=>{const e=${buscar};if(!e)return 'null';e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`)); if (!r) await sleep(100) }
    if (!r) throw new Error(`«${nombre}» desapareció al tocarlo`)
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await sleep(300)
  }
  const escribir = async (sel, texto) => { await ev(`(${sel}).focus()`); await send('Input.insertText', { text: texto }); await sleep(150) }
  const elegir = async (sel, valor) => { await ev(`(()=>{const s=${sel};const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,${JSON.stringify(valor)});s.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(120) }
  const V = `document.querySelector('[role=dialog][aria-label="Nueva canción"]')`, VD = `document.querySelector('[role=dialog][aria-label="Datos de la canción"]')`
  const ED = t => `document.querySelector('[role=dialog][aria-label=${JSON.stringify(t)}]')`
  const btn = (raiz, txt) => `[...${raiz}.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(txt)}))`
  const tipo = (raiz, nombre) => `[...${raiz}.querySelectorAll('button')].find(b=>b.lastElementChild&&b.lastElementChild.textContent.trim()===${JSON.stringify(nombre)})`
  const campo = (raiz, etq, tag = 'input') => `[...${raiz}.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith(${JSON.stringify(etq)}))?.querySelector('${tag}')`
  const escrituras = () => ev(`JSON.stringify(window.__escrituras)`).then(JSON.parse)
  const AREA = t => `${ED(t)}.querySelector('textarea')`, L = require(R + 'letra.js')
  try {
    paso = 'preparar el navegador'
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: PARCHE }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
    paso = 'abrir /portal/t65'; await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600)
    paso = 'abrir /admin?tab=canciones'; await ev(`localStorage.clear();sessionStorage.clear();localStorage.setItem('__rol','admin')`); await send('Page.navigate', { url: B + '/admin?tab=canciones' })
    await esperar(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='+ Agregar canción'||b.getAttribute('aria-label')==='Agregar canción')`, 'la lista de canciones'); await esperar(`document.fonts.status==='loaded'`, 'fuentes'); await sleep(300)

    const I = `document.querySelector('[data-importar]')`, enPaso = p => `document.querySelector('[data-importar=${p}]')`, txt = r => ev(`${r}.innerText.replace(/\\s+/g,' ')`)
    const agregar = async () => { await tocar('+ Agregar canción', `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='+ Agregar canción'||b.getAttribute('aria-label')==='Agregar canción')`); await esperar(enPaso('inicio'), 'el inicio'); await sleep(200) }
    const medidas = async (raiz, donde) => { const v = JSON.parse(await ev(`JSON.stringify({chicos:[...${raiz}.querySelectorAll('button,select,textarea,label:has(input[type=radio]),input:not([type=file]):not([type=radio])')].filter(e=>e.getClientRects().length&&!e.className.includes('subtitulo')&&!e.dataset.ac).map(e=>[e.textContent.trim().slice(0,20)||e.tagName,Math.round(e.getBoundingClientRect().height),Math.round(e.getBoundingClientRect().width)]).filter(x=>x[1]<44||x[2]<44),sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,sinNombre:[...${raiz}.querySelectorAll('button')].filter(b=>b.getClientRects().length&&!(b.getAttribute('aria-label')||b.textContent).trim()).length})`)); ok(!v.chicos.length, `${et}: ${donde}: todo lo que se toca mide 44 px o más${v.chicos.length ? ' — ' + JSON.stringify(v.chicos.slice(0, 4)) : ''}`); ok(v.sw <= v.cw && !v.sinNombre, `${et}: ${donde}: sin desplazamiento lateral y con nombre para el lector de pantalla`) }

    // Pega como lo hace el sistema: el aviso «paste» con el HTML del portapapeles, y el texto simple en el campo. (No usa el portapapeles real de la computadora.)
    const CAJA = `${I}.querySelector('textarea')`
    const pegar = async (texto, html = '') => { paso = 'pegar'; await ev(`(()=>{const a=${CAJA};a.focus();a.select();const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(texto)});if(${JSON.stringify(html)})d.setData('text/html',${JSON.stringify(html)});a.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()`); await send('Input.insertText', { text: texto }); await sleep(200) }
    const vaciar = async () => { await ev(`(()=>{const a=${CAJA};const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;set.call(a,'');a.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(120) }
    const abrirPegar = async () => { await tocar('Pegar', tipo2('Pegar')); await esperar(enPaso('pegar'), 'el recuadro'); await sleep(200) }, tipo2 = n => `[...${I}.querySelectorAll('button')].find(b=>b.querySelector('b')?.textContent===${JSON.stringify(n)})`
    const leerlo = () => tocar('Leer lo que pegué', btn(I, 'Leer lo que pegué'))

    // ═════ el recuadro y sus avisos ═════
    await agregar(); await abrirPegar(); ok(await ev(`document.activeElement===${CAJA}&&${CAJA}.labels[0].textContent.startsWith('La canción')&&!!document.getElementById(${CAJA}.getAttribute('aria-describedby'))`), `${et}: el cursor queda en el recuadro, con nombre y ayuda para el lector de pantalla`); await medidas(I, 'pegar'); await foto('1-pegar')
    const aviso = async m => { await leerlo(); await esperar(`document.querySelector('[data-fallo=${m}]')`, `el aviso «${m}»`); await sleep(120); ok(await ev(`document.activeElement===document.querySelector('[data-fallo]')`), `${et}: «${m}» lo explica y recibe el foco`) }
    await aviso('vacio'); await foto('2-vacio'); await pegar('Inicio | Letras | Acordes\nIniciar sesión\nPublicidad'); await aviso('sinLetra'); await vaciar(); await pegar('una línea de letra cualquiera\n'.repeat(900)); await aviso('largo'); ok(await ev(`${CAJA}.value.length>20000`), `${et}: tras el aviso, lo pegado sigue en el recuadro`)
    ok((await escrituras()).length === 0 && (await ev('window.__posts.length')) === 0 && await ev(`!Object.keys(localStorage).some(k=>k.includes('importar'))`), `${et}: con ninguno se creó nada`)

    // ═════ una página web con menús, un acorde dudoso y sin tono ═════
    await vaciar(); const web = 'Inicio | Letras | Acordes | Artistas\nMi Canción\n\n[Coro]\nSol      Re\ncanta mi voz al\nLa\ncasa del rey\nDo       Sol\nvoy a cantar hoy\nwww.ejemplo.com/otra\n\nFinal\nfinal de la espera\nMás canciones de Ana'
    await pegar(web, '<script>window.__malo=1</script><p>Inicio | Letras | Acordes | Artistas</p><img src=x onerror="window.__malo=1"><p>Mi Canción</p>'); ok(await ev(`!document.querySelector('[data-fallo]')&&document.activeElement===${CAJA}&&${CAJA}.getBoundingClientRect().height>=250`), `${et}: al pegar otra cosa el aviso se va; el recuadro es amplio`); await foto('3-pegado'); await leerlo(); await esperar(enPaso('datos'), 'lo que leímos'); await sleep(250); const t1 = await txt(I)
    ok(/2 partes · 4 líneas de letra · 5 acordes · 5 por revisar/.test(t1), `${et}: dice cuánto leyó`); ok(/no dice el tono\. Por los acordes parece [A-G]/.test(t1) && !/PDF/.test(t1), `${et}: sugiere un tono por confirmar y habla de lo pegado, no de un PDF`)
    ok(await ev(`!window.__malo&&!document.querySelector('[data-importar] img')`), `${et}: nada del HTML se ejecutó ni quedó en la página`); const sue = await txt(`document.querySelector('[data-caja=sueltas]')`); ok(/3 líneas que no parecen/.test(sue) && /Inicio \| Letras/.test(sue) && /www\.ejemplo/.test(sue) && /Más canciones de Ana/.test(sue), `${et}: los menús y enlaces se muestran aparte`)
    const DU = `document.querySelector('[data-caja=dudas]')`, marcado = () => ev(`${DU}.querySelector('[aria-pressed=true]').textContent`); ok(/¿Letra o acorde\?.*La/.test(await txt(DU)) && (await marcado()) === 'Es acorde', `${et}: «La» se pregunta`); await medidas(I, 'datos'); await ev(`${DU}.scrollIntoView({block:'center'})`); await sleep(150); await foto('4-letra-o-acorde')
    await ev(`${campo(I, 'Título')}.select()`); await send('Input.insertText', { text: 'ZZ Editada' }); await tocar('Es letra', btn(DU, 'Es letra')); ok((await marcado()) === 'Es letra' && /5 líneas de letra · 4 acordes/.test(await txt(I)) && (await ev(`${campo(I, 'Título')}.value`)) === 'ZZ Editada', `${et}: al decir «Es letra» se vuelve a leer y se respeta lo que ya cambié`); await tocar('Es acorde', btn(DU, 'Es acorde')); ok(/5 acordes/.test(await txt(I)), `${et}: y se puede cambiar de idea`)
    await ev(`document.querySelector('[data-caja=sueltas]').scrollIntoView({block:'center'})`); await sleep(150); await foto('5-aparte')
    await tocar('Volver', `${I}.querySelector('button[aria-label="Volver"]')`); await esperar(enPaso('inicio'), 'el inicio'); ok(await ev(`${tipo2('Pegar')}.disabled&&/ZZ Editada/.test(document.querySelector('[data-caja=pendiente]').textContent)`), `${et}: al volver no se pierde: se ofrece continuar`); await tocar('Descartar', btn(I, 'Descartar')); ok(!/PDF no se toca/.test(await txt(`document.querySelector('[data-caja=pendiente]')`)), `${et}: el aviso de descartar no habla de un PDF`); await tocar('Descartar de verdad', btn(I, 'Descartar'))

    // ═════ la canción entera entre corchetes: lugar exacto, nada por revisar ═════
    await abrirPegar(); await vaciar(); await pegar('Tono: E\n\n' + FMT.texto(CANCION, l => FMT.conCorchetes(l), n => `[${n}]`)); await leerlo(); await esperar(enPaso('datos'), 'lo que leímos'); await sleep(200); const cor0 = await txt(I); ok(/42 acordes/.test(cor0) && !/por revisar/.test(cor0) && !/[\[\]]/.test(cor0), `${et}: entre corchetes: 42 acordes y nada por revisar`)
    await tocar('Volver', `${I}.querySelector('button[aria-label="Volver"]')`); await esperar(enPaso('inicio'), 'el inicio'); await tocar('Descartar', btn(I, 'Descartar')); await tocar('Descartar de verdad', btn(I, 'Descartar'))
    // ═════ la misma, con los acordes encima ═════
    await abrirPegar(); await vaciar(); await pegar('Tono: E\n\n' + FMT.texto(CANCION, l => FMT.encima(l, FMT.mono, x => x) + '\n' + l.t, n => `[${n}]`)); await leerlo(); await esperar(enPaso('datos'), 'lo que leímos'); await sleep(200); await ev(`${campo(I, 'Título')}.focus()`); await send('Input.insertText', { text: 'ZZ Pegada' }); ok(/42 acordes · 15 por revisar/.test(await txt(I)) && (await ev(`${campo(I, 'Tono', 'select')}.value`)) === 'E', `${et}: 42 acordes, 15 por revisar; el tono es el que traía`); await foto('6-datos')
    await tocar('Revisar', btn(I, 'Revisar letra y acordes')); const E = ED('ZZ Pegada'), pild = `(+(([...${E}.querySelectorAll('button')].find(b=>/por revisar/.test(b.textContent))||{textContent:'0'}).textContent.match(/\\d+/)||[0])[0])`; await esperar(`${E}&&${E}.querySelector('[data-pdf]')`, 'la revisión'); await sleep(300)
    const rev = JSON.parse(await ev(`(()=>{const e=${E};return JSON.stringify({pdf:e.querySelectorAll('[data-pdf]').length,lineas:e.querySelectorAll('[data-linea]').length,punt:e.querySelectorAll('[data-ac][class*=acRev]').length,ac:e.querySelectorAll('[data-ac]').length,aprobar:e.querySelectorAll('[data-aprobar]').length,nombre:e.querySelector('[data-pdf] svg').getAttribute('aria-label'),cor:/[\\[\\]]/.test(e.innerText+[...e.querySelectorAll('svg')].map(s=>s.textContent+(s.getAttribute('aria-label')||'')).join(''))})})()`)), dudas = await ev(pild)
    ok(rev.pdf === rev.lineas && /^En lo que pegaste: /.test(rev.nombre), `${et}: cada línea (${rev.lineas}) lleva encima lo que se pegó`); ok(rev.ac === 42 && rev.punt === dudas && dudas === 15, `${et}: los 15 por revisar están marcados en su lugar`); ok(!rev.cor, `${et}: ningún corchete a la vista`); await medidas(E, 'revisión'); await foto('7-revision')
    await tocar('«Está bien» de la parte', `${E}.querySelector('[data-aprobar]')`); await sleep(250); const tras = await ev(pild); ok(tras < dudas && (await ev(`${E}.querySelectorAll('[data-aprobar]').length`)) === rev.aprobar - 1, `${et}: «Está bien» aprueba la parte (${dudas} → ${tras})`)
    await sleep(900); await send('Page.reload'); await sleep(700); await agregar(); await tocar('Continuar', btn(I, 'Continuar')); await esperar(`${E}&&${E}.querySelector('[data-pdf]')`, 'la revisión recuperada'); await sleep(300); ok((await ev(pild)) === tras, `${et}: tras cerrar la app, todo sigue igual`); ok((await escrituras()).length === 0, `${et}: hasta aquí, nada se escribió`)
    const dlg = `document.querySelector('[role=alertdialog]')`, guardar = e => tocar('Guardar', `[...${e}.querySelectorAll('button')].find(b=>b.textContent.trim()==='Guardar')`); await guardar(E); await esperar(dlg, 'cómo la guardas'); await ev(`(()=>{const b=[...${dlg}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Guardar borrador');b.click();b.click()})()`); await esperar(enPaso('lista'), 'guardada'); await sleep(300)
    const w = await escrituras(), ps = await ev('JSON.stringify(window.__posts)').then(JSON.parse), b = ps[0]; ok(w.filter(x => x.m === 'POST').length === 1 && ps.length === 1 && b.importar === true && b.tono === 'E', `${et}: dos toques seguidos: UNA canción y UN guardado`); ok(!/[\[\]<>]/.test(b.letra) && b.secciones.reduce((n, s) => n + s.lineas.reduce((m, l) => m + (l.segments || []).filter(x => x.acorde).length, 0), 0) === 42, `${et}: viajan los 42 acordes, sin corchetes ni HTML`)
    ok(!/PDF|adjunto/.test(await txt(I)) && await ev(`!Object.keys(localStorage).some(k=>k.includes('importar'))`), `${et}: no ofrece guardar un adjunto y ya no queda nada pendiente`); await foto('8-guardada'); await tocar('Listo', btn(I, 'Listo')); await esperar(`!${I}`, 'cerrado')

    // ═════ «Agregar letra» en una publicada; los espacios se perdieron ═════
    await tocar('la canción', `[...document.querySelectorAll('.anc-songRow')].find(r=>r.textContent.includes('ZZ Publicada sin letra'))`); await tocar('Agregar letra', `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Agregar letra'&&b.getClientRects().length)`); await esperar(enPaso('inicio'), 'el inicio'); await abrirPegar(); await vaciar(); await pegar('Tono: Re\nBPM: 80\n\nCORO\nG D Em C\nuna luz en la noche larga\nG D\nque nunca se apaga'); await leerlo(); await esperar(enPaso('datos'), 'los datos')
    const cmp = await txt(`document.querySelector('[data-caja=distinto]')`); ok(/Lo que pegaste dice otra cosa/.test(cmp) && /Dejar G/.test(cmp) && /Usar D/.test(cmp) && /Dejar 70/.test(cmp) && !/PDF/.test(cmp), `${et}: en una que ya existe, lo distinto se pregunta`); await foto('9-distinto'); await tocar('Revisar', btn(I, 'Revisar letra y acordes')); const E2 = ED('ZZ Publicada sin letra'); await esperar(`${E2}&&${E2}.querySelector('[data-ac]')`, 'la revisión'); await sleep(250)
    ok(await ev(`(()=>{const e=${E2},a=[...e.querySelectorAll('[data-ac]')];return a.map(x=>x.textContent).join(' ')==='G D Em C G D'&&a.every(x=>/acRev/.test(x.className))})()`), `${et}: sin espacios, los acordes quedan en su línea y todos por revisar`); await foto('10-sin-espacios'); await guardar(E2); await esperar(dlg, 'el aviso'); await tocar('Guardar así', btn(dlg, 'Guardar así')); await esperar(enPaso('lista'), 'guardada'); await sleep(250)
    const da = (await escrituras()).find(x => x.m === 'DATOS'); ok(!da || (!('tono_original' in da.b.cambios) && !('bpm' in da.b.cambios)), `${et}: no pisa el tono ni el BPM que ya tenía`)
    const errs = c.consola.filter(x => /EXCEPCIÓN|\[error\]/.test(x) && !/Failed to load resource|favicon/.test(x)); ok(errs.length === 0, `${et}: sin errores en la consola${errs.length ? ' — ' + errs[0].slice(0, 160) : ''}`)
  } catch (e) { if (process.env.DEPURAR) { console.log(out.join('\n')); console.log('DEPURAR', paso, await ev('document.body.innerText.slice(0,600)').catch(() => ''), c.consola.slice(-6).join('\n').slice(0, 1200)); await foto('error').catch(() => {}) } throw e } finally { await c.cerrar() }
}

;(async () => {
  const SOLO = process.env.SOLO || ''
  for (const [ancho, tema] of [[390, 'light'], [390, 'dark'], [360, 'light'], [360, 'dark'], [430, 'light'], [430, 'dark']].filter(([a, t]) => !SOLO || SOLO === `${a} ${t}`)) {
    const et = `${ancho} ${tema}`
    for (let n = 0; n <= REINTENTOS; n++) {
      const [lo, lf] = [out.length, fallas]
      try { await intento(ancho, tema); break }
      catch (e) {
        out.length = lo; fallas = lf
        if (n < REINTENTOS) { out.push(`AVISO ${et}: se cortó en el paso «${paso}» (${e.message}) — intento ${n + 1} de ${REINTENTOS + 1}, se repite`); if (SOLO) console.log(out[out.length - 1]) }
        else ok(false, `${et}: se cortó en el paso «${paso}» tras ${REINTENTOS + 1} intentos — ${e.message}`)
      }
    }
  }
  const avisos = out.filter(x => x.startsWith('AVISO')).length
  console.log(out.join('\n')); console.log(`\n${out.filter(x => x.startsWith('OK')).length} comprobaciones OK, ${fallas} fallas, ${avisos} avisos (reintentos)`); process.exit(fallas ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
