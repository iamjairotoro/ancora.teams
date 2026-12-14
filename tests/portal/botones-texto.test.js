// Botones de texto restantes · estilo nuevo (anc-bt, app/ancora-boton.css), solo teléfono. Cada grupo agrega sus casos aquí. La medición en un navegador real está en tests/e2e-menus/botones-texto.js.
// Grupo (b): botones con ícono claro — Añadir (Plus), Gestionar equipo(s) (SlidersHorizontal), Cerrar sesión (LogOut), Agregar canción y Agregar persona (Plus).
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), leer = f => fs.readFileSync(path.join(R, f), 'utf8'), sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, ''), plano = t => sinCom(t).replace(/\s+/g, ' ')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('botones de texto · estilo nuevo')
const bt = (v, ico, txt) => `className="anc-bt anc-bt--${v}"`
const boton = (cl, icono, texto) => new RegExp(`<button[^>]*${cl}[\\s\\S]*?><${icono} className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">${texto}</span></button>`)

t('Añadir (Orden del servicio): botón primario (negro) con Plus; el CSS del botón antiguo (píldora negra de 44 px) se fue y queda solo lo que ocupa junto al «⋯»', () => {
  const x = plano(leer('components/orden/OrdenTelefono.tsx')), c = plano(leer('components/orden/orden-telefono.module.css'))
  assert.match(x, /className=\{`\$\{ui\.anadir\} anc-bt anc-bt--p`\} onClick=\{onAnadir\}><Plus className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">\{T\.anadir\}<\/span>/)
  assert.ok(c.includes('.anadir{ flex:1; min-width:0; }') && !/\.anadir:focus-visible/.test(c)) })
t('Checklist del líder: «Añadir ítem» es la última fila de la caja de ítems de cada bloque (mockup «Checklist mejorado»: Plus + texto, fila de 44 px o más con línea superior); «Nuevo bloque en …» es un botón de borde punteado con Plus (mockup)', () => {
  const x = plano(leer('components/servicio-movil/ChecklistLider.tsx')), c = plano(leer('components/servicio-movil/checklist-lider.module.css'))
  assert.ok(/className=\{ui\.anadir\}/.test(x) && /<Plus size=\{20\} strokeWidth=\{2\} aria-hidden="true" \/>\{T\.anadirItem\}/.test(x))
  assert.match(x, /<button type="button" className=\{ui\.nuevoBloque\}[\s\S]*?>\s*<Plus size=\{20\} strokeWidth=\{2\} aria-hidden="true" \/>\{nuevoBloqueEn\(p\.nombre\)\}<\/button>/)
  assert.ok(/\.anadir\{[^}]*min-height:max\(44px, 3\.5rem\)/.test(c) && /\.nuevoBloque\{[^}]*border:1px dashed/.test(c) && !/\.pie\{/.test(c)) })
t('Bloquear un rango de fechas (Disponibilidad): en teléfono un botón secundario con Plus y etiqueta corta «Bloquear un rango» (la larga se recortaba a 320 px; auditoría de contraste, tanda 1) (el «+» deja de ser un carácter); en escritorio, el botón de siempre con su «+» escrito', () => {
  const x = plano(leer('app/portal/_components/disponibilidad/Disponibilidad.tsx'))
  assert.match(x, /\{telefono \? <button ref=\{rangoBtnRef\} type="button" className="anc-bt anc-bt--s" onClick=\{[\s\S]*?\}><Plus className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">Bloquear un rango<\/span><\/button> : <button ref=\{rangoBtnRef\} type="button" className=\{ui\.rango\}/)
  assert.match(x, /\+ Bloquear un rango de fechas \(ej\. vacaciones\)/); assert.ok(/const telefono = useTelefonoYa\(\)/.test(x) && /import \{ useTelefonoYa \} from '@\/lib\/useTelefonoYa'/.test(x)) })
t('Gestionar equipo del líder: botón secundario con SlidersHorizontal; la cabecera de «Voluntarios» deja que baje a su propia línea (flex-wrap) en vez de apretar el título; ya no existe el enlace .enlaceGestionar', () => {
  const x = plano(leer('components/lider-movil/EquipoPropio.tsx')), c = plano(leer('components/servicio-movil/pantallas.module.css')), l = plano(leer('components/lider-movil/lider-movil.module.css'))
  assert.match(x, /accionVoluntarios=\{<button type="button" className="anc-bt anc-bt--s" onClick=\{\(\) => irA\('equipo', equipo\.id\)\}><SlidersHorizontal className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">\{TS\.gestionarEquipo\}<\/span><\/button>\}/)
  assert.ok(c.includes('.cabSeccion{ display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:0.5rem; }') && !/enlaceGestionar/.test(l)) })
t('Cerrar sesión (Perfil): en teléfono un botón secundario con LogOut fuera de la tarjeta; en escritorio, la fila de siempre dentro de su tarjeta', () => {
  const x = plano(leer('app/portal/_components/perfil/Perfil.tsx'))
  assert.match(x, /\{telefono \? <button type="button" className="anc-bt anc-bt--s" onClick=\{cerrarSesion\} onPointerEnter=\{precargarSupabase\} onFocus=\{precargarSupabase\} onTouchStart=\{precargarSupabase\}><LogOut className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">Cerrar sesión<\/span><\/button> : <div className=\{ui\.tarjeta\}> <button type="button" className=\{`\$\{ui\.fila\} \$\{ui\.centrada\}`\} onClick=\{cerrarSesion\} onPointerEnter=\{precargarSupabase\} onFocus=\{precargarSupabase\} onTouchStart=\{precargarSupabase\}><LogOut size=\{18\} aria-hidden="true" \/>Cerrar sesión<\/button> <\/div>\}/) })
t('Cerrar sesión (Admin): en teléfono botón secundario con LogOut al final de la pantalla que conserva su color de aviso (--anc-no) con la variable del botón --bt-s-fg; en escritorio (esta pantalla también se ve ahí) la fila de lista de siempre, sin cambios', () => {
  const x = plano(leer('components/admin-movil/PantallaAdmin.tsx')), c = plano(leer('components/admin-movil/pantalla-admin.module.css'))
  assert.match(x, /\{telefono \? <button type="button" className=\{`anc-bt anc-bt--s \$\{ui\.salirBt\}`\} onClick=\{onSignOut\}><LogOut className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">\{T\.cerrarSesion\}<\/span><\/button> : <div className=\{ui\.lista\}> <button type="button" className=\{`\$\{ui\.fila\} \$\{ui\.salir\}`\} onClick=\{onSignOut\}> <LogOut size=\{20\} strokeWidth=\{1\.75\} aria-hidden="true" \/><span className=\{ui\.ftxt\}><span className=\{ui\.ft\}>\{T\.cerrarSesion\}<\/span><\/span> <\/button> <\/div>\}/)
  assert.ok(/const telefono = useTelefonoYa\(\)/.test(x) && c.includes('.salirBt{ --bt-s-fg:var(--anc-no); }') && c.includes('.salir{ color:var(--anc-no); }')) })
t('Cerrar sesión (líder sin acceso, ×3): botón primario con LogOut en lugar del botón con estilos escritos en línea; estas páginas solo existen en teléfono (en escritorio redirigen a /home)', () => {
  for (const f of ['personas', 'resumen', 'servicios']) {
    const x = plano(leer(`app/home/${f}/page.tsx`)); assert.match(x, /<button type="button" className="anc-bt anc-bt--p" onClick=\{salir\}><LogOut className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">Cerrar sesión<\/span><\/button>/)
    assert.ok(/import \{ LogOut \} from 'lucide-react'/.test(x) && !/onClick=\{salir\} style=/.test(x)); assert.ok(/telefono === false\) router\.replace\('\/home'\)/.test(x), 'en escritorio redirige: el cambio no se ve ahí') } })
t('Agregar canción (Canciones del admin): en teléfono botón primario con Plus; en escritorio, el botón de siempre con su «+» escrito', () => {
  const x = plano(leer('components/canciones/SongList.tsx'))
  assert.match(x, /\{telefono \? <button type="button" className="anc-bt anc-bt--p" onClick=\{p\.onAdd\}><Plus className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">Agregar canción<\/span><\/button> : <button className="anc-btn anc-btn--accent" onClick=\{p\.onAdd\}>\+ Agregar canción<\/button>\}/) })
t('Agregar persona (líder, dos pantallas): botón primario con Plus (ya lo llevaban en una; la otra no tenía ícono)', () => {
  assert.ok(/<button type="button" className="anc-bt anc-bt--p anc-bt--c" onClick=\{p\.onAgregar\}/.test(plano(leer('components/equipos/DetalleEquipoTelefono.tsx'))), '«Agregar» de Gestionar equipo (también el del líder: GestionarEquipoLider usa esta pantalla)')
  assert.match(plano(leer('components/lider-movil/PersonasEquipoPropio.tsx')), boton('anc-bt anc-bt--p', 'Plus', '\\{TP\\.agregar\\}')) })
t('no se inventó ningún ícono: solo Plus, SlidersHorizontal y LogOut (más la X de «Cancelar» desde el grupo e y el Lock de «Bloquear fecha»), que ya usaban estas pantallas', () => {
  const archivos = ['components/orden/OrdenTelefono.tsx', 'components/servicio-movil/ChecklistLider.tsx', 'app/portal/_components/disponibilidad/Disponibilidad.tsx', 'components/lider-movil/EquipoPropio.tsx', 'app/portal/_components/perfil/Perfil.tsx', 'components/admin-movil/PantallaAdmin.tsx', 'components/canciones/SongList.tsx']
  const usados = new Set(); for (const f of archivos) for (const m of leer(f).matchAll(/<(\w+) className="anc-bt__ico"/g)) usados.add(m[1]); assert.deepEqual([...usados].sort(), ['Lock', 'LogOut', 'Plus', 'SlidersHorizontal', 'X'])  /* la X llega con el grupo (e): «Cancelar» de la hoja del equipo del líder; el candado (Lock, ya existente en la app) llega con la hoja «Bloquear fecha» de Disponibilidad (29 nov 2026): Disponibilidad.tsx es uno de estos archivos */ })

// Grupo (c): pastillas de herramientas del equipo → cuadrícula de 2 columnas de botones secundarios con su ícono; «Añadir herramienta» en fila ancha con Plus.
t('Herramientas del equipo (VistaEquipo): botones secundarios con su ícono en cuadrícula de 2 columnas; la herramienta de solo lectura es un <span> con la misma forma; «Añadir» es una ficha más (una celda, ya no ocupa la fila entera)', () => {
  const x = plano(leer('components/servicio-movil/VistaEquipo.tsx')), c = plano(leer('components/servicio-movil/pantallas.module.css')), i = plano(leer('components/servicio-movil/iconos.tsx'))
  assert.match(x, /<button key=\{t\.clave\} type="button" className=\{`\$\{ui\.fichaHerr\} anc-bt anc-bt--s`\} onClick=\{[\s\S]*?\}><IconoHerramienta tipo=\{t\.tipo\} className="anc-bt__ico" \/><span className="anc-bt__txt">\{t\.nombre\}<\/span><\/button>/)
  assert.match(x, /<span key=\{t\.clave\} className=\{`\$\{ui\.fichaHerr\} \$\{ui\.fichaHerrQuieta\} anc-bt anc-bt--s`\}><IconoHerramienta tipo=\{t\.tipo\} className="anc-bt__ico" \/><span className="anc-bt__txt">\{t\.nombre\}<\/span><\/span>/)
  assert.match(x, /\{p\.onAnadirHerramienta && <button type="button" className=\{`\$\{ui\.fichaHerr\} \$\{ui\.fichaHerrAnadir\} anc-bt anc-bt--s`\} onClick=\{p\.onAnadirHerramienta\}><Plus className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">\{T\.anadirHerramienta\}<\/span><\/button>\}/)
  assert.ok(c.includes('.fichasHerr{ display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--anc-btn-sep); }') && c.includes('.fichaHerrAnadir{ min-width:0; }') && !c.includes('grid-column:1 / -1') && c.includes('.fichaHerr svg{ color:var(--anc-modo-ink); }'))
  assert.ok(!/\.fichaHerr\{/.test(c), 'la píldora antigua (.fichaHerr) se fue: la forma ahora la da anc-bt')
  assert.ok(/className\?: string/.test(i) && /const p = \{ size, className,/.test(i), 'IconoHerramienta acepta la clase del ícono del botón') })
t('VistaEquipo solo se usa en las pantallas de teléfono (admin y líder): la cuadrícula no toca el escritorio', () => {
  for (const f of ['components/servicio-movil/PantallaEquipo.tsx', 'components/lider-movil/EquipoPropio.tsx', 'components/lider-movil/EquipoAjeno.tsx']) assert.ok(/VistaEquipo/.test(leer(f))) })

// Grupo (d): el selector «Este mes · 3 meses · Este año» del Resumen del líder usa el componente Segmentado (sin ícono), igual que los demás selectores.
t('Resumen del líder: el periodo es un Segmentado sin ícono (las pastillas de equipo de arriba se quedan); se fueron los estilos propios .segmentos/.segmento y su aria-pressed', () => {
  const x = plano(leer('components/lider-movil/ResumenLider.tsx')), c = plano(leer('components/lider-movil/lider-movil.module.css'))
  assert.match(x, /import Segmentado from '@\/app\/portal\/_components\/segmentado\/Segmentado'/)
  assert.match(x, /<Segmentado opciones=\{PERIODOS\.map\(p => \(\{ valor: p\.clave, texto: p\.texto \}\)\)\} valor=\{periodo\} onCambio=\{setPeriodo\} etiqueta=\{TR\.periodoEtiqueta\} \/>/)
  assert.ok(!/icono/.test(x.slice(x.indexOf('<Segmentado'), x.indexOf('<Segmentado') + 220)), 'sin ícono')
  assert.ok(/className=\{`\$\{ui\.pildora\}/.test(x), 'las pastillas de equipo se quedan'); assert.ok(!/segmento/.test(c) && !/segmento/.test(x.replace(/Segmentado/g, '')))
  assert.ok(/ResumenLider/.test(leer('app/home/resumen/page.tsx')) && /telefono === false\) router\.replace\('\/home'\)/.test(leer('app/home/resumen/page.tsx')), 'solo teléfono: en escritorio la página redirige') })

// Grupo (e): pares de botones de formularios y hojas. Confirmar/Guardar/Listo = Check; Cancelar/Cerrar = X; Asignar, Abrir servicio, Generar enlace, Revocar y Copiar: sin ícono, texto centrado (--c).
t('Mis datos (Perfil): en teléfono Guardar (primario, Check) y Cancelar (secundario, X) apilados; en escritorio, los dos botones de siempre lado a lado', () => {
  const x = plano(leer('app/portal/_components/perfil/MisDatos.tsx')), c = plano(leer('app/portal/_components/perfil/perfil.module.css'))
  assert.match(x, /\{telefono \? <div className=\{ui\.accionesBt\}> <button type="submit" className="anc-bt anc-bt--p" disabled=\{guardando\}><Check className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">\{guardando \? 'Guardando…' : 'Guardar'\}<\/span><\/button> <button type="button" className="anc-bt anc-bt--s" onClick=\{\(\) => onCerrar\(false\)\} disabled=\{guardando\}><X className="anc-bt__ico" aria-hidden="true" \/><span className="anc-bt__txt">Cancelar<\/span><\/button> <\/div> : <div className=\{ui\.acciones\}> <button type="submit" className=\{`\$\{ui\.btn\} \$\{ui\.btnA\}`\}/)
  assert.ok(c.includes('.accionesBt{ display:flex; flex-direction:column; gap:var(--anc-btn-sep); }') && c.includes('.acciones{ display:flex; gap:0.5rem; }')) })
t('Listo y Asignar (hoja de posición, admin y líder): Listo primario con Check; Asignar secundario sin ícono, centrado y del ancho de su texto dentro de la fila', () => {
  for (const [f, T, A] of [['components/servicio-movil/HojasEquipo.tsx', 'T', 'T'], ['components/lider-movil/HojaPosicionLider.tsx', 'TS', 'TE']]) {
    const x = plano(leer(f))
    assert.ok(x.includes(`<button type="button" className="anc-bt anc-bt--p" style={{ marginTop: '0.875rem' }} onClick={() => cerrar()}><Check className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">{${T}.listo}</span></button>`), f + ' Listo')
    assert.ok(x.includes('className={`${ui.asignarBoton} anc-bt anc-bt--s anc-bt--c`}') && x.includes(`<span className="anc-bt__txt">{${A}.asignar}</span>`), f + ' Asignar') }
  const c = plano(leer('components/servicio-movil/pantallas.module.css'))
  assert.ok(c.includes('.asignarBoton.asignarBoton{ width:auto; flex:none; }') && !/(^|[ }])\.asignarBoton\{|\.asignarBoton:focus/.test(c)) })
t('Cancelar / Cerrar de las hojas (equipo del líder, agregar persona, ficha de persona, añadir y menú del Orden ×2): botón secundario con X', () => {
  const casos = [['components/lider-movil/EquipoPropio.tsx', 'ui.cancelarHoja', 'Cancelar', 1], ['components/lider-movil/HojaAgregarPersona.tsx', 'ui.cancelarHoja', 'Cancelar', 1], ['components/lider-movil/HojaPersona.tsx', 'ui.cancelarHoja', '{TP.cerrarFicha}', 1], ['components/orden/HojasOrden.tsx', 'ui.cancelar', '{T.cancelar}', 2]]
  for (const [f, cl, txt, n] of casos) { const x = plano(leer(f)), esperado = `<button type="button" className={\`anc-bt anc-bt--s \${${cl}}\`} onClick={() => cerrar()}><X className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">${txt}</span></button>`
    assert.equal(x.split(esperado).length - 1, n, f); assert.equal((x.match(/pantallas\.boton/g) || []).length, f.endsWith('EquipoPropio.tsx') ? 1 : 0, f + ': ya no usa la pastilla antigua (en EquipoPropio solo el «Notificar a N nuevos», el mismo botón del administrador)') } })
t('Enlace de acceso (ficha de persona): en teléfono Generar/Regenerar (primario) y Revocar (secundario) sin ícono y centrados, Copiar sin ícono, Cerrar con X; en escritorio los botones de siempre', () => {
  const x = plano(leer('components/persona/AccessLinkControl.tsx'))
  assert.ok(/const telefono = useTelefonoYa\(\)/.test(x))
  assert.ok(x.includes('className="anc-bt anc-bt--p anc-bt--c" disabled={busy || status.kind === \'loading\'} onClick={generate}>') && x.includes('className="anc-bt anc-bt--s anc-bt--c" disabled={busy} onClick={revoke}>'))
  assert.ok(x.includes('className="anc-bt anc-bt--p anc-bt--c" onClick={copy}>') && x.includes('<X className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">Cerrar</span>'))
  assert.ok(x.includes('className={styles.btn} disabled={busy || status.kind === \'loading\'} onClick={generate}>') && x.includes('className={`${styles.btn} ${styles.btnQuiet}`} disabled={busy} onClick={revoke}>Revocar</button>'), 'escritorio igual') })
t('Abrir servicio (Home del admin): botón primario centrado sin ícono con el color de acento de siempre; «Responder» del portal sigue con su botón de antes', () => {
  const f = plano(leer('components/servicio-movil/FichaServicio.tsx')), c = plano(leer('components/servicio-movil/ficha.module.css')), h = plano(leer('components/home/HomeAdminMovil.tsx'))
  assert.ok(f.includes('nuevo ? <button type="button" className={`anc-bt anc-bt--p anc-bt--c ${ui.responderBt}`} onClick={onClick}><span className="anc-bt__txt">{texto}</span></button> : <button type="button" className={ui.responder} onClick={onClick}>{texto}</button>'))
  assert.ok(c.includes('.responderBt{ --bt-p-bg:var(--anc-accent); --bt-p-fg:var(--anc-on-accent); }') && h.includes('<BotonResponder nuevo texto={T.abrirServicio}'))
  assert.ok(!/BotonResponder nuevo/.test(plano(leer('app/portal/_components/servicios/FichaPortal.tsx')))) })
t('el centrado sin ícono es una clase aparte (--c): los botones con ícono que ya existían no cambian de alineación', () => {
  const c = plano(leer('app/ancora-boton.css'))
  assert.ok(c.includes('.anc-bt.anc-bt.anc-bt--c { justify-content:center; }') && c.includes('justify-content:flex-start')) })

// Grupo (f): la ventana centrada (components/ventanas/VentanaCentrada.tsx) usa los botones nuevos. Solo teléfono: en escritorio confirmar()/avisar() siguen siendo los diálogos del navegador.
t('Ventana centrada: botones anc-bt apilados con el primario arriba (column-reverse: el orden del documento, el foco y Tab no cambian), el de peligro conserva su rojo, y ya no existen .boton/.primario', () => {
  const x = plano(leer('components/ventanas/VentanaCentrada.tsx')), c = plano(leer('components/ventanas/ventanas.module.css'))
  assert.ok(x.includes("className={`anc-bt ${b.primario ? 'anc-bt--p' : 'anc-bt--s'}${b.primario && b.peligro ? ` ${ui.peligroBtn}` : ''}${ic ? '' : ' anc-bt--c'}`}"))
  assert.ok(c.includes('.botones{ display:flex; flex-direction:column-reverse; gap:var(--anc-btn-sep);') && c.includes('.peligroBtn{ --bt-p-bg:var(--anc-no); --bt-p-fg:var(--anc-on-no);')/* motivo (contraste, tanda 2): la regla ahora también define --bt-p-off-bg/fg (el botón de peligro apagado), así que se comprueba el comienzo; tanda 3: el texto del botón de peligro pasa de --anc-on-hero a --anc-on-no (oscuro 2,5:1 → 5,9:1) */)
  assert.ok(!/(^|[ }])\.boton\{|(^|[ }])\.primario\{/.test(c)) })
t('Ventana centrada: Check solo en confirmar/guardar/aceptar/listo, X solo en cancelar/cerrar; «Eliminar», «Quitar», «Vaciar», «Archivar», «Notificar», «Continuar»… sin ícono y centrados (--c)', () => {
  const src = leer('components/ventanas/VentanaCentrada.tsx'), fn = src.slice(src.indexOf('export function iconoDeBoton'), src.indexOf("\nexport type TonoVentana"))
  const js = require(path.join(R, 'node_modules', 'typescript')).transpileModule(fn.replace('export function', 'function') + '\nmodule.exports = iconoDeBoton', { compilerOptions: { module: 'commonjs', target: 'es2022' } }).outputText
  const m = { exports: null }; new Function('module', js)(m); const f = m.exports
  for (const t of ['Guardar', 'Confirmar', 'Confirmo', 'Aceptar', 'Listo', ' guardar ']) assert.equal(f(t), 'check', t)
  for (const t of ['Cancelar', 'Cerrar']) assert.equal(f(t), 'x', t)
  for (const t of ['Eliminar', 'Quitar', 'Vaciar', 'Archivar', 'Notificar', 'Continuar', 'Reemplazar', 'Aplicar', 'Generar', 'Revocar', 'Actualizar', 'No puedo', 'Declinar', 'Aceptar aquí', 'Guardar plantilla']) assert.equal(f(t), null, t) })
t('Ventana centrada: el ancho, el foco inicial, Enter/Escape y el clic fuera NO cambian (el código de esos comportamientos y la regla del ancho siguen idénticos)', () => {
  const x = plano(leer('components/ventanas/VentanaCentrada.tsx')), c = plano(leer('components/ventanas/ventanas.module.css'))
  assert.ok(c.includes('.ventana{ box-sizing:border-box; width:min(calc(300px * var(--esc, 1)), 100%); padding:calc(20px * var(--esc, 1)) calc(18px * var(--esc, 1)) calc(16px * var(--esc, 1)); border-radius:calc(22px * var(--esc, 1));'))
  assert.ok(x.includes("ref.current?.querySelector<HTMLElement>('button')?.focus()") && x.includes('ref.current?.focus({ preventScroll: true })'), 'foco inicial')
  assert.ok(x.includes("if (e.key === 'Escape') { e.preventDefault(); cerrar(); return }") && x.includes("if (e.key !== 'Tab') return") && x.includes("querySelectorAll<HTMLElement>('button:not([disabled])')"), 'Escape y Tab')
  assert.ok(x.includes('onClick={e => { if (e.target === e.currentTarget) cerrar() }}'), 'clic fuera')
  assert.ok(x.includes("onClick={() => { if (controlada) { b.onClick(); return } b.antes?.(); cerrar(b.onClick) }}") && x.includes('disabled={(controlada && ocupado) || !!b.desactivado}') && x.includes("aria-busy={controlada && ocupado && b.primario ? true : undefined}"), 'botones: mismo clic, mismo bloqueo') })

// Grupo (g): hoja «Escribirle a…» (chats): la «✕» pasa a ser el ícono X en teléfono y el nombre de cada fila toma el peso de título (500 en teléfono).
t('«Escribirle a…»: en teléfono la ✕ es el ícono X (el carácter queda solo en escritorio) y el nombre de las filas usa --w-nombre (400 → 500 en teléfono; en escritorio --w-fuerte y --w-nombre valen 600, así que no cambia)', () => {
  const x = plano(leer('app/portal/_components/chats/HojaDirecto.tsx')), c = plano(leer('app/portal/_components/chats/chats.module.css')), tipo = leer('app/ancora-tipo.css')
  assert.ok(x.includes("{telefono ? <X size={20} aria-hidden=\"true\" /> : '✕'}") && /const telefono = useTelefonoYa\(\)/.test(x) && /import \{ X \} from 'lucide-react'/.test(x))
  assert.ok(/\.persona\{[^}]*font-weight:var\(--w-nombre\);/.test(c) && !/\.persona\{[^}]*--w-fuerte/.test(c))
  assert.ok(/--w-fuerte: 600;/.test(tipo) && /--w-nombre: 600;/.test(tipo) && /--w-nombre: 500;/.test(tipo), 'tokens: escritorio 600 y 600; teléfono 500') })

// Grupo (h): Cronograma (ScheduleTool) en teléfono: «Añadir ítem» secundario con Plus, paneles de plantilla con Guardar/Reemplazar (primarios), Agregar al final/Cancelar (secundarios), «×» de borrar fila solo ícono con el token de peligro y 44 px.
t('Cronograma: en teléfono (useTelefonoYa) «Añadir ítem» es anc-bt--s con Plus, los dos campos quedan en una fila y el botón debajo; el «+» gris de siempre queda solo en escritorio', () => {
  const x = plano(leer('components/ScheduleTool.tsx'))
  assert.ok(/const tel = useTelefonoYa\(\)/.test(x) && x.includes("import { useTelefonoYa } from '@/lib/useTelefonoYa'"))
  assert.ok(x.includes('<button type="button" className="anc-bt anc-bt--s" onClick={addItem} disabled={!newTexto.trim()}><Plus className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">Añadir ítem</span></button>'))
  assert.ok(x.includes('className="anc-btn anc-btn--accent" style={{opacity:newTexto.trim()?1:0.5, flexShrink:0}}><Plus size={13}/></button>'), 'el «+» de escritorio sigue igual') })
t('Cronograma: Guardar (primario, Check) y Cancelar (secundario, X) en «Guardar como plantilla» y al renombrar; Reemplazar (primario, Replace), Agregar al final (secundario, Plus) y Cancelar (secundario, X) al aplicar; cada uno con su rama de escritorio intacta', () => {
  const x = plano(leer('components/ScheduleTool.tsx'))
  for (const [v, ico, txt] of [['p', 'Check', 'Guardar'], ['s', 'X', 'Cancelar'], ['p', 'Replace', 'Reemplazar'], ['s', 'Plus', 'Agregar al final']]) assert.ok(x.includes(`className="anc-bt anc-bt--${v}"`) && new RegExp(`<${ico} className="anc-bt__ico" aria-hidden="true" /><span className="anc-bt__txt">${txt}</span>`).test(x), txt)
  assert.equal((x.match(/<Check className="anc-bt__ico"/g) || []).length, 2, 'Guardar en dos paneles (guardar como y renombrar)')
  assert.equal((x.match(/<X className="anc-bt__ico"/g) || []).length, 3, 'Cancelar en tres paneles')
  for (const viejo of ["style={{...btnDark, padding:'5px 10px', fontSize:11}}>Guardar</button>", "style={{...btnDark, flex:1}}>Reemplazar</button>", "style={{...input, flex:1, cursor:'pointer'}}>Agregar al final</button>", "style={{...btnDark, opacity:saveAsName.trim()?1:0.5}}>Guardar</button>"]) assert.ok(x.includes(viejo), 'escritorio: ' + viejo.slice(0, 40)) })
t('Cronograma: «×» de borrar fila y de cerrar el panel son solo ícono (X de 18), con 44 px de toque; borrar usa --anc-no (el rojo escrito a mano queda solo en escritorio); los botones .anc-bt del Cronograma recuperan su medida frente a `.am-h` (38 px, esquinas y texto de los tokens)', () => {
  const x = plano(leer('components/ScheduleTool.tsx')), c = plano(leer('components/schedule-telefono.module.css'))
  assert.ok(x.includes('className={ui.borrar} aria-label="Quitar ítem"><X size={18} aria-hidden="true"/>') && x.includes('className={ui.cerrar} aria-label="Cerrar"><X size={18} aria-hidden="true"/>'))
  assert.ok(x.includes("color:'#B91C1C'"), 'el rojo de escritorio no cambia')
  assert.ok(/\.borrar\{ color:var\(--anc-no\); \}/.test(c) && /min-width:max\(44px, 2\.75rem\); min-height:max\(44px, 2\.75rem\)/.test(c))
  assert.ok(/\.pila\.pila :global\(\.anc-bt\.anc-bt\)\{ min-height:var\(--anc-btn-alto\); min-width:0; border-radius:var\(--anc-btn-esq\) !important; font-size:var\(--fs-p9375rem\) !important; \}/.test(c))
  assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(c) && c.startsWith('@media (max-width:768px)') || /^@media \(max-width:768px\)/.test(c.trim()), 'solo teléfono y sin colores escritos') })

// Grupo (h2): Cronograma en teléfono: sin asa de arrastre; botones subir/bajar (ChevronUp/ChevronDown, 44 px) que intercambian con el vecino reutilizando reorder(). Motivo: el arrastre de HTML (`draggable`) no funciona con el dedo y el orden manual (sort_order) es el que manda.
t('Cronograma: en teléfono cada fila lleva subir/bajar (ChevronUp/Down, 44 px, deshabilitados en los extremos) en vez del asa y sin draggable; mover() reutiliza reorder() con el vecino; la fila de escritorio (asa + arrastre) queda idéntica', () => {
  const x = plano(leer('components/ScheduleTool.tsx')), c = plano(leer('components/schedule-telefono.module.css'))
  assert.ok(x.includes("import { Plus, X, Check, Replace, GripVertical, MoreHorizontal, Trash2, ChevronUp, ChevronDown } from 'lucide-react'"))
  assert.ok(x.includes('onClick={() => mover(item.id, -1)} disabled={idx === 0} className={ui.mover} aria-label="Subir ítem"><ChevronUp size={18} aria-hidden="true"/>'))
  assert.ok(x.includes('onClick={() => mover(item.id, 1)} disabled={idx === items.length - 1} className={ui.mover} aria-label="Bajar ítem"><ChevronDown size={18} aria-hidden="true"/>'))
  assert.ok(/function mover\(id: string, dir: -1 \| 1\) \{.*reorder\(id, vecino\.id\)/.test(x), 'mover reutiliza reorder con el vecino')
  const tel = x.slice(x.indexOf('className={ui.filaItem}'), x.indexOf(') : ( <div key={item.id} draggable'))
  assert.ok(tel.length > 100 && !tel.includes('draggable') && !tel.includes('GripVertical'), 'la fila de teléfono no lleva asa ni draggable')
  assert.ok(x.includes('draggable onDragStart={() => setDraggedId(item.id)}') && x.includes('<GripVertical size={14}/>'), 'escritorio conserva asa y arrastre')
  assert.ok(/\.mover\{[^}]*min-width:max\(44px, 2\.75rem\); min-height:max\(44px, 2\.75rem\)/.test(c) && /\.mover:disabled\{ opacity:\.3/.test(c)) })

// Grupo (i): Notas (FreeTextTool) en teléfono: el campo con el estilo de campo (--anc-sunk, esquinas de 12), más alto y sin el asa de redimensionar; el «⋯» y «Guardado» no cambian.
t('Notas: en teléfono (useTelefonoYa) el campo va en .caja/.campo (fondo --anc-sunk, 160 px de alto, sin resize) y el textarea de escritorio queda idéntico; el «⋯» (`menu`) y «Guardado» no se tocan', () => {
  const x = leer('components/FreeTextTool.tsx').replace(/\s/g, ''), c = plano(leer('components/free-text-telefono.module.css')), q = z => z.replace(/\s/g, '')
  assert.ok(/consttel=useTelefonoYa\(\)/.test(x) && x.includes(q('<div className={ui.caja}><textarea value={texto} onChange={e => onChange(e.target.value)} placeholder="Escribe aquí cualquier nota para este servicio..." rows={6} className={ui.campo} /></div>')))
  assert.ok(x.includes(q("style={{width:'100%', border:'none', outline:'none', resize:'vertical', padding:'12px 16px', fontSize:13, fontFamily:'inherit', color:C.txt, background:'var(--card-bg)', minHeight:120, boxSizing:'border-box'}} />")), 'el textarea de escritorio no cambia')
  assert.ok(x.includes(q('<span style={{fontSize:10, color:C.muted}}>{saved ? \'Guardado\' : \'Guardando...\'}</span>')) && x.includes('{menu}'), 'Guardado y el menú (⋯) no cambian')
  assert.ok(/^@media \(max-width:768px\)/.test(c.trim()) && /\.caja \.campo\{[^}]*min-height:calc\(160px \* var\(--esc, 1\)\)[^}]*resize:none; background:var\(--anc-sunk\); color:var\(--anc-ink\);/.test(c), 'campo de 160 px, sin asa, con tokens')
  assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(c), 'sin colores escritos') })
console.log(`${n} comprobaciones OK`)
