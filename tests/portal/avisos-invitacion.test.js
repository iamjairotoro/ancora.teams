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
  assert.ok(/setPermiso\('Notification' in window \? Notification\.permission : null\)/.test(h) && /setPermiso\(permisoNuevo\)/.test(h) && /return \{[^}]*\bpermiso\b[^}]*\}/.test(h)) })
console.log(`\n${n} comprobaciones OK`)
