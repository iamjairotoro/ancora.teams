// La invitación a activar los avisos al entrar (portal, teléfono): CUÁNDO se muestra (solo con la app instalada, con sesión, permiso aún «default»…), el «Ahora no» (7 días, máximo dos veces), la ayuda de
// iPhone sin instalar (una sola vez) y lo que se recuerda en el dispositivo. Lógica pura, sin pantalla ni red: NO envía ningún aviso. Correr: `node tests/portal/avisos-invitacion.test.js`
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), Module = require('module')
const RAIZ = path.resolve(__dirname, '..', '..'), ts = require(path.join(RAIZ, 'node_modules', 'typescript'))
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022' } }).outputText, file)
const origResolve = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { return req.startsWith('@/') ? origResolve.call(this, path.join(RAIZ, req.slice(2) + '.ts'), ...r) : origResolve.call(this, req, ...r) }
const I = require(path.join(RAIZ, 'lib/push/invitacion.ts')), T = require(path.join(RAIZ, 'lib/textos/avisos.ts')).TEXTOS_AVISOS
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
const DIA = 86400000, AHORA = Date.UTC(2026, 11, 16, 15)
const E = o => ({ telefono: true, sesion: true, instalada: true, esIOS: true, soportado: true, sinClave: false, permiso: 'default', activadas: false, ...o }), M = o => ({ ...I.memoriaVacia(), ...o })
console.log('la invitación a los avisos')
t('se muestra la tarjeta: teléfono, con sesión, instalada, con soporte y clave, permiso «default», sin suscripción', () => assert.equal(I.queMostrar(E(), M(), AHORA), 'tarjeta'))
t('no se muestra si falta cualquiera de esas condiciones (escritorio, sin sesión, sin soporte, sin clave, ya decidió —aceptó o rechazó—, ya está activada, o aún no se sabe el permiso)', () => {
  for (const o of [{ telefono: false }, { sesion: false }, { soportado: false }, { sinClave: true }, { permiso: 'granted' }, { permiso: 'denied' }, { activadas: true }, { permiso: null }]) assert.equal(I.queMostrar(E(o), M(), AHORA), null, JSON.stringify(o)) })
t('Android o navegador (no iPhone), aunque no esté «instalada»: la misma tarjeta con el mismo botón', () => assert.equal(I.queMostrar(E({ esIOS: false, instalada: false }), M(), AHORA), 'tarjeta'))
t('iPhone sin instalar (Safari): NUNCA la tarjeta del permiso; la ayuda para agregar la app, una sola vez', () => {
  const s = E({ instalada: false }); assert.equal(I.queMostrar(s, M(), AHORA), 'ayuda-safari'); assert.equal(I.queMostrar(s, I.conAyudaVista(M()), AHORA), null, 'ya la vio'); assert.equal(I.queMostrar({ ...s, soportado: false, sinClave: true }, M(), AHORA), 'ayuda-safari', 'en Safari no hay PushManager y es normal')
  assert.equal(I.queMostrar({ ...s, telefono: false }, M(), AHORA), null); assert.equal(I.queMostrar({ ...s, sesion: false }, M(), AHORA), null) })
t('«Ahora no»: no vuelve en cada apertura; a los 7 días se ofrece otra vez; tras el segundo «Ahora no» ya no se ofrece más', () => {
  const uno = I.conAhoraNo(M(), AHORA); assert.deepEqual([uno.ahoraNo, uno.ultimo], [1, AHORA])
  for (const dt of [0, 1000, DIA, 6 * DIA + 23 * 3600000]) assert.equal(I.queMostrar(E(), uno, AHORA + dt), null, `a los ${dt} ms`)
  assert.equal(I.queMostrar(E(), uno, AHORA + 7 * DIA), 'tarjeta', 'a los 7 días'); const dos = I.conAhoraNo(uno, AHORA + 8 * DIA); assert.equal(dos.ahoraNo, 2)
  for (const dt of [8 * DIA, 30 * DIA, 400 * DIA]) assert.equal(I.queMostrar(E(), dos, AHORA + dt), null) })
t('un «Ahora no» sin fecha (dato dañado) no se vuelve a ofrecer', () => assert.equal(I.queMostrar(E(), M({ ahoraNo: 1, ultimo: null }), AHORA + 99 * DIA), null))
t('«Ahora no» no afecta la ayuda de Safari ni al revés', () => { assert.equal(I.conAhoraNo(M(), AHORA).ayudaSafariVista, false); assert.equal(I.conAyudaVista(M()).ahoraNo, 0) })
t('la memoria se guarda por persona en el dispositivo y se lee a salvo de datos dañados o de que no haya almacenamiento', () => {
  const datos = {}, a = { getItem: k => (k in datos ? datos[k] : null), setItem: (k, v) => { datos[k] = v } }
  I.guardarMemoria(a, 'ana', I.conAhoraNo(M(), AHORA)); assert.deepEqual(I.leerMemoria(a, 'ana'), { ahoraNo: 1, ultimo: AHORA, ayudaSafariVista: false }); assert.deepEqual(I.leerMemoria(a, 'beto'), I.memoriaVacia(), 'otra persona en el mismo teléfono empieza de cero')
  for (const malo of ['{', 'null', '[]', '{"ahoraNo":-3,"ultimo":"x","ayudaSafariVista":1}', '{"ahoraNo":1.5}']) { datos['anc.avisos.zoe'] = malo; const m = I.leerMemoria(a, 'zoe'); assert.ok(Number.isInteger(m.ahoraNo) && m.ahoraNo >= 0 && (m.ultimo === null || Number.isFinite(m.ultimo)) && typeof m.ayudaSafariVista === 'boolean', malo) }
  assert.deepEqual(I.leerMemoria(null, 'ana'), I.memoriaVacia()); I.guardarMemoria(null, 'ana', M()); I.guardarMemoria({ getItem: () => null, setItem: () => { throw new Error('lleno') } }, 'ana', M()) })
t('los textos: tuteo, cortos, y el de «rechazado» dice dónde se activa', () => {
  assert.equal(T.activar, 'Activar avisos'); assert.equal(T.ahoraNo, 'Ahora no'); assert.equal(T.listo, 'Listo, te avisaremos'); assert.ok(/Ajustes/.test(T.perfilRechazado) && /Notificaciones/.test(T.perfilRechazado)); assert.ok(T.tarjetaTexto.length < 60)
  assert.ok(!/\bvos\b|\busted\b|tenés|activá/i.test(Object.values(T).join(' '))) })
t('el hook expone el permiso real del navegador (se lee al abrir y se actualiza al pedirlo)', () => {
  const h = fs.readFileSync(path.join(RAIZ, 'app/portal/_components/perfil/usePush.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
  assert.ok(/setPermiso\('Notification' in window \? Notification\.permission : null\)/.test(h) && /if \(r\.permiso\) setPermiso\(r\.permiso\)/.test(h) && /return \{[^}]*\bpermiso\b[^}]*\}/.test(h)) })
t('la franja compacta: una fila (campana · título y una línea · «Activar» y «×» = «Ahora no» con su etiqueta); «Activando…» bloquea los dos; error con «Intentar de nuevo»; «Listo, te avisaremos»; la ayuda de Safari con sus tres pasos; solo teléfono, solo tokens', () => {
  const sc = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), c = sc(fs.readFileSync(path.join(RAIZ, 'app/portal/_components/perfil/InvitacionAvisos.tsx'), 'utf8')), css = fs.readFileSync(path.join(RAIZ, 'app/portal/_components/perfil/invitacion-avisos.module.css'), 'utf8')
  assert.equal(T.activarCorto, 'Activar'); assert.equal(T.tarjetaTexto, 'Para enterarte cuando te convoquen.')
  assert.ok(/className=\{ui\.activar\} disabled=\{ocupado\} aria-label=\{fase === 'inicio' \? T\.activar : undefined\} onClick=\{onActivar\}>\{ocupado \? T\.activando : fase === 'fallo' \? T\.reintentar : T\.activarCorto\}/.test(c), 'botón corto «Activar»')
  assert.ok(/className=\{ui\.cerrar\} disabled=\{ocupado\} aria-label=\{T\.ahoraNo\} onClick=\{onAhoraNo\}><X size=\{18\}/.test(c), '«×» con la etiqueta «Ahora no» y bloqueada mientras activa')
  assert.ok(/fase === 'listo'\) return[\s\S]*?role="status"[\s\S]*?T\.listo/.test(c) && /role="alert" className=\{ui\.error\}>\{T\.sinPermiso\}/.test(c) && /role="alert" className=\{ui\.error\}>\{T\.fallo\}/.test(c), 'confirmación y errores anunciados')
  assert.ok(/T\.ayudaPaso1[\s\S]*T\.ayudaPaso2[\s\S]*T\.ayudaPaso3/.test(c) && /onClick=\{onEntendido\}>\{T\.entendido\}/.test(c), 'ayuda con tres pasos')
  assert.ok(/\.cerrar\{[^}]*width:max\(44px, 2\.75rem\)[^}]*height:max\(44px, 2\.75rem\)/.test(css) && /\.activar\{[^}]*min-height:max\(44px, 2\.75rem\)/.test(css) && /\.icono\{[^}]*width:2\.5rem; height:2\.5rem; border-radius:50%; background:var\(--anc-sunk\)/.test(css), '44 px de zona táctil y círculo de 40 px de fondo suave')
  assert.ok(/\.franja\{ display:none; \}\s*@media \(max-width:768px\)\{\s*\.franja\{ display:flex;/.test(css), 'solo teléfono (escondida por omisión)')
  assert.ok(!/min-height:\s*(?!max\(44px)[^;}]*;[^}]*\.franja|\.franja\{[^}]*(min-height|margin:\s*[^0;])/.test(css) && /\.franja\{[^}]*margin:0;/.test(css), 'sin alto mínimo ni márgenes: la separación la pone el contenedor')
  assert.ok(/\.titulo\{[^}]*font-size:var\(--fs-p9375rem\); font-weight:var\(--w-medio\)/.test(css) && /\.texto\{[^}]*font-size:var\(--fs-p8125rem\)[^}]*var\(--anc-ink-3\)/.test(css), 'título 15 px medio; texto 13 px gris')
  assert.ok(/\.franja\{[^}]*border:1px solid var\(--anc-borde-control\)/.test(css) && /\.activar\{[^}]*background:var\(--anc-accent\)/.test(css), 'borde de control y botón principal')
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgb\(|font-weight:\s*(600|700|800)/.test(css), 'solo tokens y nada en negrita fuerte') })
t('Perfil con el permiso rechazado: una nota breve con dónde activarlo (sin interruptor que no podría funcionar); no hay nada que insista en cada apertura', () => {
  const sc = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1'), p = sc(fs.readFileSync(path.join(RAIZ, 'app/portal/_components/perfil/Perfil.tsx'), 'utf8'))
  assert.ok(/if \(push\.permiso === 'denied' && !push\.activadas\) return info\(TEXTOS_AVISOS\.perfilRechazado\)/.test(p), 'la nota va antes del interruptor'); assert.ok(p.indexOf("push.permiso === 'denied'") < p.indexOf('role="switch"'))
  assert.ok(/Ajustes de tu iPhone[\s\S]*Notificaciones[\s\S]*Ancora Teams/.test(T.perfilRechazado), 'el nombre de la app como aparece en el iPhone') })
console.log(`\n${n} comprobaciones OK`)
