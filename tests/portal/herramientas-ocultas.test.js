// Herramientas OCULTAS (migración 060, team_tools.hidden_at): quitar una herramienta la oculta; una oculta no aparece en ninguna pantalla ni se puede escribir. Y el código no depende de que la columna exista ya: sin `hidden_at` todo es visible.
// Sin base real ni correos: el cliente es un doble. Correr: `node tests/portal/herramientas-ocultas.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const fs = require('fs'), path = require('path')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), plano = t => t.replace(/\s+/g, ' ')
const H = require(resolver(path.join(RAIZ, 'lib/portal/herramientas')))
const ID = '11111111-1111-4111-8111-111111111111', EQ = '22222222-2222-4222-8222-222222222222'
correr(async () => {
  await prueba('soloActivas (la fuente de teamTools) deja fuera las ocultas y conserva las demás; sin la columna (sin hidden_at) todo es visible', async () => {
    const filas = [{ id: 'a', tool_type: 'checklist' }, { id: 'b', tool_type: 'checklist', hidden_at: '2026-12-11T10:00:00Z' }, { id: 'c', tool_type: 'checklist', hidden_at: null }]
    assert.deepEqual(H.soloActivas(filas, { lista: 'checklist' }).map(f => f.id), ['a', 'c'])
    assert.equal(H.estaOculta({ hidden_at: '2026-12-11T10:00:00Z' }), true); assert.equal(H.estaOculta({}), false); assert.equal(H.estaOculta(null), false)
    assert.deepEqual(H.sinOcultas(filas).map(f => f.id), ['a', 'c']) })
  await prueba('herramientaDe: una herramienta oculta NO se puede escribir (null → 403 en las rutas); la visible sí', async () => {
    const { herramientaDe } = require(resolver(path.join(RAIZ, 'lib/lider/escritura')))
    const doble = fila => ({ esAdmin: true, equiposLiderados: new Set(), organizationId: 'o', admin: { from: t => { const q = { select: () => q, eq: () => q, is: () => q, maybeSingle: async () => ({ data: t === 'team_tools' ? fila : { id: EQ }, error: null }) }; return q } } })
    assert.deepEqual(await herramientaDe(doble({ id: ID, team_id: EQ, tool_type: 'checklist' }), ID, 'checklist'), { id: ID, team_id: EQ })
    assert.equal(await herramientaDe(doble({ id: ID, team_id: EQ, tool_type: 'checklist', hidden_at: '2026-12-11T10:00:00Z' }), ID, 'checklist'), null) })
  await prueba('los lectores piden select(\'*\') (/home ya no la lee: lo prueba lider-inicio) (no nombran hidden_at: no rompen antes de la 060) y descartan lo oculto; backup.js sigue respaldando team_tools completa', async () => {
    for (const f of ['app/admin/page.tsx', 'lib/portal/armarPortal.ts', 'app/api/lider/servicio/route.ts']) { const s = plano(leer(f)); assert.ok(/from\('team_tools'\)\.select\('\*'\)/.test(s), f + ': select(*)'); assert.ok(!/from\('team_tools'\)\.select\('[^*]*hidden_at/.test(s), f + ': no pide hidden_at por nombre'); assert.ok(s.includes('soloActivas'), f + ': pasa por soloActivas') }
    for (const [f, re] of [['lib/portal/checklistServidor.ts', /estaOculta\(tool\)/], ['lib/admin/checklistLider.ts', /estaOculta\(t\) \|\| t\.tool_type/], ['lib/admin/checklistLider.ts', /!estaOculta\(t\) && t\.tool_type === 'checklist'/], ['lib/lider/escritura.ts', /estaOculta\(f\) \|\| f\.tool_type !== tipo/]]) assert.ok(re.test(plano(leer(f))), f + ' descarta la oculta')
    assert.ok(/'team_tools'/.test(leer('scripts/backup.js')) && /select\('\*', \{ count: 'exact' \}\)/.test(leer('scripts/backup.js')) && !/\.select\('[^*]/.test(leer('scripts/backup.js')), 'el respaldo lee todas las columnas (incluye hidden_at)') })
  await prueba('migración 060: aditiva (una columna nula), encabezado «NO EJECUTAR», con rollback; no toca políticas ni datos', async () => {
    const m = leer('migrations/060-team-tools-hidden-at.sql'); assert.ok(/EJECUTADA por Claudia el 2026-12-10/.test(m) && /add column if not exists hidden_at timestamptz null/.test(m) && /drop column if exists hidden_at/.test(m))
    const sql = m.split('\n').filter(l => !l.trim().startsWith('--')).join('\n'); assert.ok(!/\b(drop|delete|update|create policy|alter policy|truncate)\b/i.test(sql), 'sin nada destructivo fuera del rollback comentado') })
  await prueba('administrador: «Quitar» OCULTA (update hidden_at, nunca delete; si falla avisa y no borra), «Añadir» reactiva la más antigua oculta antes de insertar, y la confirmación ya no dice que se borran los datos', async () => {
    const a = plano(leer('app/admin/page.tsx')), q = a.slice(a.indexOf('async function removeTeamTool'), a.indexOf('// ── PersonDrawer global'))
    assert.ok(/from\('team_tools'\)\.update\(\{ hidden_at: new Date\(\)\.toISOString\(\) \}\)\.eq\('id', teamToolId\)/.test(q) && !/\.delete\(/.test(q) && /if \(error \|\| !data \|\| data\.length === 0\) \{ await avisar\(/.test(q), 'oculta y, si falla, avisa sin borrar')
    assert.ok(q.includes('Se oculta; al volver a añadirla reaparece todo.') && !/Se borran sus datos/.test(a), 'texto nuevo; el viejo ya no está')
    const m = a.slice(a.indexOf('async function addTeamTool'), a.indexOf('async function removeTeamTool')); assert.ok(m.indexOf('elegirOculta(') > 0 && m.indexOf('update({ hidden_at: null })') > m.indexOf('elegirOculta(') && m.indexOf('.insert(') > m.indexOf('update({ hidden_at: null })'), 'reactiva antes de insertar')
    const filas = [{ id: 'nueva', created_at: '2026-03-01', hidden_at: '2026-04-01' }, { id: 'vieja', created_at: '2026-01-01', hidden_at: '2026-04-02' }, { id: 'visible', created_at: '2025-01-01', hidden_at: null }]
    assert.equal(H.elegirOculta(filas).id, 'vieja', 'la más antigua OCULTA'); assert.equal(H.elegirOculta([{ id: 'x', hidden_at: null }]), undefined) })
  terminar(); process.exit(0)
})
