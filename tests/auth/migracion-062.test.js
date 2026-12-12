// Migración 062 (adjuntos de canciones solo para administrador o líder de un equipo con library_access). Prueba de TEXTO, sin base real: encabezado «EJECUTADA», las tres políticas de escritura usan
// can_manage_library_files y ya no is_any_team_leader, no toca la lectura, y la vuelta atrás es EXACTAMENTE el PASO 9 de la 023. Correr: `node tests/auth/migracion-062.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('../portal/_banco')
const fs = require('fs'), path = require('path')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), norm = t => t.replace(/\s+/g, ' ').trim()
const m062 = leer('migrations/062-adjuntos-de-canciones-solo-alabanza.sql'), m023 = leer('migrations/023-organization-roles.sql'), m036 = leer('migrations/036-audio-de-canciones.sql')
const sql = t => t.split('\n').filter(l => !/^\s*--/.test(l)).join('\n')
const politicas = t => { const out = {}; const re = /drop policy if exists "([^"]+)" on storage\.objects;\s*create policy "[^"]+"\s*on storage\.objects for (insert|update|delete)([\s\S]*?);\s*(?=drop policy|commit|$)/g; let x; while ((x = re.exec(t))) out[x[2]] = norm(x[0]); return out }
correr(async () => {
  await prueba('062: encabezado «EJECUTADA», una sola transacción y nada fuera de las tres políticas de song-attachments', async () => {
    assert.ok(/ESTADO: EJECUTADA por Claudia el 2026-12-12/.test(m062) && !/NO EJECUTAR/.test(m062), 'encabezado «EJECUTADA», sin «NO EJECUTAR»')
    const vivo = sql(m062.split('-- VERIFICACIÓN')[0])
    assert.ok(/^\s*begin;/.test(vivo) && /commit;\s*$/.test(vivo), 'begin … commit')
    assert.deepEqual((vivo.match(/create policy "[^"]+"/g) || []).sort(), ['create policy "admins borran adjuntos de canciones"', 'create policy "admins reemplazan adjuntos de canciones"', 'create policy "admins suben adjuntos de canciones"'])
    assert.ok(!/(alter|truncate|insert into|update\s+\w|delete from|grant|revoke)\s/i.test(vivo), 'sin cambios de tablas, datos ni permisos')
    assert.ok(!/for select/i.test(vivo), 'la lectura no se toca')
    assert.equal((vivo.match(/bucket_id = 'song-attachments'/g) || []).length, 4, 'insert, update (using + with check) y delete: solo ese bucket')
  })
  await prueba('062: las tres políticas usan can_manage_library_files con la organización fija y ya no is_any_team_leader ni is_org_admin sueltos', async () => {
    const vivo = sql(m062.split('-- VERIFICACIÓN')[0])
    assert.ok(!/is_any_team_leader/.test(vivo) && !/is_org_admin/.test(vivo), 'ni cualquier líder ni el administrador por separado')
    assert.equal((vivo.match(/public\.can_manage_library_files\(auth\.jwt\(\)->>'email', '00000000-0000-0000-0000-000000000001'\)/g) || []).length, 4)
    assert.ok(!/storage_path_org/.test(vivo), 'organización fija: los PDF no llevan la organización en la ruta')
  })
  await prueba('062: can_manage_library_files existe en la 036 y exige owner/admin O líder de equipo activo con library_access', async () => {
    const f = norm(m036.slice(m036.indexOf('function public.can_manage_library_files('), m036.indexOf('$$;', m036.indexOf('function public.can_manage_library_files(')) + 3))
    for (const c of ["om.role in ('owner', 'admin')", 'tm.is_leader = true', 't.library_access = true', 't.archived_at is null']) assert.ok(f.includes(c), c)
  })
  await prueba('062: la vuelta atrás es EXACTAMENTE el PASO 9 de la 023 (las tres políticas)', async () => {
    const atras = m062.split('-- VUELTA ATRÁS EXACTA')[1].split('\n').filter(l => /^--   /.test(l)).map(l => l.replace(/^--   /, '')).join('\n')
    const paso9 = m023.slice(m023.indexOf('PASO 9'), m023.indexOf('-- ── Verificación PASO 9'))
    const a = politicas(atras), b = politicas(paso9)
    assert.deepEqual(Object.keys(a).sort(), ['delete', 'insert', 'update']); assert.deepEqual(Object.keys(b).sort(), ['delete', 'insert', 'update'])
    for (const k of ['insert', 'update', 'delete']) assert.equal(a[k], b[k], 'vuelta atrás ' + k)
  })
  terminar(); process.exit(0)
})
