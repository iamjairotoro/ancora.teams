// Barra superior del portal en teléfono (8 dic 2026): sticky, fondo sólido, zona segura; «Iglesia Áncora» a la izquierda y el botón de modo (solo con rol) a la derecha; se quita con la canción o un chat abiertos; escritorio no la dibuja. Correr: `node tests/portal/barra-superior-portal.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), leer = f => fs.readFileSync(path.join(R, f), 'utf8'), sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, '')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('barra superior del portal (teléfono)')
const tsx = leer('app/portal/_components/PortalBarraSuperior.tsx'), css = sinCom(leer('app/portal/_components/portal-barra.module.css')), app = leer('app/portal/_components/PortalApp.tsx'), cont = sinCom(leer('app/portal/_components/portal.module.css')), org = leer('lib/organizacion.ts')
const cuerpoTel = css.slice(css.indexOf('@media (max-width:768px)')), regla = (c, s) => { const i = c.indexOf(s + '{'); return c.slice(i, c.indexOf('}', i)) }
t('el nombre sale de una constante compartida (la app aún no tiene otra fuente) y el componente solo dibuja: nombre a la izquierda, botón de modo a la derecha, nada si está oculta; sin red ni almacenamiento', () => {
  assert.match(org, /export const NOMBRE_ORG = 'Iglesia Áncora'/); assert.match(org, /export const NOMBRE_MARCA = 'Ancora Teams'/); assert.match(tsx, /import \{ NOMBRE_MARCA \} from '@\/lib\/organizacion'/)
  assert.match(tsx, /if \(oculta\) return null/); assert.match(tsx, /<span className=\{ui\.soloLectores\}>\{NOMBRE_MARCA\}<\/span>\s*<\/span>\s*<BotonModo modo=\{boton\} className=\{ui\.modoBtn\} \/>/); assert.doesNotMatch(tsx, /fetch|supabase|localStorage|sessionStorage/) })
t('PortalApp: la monta con el botón que corresponde al rol (sin rol → solo el nombre) y la quita con un chat abierto o la canción abierta; la franja sólida .statusFade se queda para tapar la zona de la hora', () => {
  assert.match(app, /<PortalBarraSuperior boton=\{botonDelPortal\(administracion\)\} oculta=\{barraOculta\}\/>/)
  assert.match(app, /const barraOculta=\(tab==='chats'&&!!chatOpen\)\|\|!!openSong/); assert.match(app, /<PortalStatusFade\/>/); assert.match(app, /barraOculta\?` \$\{ui\.sinBarra\}`:''/) })
t('CSS: sin dibujar fuera del teléfono; en ≤768 px sticky arriba, fondo sólido del tema, sin desenfoque ni transparencia, bajo el menú y las hojas, con la zona segura', () => {
  assert.match(css.slice(0, css.indexOf('@media')), /\.barra\{ display:none; \}/)
  const b = regla(cuerpoTel, '.barra'); for (const x of ['display:block', 'position:sticky', 'top:0', 'background:var(--anc-bg)', 'z-index:calc(var(--z-nav) - 1)', 'var(--safe-top, 0px)', 'var(--safe-right, 0px)', 'var(--safe-left, 0px)']) assert.ok(b.includes(x), x)
  assert.doesNotMatch(css, /opacity|filter|rgba?\(|#[0-9a-fA-F]{3,8}\b/) })
t('medidas: fila de 44 (el botón de 34 visibles lleva 44 de zona táctil), nombre con tokens y sin partir la fila; el botón no se encoge', () => {
  assert.ok(regla(cuerpoTel, '.fila').includes('min-height:var(--anc-barra-fila)')); const nm = regla(cuerpoTel, '.nombre'); assert.ok(nm.includes('var(--fs-18px)') && nm.includes('var(--w-marca)') && nm.includes('white-space:nowrap') && nm.includes('color:var(--anc-ink)'))
  const bt = regla(cuerpoTel, '.fila .modoBtn'); assert.ok(bt.includes('flex:none') && bt.includes('min-height:var(--anc-barra-fila)'))
  const g = leer('app/globals.css'), adm = leer('components/app.module.css')
  assert.ok(/--anc-barra-pad-y: 10px;/.test(g) && /--anc-barra-fila: max\(32px, 2rem\);/.test(g) && /--anc-barra-a-contenido: 20px;/.test(g), 'tokens compartidos definidos una sola vez')
  assert.ok(regla(cuerpoTel, '.barra').includes('padding:calc(var(--anc-barra-pad-y) + var(--safe-top, 0px))') && regla(cuerpoTel, '.barra').includes('var(--anc-barra-pad-y) calc(0.875rem'), 'la barra del portal usa el relleno compartido')
  assert.ok(adm.includes('padding:calc(var(--anc-barra-pad-y) + var(--safe-top, 0px))') && adm.includes('padding:var(--anc-barra-a-contenido) calc(16px'), 'la barra y la página de administración usan los mismos tokens') })
t('Inicio de usuario (teléfono): el primer texto queda a --anc-barra-a-contenido de la línea de la barra, igual que en administración; las otras pestañas y la vista sin barra no cambian', () => {
  const tel = cont.slice(cont.indexOf('@media (max-width:768px)')); assert.match(tel, /\.conInicio:not\(\.sinBarra\) \.contenido\{ padding-top:var\(--anc-barra-a-contenido\); \}/)
  assert.match(leer('app/portal/_components/PortalApp.tsx'), /tabC==='home'\?` \$\{ui\.conInicio\}`:''/) })
t('el contenido empieza bajo la barra (teléfono): margen superior de 0,5 rem; sin barra (canción o chat abiertos) vale el de siempre con la zona segura; escritorio no cambia', () => {
  const tel = cont.slice(cont.indexOf('@media (max-width:768px)')); assert.match(tel, /\.contenido\{ padding-top:0\.5rem; \}/); assert.match(tel, /\.sinBarra \.contenido\{ padding-top:calc\(1\.25rem \+ var\(--safe-top\)\); \}/)
  assert.match(cont, /\.contenido\{ max-width:500px; margin:0 auto; padding:calc\(1\.25rem \+ var\(--safe-top\)\) calc\(0\.875rem \+ var\(--safe-right\)\) 0\.75rem calc\(0\.875rem \+ var\(--safe-left\)\); \}/) })
t('el botón de modo ya no está en la fila de la fecha del Inicio', () => { assert.doesNotMatch(leer('app/portal/_components/inicio/InicioTelefono.tsx'), /BotonModo|botonDelPortal|administracion/) })
t('el subtítulo del Home de administración en teléfono dice la marca («Ancora Teams»), igual que la barra del portal; el escritorio (AppShell) sigue con el nombre de la organización', () => {
  const pg = leer('app/home/page.tsx'); assert.match(pg, /<HomeAdminMovil\s+orgName=\{NOMBRE_MARCA\}/); assert.match(pg, /import \{ NOMBRE_MARCA \} from '@\/lib\/organizacion'/)
  assert.match(leer('components/AppShell.tsx'), /orgName/); assert.doesNotMatch(leer('components/AppShell.tsx'), /NOMBRE_MARCA/) })
t('la marca «Ancora Teams» también es el título de la pestaña y el álbum del reproductor (lock screen); logins, correos y remitente no se tocaron en esta tanda', () => {
  const lay = leer('app/layout.tsx'); assert.match(lay, /title: NOMBRE_MARCA,/); assert.match(lay, /appleWebApp: \{ capable: true, statusBarStyle: 'default', title: NOMBRE_MARCA \}/); assert.match(lay, /import \{ NOMBRE_MARCA \} from '@\/lib\/organizacion'/); assert.doesNotMatch(lay, /Ancora Setlist/)
  const rep = leer('app/portal/_components/ReproductorFlotante.tsx'); assert.match(rep, /album: NOMBRE_MARCA/); assert.match(rep, /import \{ NOMBRE_MARCA \} from '@\/lib\/organizacion'/)
  assert.match(leer('lib/email.ts'), /Ancora Setlist </); assert.match(leer('app/login/page.tsx'), /equipo Áncora/); assert.match(leer('app/portal/_components/PortalLogin.tsx'), /NOMBRE_MARCA[\s\S]*NOMBRE_ORG/) })
console.log(`${n} comprobaciones OK`)
