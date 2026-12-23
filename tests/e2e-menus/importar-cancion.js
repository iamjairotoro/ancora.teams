// Canción nueva y «Agregar letra» desde un PDF (etapa 7A) en un navegador REAL (Chrome por CDP), a 390, 360 y 430 px, claro y oscuro. El servidor se simula en la página; PDF con letra INVENTADA (tests/portal/pdf-inventados); ninguna escritura real.
// Qué comprueba: el inicio («Elegir PDF» y «Escribir», nada más); el lector no se descarga hasta elegir; cada PDF que no sirve explica por qué y no crea nada; lo leído y sus datos; la línea del PDF junto al resultado; «Está bien» aprueba la parte (y se deshace);
// cerrar a mitad y recuperar; «Publicar» / «Guardar borrador» con el aviso de lo que falta; UNA sola canción aunque se toque dos veces; el PDF no se sube solo; en una que ya existe, lo distinto se pregunta, el tono propio se respeta y los acordes suenan como en el PDF.
// Uso: construir.sh 3168  →  SOLO="390 light" BASE=http://127.0.0.1:3168 node tests/e2e-menus/importar-cancion.js <carpeta-de-capturas>
const os = require('os'), path = require('path')
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), fs = require('fs'), M = require(R + 'inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = process.argv[2] || '/tmp/importar-cancion'
fs.mkdirSync(OUT, { recursive: true })
const PDFS = path.join(__dirname, '../portal/pdf-inventados'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ancora-pdf-')), { PDF_CLAVE, PDF_PAGINAS } = require(R + 'pdf-malos.js')
{ const p = n => path.join(TMP, n), bueno = fs.readFileSync(path.join(PDFS, 'tipo1.pdf')); fs.writeFileSync(p('nopdf.txt'), 'hola'); fs.writeFileSync(p('danado.pdf'), bueno.subarray(0, 3000)); fs.writeFileSync(p('clave.pdf'), PDF_CLAVE()); fs.copyFileSync(path.join(PDFS, 'escaneado.pdf'), p('escaneado.pdf')); fs.writeFileSync(p('paginas.pdf'), PDF_PAGINAS(11)); fs.writeFileSync(p('grande.pdf'), Buffer.concat([bueno, Buffer.alloc(10 * 1024 * 1024)])) }
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }))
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
    const subir = async f => { paso = `elegir ${path.basename(f)}`; const { root } = await send('DOM.getDocument', {}); const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-importar] input[type=file]' }); await send('DOM.setFileInputFiles', { nodeId, files: [f] }) }
    const agregar = async () => { await tocar('+ Agregar canción', `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='+ Agregar canción'||b.getAttribute('aria-label')==='Agregar canción')`); await esperar(enPaso('inicio'), 'el inicio'); await sleep(200) }
    const medidas = async (raiz, donde) => { const v = JSON.parse(await ev(`JSON.stringify({chicos:[...${raiz}.querySelectorAll('button,select,label:has(input[type=radio]),input:not([type=file]):not([type=radio])')].filter(e=>e.getClientRects().length&&!e.className.includes('subtitulo')&&!e.dataset.ac).map(e=>[e.textContent.trim().slice(0,20)||e.tagName,Math.round(e.getBoundingClientRect().height),Math.round(e.getBoundingClientRect().width)]).filter(x=>x[1]<44||x[2]<44),sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,sinNombre:[...${raiz}.querySelectorAll('button')].filter(b=>b.getClientRects().length&&!(b.getAttribute('aria-label')||b.textContent).trim()).length})`)); ok(!v.chicos.length, `${et}: ${donde}: todo lo que se toca mide 44 px o más${v.chicos.length ? ' — ' + JSON.stringify(v.chicos.slice(0, 4)) : ''}`); ok(v.sw <= v.cw && !v.sinNombre, `${et}: ${donde}: sin desplazamiento lateral y con nombre para el lector de pantalla`) }

    // ═════ el inicio ═════
    await agregar(); ok(JSON.stringify(await ev(`[...${I}.querySelectorAll('button b')].map(b=>b.textContent)`).then(x => x)) === JSON.stringify(['Elegir PDF', 'Escribir']), `${et}: el inicio ofrece «Elegir PDF» y «Escribir», y nada más`)
    ok(!/Pegar/.test(await txt(I)), `${et}: no hay «Pegar»`); ok(await ev(`!performance.getEntriesByType('resource').some(r=>/pdf\\.worker/.test(r.name))`), `${et}: el lector no se descarga antes de elegir un PDF`); await medidas(I, 'inicio'); await foto('1-inicio')
    // ═════ los que no sirven ═════
    for (const [f, motivo] of [['nopdf.txt', 'noPdf'], ['danado.pdf', 'danado'], ['clave.pdf', 'clave'], ['escaneado.pdf', 'escaneado'], ['paginas.pdf', 'paginas'], ['grande.pdf', 'grande']]) {
      await subir(path.join(TMP, f)); await esperar(`document.querySelector('[data-fallo=${motivo}]')`, `el aviso «${motivo}»`); ok(await ev(`document.activeElement===document.querySelector('[data-fallo]')&&document.querySelector('[data-fallo]').innerText.includes('No se creó nada')`), `${et}: ${f}: aviso claro, con el foco, y dice que no se creó nada`); if (motivo === 'escaneado') await foto('2-escaneado')
    }
    ok((await escrituras()).length === 0 && (await ev('window.__posts.length')) === 0 && (await ev('window.__subidas.length')) === 0, `${et}: con ninguno se escribió ni se subió nada`)

    // ═════ un PDF con acordes ═════
    await subir(path.join(PDFS, 'tipo1.pdf')); await esperar(enPaso('datos'), 'lo que leímos'); await sleep(250)
    ok(/9 partes · 20 líneas de letra · 53 acordes · \d+ por revisar/.test(await txt(I)), `${et}: dice cuánto leyó`); ok(await ev(`${campo(I, 'Título')}.value==='La semilla del jardín'&&${campo(I, 'Tono', 'select')}.value==='E'&&${campo(I, 'BPM')}.value==='74'&&${campo(I, 'Compás', 'select')}.value==='4/4'`), `${et}: título, tono, BPM y compás ya puestos, para confirmar`)
    ok(/CORO, lugar 5/.test(await txt(I)), `${et}: la parte que solo trae el título se propone como «Repetir aquí»`); await medidas(I, 'datos'); await foto('3-datos'); await ev(`document.querySelector('[data-caja=repetir]').scrollIntoView({block:'center'})`); await sleep(150); await foto('4-repetir')
    await ev(`${campo(I, 'Título')}.select()`); await send('Input.insertText', { text: 'ZZ Importada' }); await tocar('Revisar', btn(I, 'Revisar letra y acordes'))
    const E = ED('ZZ Importada'), pild = `(+(([...${E}.querySelectorAll('button')].find(b=>/por revisar/.test(b.textContent))||{textContent:'0'}).textContent.match(/\\d+/)||[0])[0])`
    await esperar(`${E}&&${E}.querySelector('[data-pdf]')`, 'la revisión'); await sleep(300)
    const rev = JSON.parse(await ev(`(()=>{const e=${E};return JSON.stringify({pdf:e.querySelectorAll('[data-pdf]').length,lineas:e.querySelectorAll('[data-linea]').length,acordes:e.querySelectorAll('[data-ac]').length,punt:e.querySelectorAll('[data-ac][class*=acRev]').length,aprobar:e.querySelectorAll('[data-aprobar]').length,circulos:e.querySelectorAll('[aria-label*="lugar"]').length,nota:e.innerText.includes('(Mantener hasta el coro)'),tono:!!e.querySelector('select'),nombre:e.querySelector('[data-pdf] svg').getAttribute('aria-label')})})()`)), dudas = await ev(pild)
    ok(rev.pdf === rev.lineas && /^En el PDF: E .*A\. Baja/.test(rev.nombre), `${et}: cada línea (${rev.lineas}) lleva encima la del PDF`); ok(rev.punt === dudas && dudas > 0, `${et}: ${dudas} acordes «por revisar», marcados en su lugar sugerido`); ok(rev.aprobar === 8 && rev.circulos >= 9, `${et}: 8 partes con «Está bien» y 9 lugares en la estructura`); ok(rev.nota && !rev.tono, `${et}: la indicación se ve como nota; el tono se cambia en «Datos»`)
    await medidas(E, 'revisión'); await foto('5-revision')
    await tocar('«Está bien» de la parte', `${E}.querySelector('[data-aprobar]')`); await sleep(250); const tras = await ev(pild); ok(tras < dudas && (await ev(`${E}.querySelectorAll('[data-aprobar]').length`)) === 7 && /✓ Revisada/.test(await txt(E)), `${et}: «Está bien» aprueba la parte entera (${dudas} → ${tras})`); await foto('6-aprobada')
    await tocar('Deshacer', `${E}.querySelector('button[aria-label="Deshacer"]')`); ok((await ev(pild)) === dudas, `${et}: Deshacer devuelve las dudas`); await tocar('Rehacer', `${E}.querySelector('button[aria-label="Rehacer"]')`); ok((await ev(pild)) === tras, `${et}: Rehacer las vuelve a aprobar`)
    await tocar('un acorde por revisar', `${E}.querySelector('[data-ac][class*=acRev]')`); await esperar(`${E}.querySelector('[data-barra]')`, 'la barra'); ok(/¿.+ va .+\?/.test(await txt(`${E}.querySelector('[data-barra]')`)), `${et}: tocar un acorde abre la barra de siempre y pregunta por su lugar`); await foto('7-barra')
    // ═════ cerrar a mitad y recuperar ═════
    await sleep(900); await send('Page.reload'); await sleep(700); await agregar(); ok(/sin terminar.*ZZ Importada/.test(await txt(I)), `${et}: al volver, ofrece seguir donde quedó`); await medidas(I, 'pendiente'); await foto('8-pendiente')
    await tocar('Continuar', btn(I, 'Continuar')); await esperar(`${E}&&${E}.querySelector('[data-pdf]')`, 'la revisión recuperada'); await sleep(300); ok((await ev(pild)) === tras && (await ev(`${E}.querySelectorAll('[data-aprobar]').length`)) === 7, `${et}: todo sigue igual, también la parte aprobada`); ok((await escrituras()).length === 0, `${et}: hasta aquí, nada se escribió`)
    // cambiar el tono en «Datos»: suena igual
    const suena = () => ev(`JSON.stringify([...${E}.querySelectorAll('[data-ac]')].map(b=>b.textContent.replace('♯','#').replace('♭','b')))`), antes = await suena(); await tocar('‹ Datos', btn(E, '‹ Datos')); await esperar(enPaso('datos'), 'los datos'); await elegir(campo(I, 'Tono', 'select'), 'A'); await tocar('Seguir revisando', btn(I, 'Seguir revisando')); await esperar(`${E}&&${E}.querySelector('[data-ac]')`, 'la revisión'); await sleep(250); ok((await suena()) === antes, `${et}: al cambiar el tono de E a A los acordes se leen igual que en el PDF`)
    // ═════ guardar ═════
    await tocar('Guardar', `[...${E}.querySelectorAll('button')].find(b=>b.textContent.trim()==='Guardar')`); await esperar(`document.querySelector('[role=alertdialog]')`, 'cómo la guardas'); const dlg = `document.querySelector('[role=alertdialog]')`, dt = await txt(dlg); ok(/Quedan \d+ acordes por revisar/.test(dt) && ['Publicar', 'Guardar borrador', 'Revisar ahora', 'Seguir editando'].every(x => dt.includes(x)), `${et}: pregunta «Publicar» o «Guardar borrador» y avisa lo que falta revisar`); await medidas(dlg, 'salidas'); await foto('9-salidas')
    await ev(`(()=>{const b=[...${dlg}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Guardar borrador');b.click();b.click()})()`); await esperar(enPaso('lista'), 'guardada'); await sleep(300)
    const w = await escrituras(), ps = await ev('JSON.stringify(window.__posts)').then(JSON.parse), b = ps[0]; ok(w.filter(x => x.m === 'POST').length === 1 && ps.length === 1 && w.find(x => x.m === 'POST').b.id === b.songId && w.find(x => x.m === 'POST').b.publicada === false, `${et}: dos toques seguidos: UNA canción y UN guardado`)
    ok(b.importar === true && b.conservarBorrador === true && b.tono === 'A' && b.secciones.length === 8 && b.estructura && b.secciones.some(s => s.lineas.some(l => l.kind === 'bars' && l.items.some(i => i.nota))), `${et}: viaja como importación, sin publicar, con sus 8 partes, la estructura y la nota`)
    ok(/Guardas también el PDF/.test(await txt(I)) === false || (await ev('window.__subidas.length')) === 0, `${et}: el PDF no se subió solo`); ok(await ev(`!Object.keys(localStorage).some(k=>k.includes('importar'))`), `${et}: ya no queda nada pendiente en el teléfono`); await foto('10-guardada'); await tocar('Listo', btn(I, 'Listo')); await esperar(`!${I}`, 'cerrado')

    // ═════ «Agregar letra» en una publicada con otro tono y otro BPM ═════
    await tocar('la canción', `[...document.querySelectorAll('.anc-songRow')].find(r=>r.textContent.includes('ZZ Publicada sin letra'))`); await tocar('Agregar letra', `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Agregar letra'&&b.getClientRects().length)`); await esperar(enPaso('inicio'), 'el inicio'); await subir(path.join(PDFS, 'tipo1.pdf')); await esperar(enPaso('datos'), 'los datos'); await sleep(250)
    const cmp = await txt(`document.querySelector('[data-caja=distinto]')`); ok(/Dejar G/.test(cmp) && /Usar E del PDF/.test(cmp) && /Dejar 70/.test(cmp) && /Usar 74 del PDF/.test(cmp) && /Dejar ZZ Publicada/.test(cmp), `${et}: título, tono y BPM distintos: los muestra y pregunta`); ok(await ev(`[...document.querySelectorAll('[data-caja=distinto] input:checked')].every(r=>r.parentElement.textContent.startsWith('Dejar'))`), `${et}: si no se elige, se queda lo suyo`); await medidas(I, 'diferencias'); await foto('11-diferencias')
    await tocar('usar el BPM del PDF', `[...document.querySelectorAll('[data-caja=distinto] label')].find(l=>l.textContent.includes('74'))`); await tocar('Revisar', btn(I, 'Revisar letra y acordes')); const E2 = ED('ZZ Publicada sin letra'); await esperar(`${E2}&&${E2}.querySelector('[data-ac]')`, 'la revisión'); await sleep(250)
    ok((await ev(`${E2}.querySelector('[data-ac]').textContent`)) === 'E', `${et}: la canción sigue en G y los acordes se leen como en el PDF`)
    await tocar('Guardar', `[...${E2}.querySelectorAll('button')].find(b=>b.textContent.trim()==='Guardar')`); await esperar(dlg, 'el aviso'); const d2 = await txt(dlg); ok(!/Publicar|borrador/.test(d2) && /Guardar así/.test(d2), `${et}: en una publicada, solo «Guardar» (con el aviso)`); await tocar('Guardar así', btn(dlg, 'Guardar así')); await esperar(enPaso('lista'), 'guardada'); await sleep(250)
    const w2 = await escrituras(), da = w2.find(x => x.m === 'DATOS'), p2 = await ev('JSON.stringify(window.__posts)').then(JSON.parse).then(x => x[x.length - 1]); ok(da && da.b.cambios.bpm === 74 && !('tono_original' in da.b.cambios) && !('nombre' in da.b.cambios) && !('artista' in da.b.cambios) && da.b.cambios.compas === '4/4', `${et}: solo se escriben el BPM elegido y lo que estaba vacío`); ok(p2.importar === true && p2.tono === 'G' && !p2.conservarBorrador, `${et}: la letra viaja en su tono G`)
    ok(/Guardas también el PDF/.test(await txt(I)) && (await ev('window.__subidas.length')) === 0, `${et}: ofrece guardar el PDF y aún no subió nada`); await medidas(I, 'guardada'); await foto('12-adjunto'); await tocar('Guardar el PDF', btn(I, 'Guardar el PDF')); await sleep(900); ok((await ev('window.__subidas.length')) > 0, `${et}: solo se sube al pedirlo`); await tocar('Cerrar', btn(I, 'No, gracias')); await esperar(`!${I}`, 'cerrado')
    // ═════ solo letra, sin tono ═════
    await send('Page.navigate', { url: B + '/admin?tab=canciones' }); await sleep(700); await agregar(); await subir(path.join(PDFS, 'tipo2.pdf')); await esperar(enPaso('datos'), 'los datos'); ok(/4 partes · 16 líneas de letra · sin acordes/.test(await txt(I)) && /no dice el tono/.test(await txt(I)), `${et}: un PDF de solo letra: sin acordes y pide el tono`); await tocar('Revisar', btn(I, 'Revisar letra')); ok(await ev(`!!${enPaso('datos')}&&document.activeElement.tagName==='SELECT'`), `${et}: sin tono no sigue y lleva al campo`); await elegir(campo(I, 'Tono', 'select'), 'G'); await tocar('Revisar', btn(I, 'Revisar letra')); await esperar(`${ED('Hay lugar en la mesa')}`, 'la revisión'); ok((await ev(`${ED('Hay lugar en la mesa')}.querySelectorAll('[data-pdf]').length`)) === 16, `${et}: las 16 líneas para revisar`)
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
