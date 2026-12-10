// Disponibilidad (portal) en Chrome real con datos simulados: el día en TELÉFONO (390 y 360 px) abre el flujo del Inicio y el de ESCRITORIO (1280 px) conserva interruptores y «Razón (obligatoria)». Falla (exit 1) si algo no es así.
// Uso: BASE=http://127.0.0.1:3169 node tests/e2e-menus/disponibilidad-hoja.js   (el build debe traer /portal/t65, la página de prueba del portal sin identidad)
const { lanzar, sleep } = require('./cdp.js'), POR = require('./portal-mock.js'), B = process.env.BASE || 'http://127.0.0.1:3169'
const MESES = "['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']"
const EQ2 = [{ id: 'tA', name: 'Alabanza', color: 'cobalto' }, { id: 'tM', name: 'Montaje', color: 'naranja' }]
// Escenarios: filas del servidor, equipos y a qué día (hoy + n; negativo = ya pasó) se toca.
const ESC = {
  libre2: { filas: [], eq: EQ2, dia: 3 }, libre1: { filas: [], eq: [EQ2[0]], dia: 3 }, libre0: { filas: [], eq: [], dia: 3 }, pasado: { filas: [], eq: EQ2, dia: -2 },
  sirve: { filas: [{ id: 's1', blocked_date: 5, team_id: 'tM', reason: null, serving_team_ids: ['tA'], member_id: 'm1' }], eq: EQ2, dia: 5 },
  legacy: { filas: [{ id: 'l1', blocked_date: 7, team_id: null, reason: null, serving_team_ids: null, member_id: 'm1' }], eq: EQ2, dia: 7 },
  motivo: { filas: [{ id: 'm1', blocked_date: 6, team_id: null, reason: 'Viaje', serving_team_ids: null, member_id: 'm1' }], eq: EQ2, dia: 6 },
}
setTimeout(() => process.exit(2), 280000)
let fallos = 0; const ok = (c, m) => { console.log((c ? '  OK     ' : '  FALLA  ') + m); if (!c) fallos++ }
async function abrir(c, nombre, ancho) {
  const e = ESC[nombre], { send, ev } = c
  const envo = `(()=>{const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};const f=window.fetch;const filas=${JSON.stringify(e.filas)}.map(r=>({...r,blocked_date:iso(r.blocked_date)}));window.__posts=[]
    window.fetch=async function(u,o){const s=String(typeof u==='string'?u:u.url),j=(b,st=200)=>new Response(JSON.stringify(b),{status:st,headers:{'Content-Type':'application/json'}})
      if(s.startsWith('/api/portal/bloqueos')){if(!o||!o.method||o.method==='GET')return j({blocks:filas,teams:${JSON.stringify(e.eq)}});window.__posts.push({m:o.method,b:JSON.parse(o.body||'{}')});return j({blocks:[],ok:true})}
      return f.apply(this,arguments)}})()`
  const ids = []; for (const s of [POR.MOCK, `try{sessionStorage.setItem('ancora-last-tab','servicios');sessionStorage.setItem('ancora-servicios-seg','disponibilidad')}catch{}`, envo]) ids.push((await send('Page.addScriptToEvaluateOnNewDocument', { source: s })).identifier)
  await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: POR.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 900, deviceScaleFactor: 1, mobile: ancho <= 768 }); await send('Page.navigate', { url: B + '/portal/t65' }); await sleep(3200)
  const r = await ev(`(()=>{const d=new Date();d.setDate(d.getDate()+${e.dia});const t=d.getDate()+' de '+${MESES}[d.getMonth()];const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||'').startsWith(t));if(!b)return 'sin';b.click();return 'ok'})()`); await sleep(1100)
  for (const id of ids) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: id })
  return r
}
const dialogos = c => c.ev(`(()=>JSON.stringify([...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.replace(/\\s+/g,' '))))()`).then(JSON.parse)
const clic = (c, re, en = '') => c.ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(en + 'button')})].find(b=>${re}.test((b.textContent||'').trim())&&b.getBoundingClientRect().width>0&&!b.disabled);if(!b)return 'sin';b.click();return 'ok'})()`)
const posts = c => c.ev(`JSON.stringify(window.__posts||[])`).then(JSON.parse)
;(async () => {
  for (const ancho of [390, 360]) {
    console.log(`\n── teléfono ${ancho} px ──`)
    { const c = await lanzar(9710); await abrir(c, 'libre2', ancho); const [d] = await dialogos(c)
      ok(/¿Cómo quedas ese día\?/.test(d) && /Seleccionar equipo/.test(d) && /Bloquear fecha/.test(d) && /Sin servicio ni ensayo este día/.test(d), `día libre, 2 equipos: «Seleccionar equipo» y «Bloquear fecha», con el día sin servicio`); ok(!/Razón \(obligatoria\)|Equipos en los que estás bloqueado|Todos Elegir/i.test(d), 'sin «Razón (obligatoria)» ni «Todos/Elegir» antiguos')
      await clic(c, '/^Bloquear fecha/'); await sleep(900); const v = await dialogos(c); ok(v.some(x => /Motivo \(obligatorio\)/.test(x)), 'bloquear pide el motivo (obligatorio)'); ok(JSON.stringify(await posts(c)) === '[]', 'sin motivo no se manda nada')
      await c.ev(`(()=>{const t=document.querySelector('#fecha-motivo');const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;set.call(t,'Viaje familiar');t.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(300); await clic(c, '/^Bloquear fecha$/', '[role=alertdialog] '); await sleep(900)
      const p = await posts(c); ok(p.length === 1 && p[0].m === 'POST' && p[0].b.reason === 'Viaje familiar' && !p[0].b.servingTeamIds, `se guarda con motivo: ${JSON.stringify(p[0] && p[0].b)}`); await c.cerrar() }
    { const c = await lanzar(9711); await abrir(c, 'libre2', ancho); await clic(c, '/^Seleccionar equipo/'); await sleep(700); await clic(c, '/^Alabanza/'); await sleep(300); await clic(c, '/^Confirmar/'); await sleep(900)
      const p = await posts(c); ok(p.length === 1 && Array.isArray(p[0].b.servingTeamIds) && p[0].b.servingTeamIds.join() === 'tA' && p[0].b.reason === undefined, `«Seleccionar equipo» guarda «sirve en» sin motivo: ${JSON.stringify(p[0] && p[0].b)}`); await c.cerrar() }
    for (const [n, re, et] of [['libre1', /Bloquear .*Alabanza|No estarás disponible en Alabanza/, '1 equipo'], ['libre0', /No estarás disponible para ningún equipo/, '0 equipos']]) { const c = await lanzar(9712); await abrir(c, n, ancho); const [d] = await dialogos(c)
      ok(re.test(d) && /Bloquear fecha/.test(d) && !/Seleccionar equipo/.test(d), `${et}: solo «Bloquear fecha», sin «Seleccionar equipo»`); await c.cerrar() }
    { const c = await lanzar(9713); await abrir(c, 'sirve', ancho); const [d] = await dialogos(c)
      ok(/Sirves en Alabanza/.test(d) && /Quitar/.test(d) && /Cambiar equipo/.test(d), `día «sirve en»: «Sirves en Alabanza», con «Quitar» y «Cambiar equipo»`); ok(!/Bloqueado en|Apaga un equipo|Razón/i.test(d), 'sin interruptores ni camino al «Escribe el motivo»')
      await clic(c, '/^Quitar/'); await sleep(800); const p = await posts(c); ok(p.length === 1 && p[0].m === 'DELETE' && !!p[0].b.date, `«Quitar» manda DELETE de la fecha`); await c.cerrar() }
    { const c = await lanzar(9714); await abrir(c, 'legacy', ancho); const [d] = await dialogos(c)
      ok(/Fecha bloqueada/.test(d) && /Sin motivo/.test(d) && /Quitar bloqueo/.test(d) && /Editar motivo/.test(d), `fila antigua sin motivo: «Fecha bloqueada», «Sin motivo…», «Quitar bloqueo» y «Editar motivo»`); ok(!/Bloqueado en|Apaga un equipo/i.test(d), 'sin interruptores')
      await clic(c, '/^Editar motivo/'); await sleep(900); const off = await c.ev(`(()=>{const b=[...document.querySelectorAll('[role=alertdialog] button')].find(b=>/^Bloquear fecha$/.test((b.textContent||'').trim()));return b?b.disabled:null})()`); ok(off === true, '«Editar motivo» pide el motivo: «Bloquear» sigue apagado con el campo vacío'); ok(JSON.stringify(await posts(c)) === '[]', 'no se manda motivo vacío'); await c.cerrar() }
    { const c = await lanzar(9715); await abrir(c, 'pasado', ancho); const [d] = await dialogos(c); ok(/ya pasó/.test(d) && !/Bloquear fecha/.test(d), 'día pasado y libre: solo información, sin bloquear'); await c.cerrar() }
    { const c = await lanzar(9716); await abrir(c, 'motivo', ancho); const [d] = await dialogos(c); ok(/Motivo: Viaje/.test(d) && /Editar motivo/.test(d), 'día bloqueado con motivo: lo muestra y deja editarlo'); await c.cerrar() }
  }
  console.log('\n── escritorio 1280 px: idéntico a main ──')
  for (const n of ['libre2', 'motivo']) { const c = await lanzar(9720); await abrir(c, n, 1280); const [d] = await dialogos(c)
    if (n === 'libre2') ok(/Razón \(obligatoria\)/i.test(d) && /Equipos en los que estás bloqueado/i.test(d) && /Alabanza Montaje/.test(d) && /Bloquear fecha/.test(d) && !/¿Cómo quedas/.test(d), 'día libre: «Razón (obligatoria)» con interruptores por equipo, como siempre')
    else ok(/Bloqueado en/i.test(d) && /Apaga un equipo/.test(d) && /Quitar bloqueo/.test(d), 'día bloqueado: interruptores y «Quitar bloqueo», como siempre'); await c.cerrar() }
  console.log(fallos ? `\n${fallos} FALLAS` : '\nTodo como se espera'); process.exit(fallos ? 1 : 0)
})()
