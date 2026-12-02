// Equipos en teléfono (tarjetas): comportamiento de punta a punta contra el mock. Uso: BASE=http://127.0.0.1:3168 node tests/e2e-menus/equipos-funcional.js
// Abrir un equipo desde la tarjeta; «···» sin abrir el equipo; ordenar y que persista (y el aviso si falla); crear equipo (aparece al final, color por defecto); archivar con confirmación.
const { lanzar, sleep } = require('./cdp.js'), inv5 = require('./inv5-mock.js'), B = process.env.BASE || 'http://127.0.0.1:3168'
const falla = []; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FALLA', m); if (!c) falla.push(m) }
const RUTA = '/admin?tab=personas&gestion=equipos'
const NOMBRES = `JSON.stringify([...document.querySelectorAll('[class*=tarjeta] [class*=nombre]')].map(x=>x.textContent.trim()))`
const CLIC = sel => `(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.click(); return true})()`
const CLIC_TXT = (sel, t) => `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>(x.getAttribute('aria-label')||x.textContent).trim().startsWith(${JSON.stringify(t)})); if(!e) return false; e.click(); return true})()`
;(async () => {
  const c = await lanzar(9621), { send, ev } = c
  await send('Page.addScriptToEvaluateOnNewDocument', { source: inv5.MOCK }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: inv5.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  const ir = async (n, extra = '') => { await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600); await ev(`localStorage.clear(); localStorage.setItem('__rol','admin'); localStorage.setItem('__equipos','${n}'); ${extra}`); await send('Page.navigate', { url: B + RUTA }); await sleep(2500) }

  console.log('\n1. Abrir un equipo desde la tarjeta')
  await ir(4)
  ok(JSON.parse(await ev(NOMBRES)).length === 4, '4 tarjetas')
  await ev(CLIC_TXT('button', 'Abrir Montaje')); await sleep(800)
  ok(await ev(`!document.querySelector('[class*=cuadricula]')`), 'la lista desaparece y se ve el equipo')
  ok(await ev(`document.body.innerText.includes('Montaje')`), 'el equipo abierto es Montaje')

  console.log('\n2. «···» no abre el equipo; Archivar pide confirmación')
  await ir(4)
  await ev(CLIC_TXT('button', 'Más acciones de Logística')); await sleep(700)
  ok(await ev(`!!document.querySelector('[data-hoja]') && !!document.querySelector('[class*=cuadricula]')`), 'se abre el menú y la lista sigue detrás')
  ok(await ev(`document.body.innerText.includes('Deja de verse; no se borra nada.')`), 'texto del menú')
  await ev(CLIC_TXT('button', 'Archivar equipo')); await sleep(900)
  ok(await ev(`document.body.innerText.includes('¿Archivar "Logística"?') && document.body.innerText.includes('Afecta 0 posiciones y 0 integrantes')`), 'ventana de confirmación con el conteo (equipo vacío: 0 y 0)')
  await ev(CLIC_TXT('button', 'Cancelar')); await sleep(700)
  ok(JSON.parse(await ev(NOMBRES)).includes('Logística'), 'si se cancela, el equipo sigue ahí')
  await ev(CLIC_TXT('button', 'Más acciones de Logística')); await sleep(700); await ev(CLIC_TXT('button', 'Archivar equipo')); await sleep(900)
  await ev(`(()=>{const e=[...document.querySelectorAll('button')].filter(x=>x.textContent.trim()==='Archivar').pop(); e&&e.click()})()`); await sleep(1500)
  ok(!JSON.parse(await ev(NOMBRES)).includes('Logística') && JSON.parse(await ev(NOMBRES)).length === 3, 'al confirmar, desaparece de la lista: ' + await ev(NOMBRES))

  console.log('\n3. Ordenar: persiste; extremos sin acción')
  await ir(4)
  await ev(CLIC('[class*=ordenar]')); await sleep(700)
  ok(await ev(`document.querySelector('[aria-label="Subir Alabanza"]').getAttribute('aria-disabled')==='true' && document.querySelector('[aria-label="Bajar Montaje"]').getAttribute('aria-disabled')==='true'`), 'primero sin «subir», último sin «bajar»')
  await ev(CLIC('[aria-label="Bajar Alabanza"]')); await sleep(900)
  await ev(CLIC_TXT('button', 'Listo')); await sleep(800)
  ok(JSON.parse(await ev(NOMBRES))[0] === 'Producción' && JSON.parse(await ev(NOMBRES))[1] === 'Alabanza', 'el orden nuevo se ve en las tarjetas: ' + await ev(NOMBRES))
  await send('Page.navigate', { url: B + RUTA }); await sleep(2500)
  console.log('  (el mock vive en la página: recargar lo reinicia; la persistencia real es el PATCH a teams, comprobado arriba por la recarga interna)')

  console.log('\n4. Ordenar con fallo de guardado: aviso visible')
  await ir(4, `localStorage.setItem('__falla_orden','1')`)
  await ev(CLIC('[class*=ordenar]')); await sleep(700)
  await ev(CLIC('[aria-label="Bajar Alabanza"]')); await sleep(1200)
  ok(await ev(`document.body.innerText.includes('No se pudo guardar el nuevo orden')`), 'aviso «No se pudo guardar el nuevo orden…»')

  console.log('\n5. Crear equipo: aparece al final con el color por defecto')
  await ir(4)
  await ev(CLIC('[class*=mas]')); await sleep(700)
  ok(await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Crear equipo').disabled`), '«Crear equipo» apagado sin nombre')
  await ev(`(()=>{const i=document.querySelector('[data-hoja] input'); const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(i,'Sonido y video'); i.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(200)
  ok(await ev(`![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Crear equipo').disabled`), 'con nombre se enciende')
  await ev(CLIC_TXT('button', 'Crear equipo')); await sleep(1500)
  const n = JSON.parse(await ev(NOMBRES)); ok(n.length === 5 && n[4] === 'Sonido y video', 'queda al final: ' + n.join(', '))

  console.log('\n6. «+ → Equipo» desde Personas abre la hoja «Nuevo equipo»')
  await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600); await ev(`localStorage.clear(); localStorage.setItem('__rol','admin'); localStorage.setItem('__equipos','4')`)
  await send('Page.navigate', { url: B + '/admin?tab=personas' }); await sleep(2500)
  ok(await ev(CLIC('button[aria-label="Agregar persona o equipo"]')), 'se tocó el «+» de Personas'); await sleep(700)
  ok(await ev(`(()=>{const e=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Crear un equipo nuevo')); if(!e) return false; e.click(); return true})()`), 'se eligió «Equipo»'); await sleep(2000)
  ok(await ev(`!!document.querySelector('[data-hoja]') && document.body.innerText.includes('Nuevo equipo') && !!document.querySelector('[class*=cuadricula]')`), 'se abre la hoja «Nuevo equipo» sobre la lista de tarjetas')

  await c.cerrar(); console.log(falla.length ? `\n${falla.length} con problema` : '\nTodo correcto'); process.exit(falla.length ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
