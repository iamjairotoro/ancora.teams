// Hoja «Agregar integrante» (teléfono) de punta a punta contra el mock. Uso: BASE=http://127.0.0.1:3168 node tests/e2e-menus/equipos-agregar-funcional.js
// «En el equipo» no se elige; agregar varias (un solo informe); fallo parcial (quién entró y quién no, quedan marcados solo los fallidos); sin coincidencias → «Crear persona nueva» (alta de siempre); Cancelar no cambia nada.
const { lanzar, sleep } = require('./cdp.js'), inv5 = require('./inv5-mock.js'), B = process.env.BASE || 'http://127.0.0.1:3168'
const falla = []; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FALLA', m); if (!c) falla.push(m) }
const TXT = `document.body.innerText`
const CLIC = sel => `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.getBoundingClientRect().width>0); if(!e) return false; e.click(); return true})()`
const FILA = n => `[role=dialog] [role=checkbox][aria-label="Seleccionar a ${n}"]`
const BOTON = t => `(()=>{const e=[...document.querySelectorAll('[role=dialog] button')].find(x=>x.textContent.trim()===${JSON.stringify(t)}); if(!e) return false; e.click(); return true})()`
const ESTADO_AGREGAR = `(()=>{const b=[...document.querySelectorAll('[role=dialog] button')].find(x=>/^Agregar( \\d+)?$/.test(x.textContent.trim())); return b ? b.textContent.trim() + (b.disabled ? ' [apagado]' : '') : null})()`
;(async () => {
  const c = await lanzar(9631), { send, ev } = c
  await send('Page.addScriptToEvaluateOnNewDocument', { source: inv5.MOCK }); await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: inv5.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  const ir = async (extra = '') => { await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(600); await ev(`localStorage.clear(); localStorage.setItem('__rol','admin'); localStorage.setItem('__equipos','4'); ${extra}`); await send('Page.navigate', { url: B + '/admin?tab=personas&gestion=equipos' }); await sleep(2500)
    await ev(CLIC('button[aria-label="Abrir Alabanza"]')); await sleep(1200); await ev(`(()=>{const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Agregar integrante'); e&&e.click()})()`); await sleep(900) }

  console.log('\n1. «En el equipo» no se elige; «Agregar» apagado sin selección')
  await ir()
  ok(await ev(`!!document.querySelector('[role=dialog] input[type=search]')`), 'se abre la hoja con el buscador')
  ok((await ev(ESTADO_AGREGAR)) === 'Agregar [apagado]', 'sin selección: «Agregar» apagado')
  await ev(CLIC(FILA('Ana Mora'))); await sleep(200)
  ok((await ev(ESTADO_AGREGAR)) === 'Agregar [apagado]' && await ev(`document.querySelector('${FILA('Ana Mora')}').getAttribute('aria-disabled')==='true'`), 'tocar a quien ya está no lo selecciona')
  const orden = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('[role=dialog] [role=checkbox][aria-label^="Seleccionar a"]')].map(x=>x.getAttribute('aria-label').replace('Seleccionar a ','')))`))
  ok(JSON.stringify(orden) === JSON.stringify([...orden].sort((a, b) => a.localeCompare(b, 'es'))), 'orden alfabético: ' + orden.join(', '))

  console.log('\n2. Cancelar no cambia nada')
  await ev(CLIC(FILA('Sofía Vera'))); await ev(BOTON('Cancelar')); await sleep(900)
  ok(!(await ev(`!!document.querySelector('[role=dialog] input[type=search]')`)) && (await ev(TXT)).includes('5 integrantes'), 'la hoja se cierra y el equipo sigue con 5')

  console.log('\n3. Agregar a dos personas a la vez')
  await ir()
  await ev(CLIC(FILA('Sofía Vera'))); await ev(CLIC(FILA('Valentina Rojas'))); await sleep(200)
  ok((await ev(ESTADO_AGREGAR)) === 'Agregar 2', 'el pie dice «Agregar 2»')
  await ev(BOTON('Agregar 2')); await sleep(1800)
  ok(!(await ev(`!!document.querySelector('[role=dialog] input[type=search]')`)), 'la hoja se cierra'); const t3 = await ev(TXT)
  ok(t3.includes('7 integrantes') && t3.includes('Se agregaron 2 personas'), 'el equipo pasa a 7 y avisa «Se agregaron 2 personas»')

  console.log('\n4. Fallo parcial: se dice quién entró y quién no')
  await ir(`localStorage.setItem('__falla_miembro','m7')`)
  await ev(CLIC(FILA('Sofía Vera'))); await ev(CLIC(FILA('Tomás Paz'))); await sleep(200); await ev(BOTON('Agregar 2')); await sleep(1800)
  ok(await ev(`!!document.querySelector('[role=dialog] input[type=search]')`), 'la hoja sigue abierta')
  const t4 = await ev(`document.querySelector('[role=dialog]').innerText`)
  ok(t4.includes('Se agregó a: Sofía Vera') && t4.includes('No se pudo agregar a: Tomás Paz'), 'aviso: entró Sofía, falló Tomás')
  ok(await ev(`document.querySelector('${FILA('Sofía Vera')}').getAttribute('aria-disabled')==='true'`), 'Sofía ya sale como «En el equipo»')
  ok((await ev(ESTADO_AGREGAR)) === 'Agregar 1', 'queda marcado solo Tomás («Agregar 1»)')

  console.log('\n5. Sin coincidencias → «Crear persona nueva»')
  await ir()
  await ev(`(()=>{const i=document.querySelector('[role=dialog] input[type=search]');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'Zzyzx');i.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(400)
  ok((await ev(`document.querySelector('[role=dialog]').innerText`)).includes('No hay nadie con ese nombre'), '«No hay nadie con ese nombre»')
  await ev(CLIC('[role=dialog] button.agCrear, [role=dialog] [class*=agCrear]')); await sleep(1200)
  ok(!(await ev(`!!document.querySelector('[role=dialog] input[type=search]')`)), 'la hoja se cierra'); const t5 = await ev(`JSON.stringify([...document.querySelectorAll('input')].map(i=>i.value))`)
  ok((await ev(TXT)).includes('Nueva persona') && t5.includes('Zzyzx'), 'se abre «Nueva persona» con el texto escrito')

  await c.cerrar(); console.log(falla.length ? `\n${falla.length} con problema` : '\nTodo correcto'); process.exit(falla.length ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
