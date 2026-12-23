// A quién se puede convocar a un ensayo y quién viene marcado (lib/admin/convocarEnsayo.ts), y lo que la pantalla tiene que respetar. Datos inventados; no envía nada. Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')
const L = require(resolver(path.join(RAIZ, 'lib/admin/convocarEnsayo'))), { TEXTOS_ENSAYO: T } = require(resolver(path.join(RAIZ, 'lib/textos/ensayo')))
const p = (id, email = id + '@ejemplo.test') => ({ id, email })
const EQ = [{ id: 'pro', name: 'Alabanza de mentira', sort_order: 1, library_access: false }, { id: 'can', name: 'Otro nombre', sort_order: 9, library_access: true }, { id: 'bie', name: 'Bienvenida', sort_order: 2 }]
const banda = (member_id, team_id) => ({ member_id, team_position: { team_id } }), inv = (member_id, status, team_id = null, sent_at = 'x') => ({ member_id, status, team_id, sent_at })
const marcar = x => [...L.marcadosAlAbrir({ members: ['a', 'b', 'c', 'd'].map(i => p(i)), equipos: EQ, bandaDelServicio: [], invitacionesDelServicio: [], invitacionesDelEnsayo: [], ...x })].sort()

correr(async () => {
  await prueba('vienen marcadas solo las personas asignadas en el servicio a un equipo con acceso a la biblioteca: manda library_access, no el nombre; el resto de la nómina no', () => {
    assert.deepEqual(marcar({ bandaDelServicio: [banda('a', 'can'), banda('b', 'pro'), banda('c', 'bie'), banda('a', 'pro'), banda(null, 'can'), { member_id: 'd', team_position: null }] }), ['a']); assert.deepEqual(marcar({ bandaDelServicio: [{ member_id: 'b', team_position: [{ team_id: 'can' }] }] }), ['b']) })
  await prueba('sin servicio (o sin nómina) no viene nadie marcado', () => assert.deepEqual(marcar({}), []))
  await prueba('no viene marcado quien declinó en Alabanza; haber declinado en OTRO equipo no le quita la marca; una convocatoria antigua sin equipo sí cuenta', () => {
    const b = ['a', 'b', 'c', 'd'].map(i => banda(i, 'can')); assert.deepEqual(marcar({ bandaDelServicio: b, invitacionesDelServicio: [inv('a', 'declinado', 'can'), inv('b', 'declinado', 'pro'), inv('b', 'confirmado', 'can'), inv('c', 'declinado'), inv('d', 'declinado', 'pro')] }), ['b', 'd'])
    assert.deepEqual(marcar({ bandaDelServicio: b, invitacionesDelServicio: [inv('a', 'declinado'), inv('a', 'confirmado', 'can')] }), ['a', 'b', 'c', 'd'], 'con una respuesta vigente en Alabanza sigue marcada') })
  await prueba('no viene marcado quien ya está convocado al ensayo (haya respondido lo que sea); una convocatoria sin enviar no cuenta; sin correo, tampoco se marca', () => {
    const b = ['a', 'b', 'c', 'd'].map(i => banda(i, 'can')); assert.deepEqual(marcar({ bandaDelServicio: b, invitacionesDelEnsayo: [inv('a', 'pendiente'), inv('b', 'declinado'), inv('c', 'pendiente', null, null)] }), ['c', 'd'])
    assert.deepEqual(marcar({ bandaDelServicio: b, members: [p('a', ''), p('b', '  '), p('c', null), p('d')] }), ['d']) })
  await prueba('la lista: el equipo de la biblioteca primero, luego en su orden, «sin equipo» al final; quien está en varios sale una sola vez; están TODAS las personas', () => {
    const m = ['a', 'b', 'c', 'd'].map(i => p(i)), g = L.gruposParaConvocar(m, EQ, [{ member_id: 'a', team_id: 'pro' }, { member_id: 'a', team_id: 'can' }, { member_id: 'b', team_id: 'bie' }, { member_id: 'c', team_id: 'archivado' }])
    assert.deepEqual(g.map(x => [x.id, x.personas.map(y => y.id)]), [['can', ['a']], ['bie', ['b']], [null, ['c', 'd']]]); assert.equal(g.flatMap(x => x.personas).length, 4) })
  await prueba('los textos dicen a cuántas personas les llega y distinguen el reenvío', () => {
    assert.equal(T.recibiranCorreo(1), 'Recibirá correo 1 persona'); assert.equal(T.recibiranCorreo(3), 'Recibirán correo 3 personas'); assert.equal(T.recibiranCorreo(0), 'Nadie recibirá correo'); assert.equal(T.boton(3, 0), 'Enviar a 3 personas'); assert.equal(T.boton(0, 1), 'Volver a enviar a 1 persona'); assert.equal(T.boton(2, 1), 'Enviar a 2 y volver a enviar a 1') })
  await prueba('la pantalla: sin el campo antiguo de instrumentos, sin botón que marque a todos, con candado contra el doble toque, y separa nuevas de reenvíos', () => {
    const f = fs.readFileSync(path.join(RAIZ, 'components/EnsayoPanel.tsx'), 'utf8'); assert.ok(!/instrumentos|>Todos</.test(f)); assert.ok(!/setSelectedIds\(new Set\(members/.test(f)); assert.ok(/if\(enviando\.current \|\|/.test(f) && /enviando\.current = true/.test(f)); assert.ok(f.includes('{memberIds:nuevas, reenviarA:otraVez}'))
    assert.ok(!/instrumentos/.test(fs.readFileSync(path.join(RAIZ, 'app/api/send-ensayo-invites/route.ts'), 'utf8'))) })
  terminar()
})
