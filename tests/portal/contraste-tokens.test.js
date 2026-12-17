// Razones de contraste de los PARES de tokens (auditoría de contraste, 29-nov-2026): calcula WCAG con los valores de app/ancora-tokens-v5.css (claro y oscuro) y falla si un par baja de su mínimo.
// Se amplía en cada tanda de la auditoría (botones apagados, bordes de control, color de equipo…). Solo colores opacos: un token con alfa se compone sobre su fondo.
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), css = fs.readFileSync(path.join(R, 'app/ancora-tokens-v5.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
const bloque = ini => { const i = css.indexOf(ini); assert.ok(i >= 0, 'no está el bloque ' + ini); let d = 0, j = css.indexOf('{', i); const a = j; for (; j < css.length; j++) { if (css[j] === '{') d++; else if (css[j] === '}' && --d === 0) break } return css.slice(a + 1, j) }
const vars = b => Object.fromEntries([...b.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]))
const CLARO = vars(bloque(':root{')), OSCURO = vars(bloque(':root:not([data-theme="light"])'))
const rgb = h => { const m = h.match(/^#([0-9a-f]{6})$/i); assert.ok(m, 'color no opaco: ' + h); const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] }
const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) }
const razon = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const val = (tema, v) => { const m = tema === 'claro' ? { ...CLARO } : { ...CLARO, ...OSCURO }; const x = m[v]; assert.ok(x, `${tema}: falta ${v}`); return x }
// [primer plano, fondo, mínimo, para qué]
const PARES = [
  ['--anc-ink', '--anc-panel-solid', 4.5, 'texto principal sobre tarjeta'], ['--anc-ink', '--anc-bg', 4.5, 'texto principal sobre la página'],
  ['--anc-ink-2', '--anc-panel-solid', 4.5, 'texto secundario sobre tarjeta'], ['--anc-ink-3', '--anc-panel-solid', 4.5, 'texto terciario sobre tarjeta'],
  ['--anc-ink-2', '--anc-sunk', 4.5, 'botón APAGADO (texto --anc-ink-2 sobre --anc-sunk), tanda 1'], ['--anc-ink', '--anc-sunk', 4.5, 'texto sobre fondo hundido'],
  ['--anc-ink-3', '--anc-sunk', 4.5, 'botón secundario APAGADO sobre fondo hundido, tanda 2'], ['--anc-ink-3', '--anc-bg', 4.5, 'botón secundario APAGADO sobre la página'],
  ['--anc-ink-2', '--anc-no-bg', 4.5, 'botón de peligro APAGADO (texto --anc-ink-2 sobre --anc-no-bg), tanda 2'],
  ['--anc-on-no', '--anc-no', 4.5, 'texto del botón de peligro sobre --anc-no, tanda 3 (oscuro era 2,5:1)'],
  ['--anc-ink-3', '--anc-panel-solid', 4.5, 'placeholder (--anc-ink-3) sobre tarjeta, tanda 3'],
  ['--anc-borde-control', '--anc-panel-solid', 3, 'borde de control (token nuevo, tanda 3B) sobre tarjeta'], ['--anc-borde-control', '--anc-bg', 3, 'borde de control sobre la página'], ['--anc-borde-control', '--anc-sunk', 3, 'borde de control sobre fondo hundido'],
  ['--anc-panel-solid', '--anc-ink', 4.5, 'opción elegida del selector (texto del color de la tarjeta sobre la pieza --anc-ink)'],
  // detalle de equipo en teléfono (diciembre 2026): ficha elegida, texto de error y etiqueta «Líder»
  ['--anc-on-accent', '--anc-accent', 4.5, 'ficha elegida del detalle de equipo (texto claro sobre --anc-accent)'], ['--anc-no', '--anc-bg', 4.5, 'texto de error (--anc-no) sobre la página'], ['--anc-no', '--anc-panel-solid', 4.5, 'texto de error (--anc-no) sobre tarjeta u hoja'],
  ['--anc-ink-2', '--anc-sunk', 4.5, 'etiqueta «Líder» y círculo de iniciales (--anc-ink-2 sobre --anc-sunk)'],
]
for (const tema of ['claro', 'oscuro']) for (const [fg, bg, min, para] of PARES) t(`${tema}: ${fg} sobre ${bg} ≥ ${min} · ${para}`, () => { const r = razon(val(tema, fg), val(tema, bg)); assert.ok(r >= min, `${r.toFixed(2)}:1 < ${min}`) })
const leer = f => fs.readFileSync(path.join(R, f), 'utf8').replace(/\s+/g, ' ')
t('tanda 1: la ficha de persona fija su color con --anc-ink SOLO en teléfono (≤768 px); «Guardar bloqueo» del rango usa el botón apagado legible con candado; «Termina» no se sale (minmax(0,1fr)); el botón del rango tiene etiqueta corta', () => {
  assert.match(leer('app/person-drawer.css'), /@media \(max-width:768px\)\{ \.anc-dHead, \.anc-dBody\{ color:var\(--anc-ink\); \}/)
  const d = leer('app/portal/_components/disponibilidad/Disponibilidad.tsx')
  assert.ok(d.includes('className={`anc-bt anc-bt--p ${bq.boton}`} style={{marginBottom:\'0.5rem\'}} onClick={()=>saveRange()}') && d.includes('<span className="anc-bt__txt">Guardar bloqueo</span>'))
  assert.ok(d.includes("telefono?'minmax(0,1fr) minmax(0,1fr)':'1fr 1fr'") && d.includes('<span className="anc-bt__txt">Bloquear un rango</span>') && !d.includes('(ej. vacaciones)</span>'))
  assert.match(leer('app/portal/_components/disponibilidad/bloqueo-telefono.module.css'), /\.boton:global\(\.anc-bt\):disabled\{ opacity:1; background:var\(--anc-sunk\); color:var\(--anc-ink-2\)/)
})
t('tanda 2: `.anc-bt:disabled` ya no usa `opacity`; primario (--anc-sunk + --anc-ink-2), secundario (aro + --anc-ink-3), peligro y hero con sus propios colores apagados; todo dentro de @media (max-width:768px)', () => {
  const b = leer('app/ancora-boton.css').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.ok(!/opacity\s*:/.test(b.replace('opacity:1 !important; background-color', 'background-color')), 'ancora-boton.css no debe usar opacity (salvo `opacity:1 !important` de la regla general de apagado, tanda 6: lo QUITA en los botones de fuera de .anc-bt)')
  assert.ok(b.includes('.anc-bt.anc-bt.anc-bt--p:disabled { background:var(--bt-p-off-bg, var(--anc-sunk)); color:var(--bt-p-off-fg, var(--anc-ink-2)); }'))
  assert.ok(b.includes('.anc-bt.anc-bt.anc-bt--s:disabled { background:transparent; color:var(--bt-s-off-fg, var(--anc-ink-3)); box-shadow:inset 0 0 0 1px var(--anc-ring); }'))
  assert.ok(b.lastIndexOf('@media (max-width:768px)') < b.indexOf(':disabled') && b.trim().endsWith('}'))
  assert.ok(leer('components/ventanas/ventanas.module.css').includes('--bt-p-off-bg:var(--anc-no-bg); --bt-p-off-fg:var(--anc-ink-2);'))
  assert.ok(leer('app/portal/_components/convocatorias/convocatorias.module.css').includes('--bt-p-off-bg:color-mix(in srgb, var(--anc-on-hero) 14%, transparent)'))
})
t('tanda 3A: --ancora-muted y placeholder dentro de @media (max-width:768px): claro #6B6B6B (≥ 4,5 sobre blanco y sobre #F2F1EE), oscuro blanco al 60 % (≥ 4,5 sobre #2C2C2C), placeholder = --anc-ink-3; el botón de peligro usa --anc-on-no', () => {
  const g = leer('app/globals.css'), i = g.indexOf('Contraste en TELÉFONO'), blq = g.slice(g.indexOf('@media (max-width:768px){', i))
  assert.ok(i > 0 && blq.includes(':root{ --ancora-muted:#6B6B6B; }') && blq.includes('.dark, [data-theme="dark"]{ --ancora-muted:rgba(255,255,255,0.6); }') && blq.includes('input::placeholder, textarea::placeholder{ color:var(--anc-ink-3); opacity:1; }'))
  assert.ok(blq.includes(':root:not([data-theme="light"]){ --ancora-muted:rgba(255,255,255,0.6); }'))
  assert.ok(razon('#6B6B6B', '#FFFFFF') >= 4.5 && razon('#6B6B6B', '#F2F1EE') >= 4.5)
  const sobre = (a, f, b) => '#' + [0, 1, 2].map(k => Math.round(rgb(f)[k] * a + rgb(b)[k] * (1 - a)).toString(16).padStart(2, '0')).join('')
  assert.ok(razon(sobre(0.6, '#FFFFFF', '#2C2C2C'), '#2C2C2C') >= 4.5)
  assert.ok(leer('components/ventanas/ventanas.module.css').includes('--bt-p-fg:var(--anc-on-no)'))
  for (const f of ['AdminsPanel', 'ChatModerationPanel', 'AvailabilityPanel']) { const x = leer(`components/${f}.tsx`); assert.ok(!x.includes("muted:'#AAAAAA'") && !x.includes("muted:'rgba(255,255,255,0.45)'") && x.includes("muted:'var(--ancora-muted)'"), f + ': el gris secundario debe salir del token --ancora-muted (en escritorio vale lo mismo que antes; en teléfono, el valor nuevo)') }
})
t('tanda 3B + borde aplicado: --anc-borde-control definido (claro y oscuro), --anc-rule queda decorativo; se usa SOLO en campos/fichas/«Cancelar la búsqueda»/tarjeta «+ Nuevo equipo» y su campo y siempre dentro de @media (max-width:768px)', () => {
  const tok = fs.readFileSync(path.join(R, 'app/ancora-tokens-v5.css'), 'utf8')
  assert.ok(/--anc-borde-control:#8C8C8C;/.test(tok) && (tok.match(/--anc-borde-control:#787878;/g) || []).length === 2 && /--anc-rule:#EBEBEB;/.test(tok))
  // El editor de canciones de ESCRITORIO es una superficie nueva solo ≥769 px: sus controles usan el borde de control (≥ 3:1) dentro de @media (min-width:769px). Son los únicos archivos con esa excepción (paso 1 y paso 2).
  const EDITOR_ESCRITORIO = ['components/canciones/escritorio/editor-escritorio.module.css', 'components/canciones/escritorio/paso-acordes.module.css', 'components/canciones/escritorio/paso-publicar.module.css']
  const usados = []; const rec = d => { for (const e of fs.readdirSync(path.join(R, d), { withFileTypes: true })) { const r = d + '/' + e.name; if (e.isDirectory()) { if (!/node_modules|\.next/.test(e.name)) rec(r) } else if (/\.(css|tsx?|js)$/.test(e.name) && r !== 'app/ancora-tokens-v5.css' && fs.readFileSync(path.join(R, r), 'utf8').includes('anc-borde-control')) usados.push(r) } }
  for (const d of ['app', 'components', 'lib']) rec(d)
  assert.deepEqual(usados.sort(), ['app/globals.css', 'app/portal/_components/perfil/invitacion-avisos.module.css', 'app/portal/_components/selector-equipos/selector-equipos.module.css', 'components/add-person-dialog.module.css', 'components/campos/campo-busqueda.module.css', 'components/canciones/escritorio/editor-escritorio.module.css', 'components/canciones/escritorio/paso-acordes.module.css', 'components/canciones/escritorio/paso-publicar.module.css', 'components/equipos/equipos.module.css', 'components/home/fecha-flujo.module.css', 'components/home/tira-dias.module.css', 'components/lider-movil/lider-movil.module.css', 'components/orden/hoja-bloque-orden.module.css', 'components/servicio-movil/lista.module.css', 'components/servicio-movil/pantallas.module.css', 'components/servicio-movil/plantillas.module.css', 'components/ui.module.css', 'components/ventanas/ventanas.module.css'], 'archivos que usan el borde de control')
  for (const f of usados) { const x = fs.readFileSync(path.join(R, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); let i = -1; while ((i = x.indexOf('--anc-borde-control', i + 1)) >= 0) { const m = x.lastIndexOf('@media', i); assert.ok(m >= 0 && (x.slice(m, m + 30).startsWith('@media (max-width:768px)') || (EDITOR_ESCRITORIO.includes(f) && x.slice(m, m + 30).startsWith('@media (min-width:769px)'))), `${f}: uso fuera de @media (max-width:768px)`) } }
  const l = f => leer(f)
  assert.ok(l('components/add-person-dialog.module.css').includes('.field input, .field select, .chip{ border-color:var(--anc-borde-control); }') && l('components/lider-movil/lider-movil.module.css').includes('.campo, .chip{ border-color:var(--anc-borde-control); }') && l('components/orden/hoja-bloque-orden.module.css').includes('.entrada{ border-color:var(--anc-borde-control); }') && l('components/campos/campo-busqueda.module.css').includes('.cancelar{ border-color:var(--anc-borde-control); }') && l('components/ui.module.css').includes('.input{ border-color:var(--anc-borde-control); }'))
  assert.ok(l('app/globals.css').includes('.anc-borde-ctl{ border-color:var(--anc-borde-control) !important; }') && true && (l('app/portal/_components/disponibilidad/Disponibilidad.tsx').match(/className="anc-borde-ctl"/g) || []).length === 3)
  // NO se toca: filas de menú ni buscadores de relleno (.compacto .campo / .campo de campo-busqueda sin la regla)
  assert.ok(!/\.compacto[^{]*\{[^}]*anc-borde-control/.test(l('components/campos/campo-busqueda.module.css')) && !/persona-celda|por-equipo/.test(l('components/campos/campo-busqueda.module.css')))
})
t('tanda 3C: en teléfono --anc-ink-3 oscuro = #B8B8B8 y --anc-ink-4 claro = #666666, ambos en @media (max-width:768px) (escritorio sin cambio); razones ≥ 4,5 sobre las superficies de campo y los fondos teñidos; ink-4 sigue por debajo de ink-3 y por encima del decorativo', () => {
  const tok = fs.readFileSync(path.join(R, 'app/ancora-tokens-v5.css'), 'utf8').replace(/\s+/g, ' ')
  assert.ok(tok.includes('@media (max-width:768px){ :root{ --anc-ink-4:#666666; } }'), 'ink-4 claro de teléfono')
  assert.ok(tok.includes('@media (max-width:768px) and (prefers-color-scheme:dark){ :root:not([data-theme="light"]){ --anc-ink-3:#B8B8B8; --anc-ink-4:#9E9E9E; } }'))
  assert.ok(tok.includes('@media (max-width:768px){ :root[data-theme="dark"]{ --anc-ink-3:#B8B8B8; --anc-ink-4:#9E9E9E; } }'))
  assert.equal(CLARO['--anc-ink-4'], '#737373'); assert.equal(OSCURO['--anc-ink-3'], '#A3A3A3') // escritorio: valores de siempre
  const mezcla = (bg, c, a) => { const b = rgb(bg); return '#' + b.map((v, i) => Math.round(v * (1 - a) + c[i] * a).toString(16).padStart(2, '0')).join('') }
  const GR = [120, 120, 128], BL = [255, 255, 255]
  const claras = ['#FFFFFF', '#FAFAFA', '#F5F5F5', mezcla('#FFFFFF', GR, .12), mezcla('#FFFFFF', GR, .16), mezcla('#FAFAFA', GR, .12), mezcla('#FAFAFA', GR, .16), mezcla('#FFFFFF', GR, .10), CLARO['--anc-ok-bg'], CLARO['--anc-pe-bg'], CLARO['--anc-no-bg']]
  for (const f of claras) assert.ok(razon('#666666', f) >= 4.5, `ink-4 claro sobre ${f}: ${razon('#666666', f).toFixed(2)}`)
  const O = { ...CLARO, ...OSCURO }, P = O['--anc-panel-solid']
  const oscuras = [O['--anc-bg'], O['--anc-sunk'], P, O['--anc-hover'], mezcla(P, BL, .07), mezcla(P, BL, .12), '#444444', O['--anc-ok-bg'], O['--anc-pe-bg'], O['--anc-no-bg'], '#' + [0x2B, 0x3A, 0x3B].map(v => v.toString(16).padStart(2, '0')).join('')]
  for (const f of oscuras) assert.ok(razon('#B8B8B8', f) >= 4.5, `ink-3 oscuro sobre ${f}: ${razon('#B8B8B8', f).toFixed(2)}`)
  assert.ok(razon('#666666', '#FFFFFF') < razon('#525252', '#FFFFFF') && razon('#666666', '#FFFFFF') > razon('#A3A3A3', '#FFFFFF'), 'ink-4 entre ink-3 y el gris decorativo')
  assert.ok(razon('#B8B8B8', P) < razon(O['--anc-ink-2'], P), 'ink-3 oscuro sigue por debajo de ink-2')
})
t('tanda 4: letra sobre el color de equipo (--anc-team-ink, solo teléfono): cada color con la letra de mayor razón entre #FAFAFA y #0A0A0A; los colores de equipo NO cambian; las tres piezas (monograma, cuadrito, palomita) la usan con fallback --anc-on-hero', () => {
  const tok = fs.readFileSync(path.join(R, 'app/ancora-tokens-v5.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ')
  assert.ok(tok.includes('@media (max-width:768px){ :root{ --anc-team-ink:var(--anc-on-hero); } [data-team="cobalto"], [data-team="violeta"]{ --anc-team-ink:var(--anc-on-hero); } [data-team="rosa"], [data-team="turquesa"], [data-team="cielo"], [data-team="naranja"]{ --anc-team-ink:#0A0A0A; } [data-team="fucsia"]{ --anc-team-ink:#000000; } }'), 'claro: cada color lleva su letra explícita (un [data-team] hijo heredaría la del ancestro)')
  assert.ok(tok.includes('@media (max-width:768px) and (prefers-color-scheme:dark){ :root:not([data-theme="light"]), :root:not([data-theme="light"]) [data-team]{ --anc-team-ink:#0A0A0A; } }') && tok.includes('@media (max-width:768px){ :root[data-theme="dark"], :root[data-theme="dark"] [data-team]{ --anc-team-ink:#0A0A0A; } }'))
  // colores de equipo: los de siempre (identidad)
  const base = { cobalto: '#2D67E4', rosa: '#E43F8B', violeta: '#824AE4', turquesa: '#16A7A3', cielo: '#15A5DD', naranja: '#F0772D', fucsia: '#C930C2' }
  for (const [k, v] of Object.entries(base)) assert.ok(tok.includes(`[data-team="${k}"]{ --anc-team-a:${v};`), 'cambió el color de equipo ' + k)
  const claro = { cobalto: '#FAFAFA', rosa: '#0A0A0A', violeta: '#FAFAFA', turquesa: '#0A0A0A', cielo: '#0A0A0A', naranja: '#0A0A0A', fucsia: '#000000' }
  const oscuro = { cobalto: '#4A7CE8', rosa: '#E43F8B', violeta: '#9667E8', turquesa: '#16A7A3', cielo: '#15A5DD', naranja: '#F0772D', fucsia: '#CE45C8' }
  for (const k of Object.keys(base)) {
    const mejor = Math.max(razon('#FAFAFA', base[k]), razon('#0A0A0A', base[k]))
    if (k !== 'fucsia') assert.ok(razon(claro[k], base[k]) === mejor, `${k} claro: la letra elegida no es la mejor de #FAFAFA/#0A0A0A`)
    assert.ok(razon(claro[k], base[k]) >= 4.5, `${k} claro: ${razon(claro[k], base[k]).toFixed(2)}`)
    assert.ok(razon('#0A0A0A', oscuro[k]) >= 4.5, `${k} oscuro: ${razon('#0A0A0A', oscuro[k]).toFixed(2)}`)
  }
  assert.ok(razon('#0A0A0A', base.fucsia) < 4.5 && razon('#FAFAFA', base.fucsia) < 4.5 && razon('#000000', base.fucsia) >= 4.5, 'fucsia claro: solo llega con negro puro (tanda 5)')
  assert.ok(razon('#FAFAFA', '#666666') >= 4.5 && razon('#0A0A0A', '#A3A3A3') >= 4.5, 'equipo sin color (neutro)')
  for (const f of ['components/home/home-admin-movil.module.css', 'components/servicio-movil/ficha.module.css', 'components/team-color.module.css']) assert.ok(leer(f).includes('color:var(--anc-team-ink, var(--anc-on-hero))'), f)
})
t('tanda 5: «Agregar» apagado sin opacity en teléfono (.btnPrimary de ui.module.css y .am-ad-agregar de admin-movil.css), interruptor apagado con aro --anc-ink-4 (≥ 3:1), todo en @media (max-width:768px)', () => {
  const ui = leer('components/ui.module.css'), i = ui.indexOf('tanda 5'); assert.ok(i > 0)
  assert.ok(ui.slice(i).includes('@media (max-width:768px){ .btnPrimary:disabled{ opacity:1; background:var(--anc-sunk); color:var(--anc-ink-2); box-shadow:none; }'))
  const am = leer('app/admin-movil.css'), j = am.indexOf('.am-ad-agregar:disabled{ opacity:1 !important; background:var(--anc-sunk) !important; color:var(--anc-ink-2) !important; }'); assert.ok(j > am.indexOf('@media (max-width:768px)'), 'dentro del @media del admin móvil')
  const sw = leer('components/library-access-switch.module.css'); assert.ok(sw.includes('@media (max-width:768px){ .sw{ box-shadow:inset 0 0 0 1.5px var(--anc-ink-4); } }'))
  for (const tema of ['claro', 'oscuro']) {
    const ink2 = val(tema, '--anc-ink-2'), sunk = val(tema, '--anc-sunk')
    assert.ok(razon(ink2, sunk) >= 4.5, `${tema}: «Agregar» apagado ${razon(ink2, sunk).toFixed(2)}`)
    const ink4 = tema === 'claro' ? '#666666' : val(tema, '--anc-ink-4')   // el de teléfono en claro; en oscuro no cambia
    for (const sup of ['--anc-panel-solid', '--anc-bg']) assert.ok(razon(ink4, val(tema, sup)) >= 3, `${tema}: aro del interruptor apagado sobre ${sup}`)
    assert.ok(razon(ink4, sunk) >= 3, `${tema}: pomo apagado sobre la pista`)
    assert.ok(razon(val(tema, '--anc-on-accent'), val(tema, '--anc-accent')) >= 3 && razon(val(tema, '--anc-accent'), val(tema, '--anc-panel-solid')) >= 3, `${tema}: interruptor encendido`)
  }
})
t('tanda 6: apagado sin opacity fuera de .anc-bt (regla general, solo teléfono), campos con borde de control, «Guardar como plantilla» con borde propio (EXCEPCIÓN al token global), × de «Borrar el texto», error en oscuro, días de otro mes', () => {
  const bt = leer('app/ancora-boton.css'), i = bt.indexOf('button:disabled:not(.anc-bt):not([data-team]):not([role="switch"]):not(:has(> svg:only-child)) { opacity:1 !important; background-color:var(--anc-sunk); color:var(--anc-ink-2); }')
  assert.ok(i > bt.indexOf('@media (max-width:768px)'), 'regla general de apagado dentro del @media del botón')
  for (const tema of ['claro', 'oscuro']) assert.ok(razon(val(tema, '--anc-ink-2'), val(tema, '--anc-sunk')) >= 4.5, `${tema}: apagado general`)
  for (const f of ['components/servicio-movil/lista.module.css', 'components/servicio-movil/pantallas.module.css']) assert.ok(leer(f).includes('@media (max-width:768px){ .entrada{ border-color:var(--anc-borde-control); } }'), f)
  // EXCEPCIÓN documentada: en «Guardar como plantilla» (fondos heredados #F2F1EE claro y #383838 oscuro) --anc-borde-control NO llega a 3:1 (2,9 claro / 2,7 oscuro): ahí se usa #858585
  assert.ok(razon(val('claro', '--anc-borde-control'), '#F2F1EE') < 3 && razon(val('oscuro', '--anc-borde-control'), '#383838') < 3, 'el token global no alcanza sobre esos fondos (por eso la excepción)')
  assert.ok(leer('components/servicio-movil/pantallas.module.css').includes('@media (max-width:768px){ .opcionApagada .opcionNombre, .opcionApagada .opcionAv{ opacity:1; color:var(--anc-ink-3); } }') && leer('components/servicio-movil/plantillas.module.css').includes('@media (max-width:768px){ .entrada{ border-color:var(--anc-borde-control); } }'))
  assert.ok(razon('#858585', '#F2F1EE') >= 3 && razon('#858585', '#383838') >= 3, 'borde propio de plantilla ≥ 3:1 sobre #F2F1EE y #383838')
  assert.ok(leer('app/globals.css').includes('@media (max-width:768px){ .anc-borde-plantilla{ border-color:#858585 !important; } }'))
  for (const f of ['components/ChecklistTool.tsx', 'components/ScheduleTool.tsx', 'components/OrdenDelServicio.tsx']) assert.ok(leer(f).includes('className="anc-borde-plantilla"'), f)
  assert.ok((leer('components/ScheduleTool.tsx').match(/className="anc-borde-plantilla"/g) || []).length === 2, 'Cronograma: guardar como y renombrar')
  const tok = fs.readFileSync(path.join(R, 'app/ancora-tokens-v5.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ')
  assert.ok(tok.includes('@media (max-width:768px){ :root{ --anc-borrar-disco:#8E8E93; } }') && tok.includes('--anc-borrar-disco:var(--anc-campo-borrar-bg); --anc-no-texto:#FF8A8A;') && leer('components/campos/campo-busqueda.module.css').includes('.borrarDisco{ background:var(--anc-borrar-disco, var(--anc-campo-borrar-bg)); }'))
  assert.ok(razon('#FFFFFF', '#8E8E93') >= 3, '× blanca sobre el disco (claro)')
  const mezcla2 = (bg, a) => { const b = rgb(bg); return '#' + b.map(v => Math.round(v * (1 - a) + 255 * a).toString(16).padStart(2, '0')).join('') }
  for (const campo of ['#2C2C2C', '#3B3B3B', '#363636']) assert.ok(razon('#1E1E1E', mezcla2(campo, .34)) >= 3, '× sobre el disco (oscuro) en ' + campo)
  assert.ok(razon('#FF8A8A', val('oscuro', '--anc-no-bg')) >= 4.5 && razon(val('claro', '--anc-no'), val('claro', '--anc-no-bg')) >= 4.5, 'texto de error ≥ 4,5:1')
  assert.ok(leer('components/ventanas/ventanas.module.css').includes('color:var(--anc-no-texto, var(--anc-no))'))
  assert.ok(leer('components/team-blocks-calendar.module.css').includes('.out{ color:var(--anc-ink-3); } .past.out{ opacity:1; }') && leer('components/home/tira-dias.module.css').includes('@media (max-width:768px){ .fuera{ opacity:1; } }'))
  for (const tema of ['claro', 'oscuro']) assert.ok(razon(val(tema, '--anc-ink-3'), val(tema, '--anc-panel-solid')) >= 4.5, `${tema}: días de otro mes`)
})
t('tanda 6 (cierre): «Agregar letra» en claro con #4060E8 y texto #FFFFFF (5,18:1), solo teléfono y solo ese botón; en oscuro se queda con --anc-campo-foco; --anc-campo-foco no cambia', () => {
  const tok = fs.readFileSync(path.join(R, 'app/ancora-tokens-v5.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ')
  assert.ok(tok.includes('@media (max-width:768px){ :root{ --anc-ficha-letra-bg:#4060E8; --anc-ficha-letra-fg:#FFFFFF; } }'))
  assert.equal((tok.match(/--anc-ficha-letra-bg:var\(--anc-campo-foco\); --anc-ficha-letra-fg:var\(--anc-on-accent\);/g) || []).length, 2, 'oscuro: los dos bloques conservan el azul y el texto de siempre')
  assert.ok(tok.includes('--anc-campo-foco:#4C6EF5;') && tok.includes('--anc-campo-foco:#8DA2FB;'), 'el azul de identidad no cambia')
  assert.ok(leer('app/songs-movil.css').includes('background:var(--anc-ficha-letra-bg, var(--anc-campo-foco)); color:var(--anc-ficha-letra-fg, var(--anc-on-accent));'))
  assert.ok(razon('#FFFFFF', '#4060E8') >= 4.5, 'claro: ' + razon('#FFFFFF', '#4060E8').toFixed(2))
  assert.ok(razon(val('oscuro', '--anc-on-accent'), '#8DA2FB') >= 4.5, 'oscuro sin cambio')
})
console.log(`${n} comprobaciones OK`)
