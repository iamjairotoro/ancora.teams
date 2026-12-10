// El orden de la pantalla de equipo en teléfono (390 y 360 px), la del líder y la del administrador, en Chrome real con datos simulados: cabecera → voluntarios → ayuda → posiciones → herramientas (la Orden, la última) → texto de pie (líder).
// Uso: BASE=http://127.0.0.1:3168 node tests/e2e-menus/equipo-orden.js   (sale con 1 si algo no está en ese orden)
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), M = require(R + 'inv5-mock.js'), B = process.env.BASE || 'http://127.0.0.1:3168'
setTimeout(() => process.exit(2), 150000)
let fallas = 0; const ok = (c, m) => { console.log((c ? '  OK     ' : '  FALLA  ') + m); if (!c) fallas++ }
const Y = `(()=>{const t=(re,sel='h1,h2,p,span,button')=>{const e=[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width>0&&re.test((e.textContent||'').replace(/\\s+/g,' ').trim()));return e.length?Math.round(e[0].getBoundingClientRect().top+scrollY):null}
return JSON.stringify({cab:t(/^Alabanza$/,'h1'),vol:t(/^Voluntarios/,'h2'),gest:t(/^Gestionar equipo$/,'button'),ayuda:t(/^Elige una posición/,'p'),pos:(()=>{const e=document.querySelector('[class*=posCard]');return e?Math.round(e.getBoundingClientRect().top+scrollY):null})(),herr:t(/^Herramientas del equipo$/,'h2'),
orden:t(/^Orden$/,'button, span'),checklist:t(/^Checklist$/,'button, span'),anadir:t(/^Añadir$/,'button'),pie:t(/^Quien administra envía la convocatoria/,'p'),ancho:document.documentElement.scrollWidth})})()`
;(async () => {
  for (const ancho of [390, 360]) for (const [modo, ruta] of [['líder', '/home/servicios?__lider=1&servicio=conv&equipo=t1'], ['administrador', '/admin?tab=setlist&servicio=conv&equipo=t1']]) {
    const c = await lanzar(9660), { send, ev } = c
    await send('Page.addScriptToEvaluateOnNewDocument', { source: M.MOCK }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 900, deviceScaleFactor: 1, mobile: true }); await send('Page.navigate', { url: B + ruta }); await sleep(4000)
    const y = JSON.parse(await ev(Y)), et = `${modo} ${ancho}px`
    const seq = modo === 'líder' ? ['cab', 'vol', 'ayuda', 'pos', 'herr', 'checklist', 'pie'] : ['cab', 'vol', 'ayuda', 'pos', 'herr', 'checklist', 'orden']
    ok(seq.every(k => y[k] !== null), `${et}: están todas las piezas ${JSON.stringify(y)}`)
    ok(seq.every((k, i) => i === 0 || y[k] > y[seq[i - 1]]), `${et}: orden ${seq.join(' → ')}`)
    if (modo === 'líder') ok(y.gest !== null && Math.abs(y.gest - y.vol) < 80, `${et}: «Gestionar equipo» junto al título de voluntarios`)
    else ok(y.anadir !== null && y.anadir > y.orden - 1, `${et}: la Orden del servicio queda al final de las herramientas (antes de «Añadir»)`)
    ok(y.ancho <= ancho, `${et}: sin desplazamiento lateral`)
    await c.cerrar()
  }
  console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo en el orden pedido'); process.exit(fallas ? 1 : 0)
})()
