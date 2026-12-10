// Cambio de modo con ruta LENTA y RÁPIDA (Chrome real, teléfono 390, contra un build en marcha): mide cuándo hay una señal visible desde el toque y falla si no la hay.
// Uso: BASE=http://127.0.0.1:3168 node tests/e2e-menus/modo-capa.js        (el build debe traer /portal/t65; el documento /portal se sirve desde esa página de prueba, que es el portal con identidad)
//   · rápida (documento nuevo al instante): el anillo del botón aparece al toque y la capa NO aparece (la pantalla nueva llega antes de 150 ms: sin parpadeo).
//   · lenta (documento nuevo tarda 1500 ms): anillo ≤ 120 ms, capa «Cambiando a …» entre 140 y 450 ms, y ambos siguen hasta que el documento viejo se descarta: nunca un lapso sin señal.
const { lanzar, sleep } = require('./cdp.js'), INV = require('./inv5-mock.js'), POR = require('./portal-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', M = { MOCK: `if(/^\\/(admin|home)/.test(location.pathname)){${INV.MOCK}}else{${POR.MOCK}}`, SESION: INV.SESION }
const TRAZA = `(()=>{const L=()=>{try{return JSON.parse(sessionStorage.getItem('__traza')||'[]')}catch{return[]}},E=(m)=>{try{const l=L();l.push([performance.timeOrigin+performance.now(),m]);sessionStorage.setItem('__traza',JSON.stringify(l))}catch{}}
 const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&s.opacity!=='0'}
 document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('a[href="/admin"],a[href="/portal"],a[href="/home"]'))E('toque (click)')},true)
 let cap=null,yy=false,g=false,ar=null,sk=false;const tick=()=>{const y=!!document.querySelector('[data-yendo]');if(y!==yy){yy=y;E(y?'anillo del botón: aparece':'anillo del botón: desaparece')}
   const gg=vis(document.querySelector('[role=status][aria-label=Cargando]'));if(gg!==g){g=gg;E(gg?'rueda de carga: visible':'rueda de carga: oculta')}
   const a=document.querySelector('[data-fase]'),f=a?a.getAttribute('data-fase'):null;if(f!==ar){ar=f;E('arranque (logo animado): '+(f||'desmontado'))}
   const s2=[...document.querySelectorAll('div,p,span')].some(e=>e.children.length===0&&/Verificando acceso/.test(e.textContent||'')&&vis(e));if(s2!==sk){sk=s2;E(s2?'«Verificando acceso…»: visible':'«Verificando acceso…»: oculto')}
   const cp=[...document.querySelectorAll('[role=status][aria-live=polite]')].find(e=>/Cambiando a/.test(e.textContent));const ct=cp?cp.textContent:null;if(ct!==cap){cap=ct;E(ct?'capa: '+ct:'capa: oculta')}
   requestAnimationFrame(tick)};requestAnimationFrame(tick)
 window.addEventListener('pagehide',()=>E('pagehide (el documento se descarta)'));document.addEventListener('DOMContentLoaded',()=>E('DOMContentLoaded '+location.pathname));
 new PerformanceObserver(l=>{for(const p of l.getEntries())E(p.name+' '+location.pathname)}).observe({type:'paint',buffered:true})})()`


const CASOS = [['admin-a-usuario', 'Modo Usuario'], ['usuario-a-admin', 'Modo Admin']]
;(async () => { let fallos = 0; const ok = (c, m) => { console.log((c ? '  OK     ' : '  FALLA  ') + m); if (!c) fallos++ }
  for (const [DIR, TEXTO] of CASOS) for (const [VEL, RETRASO] of [['rápida', 0], ['lenta', 1500]]) {
    const c = await lanzar(9640); const { send, ev } = c
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Page.addScriptToEvaluateOnNewDocument', { source: TRAZA }); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
    const destino = DIR === 'admin-a-usuario' ? '/portal' : '/admin'; await send('Fetch.enable', { patterns: [{ urlPattern: B + destino, resourceType: 'Document', requestStage: 'Request' }] })
    let armado = false; c.eventos.length = 0
    const atender = setInterval(() => { for (const e of c.eventos.splice(0)) if (e.method === 'Fetch.requestPaused') { const id = e.params.requestId, ir = () => send('Fetch.continueRequest', { requestId: id, ...(DIR === 'admin-a-usuario' ? { url: B + '/portal/t65' } : {}) }).catch(() => {}); armado ? setTimeout(ir, RETRASO) : ir() } }, 5)
    await send('Page.navigate', { url: B + (DIR === 'admin-a-usuario' ? '/admin' : '/portal/t65') }); await sleep(700)
    if (DIR === 'usuario-a-admin') await ev(`localStorage.setItem('__modo','admin'); location.reload()`).catch(() => {})
    await sleep(5000); await ev(`sessionStorage.removeItem('__traza')`); armado = true
    const pos = JSON.parse(await ev(`(()=>{const b=[...document.querySelectorAll('a')].find(a=>/Modo (Admin|Usuario|Líder)/.test(a.textContent)&&a.getBoundingClientRect().width>0);const r=b.getBoundingClientRect();return JSON.stringify([r.left+r.width/2,r.top+r.height/2])})()`))
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos[0], y: pos[1], button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos[0], y: pos[1], button: 'left', clickCount: 1 })
    await sleep(RETRASO + 6000); clearInterval(atender)
    const tz = JSON.parse(await ev(`sessionStorage.getItem('__traza')||'[]'`).catch(() => '[]')), t0 = (tz.find(x => /toque/.test(x[1])) || tz[0] || [0])[0], rel = tz.map(([t, m]) => [Math.round(t - t0), m])
    const primero = re => (rel.find(x => re.test(x[1])) || [null])[0]
    const anillo = primero(/anillo del botón: aparece/), capa = primero(/^capa: Cambiando/), baja = primero(/pagehide/), textoCapa = (rel.find(x => /^capa: Cambiando/.test(x[1])) || ['', ''])[1], capaOculta = rel.find(x => /^capa: oculta/.test(x[1]) && x[0] < (baja ?? 1e9))
    console.log(`\n── ${DIR} · ruta ${VEL} (${RETRASO} ms) ──`); for (const [t, m] of rel) console.log(String(t).padStart(6) + ' ms  ' + m)
    ok(anillo !== null && anillo <= 120, `${DIR} ${VEL}: el anillo del botón aparece al toque (${anillo} ms)`)
    if (VEL === 'rápida') ok(baja !== null && (capa === null || capa > baja - 5), `${DIR} rápida: la capa NO parpadea (el documento viejo se descartó a los ${baja} ms; capa ${capa === null ? 'nunca' : capa + ' ms'})`)
    else { ok(capa !== null && capa >= 140 && capa <= 450, `${DIR} lenta: la capa aparece pasados 150 ms (${capa} ms)`); ok(textoCapa === `capa: Cambiando a ${TEXTO}…`, `${DIR} lenta: dice «Cambiando a ${TEXTO}…» (${textoCapa})`)
      ok(baja !== null && baja >= RETRASO - 100 && !capaOculta && !rel.some(x => /anillo del botón: desaparece/.test(x[1]) && x[0] < baja), `${DIR} lenta: anillo y capa siguen hasta que la pantalla vieja se descarta (${baja} ms): ningún lapso sin señal`) }
    await c.cerrar() }
  console.log(fallos ? `\n${fallos} FALLAS` : '\nSiempre hubo señal visible desde el toque'); process.exit(fallos ? 1 : 0) })()
