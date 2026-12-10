// Contraste REAL de /login (foto + velo en degradado + texto): se oculta el contenido, se captura la foto con el velo, y para cada elemento se toma el píxel MÁS CLARO bajo su caja (la zona más clara de la foto, lo más desfavorable).
// Texto ≥ 4,5:1 (texto de marca #F5F0E6, secundario y ayuda #B8B2A5); borde del botón y logo (no son texto) ≥ 3:1. Falla (exit 1) si algo no llega. Uso: BASE=http://127.0.0.1:3168 node tests/e2e-menus/login-contraste.js
const { lanzar, sleep } = require('./cdp.js'), B = process.env.BASE || 'http://127.0.0.1:3168'
const VISTAS = [['tel-390', 390, 844, true], ['tel-360', 360, 740, true], ['tel-360-baja', 360, 560, true], ['esc-1280', 1280, 800, false], ['esc-820', 820, 1180, false]]
const CREMA = '#F5F0E6', SEC = '#B8B2A5'
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
setTimeout(() => process.exit(2), 150000)
;(async () => { const c = await lanzar(9670); let fallos = 0, peor = 99
  for (const [n, w, h, m] of VISTAS) {
    await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: m }); await c.send('Page.navigate', { url: B + '/login' }); await sleep(2500)
    const cajas = JSON.parse(await c.ev(`(()=>{const q=s=>document.querySelector(s),r=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]},ps=[...document.querySelectorAll('p')],bt=q('button')
      return JSON.stringify({logo:r(q('img[alt="Áncora"]')),nombre:r(ps[0]),org:r(ps[1]),ayuda:r(ps[ps.length-1]),boton:r(bt)})})()`))
    if (process.env.VELO) await c.ev(`document.querySelector('[class*=velo]').style.background=${JSON.stringify(process.env.VELO)}`)   // para probar otro degradado sin reconstruir
    await c.ev(`document.querySelector('[class*=contenido]').style.visibility='hidden'`); await sleep(200)
    const png = (await c.send('Page.captureScreenshot', { format: 'png' })).data
    const maxL = JSON.parse(await c.ev(`(async()=>{const im=new Image();im.src='data:image/png;base64,${png}';await im.decode();const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const x=cv.getContext('2d');x.drawImage(im,0,0)
      const cajas=${JSON.stringify(cajas)},out={},f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4}
      for(const k in cajas){let [a,b,c2,d]=cajas[k];const pad=k==='boton'?4:0;a=Math.max(0,Math.floor(a-pad));b=Math.max(0,Math.floor(b-pad));c2=Math.min(im.width,Math.ceil(c2+pad));d=Math.min(im.height,Math.ceil(d+pad));const dt=x.getImageData(a,b,c2-a,d-b).data;let mx=0;for(let i=0;i<dt.length;i+=4){const L=0.2126*f(dt[i])+0.7152*f(dt[i+1])+0.0722*f(dt[i+2]);if(L>mx)mx=L}out[k]=mx}
      return JSON.stringify(out)})()`))
    const ratio = (L, fg) => (lum(fg) + 0.05) / (maxL_ + 0.05)
    let maxL_
    const filas = [['«Ancora Teams»', 'nombre', CREMA, 4.5], ['«Iglesia Áncora»', 'org', SEC, 4.5], ['ayuda', 'ayuda', SEC, 4.5], ['logo (no texto)', 'logo', CREMA, 3], ['borde del botón', 'boton', CREMA, 3]]
    console.log(`\n${n} (${w}×${h})`)
    for (const [et, k, fg, min] of filas) { maxL_ = maxL[k]; const r = ratio(maxL[k], fg); peor = Math.min(peor, r / min * 4.5); const ok = r >= min; if (!ok) fallos++; console.log(`  ${ok ? 'OK    ' : 'FALLA '} ${et.padEnd(18)} ${r.toFixed(2)}:1 (mín ${min}) · zona más clara bajo el elemento: L=${maxL[k].toFixed(3)}`) } }
  console.log(fallos ? `\n${fallos} FALLAS` : '\nTodo ≥ mínimo'); await c.cerrar(); process.exit(fallos ? 1 : 0) })()
