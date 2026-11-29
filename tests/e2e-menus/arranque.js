// Pantalla de arranque (variante «Se dibuja»): mide en un Chrome real, a 390 px y con el simulador del portal, CUÁNDO aparece y sale y fotografía fotogramas. Uso (con la app corriendo en BASE, por defecto 3168):
//   node tests/e2e-menus/arranque.js <carpeta> [escenario]      → escenarios: rapida (la carga tarda 0 ms: el logo no debe aparecer), lenta (5 s, para ver el 30 % y el 60 % del ciclo), justa (900 ms: sale tras el trazado), reducida (2,5 s con «reducir movimiento»).
// Anota en tiempos.json las fases (espera / visible / saliendo / fuera) con su instante en ms desde la navegación, y guarda capturas en claro y oscuro: a ~150 ms (solo el fondo), y con el logo al 30 % y al 60 % del ciclo.
const path = require('path'), fs = require('fs')
const { lanzar, sleep } = require('./cdp.js'), M = require('./portal-mock.js')
const B = process.env.BASE || 'http://127.0.0.1:3168', OUT = path.resolve(process.argv[2] || '/tmp/arranque'), SOLO = process.argv[3] || ''; fs.mkdirSync(OUT, { recursive: true })
const ESC = { rapida: { lento: 0 }, lenta: { lento: 5000 }, justa: { lento: 900 }, reducida: { lento: 2500, reducir: true } }
const OBS = `;(()=>{window.__fases=[];const t0=()=>Math.round(performance.now());let ult=null;const poner=()=>{const e=document.querySelector('[data-fase]');const f=e?e.getAttribute('data-fase'):'fuera-o-nunca';if(f!==ult){ult=f;window.__fases.push([f,t0()])}};new MutationObserver(poner).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-fase']});document.addEventListener('DOMContentLoaded',poner);setInterval(poner,16)})();`
;(async () => {
  const c = await lanzar(9522), { send, ev } = c, res = {}
  for (const [nombre, o] of Object.entries(ESC)) { if (SOLO && nombre !== SOLO) continue
    for (const tema of ['light', 'dark']) {
      await send('Page.navigate', { url: 'about:blank' }); await sleep(300)
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }, ...(o.reducir ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [])] })
      await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
      await send('Network.setCookie', { name: 'sb-placeholder-auth-token', value: M.SESION(), url: B })
      const ident = (await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('__rol','admin');localStorage.setItem('__lento','${o.lento}');` + M.MOCK + OBS })).identifier
      const t0 = Date.now(); await send('Page.navigate', { url: B + '/portal/t65' })
      const foto = async (nm) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `${nombre}__${tema}__${nm}.png`), Buffer.from(r.data, 'base64')) }
      const hasta = async ms => { const r = ms - (Date.now() - t0); if (r > 0) await sleep(r) }
      for (const [ms, nm] of [[150, 't0150ms-solo-fondo'], [700, 't0700ms-traza'], [1300, 't1300ms-revela'], [1950, 't1950ms-30pc'], [3550, 't3550ms-60pc']]) if (ms < o.lento - 150) { await hasta(ms); await foto(nm) }
      await hasta(o.lento + 2600)
      const fases = JSON.parse(await ev('JSON.stringify(window.__fases)')); const inicial = await ev('document.body.innerText.slice(0,60)')
      res[`${nombre}__${tema}`] = { fases, hecho: inicial.includes('Inicio') || inicial.length > 0 }
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: ident })
    } }
  fs.writeFileSync(path.join(OUT, 'tiempos.json'), JSON.stringify(res, null, 1)); console.log(JSON.stringify(res)); await c.cerrar()
})().catch(e => { console.error(e); process.exit(1) })
