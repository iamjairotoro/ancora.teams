// Lo último visto en el teléfono (lib/cache/guardado.ts + listaBlanca.ts): solo campos de la lista blanca; por cuenta; vence a los 7 días; con versión; se borra con cualquier escritura, 401/403 y cambio de cuenta; nada en escritorio.
// Datos inventados. Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, RAIZ } = require('../portal/_banco')
const path = require('path')
const mem = new Map()
let telefono = true
global.window = { localStorage: { get length() { return mem.size }, key: i => Array.from(mem.keys())[i] ?? null, getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) }, matchMedia: () => ({ matches: telefono }) }
const g = require(path.join(RAIZ, 'lib/cache/guardado.ts')), { FORMAS, recortar } = require(path.join(RAIZ, 'lib/cache/listaBlanca.ts')), cache = require(path.join(RAIZ, 'lib/cache/datosMovil.ts'))

const SECRETOS = ['SEC_correo@x.test', 'SEC_tel', 'SEC_dir', 'SEC_token', 'SEC_letra', 'SEC_acordes', 'SEC_motivo', 'SEC_comentario', 'SEC_nota', 'SEC_chat']
const persona = { id: 'p1', nombre: 'Ana', apellido: 'B', avatar_url: null, email: 'SEC_correo@x.test', telefono: 'SEC_tel', direccion: 'SEC_dir', chart_prefs: { x: 'SEC_nota' } }
const inv = { id: 'i1', service_id: 's1', member_id: 'p1', team_id: 't', status: 'declinado', token: 'SEC_token', declined_reason: 'SEC_motivo', comentario: 'SEC_comentario' }
const cancion = { id: 'c1', nombre: 'N', artista: 'A', letra: 'SEC_letra', acordes: 'SEC_acordes', notas: 'SEC_nota' }
const svc = { id: 's1', fecha: '2027-01-01', titulo: 'Culto', tipo: 'servicio', notas: 'SEC_nota' }
const banda = { id: 'b', member_id: 'p1', member: persona, team_position: { name: 'Voz', team_id: 't' } }
const prox = { servicioId: 's1', banda: [banda], slots: [], invitaciones: [inv], bloques: [{ id: 'bl', tipo: 'cancion', notas: 'SEC_nota', song: cancion }] }
const ENTRADAS = {
  sesion: { memberId: 'p1', email: 'SEC_correo@x.test', isOrgAdmin: true, isOrgOwner: false, isAnyTeamLeader: false },
  inicio: { members: [persona], services: [svc], bloqueos: [{ member_id: 'p1', team_id: 't', blocked_date: '2027-01-01', reason: 'SEC_motivo' }], proximo: prox, segundo: prox, ventana: { invitaciones: [inv], banda: [] }, chats: ['SEC_chat'] },
  resumen: [{ ...svc, equipos: [{ teamId: 't', nombre: 'E', asignados: 1, grupos: { confirmados: 1 }, secreto: 'SEC_nota' }] }],
  liderServicios: { servicios: [{ id: 's1', titulo: 'Culto', notas: 'SEC_nota' }] },
  liderPersonas: { equipos: [{ id: 't', nombre: 'E', tuEquipo: true, personas: [{ nombre: 'Ana', telefono: 'SEC_tel', email: 'SEC_correo@x.test', posiciones: [{ id: 'po', nombre: 'Voz' }] }] }, { id: 'u', tuEquipo: false, personas: [{ nombre: 'Beto', posiciones: ['Bajo'] }] }] },
  admin: { members: [persona], songs: [cancion], services: [svc], messages: [{ content: 'SEC_chat' }] },
  portal: { member: persona, services: [{ service: svc, invitation: inv, banda: [{ member_id: 'p1', member: persona, posicion: 'Voz' }], setlist: [{ id: 'bl', notas: 'SEC_nota', tono: 'G', song: cancion, lead: { nombre: 'Ana', email: 'SEC_correo@x.test' } }], cronograma: [{ texto: 'SEC_nota' }] }], songs: [cancion], chats: 'SEC_chat' },
}

const comu = { dia: '2027-01-01', hoy: [{ id: 'p1', nombre: 'Ana', iniciales: 'AB', equipo: 'E', color: 'rosa', foto: null, soyYo: false, cuantos: 2, saludos: [{ id: 's', autor: 'Beto', texto: 'SEC_chat' }], gracias: { texto: 'SEC_comentario' }, fecha_nacimiento: 'SEC_nota' }], proximos: [{ id: 'p2', nombre: 'Caro', dia: 3, mes: 1, enDias: 2, telefono: 'SEC_tel' }] }
ENTRADAS.comunidadInicio = ENTRADAS.comunidadPortal = comu

correr(async () => {
  await prueba('«Comunidad»: se guarda lo de la tarjeta y cuántos saludos hay, con su día; nunca el texto de un saludo', async () => {
    const t = recortar(comu, FORMAS.comunidadPortal)
    assert.equal(t.dia, '2027-01-01'); assert.equal(t.hoy[0].cuantos, 2); assert.ok(!('saludos' in t.hoy[0]) && !('gracias' in t.hoy[0])); assert.deepEqual(t.proximos[0], { id: 'p2', nombre: 'Caro', dia: 3, mes: 1, enDias: 2 }) })
  await prueba('lista blanca: en ningún recurso queda un dato que no esté listado (correos, teléfonos, tokens, letras, acordes, motivos, comentarios, notas, chats)', async () => {
    assert.deepEqual(Object.keys(ENTRADAS).sort(), Object.keys(FORMAS).sort(), 'cada recurso tiene su caso')
    for (const [r, x] of Object.entries(ENTRADAS)) { const t = JSON.stringify(recortar(x, FORMAS[r])); for (const s of SECRETOS) assert.ok(!t.includes(s), r + ' deja pasar ' + s) } })
  await prueba('lo que la pantalla necesita sí queda, con las posiciones propias (objetos) y ajenas (textos)', async () => {
    const p = recortar(ENTRADAS.liderPersonas, FORMAS.liderPersonas)
    assert.deepEqual(p.equipos[0].personas[0].posiciones, [{ id: 'po', nombre: 'Voz' }]); assert.deepEqual(p.equipos[1].personas[0].posiciones, ['Bajo'])
    assert.equal(recortar(ENTRADAS.portal, FORMAS.portal).services[0].setlist[0].song.nombre, 'N'); assert.equal(recortar(ENTRADAS.resumen, FORMAS.resumen)[0].equipos[0].grupos.confirmados, 1) })
  await prueba('por cuenta: otra cuenta no lo lee y se borra todo', async () => {
    mem.clear(); g.guardar('sesion', 'u1', ENTRADAS.sesion); g.guardar('admin', 'u1', ENTRADAS.admin); mem.set('otra-cosa', '1')
    assert.ok(g.leer('sesion', 'u1')); assert.equal(g.leer('sesion', 'u2'), null); assert.deepEqual(Array.from(mem.keys()), ['otra-cosa']) })
  await prueba('vence a los 7 días, otra versión o texto ilegible se descartan', async () => {
    mem.clear(); g.guardar('sesion', 'u1', ENTRADAS.sesion, 1000); assert.ok(g.leer('sesion', 'u1', 1000 + g.VENCE_MS)); assert.equal(g.leer('sesion', 'u1', 1001 + g.VENCE_MS), null); assert.equal(mem.size, 0)
    g.guardar('sesion', 'u1', ENTRADAS.sesion); const k = g.PREFIJO + 'sesion', s = JSON.parse(mem.get(k)); mem.set(k, JSON.stringify({ ...s, v: 0 })); assert.equal(g.leer('sesion', 'u1'), null)
    mem.set(k, '{{'); assert.equal(g.leer('sesion', 'u1'), null); assert.equal(mem.size, 0) })
  await prueba('una escritura y un 401/403 (lo que ya vaciaba la caché en memoria) también borran lo guardado', async () => {
    for (const f of [cache.invalidarCache, cache.olvidarTodo, cache.limpiarCache]) { mem.clear(); g.guardar('sesion', 'u1', ENTRADAS.sesion); f(); assert.equal(mem.size, 0) } })
  await prueba('cumpleaños: queda día y mes; el año nunca llega al teléfono (tampoco el 29 de febrero)', async () => {
    for (const r of ['admin', 'inicio']) { const t = recortar({ members: [{ ...persona, fecha_nacimiento: '1987-05-12' }, { id: 'p2', fecha_nacimiento: '1996-02-29' }, { id: 'p3', fecha_nacimiento: null }] }, FORMAS[r])
      assert.deepEqual(t.members.map(m => m.fecha_nacimiento), ['0000-05-12', '0000-02-29', null]); const d = new Date(t.members[1].fecha_nacimiento + 'T12:00:00'); assert.deepEqual([d.getDate(), d.getMonth()], [29, 1]) } })
  await prueba('lo de la versión anterior se borra entero al abrir, aunque ninguna pantalla vuelva a leerlo', async () => {
    mem.clear(); mem.set(g.PREFIJO + 'admin', JSON.stringify({ v: 1, t: Date.now(), u: 'u1', d: { members: [{ fecha_nacimiento: '1987-05-12' }] } })); mem.set('otra-cosa', '1')
    const antes = global.window.localStorage; global.window.localStorage = { get length() { return mem.size }, key: antes.key, getItem: antes.getItem, setItem: antes.setItem, removeItem: antes.removeItem }      // apertura nueva
    g.leer('sesion', 'u1'); assert.deepEqual(Array.from(mem.keys()), ['otra-cosa']); global.window.localStorage = antes })
  await prueba('escritorio: no se escribe ni se lee', async () => {
    mem.clear(); telefono = false; g.guardar('sesion', 'u1', ENTRADAS.sesion); assert.equal(mem.size, 0); telefono = true; g.guardar('sesion', 'u1', ENTRADAS.sesion); telefono = false; assert.equal(g.leer('sesion', 'u1'), null); telefono = true })
  terminar()
})
