// Recorte de herramientas de equipo por entorno (lib/portal/herramientas.ts): en PRODUCCIÓN (Vercel, rama main) solo Setlist y Checklist si no hay variable; en dev, Preview y local, todas. Con `NEXT_PUBLIC_TOOLS_ENABLED` manda la lista.
// Se prueba la regla pura, las pestañas del músico (sin «Mi cronograma» con Cronograma apagado), que los endpoints de lo apagado respondan 404 ANTES de hacer nada, y que ninguna escritura salga hacia una herramienta apagada.
// Con todo encendido (sin variable, entorno local) el comportamiento es el de siempre. Sin base de datos. Correr: `node tests/portal/herramientas.test.js`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs'), Module = require('module')
const H = require(resolver(path.join(RAIZ, 'lib/portal/herramientas')))
const PAN = require(resolver(path.join(RAIZ, 'lib/portal/panelesServicio')))
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const PROD = { entorno: 'production', rama: 'main' }, TODAS = ['setlist', 'checklist', 'schedule', 'notes', 'file_upload'], DOS = ['setlist', 'checklist']
const conEntorno = (v, f) => { const prev = { l: process.env.NEXT_PUBLIC_TOOLS_ENABLED, e: process.env.NEXT_PUBLIC_ANC_ENTORNO, r: process.env.NEXT_PUBLIC_ANC_RAMA }
  const poner = (k, x) => { if (x === undefined) delete process.env[k]; else process.env[k] = x }
  poner('NEXT_PUBLIC_TOOLS_ENABLED', v.lista); poner('NEXT_PUBLIC_ANC_ENTORNO', v.entorno); poner('NEXT_PUBLIC_ANC_RAMA', v.rama)
  try { return f() } finally { poner('NEXT_PUBLIC_TOOLS_ENABLED', prev.l); poner('NEXT_PUBLIC_ANC_ENTORNO', prev.e); poner('NEXT_PUBLIC_ANC_RAMA', prev.r) } }

// Las rutas con lo de afuera simulado: lo único real es la regla de herramientas; el resto devuelve un comodín (si la ruta pasara la guarda, fallaría aquí en vez de tocar nada).
const anterior = Module._load
const comodin = () => new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : comodin()), apply: () => comodin() })
Module._load = function (req, ...r) {
  if (req === 'next/server') return { NextRequest: class {}, NextResponse: { json: (b, i) => ({ status: (i && i.status) || 200, body: b }) } }
  if (req === '@/lib/lider/escritura') return { entrar: async () => ({ a: { admin: {} }, b: { accion: 'agregar', tipo: 'schedule', equipo: 'x' } }), rechazo: s => ({ status: s }), equipoDeLaPersona: async () => 'error', falloDeBase: () => ({ status: 500 }) }      // llega a «falloDeBase» sin tocar nada si la guarda no actúa
  if (req === '@/lib/lider/servicioLider') return { TIPOS_HERRAMIENTA: ['checklist', 'schedule', 'notes'] }
  if (/^(next\/|server-only$)/.test(req) || (/^@\//.test(req) && !/^@\/lib\/(portal\/herramientas|types)$/.test(req))) return comodin()
  return anterior.call(this, req, ...r)
}
const ruta = f => require(path.join(RAIZ, f))
const llamar = async (f, metodo) => { try { const r = await ruta(f)[metodo]({ nextUrl: { searchParams: new URLSearchParams('') }, json: async () => ({ accion: 'agregar', tipo: 'schedule', equipo: 'x' }) }); return { status: r && r.status, tocoAlgo: false } } catch (e) { return { status: null, siguio: true } } }

correr(async () => {
  await prueba('regla pura: producción sin variable = solo Setlist y Checklist; dev, Preview y local sin variable = todas; con variable manda la lista (en cualquier entorno)', async () => {
    assert.deepEqual([...H.herramientasActivas({ ...PROD })], DOS); assert.deepEqual([...H.herramientasActivas({ entorno: 'preview', rama: 'dev' })], TODAS); assert.deepEqual([...H.herramientasActivas({ entorno: 'local', rama: 'local' })], TODAS)
    assert.deepEqual([...H.herramientasActivas({ entorno: 'development', rama: 'x' })], TODAS); assert.deepEqual([...H.herramientasActivas({})], TODAS)
    assert.deepEqual([...H.herramientasActivas({ lista: 'setlist,checklist', entorno: 'preview' })], DOS, 'la variable recorta también fuera de producción'); assert.deepEqual([...H.herramientasActivas({ lista: ' Checklist , schedule ', ...PROD })], ['checklist', 'schedule'])
    assert.deepEqual([...H.herramientasActivas({ lista: 'setlist,checklist,schedule,notes,file_upload', ...PROD })], TODAS, 'la variable puede encender todo también en producción') })
  await prueba('falla segura: variable vacía, con basura o sin ningún tipo válido en producción cae en Setlist y Checklist (no en «todas»); la rama protege a dev aunque su proyecto se llame «producción»', async () => {
    for (const lista of ['', '   ', ',,', 'nada,otra', undefined, null]) assert.deepEqual([...H.herramientasActivas({ lista, ...PROD })], DOS, JSON.stringify(lista))
    assert.deepEqual([...H.herramientasActivas({ entorno: 'production', rama: 'dev' })], TODAS, 'VERCEL_ENV=production pero rama dev: todo encendido'); assert.equal(H.esProduccion({ entorno: 'production', rama: 'main' }), true); assert.equal(H.esProduccion({ entorno: 'production', rama: 'local' }), false)
    assert.deepEqual(H.tiposDeLaLista('schedule,schedule,xx,setlist'), ['setlist', 'schedule']) })
  await prueba('lo que lee el código: herramientaActiva, soloActivas (filtra filas por tool_type), hayRecorte', async () => {
    assert.equal(H.herramientaActiva('schedule', PROD), false); assert.equal(H.herramientaActiva('checklist', PROD), true); assert.equal(H.herramientaActiva('setlist', PROD), true); assert.equal(H.herramientaActiva(undefined, PROD), false); assert.equal(H.herramientaActiva('schedule', {}), true)
    const filas = TODAS.map((t, i) => ({ id: i, tool_type: t })); assert.deepEqual(H.soloActivas(filas, PROD).map(f => f.tool_type), DOS); assert.equal(H.soloActivas(filas, {}).length, 5); assert.equal(H.soloActivas([{ id: 1 }], {}).length, 0, 'sin tool_type no es de ninguna herramienta')
    assert.equal(H.hayRecorte(PROD), true); assert.equal(H.hayRecorte({}), false) })
  await prueba('«Añadir herramienta»: con todo encendido, la lista de siempre (repetibles); recortado, solo lo encendido que el equipo no tiene; si no queda nada, vacío (el botón se oculta)', async () => {
    const ofr = ['setlist', 'schedule', 'checklist', 'notes']
    assert.deepEqual(H.tiposParaAnadir(ofr, ['setlist', 'checklist'], {}), ofr, 'con todo encendido nada cambia, ni siquiera lo que el equipo ya tiene')
    assert.deepEqual(H.tiposParaAnadir(ofr, [], PROD), ['setlist', 'checklist']); assert.deepEqual(H.tiposParaAnadir(ofr, ['setlist'], PROD), ['checklist']); assert.deepEqual(H.tiposParaAnadir(ofr, ['setlist', 'checklist', 'notes'], PROD), [], 'ya tiene las dos: no se ofrece nada') })
  await prueba('pestañas del músico: con Cronograma apagado no hay «Mi cronograma» (con o sin checklist); con todo encendido son las de siempre', async () => {
    const con = [{ id: 'c1', tipo: 'checklist', nombre: 'Montaje' }, { id: 's1', tipo: 'setlist', nombre: null }]
    conEntorno({ lista: 'setlist,checklist' }, () => { assert.deepEqual(PAN.panelesDelServicio(undefined).map(o => o.valor), ['orden', 'equipo']); assert.deepEqual(PAN.panelesDelServicio(con).map(o => o.valor), ['checklist:c1', 'orden', 'equipo'])
      assert.equal(PAN.panelEfectivo('cronograma', PAN.panelesDelServicio(undefined)), 'orden', 'un panel guardado que ya no existe cae en el primero') })
    conEntorno({ entorno: 'production', rama: 'main' }, () => assert.deepEqual(PAN.panelesDelServicio(undefined).map(o => o.valor), ['orden', 'equipo'], 'producción sin variable'))
    conEntorno({}, () => { assert.deepEqual(PAN.panelesDelServicio(undefined).map(o => o.valor), ['orden', 'equipo', 'cronograma']); assert.deepEqual(PAN.panelesDelServicio(con).map(o => o.valor), ['checklist:c1', 'orden', 'equipo', 'cronograma']) })
    conEntorno({ lista: 'setlist,checklist,schedule' }, () => assert.ok(PAN.panelesDelServicio(undefined).some(o => o.valor === 'cronograma'))) })
  await prueba('endpoints de lo apagado: 404 ANTES de leer o escribir nada (horario, notas, checklist del administrador y del músico, alta de herramientas)', async () => {
    const casos = [['app/api/lider/horario/route.ts', ['GET', 'POST']], ['app/api/lider/notas/route.ts', ['GET', 'POST']], ['app/api/portal/checklist/route.ts', ['GET']], ['app/api/portal/checklist/marcar/route.ts', ['POST']], ['app/api/admin/checklist/route.ts', ['GET', 'POST']]]
    const apagados = { horario: 'setlist,checklist', notas: 'setlist,checklist', checklist: 'setlist,schedule,notes' }
    for (const [f, ms] of casos) { const k = /horario/.test(f) ? 'horario' : /notas/.test(f) ? 'notas' : 'checklist'
      for (const m of ms) { let r; await conEntornoAsync({ lista: apagados[k] }, async () => { r = await llamar(f, m) }); assert.equal(r.status, 404, `${f} ${m} apagado`)
        await conEntornoAsync({}, async () => { const t = await llamar(f, m); assert.notEqual(t.status, 404, `${f} ${m} con todo encendido sigue su camino`) }) } }
    await conEntornoAsync({ lista: 'setlist,checklist' }, async () => { const r = await llamar('app/api/lider/herramientas/route.ts', 'POST'); assert.equal(r.status, 404, 'agregar «schedule» con Cronograma apagado') })
    await conEntornoAsync({}, async () => { const r = await llamar('app/api/lider/herramientas/route.ts', 'POST'); assert.equal(r.status, 500, 'con todo encendido la guarda no actúa y sigue su camino (aquí corta la base simulada)') }) })
  await prueba('ninguna escritura hacia lo apagado: agregar herramienta, plantillas por defecto al crear un servicio y alta del líder; los datos existentes no se tocan (cero migraciones, cero escrituras nuevas)', async () => {
    const adm = leer('app/admin/page.tsx'); assert.ok(/if \(!herramientaActiva\(toolType\)\) return/.test(adm)); assert.ok(/herramientaActiva\('schedule'\) \? firstByTeam\('schedule'\)/.test(adm) && /herramientaActiva\('checklist'\) \? firstByTeam\('checklist'\)/.test(adm))
    assert.ok(/soloActivas\(toolsRes\.data \|\| \[\]\)/.test(adm), 'teamTools del admin filtrado en la fuente'); assert.ok(!/team_tools|soloActivas/.test(leer('app/home/page.tsx')), '/home ya no lee team_tools (lo guardaba sin usarlo)')
    const her = leer('app/api/lider/herramientas/route.ts'); assert.ok(her.indexOf('herramientaActiva(b.tipo)') > her.indexOf('rechazo(400, E.pedido)') && her.indexOf('herramientaActiva(b.tipo)') < her.indexOf("insert({ team_id: b.equipo"), 'rechaza el tipo apagado antes de escribir')
    const ap = leer('lib/portal/armarPortal.ts'); assert.ok(/soloActivas\(\(tools \|\| \[\]\) as any\[\]\)/.test(ap) && /herramientaActiva\('schedule'\) \? leerPorLotes/.test(ap), 'armarPortal no manda herramientas ni cronograma apagados')
    const li = leer('app/api/lider/servicio/route.ts'); assert.ok(/herramientas: soloActivas\(/.test(li) && /herramientasDeTodos: soloActivas\(/.test(li))
    assert.ok(!fs.readdirSync(path.join(RAIZ, 'migrations')).some(f => /herramientas|recorte/i.test(f)), 'sin migraciones nuevas') })
  await prueba('enlaces profundos a una herramienta apagada se ignoran (el teléfono del administrador y del líder caen en el equipo o el servicio); la hoja y el botón «Añadir» se ocultan si no queda nada que ofrecer', async () => {
    const sm = leer('components/servicio-movil/ServicioMovil.tsx'); assert.ok(/vista\.herramienta && \(hayRecorte\(\) \? !!herramientaDeClave\(secciones, vista\.equipo, vista\.herramienta\) : true\)/.test(sm), 'sin recorte, el comportamiento de siempre')
    assert.ok(/tiposParaAnadir\(HERRAMIENTAS_OFRECIDAS, equipo\.tools\.map/.test(sm)); assert.ok(/tiposParaAnadir\(HERRAMIENTAS_OFRECIDAS, seccion\.tools\.map\(t => t\.tool_type\)\)\.length > 0 \? onAnadirHerramienta : undefined/.test(leer('components/servicio-movil/PantallaEquipo.tsx')))
    const sl = leer('components/lider-movil/ServiciosLider.tsx'); assert.ok(/!herramientaActiva\(TIPO_DE_VISTA\[vistaPedida\]\) \? null : vistaPedida/.test(sl)); assert.ok(/herramientaActiva\(t\) && !tiene\.has\(t\)/.test(leer('components/lider-movil/EquipoPropio.tsx')))
    const av = leer('components/AdminServiceView.tsx'); assert.ok(/herramientasParaAnadir\(currentSection\)\.length>0/.test(av) && /herramientasParaAnadir\(currentSection\)\.map/.test(av)) })
  terminar()
})
async function conEntornoAsync(v, f) { const llaves = { lista: 'NEXT_PUBLIC_TOOLS_ENABLED', entorno: 'NEXT_PUBLIC_ANC_ENTORNO', rama: 'NEXT_PUBLIC_ANC_RAMA' }, prev = {}
  for (const [k, e] of Object.entries(llaves)) { prev[e] = process.env[e]; if (v[k] === undefined) delete process.env[e]; else process.env[e] = v[k] }
  try { return await f() } finally { for (const e of Object.values(llaves)) { if (prev[e] === undefined) delete process.env[e]; else process.env[e] = prev[e] } } }
