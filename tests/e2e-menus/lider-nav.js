// El menú del líder en teléfono navega sin recargar el documento (0 documentos nuevos). Mide peticiones por pantalla del Modo Líder y del Administrador con el simulador (latencia fija LAT ms por petición a /api y a la base). Cuenta documentos cargados (recargas completas), peticiones, profundidad en serie y tiempo hasta quedar en reposo.
const R = __dirname + '/', { lanzar, sleep } = require(R + 'cdp.js'), M = require(R + 'inv5-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3169', LAT = Number(process.env.LAT) || 120
setTimeout(() => process.exit(2), 170000)
const FORZAR = `(()=>{try{const u=new URL(location.href);if(${process.env.LIDER === '0' ? 'false' : 'true'}&&!u.searchParams.has('__lider')){u.searchParams.set('__lider','1');history.replaceState(null,'',u)}}catch(e){}})()`
const PARCHE = `(()=>{const f=window.fetch.bind(window);const g=(k,d)=>{try{return JSON.parse(sessionStorage.getItem(k)||d)}catch(e){return JSON.parse(d)}}
sessionStorage.setItem('__docs',String(Number(sessionStorage.getItem('__docs')||0)+1));
window.fetch=async(i,o)=>{const u=typeof i==='string'?i:(i.url||String(i));const rel=u.startsWith('http')?new URL(u):new URL(u,location.href);const api=rel.pathname.startsWith('/api/')||rel.host.includes('placeholder.supabase.co');
if(!api)return f(i,o);const t0=Math.round(performance.timeOrigin+performance.now());const m=((o&&o.method)||'GET').toUpperCase();
await new Promise(r=>setTimeout(r,${LAT}));let r;try{r=await f(i,o)}finally{const t1=Math.round(performance.timeOrigin+performance.now());const L=g('__log','[]');L.push({m,u:(rel.host.includes('supabase')?'db:':'')+rel.pathname.replace('/rest/v1/','').replace('/auth/v1/','auth:')+(rel.pathname.includes('/api/lider/servicio')?rel.search.slice(0,0):''),t0,t1});sessionStorage.setItem('__log',JSON.stringify(L))}return r}})()`
async function main() {
  const c = await lanzar(9640), { send, ev } = c
  for (const s of [FORZAR, M.MOCK, PARCHE]) await send('Page.addScriptToEvaluateOnNewDocument', { source: s })
  await send('Network.enable'); await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 1, mobile: true })
  const limpiar = () => ev(`sessionStorage.setItem('__log','[]');sessionStorage.setItem('__docs','0')`)
  const leer = () => ev(`JSON.stringify({log:JSON.parse(sessionStorage.getItem('__log')||'[]'),docs:Number(sessionStorage.getItem('__docs')||0)})`).then(JSON.parse)
  const reposo = async (t0, minimo = 700) => { let ult = -1, estable = 0; for (let i = 0; i < 120; i++) { await sleep(100); let r; try { r = await leer() } catch (_) { continue } const fin = r.log.length ? Math.max(...r.log.map(x => x.t1)) : 0; if (r.log.length === ult) estable += 100; else { estable = 0; ult = r.log.length } if (estable >= minimo && r.log.length > 0) return r } return leer() }
  const resumen = (nombre, r, t0) => {
    const L = r.log.slice().sort((a, b) => a.t0 - b.t0); const prof = []; for (const x of L) { prof.push(1 + Math.max(0, ...L.filter((y, j) => y.t1 <= x.t0 + 5 && L.indexOf(y) !== L.indexOf(x)).map(y => prof[L.indexOf(y)] || 0))) }
    const fin = L.length ? Math.max(...L.map(x => x.t1)) - t0 : 0
    const por = {}; L.forEach(x => { const k = x.m + ' ' + x.u; por[k] = (por[k] || 0) + 1 })
    console.log(`\n■ ${nombre}\n  documentos cargados: ${r.docs} · peticiones: ${L.length} · profundidad en serie: ${Math.max(0, ...prof)} olas · reposo a los ${fin} ms (latencia simulada ${LAT} ms por petición)`)
    console.log('  ' + Object.entries(por).map(([k, n]) => `${n}× ${k}`).join('\n  '))
  }
  const paso = async (nombre, accion, min) => { await limpiar(); const t0 = Date.now(); await accion(); const r = await reposo(t0, min); resumen(nombre, r, t0) }
  const clic = txt => ev(`(()=>{const b=[...document.querySelectorAll('nav button, button')].find(b=>b.textContent.replace(/\\s+/g,' ').trim()===${JSON.stringify(txt)}&&b.getBoundingClientRect().width>0);if(!b)return 'sin';b.click();return 'ok'})()`)
  const ir = async ruta => { await send('Page.navigate', { url: B + ruta }) }
  await send('Page.navigate', { url: B + '/login' }); await sleep(2500)
  let docs = 0, fallas = 0
  const ok = (v, m) => { console.log((v ? '  OK     ' : '  FALLA  ') + m); if (!v) fallas++ }
  const pasoD = async (nombre, accion, min) => { await limpiar(); const t0 = Date.now(); await accion(); const r = await reposo(t0, min); resumen(nombre, r, t0); return r }
  console.log('Menú del líder en teléfono: Home → Personas → Resumen → Servicios (LAT ' + LAT + ' ms)')
  await pasoD('Líder · carga fría /home', () => ir('/home?__lider=1'), 1200)
  const pasos = [['Personas', 'Agregar persona'], ['Resumen', 'Resumen'], ['Servicios', 'Servicios']]
  for (const [menu, texto] of pasos) {
    const r = await pasoD('Líder · menú → ' + menu, () => clic(menu), 900)
    ok(r.docs === 0, menu + ': 0 documentos nuevos (cargó ' + r.docs + ')')
    const cuerpo = await ev(`document.body.innerText`); ok(new RegExp(texto).test(cuerpo), menu + ': la pantalla se ve («' + texto + '»)')
    ok(r.log.some(x => x.u.startsWith('/api/lider/')), menu + ': el servidor valida la sesión (pide /api/lider/*)')
    ok(!r.log.some(x => x.u === 'db:rpc/is_org_admin'), menu + ': sin volver a resolver la sesión en el navegador (sin RPC de rol)')
  }
  console.log(fallas ? '\n' + fallas + ' FALLAS' : '\nTodo como se espera'); await c.cerrar(); process.exit(fallas ? 1 : 0)
}
main().catch(e => { console.error('ERR', e && e.message); process.exit(1) })
