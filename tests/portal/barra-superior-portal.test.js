// Barra superior del portal en teléfono (8 dic 2026): sticky, fondo sólido, zona segura; «Iglesia Áncora» a la izquierda y el botón de modo (solo con rol) a la derecha; se quita con la canción o un chat abiertos; escritorio no la dibuja. Correr: `node tests/portal/barra-superior-portal.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), leer = f => fs.readFileSync(path.join(R, f), 'utf8'), sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, '')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('barra superior del portal (teléfono)')
const tsx = leer('app/portal/_components/PortalBarraSuperior.tsx'), css = sinCom(leer('app/portal/_components/portal-barra.module.css')), app = leer('app/portal/_components/PortalApp.tsx'), cont = sinCom(leer('app/portal/_components/portal.module.css')), org = leer('lib/organizacion.ts')
const cuerpoTel = css.slice(css.indexOf('@media (max-width:768px)')), regla = (c, s) => { const i = c.indexOf(s + '{'); return c.slice(i, c.indexOf('}', i)) }
t('el nombre sale de una constante compartida (la app aún no tiene otra fuente) y el componente solo dibuja: nombre a la izquierda, botón de modo a la derecha, nada si está oculta; sin red ni almacenamiento', () => {
  assert.match(org, /export const NOMBRE_ORG = 'Iglesia Áncora'/); assert.match(tsx, /import \{ NOMBRE_ORG \} from '@\/lib\/organizacion'/)
  assert.match(tsx, /if \(oculta\) return null/); assert.match(tsx, /<span className=\{ui\.nombre\}>\{NOMBRE_ORG\}<\/span>\s*<BotonModo modo=\{boton\} className=\{ui\.modoBtn\} \/>/); assert.doesNotMatch(tsx, /fetch|supabase|localStorage|sessionStorage/) })
t('PortalApp: la monta con el botón que corresponde al rol (sin rol → solo el nombre) y la quita con un chat abierto o la canción abierta; la franja sólida .statusFade se queda para tapar la zona de la hora', () => {
  assert.match(app, /<PortalBarraSuperior boton=\{botonDelPortal\(administracion\)\} oculta=\{barraOculta\}\/>/)
  assert.match(app, /const barraOculta=\(tab==='chats'&&!!chatOpen\)\|\|!!openSong/); assert.match(app, /<PortalStatusFade\/>/); assert.match(app, /barraOculta\?` \$\{ui\.sinBarra\}`:''/) })
t('CSS: sin dibujar fuera del teléfono; en ≤768 px sticky arriba, fondo sólido del tema, sin desenfoque ni transparencia, bajo el menú y las hojas, con la zona segura', () => {
  assert.match(css.slice(0, css.indexOf('@media')), /\.barra\{ display:none; \}/)
  const b = regla(cuerpoTel, '.barra'); for (const x of ['display:block', 'position:sticky', 'top:0', 'background:var(--anc-bg)', 'z-index:calc(var(--z-nav) - 1)', 'var(--safe-top, 0px)', 'var(--safe-right, 0px)', 'var(--safe-left, 0px)']) assert.ok(b.includes(x), x)
  assert.doesNotMatch(css, /opacity|filter|rgba?\(|#[0-9a-fA-F]{3,8}\b/) })
t('medidas: fila de 44 (el botón de 34 visibles lleva 44 de zona táctil), nombre con tokens y sin partir la fila; el botón no se encoge', () => {
  assert.ok(regla(cuerpoTel, '.fila').includes('min-height:max(44px, 2.75rem)')); const nm = regla(cuerpoTel, '.nombre'); assert.ok(nm.includes('var(--fs-1rem--nombre)') && nm.includes('var(--w-nombre)') && nm.includes('white-space:nowrap') && nm.includes('color:var(--anc-ink)'))
  const bt = regla(cuerpoTel, '.fila .modoBtn'); assert.ok(bt.includes('flex:none') && bt.includes('min-height:2.125rem')) })
t('el contenido empieza bajo la barra (teléfono): margen superior de 0,5 rem; sin barra (canción o chat abiertos) vale el de siempre con la zona segura; escritorio no cambia', () => {
  const tel = cont.slice(cont.indexOf('@media (max-width:768px)')); assert.match(tel, /\.contenido\{ padding-top:0\.5rem; \}/); assert.match(tel, /\.sinBarra \.contenido\{ padding-top:calc\(1\.25rem \+ var\(--safe-top\)\); \}/)
  assert.match(cont, /\.contenido\{ max-width:500px; margin:0 auto; padding:calc\(1\.25rem \+ var\(--safe-top\)\) calc\(0\.875rem \+ var\(--safe-right\)\) 0\.75rem calc\(0\.875rem \+ var\(--safe-left\)\); \}/) })
t('el botón de modo ya no está en la fila de la fecha del Inicio', () => { assert.doesNotMatch(leer('app/portal/_components/inicio/InicioTelefono.tsx'), /BotonModo|botonDelPortal|administracion/) })
console.log(`${n} comprobaciones OK`)
