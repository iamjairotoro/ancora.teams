// «Añadir» de Herramientas del equipo (administrador, teléfono 390 y 360 px) en Chrome real con datos simulados: es una ficha más (mismo tamaño que Checklist, no ocupa el ancho completo), la PRIMERA, con zona táctil de 44 px; y el anillo de foco: tras
// abrir la ventana con un toque o un clic y cerrarla, el botón NO queda con el anillo; con el teclado (Tab) sí lo muestra (2 px). Uso: BASE=http://127.0.0.1:3168 node tests/e2e-menus/anadir-ficha.js   (sale con 1 si algo falla)
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), M = require(R + 'inv5-mock.js'), B = process.env.BASE || 'http://127.0.0.1:3168'
setTimeout(() => process.exit(2), 170000)
let fallas = 0; const ok = (c, m) => { console.log((c ? '  OK     ' : '  FALLA  ') + m); if (!c) fallas++ }
const BOTON = t => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(t)}&&b.getBoundingClientRect().width>0)`
const CAJA = t => `(()=>{const b=${BOTON(t)};if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect(),a=getComputedStyle(b,'::after');return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,top:r.top,left:r.left,toque:parseFloat(a.height)})})()`
const ANILLO = `(()=>{const a=document.activeElement,cs=getComputedStyle(a);return JSON.stringify({t:(a.textContent||'').trim().slice(0,12),fv:a.matches(':focus-visible'),outline:cs.outlineStyle==='none'||parseFloat(cs.outlineWidth)===0?'ninguno':cs.outlineWidth,marca:a.hasAttribute('data-foco-puntero')})})()`
;(async () => {
  for (const ancho of [390, 360]) for (const modo of ['mouse', 'touch']) {
    const c = await lanzar(9680), { send, ev } = c, et = `${ancho}px ${modo}`
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 900, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: modo === 'touch' })
    await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(1500); await ev(`localStorage.clear();sessionStorage.clear();localStorage.setItem('__rol','admin')`)
    await send('Page.navigate', { url: B + '/admin?tab=setlist&servicio=conv&equipo=t1' }); await sleep(4500)
    const an = JSON.parse(await ev(CAJA('Añadir'))), ck = JSON.parse(await ev(CAJA('Checklist'))), cr = JSON.parse(await ev(CAJA('Cronograma')))
    ok(Math.abs(an.w - ck.w) < 1 && Math.abs(an.h - ck.h) < 1, `${et}: «Añadir» mide lo mismo que Checklist (${Math.round(an.w)}×${Math.round(an.h)} frente a ${Math.round(ck.w)}×${Math.round(ck.h)})`)
    ok(an.w < ancho * 0.6, `${et}: no ocupa el ancho completo (${Math.round(an.w)} de ${ancho} px)`)
    ok(an.left < ck.left && an.top <= ck.top + 1 && an.top <= cr.top + 1, `${et}: va PRIMERO (en la primera fila, a la izquierda de Checklist y Cronograma)`)
    ok(an.toque >= 43.9, `${et}: zona táctil de ${an.toque} px (≥ 44)`)
    const tocar = async ({ x, y }) => { if (modo === 'touch') { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } else { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }) } await sleep(1000) }
    await tocar(an); ok(await ev(`!!document.querySelector('[role=dialog]')`), `${et}: tocar «Añadir» abre la ventana`)
    await tocar(JSON.parse(await ev(`(()=>{const b=document.querySelector('[role=dialog] button[aria-label="Cerrar"]');const r=b.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`))); await sleep(1500)
    const f = JSON.parse(await ev(ANILLO)); ok(f.t === 'Añadir' && f.outline === 'ninguno', `${et}: tras cerrar con un toque el foco vuelve a «Añadir» SIN anillo ${JSON.stringify(f)}`)
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(300)
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', modifiers: 8, windowsVirtualKeyCode: 9 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', modifiers: 8, windowsVirtualKeyCode: 9 }); await sleep(300)
    await ev(`(${BOTON('Añadir')}).focus()`); const k = JSON.parse(await ev(ANILLO)); ok(k.t === 'Añadir' && k.fv && k.outline === '2px', `${et}: con teclado el anillo se muestra (2 px) ${JSON.stringify(k)}`)
    await c.cerrar()
  }
  console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo como se espera'); process.exit(fallas ? 1 : 0)
})()
