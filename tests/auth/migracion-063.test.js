// Migración 063 (songs, song_attachments y song_sections: lectura pública, escritura solo de administrador con sesión) y la AUDITORÍA de quién escribe en ellas. Sin base real. Correr: `node tests/auth/migracion-063.test.js`
// La segunda mitad es la que protege el cierre: si alguien agrega un escritor nuevo (que escribiría con la llave pública y fallaría en silencio al cerrar), la prueba falla y obliga a revisarlo.
const { assert, prueba, terminar, correr, RAIZ } = require('../portal/_banco')
const fs = require('fs'), path = require('path')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), norm = t => t.replace(/\s+/g, ' ').trim()
const m063 = leer('migrations/063-cerrar-escritura-canciones.sql')
const sql = t => t.split('\n').filter(l => !/^\s*--/.test(l)).join('\n')
const vivo = sql(m063.split('-- VERIFICACIÓN')[0])
const atras = m063.split('-- VUELTA ATRÁS (')[1].split('\n').filter(l => /^--   /.test(l)).map(l => l.replace(/^--   /, '')).join('\n')
const TABLAS = ['songs', 'song_attachments', 'song_sections']
const archivos = (dir, out = []) => { for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) { const r = dir + '/' + e.name; if (e.isDirectory()) { if (!['node_modules', '.next'].includes(e.name)) archivos(r, out) } else if (/\.(ts|tsx|js|mjs)$/.test(e.name)) out.push(r) } return out }
correr(async () => {
  await prueba('063: encabezado «EJECUTADA», una sola transacción, y solo toca políticas de songs, song_attachments y song_sections', async () => {
    assert.ok(/ESTADO: EJECUTADA por Claudia el 2026-12-12/.test(m063) && !/NO EJECUTAR/.test(m063), 'encabezado «EJECUTADA», sin «NO EJECUTAR»')
    assert.ok(/^\s*begin;/.test(vivo) && /commit;\s*$/.test(vivo), 'begin … commit')
    assert.ok(!/(alter table|truncate|insert into|update\s+public|delete from|grant |revoke )/i.test(vivo), 'sin cambios de tablas, datos ni permisos')
    assert.ok(!/song_favorites|song_section_variants|service_blocks|storage\./.test(vivo), 'no toca song_favorites, variantes, setlist ni storage')
    const tablas = new Set((vivo.match(/on public\.(\w+)/g) || []).map(s => s.replace('on public.', '')))
    assert.deepEqual([...tablas].sort(), [...TABLAS].sort())
  })
  await prueba('063: por tabla, 1 política de lectura pública y 3 de administrador (to authenticated, is_org_admin); ninguna política de escritura con true', async () => {
    for (const t of TABLAS) {
      assert.equal((vivo.match(new RegExp(`create policy "lectura publica ${t}" on public\\.${t} for select to public using \\(true\\);`, 'g')) || []).length, 1, 'lectura ' + t)
      for (const [verbo, cmd] of [['insertan', 'insert'], ['actualizan', 'update'], ['borran', 'delete']]) {
        const re = new RegExp(`create policy "admins ${verbo} ${t}" on public\\.${t} for ${cmd} to authenticated\\s+(using|with check)`)
        assert.ok(re.test(vivo), `${verbo} ${t}`)
      }
    }
    const creadas = vivo.match(/create policy [^;]+;/g) || []
    assert.equal(creadas.length, 12)
    for (const c of creadas.filter(c => !/for select/.test(c))) { assert.ok(/is_org_admin\(auth\.jwt\(\)->>'email'/.test(c), c.slice(0, 60)); assert.ok(!/using \(true\)|with check \(true\)/.test(c), 'sin true en escritura') }
    assert.ok(creadas.filter(c => /on public\.song_(attachments|sections)/.test(c) && !/for select/.test(c)).every(c => /exists \(select 1 from public\.songs s where s\.id = song_\w+\.song_id/.test(c)), 'las dos tablas sin organization_id comprueban contra su canción')
    assert.ok(/pg_policies/.test(vivo) && /cmd in \('ALL', 'INSERT', 'UPDATE', 'DELETE'\) and \(qual = 'true' or with_check = 'true'\)/.test(vivo), 'borra por condición, no por nombre')
  })
  await prueba('063: la vuelta atrás borra las 12 políticas nuevas y restaura las tres abiertas (for all, using true)', async () => {
    for (const t of TABLAS) {
      for (const n of [`lectura publica ${t}`, `admins insertan ${t}`, `admins actualizan ${t}`, `admins borran ${t}`]) assert.ok(atras.includes(`drop policy if exists "${n}" on public.${t};`), n)
    }
    const abiertas = atras.match(/create policy "[^"]+" on public\.\w+ for all using \(true\) with check \(true\);/g) || []
    assert.equal(abiertas.length, 3); for (const t of TABLAS) assert.ok(abiertas.some(a => a.includes(`on public.${t} `)), t)
    assert.ok(atras.includes('create policy "abierta song_sections"') && atras.includes('create policy "abierta song_attachments"'), 'nombres de la 017')
    assert.ok(/^begin;/m.test(atras) && /commit;\s*$/.test(atras))
  })
  await prueba('063: trae verificación de solo lectura, las pruebas manuales de la administradora y la señal para revertir', async () => {
    const ver = m063.split('-- VERIFICACIÓN')[1].split('-- PRUEBAS MANUALES')[0]
    assert.ok(/select tablename, policyname, cmd from pg_policies/.test(ver) && /is_org_admin/.test(ver))
    assert.ok(!/(insert into|update\s+public|delete from|drop |create )/i.test(ver.split('\n').map(l => l.replace(/^--\s*/, '')).filter(l => /^\s*select/i.test(l) || /^\s{2}/.test(l)).join('\n')), 'la verificación solo lee')
    assert.ok(/PRUEBAS MANUALES/.test(m063) && /canción de PRUEBA/.test(m063) && /SEÑAL PARA REVERTIR/.test(m063) && /42501/.test(m063))
  })
  await prueba('AUDITORÍA: los únicos archivos que escriben en songs / song_attachments / song_sections son los conocidos', async () => {
    const reEscritura = new RegExp(`from\\(['"](${TABLAS.join('|')})['"]\\)[\\s\\S]{0,220}?\\.(insert|update|upsert|delete)\\(`)
    const reDinamica = /tabla: ('songs'|'song_sections'|'song_attachments')/
    const encontrados = []
    for (const d of ['app', 'components', 'lib', 'scripts']) for (const f of archivos(d)) { const t = leer(f); if (reEscritura.test(t) || reDinamica.test(t)) encontrados.push(f) }
    assert.deepEqual(encontrados.sort(), [
      'components/canciones/CancionesPanel.tsx',            // navegador, sesión de administrador (/admin)
      'app/api/admin/canciones/route.ts',                   // servidor, llave de servicio, requireLibraryEditorDeLaSesion: crear un borrador
      'app/api/admin/canciones/publicar/route.ts',          // servidor, llave de servicio, requireLibraryEditor (autorizarCancion)
      'components/canciones/escritorio/EditorCancionEscritorio.tsx', // navegador, sesión de administrador (/admin)
      'lib/admin/adjuntosCancion.ts',                       // servidor, llave de servicio, requireLibraryEditor (autorizarCancion)
      'lib/admin/datosCancion.ts',                          // servidor, llave de servicio, requireLibraryEditor (autorizarCancion)
      'lib/admin/guardarAcordes.ts',                        // servidor, llave de servicio, requireLibraryEditor (autorizarCancion)
      'lib/admin/versiones.ts',                             // servidor, llave de servicio, requireLibraryEditor (autorizarCancion)
      'lib/subirAdjunto.ts',                                // navegador, sesión de administrador (CancionesPanel)
    ].sort(), 'un escritor nuevo debe revisarse contra la 063 (¿con qué credencial escribe?) y agregarse aquí')
  })
  await prueba('AUDITORÍA: el script que carga datos con la llave anon (seed-test-db.js, tabla dinámica) apunta SOLO a la base de PRUEBA', async () => {
    const t = leer('scripts/seed-test-db.js'); assert.ok(/TEST_SUPABASE_URL/.test(t) && /TEST_SUPABASE_ANON_KEY/.test(t) && !/NEXT_PUBLIC_SUPABASE_URL/.test(t), 'solo variables TEST_*')
  })
  await prueba('AUDITORÍA: los editores del navegador se montan desde /admin (que exige administrador) y, en modo líder, desde /home/canciones (que solo escribe por las rutas); guardarAcordes solo desde sus rutas', async () => {
    const importadores = (modulo) => ['app', 'components', 'lib'].flatMap(d => archivos(d)).filter(f => !f.startsWith('components/canciones/') && new RegExp(`from ['"][^'"]*${modulo}['"]`).test(leer(f)))
    assert.deepEqual(importadores('CancionesPanel').filter(f => f.startsWith('app/')), ['app/admin/page.tsx', 'app/home/canciones/page.tsx']); assert.ok(/<CancionesPanel lider /.test(leer('app/home/canciones/page.tsx')))
    assert.deepEqual(importadores('NuevaCancionMovil'), []); assert.deepEqual(importadores('EditorCancionEscritorio'), [])
    assert.deepEqual(importadores('guardarAcordes').filter(f => f.startsWith('app/')), ['app/api/admin/canciones/acordes/route.ts', 'app/api/admin/canciones/datos/route.ts', 'app/api/admin/canciones/versiones/route.ts'])
    assert.ok(/await requireLibraryEditor\(estado\.song\.organization_id\)/.test(leer('lib/admin/autorizarCancion.ts')))
    for (const r of ['acordes', 'datos', 'versiones']) { const t = leer(`app/api/admin/canciones/${r}/route.ts`), i = t.indexOf('await autorizar', t.indexOf('export async function POST')); assert.ok(i > 0 && i < t.indexOf('await escribir('), r + ': autoriza antes de escribir') }
    assert.ok(/is_org_admin|isOrgAdmin/.test(leer('app/admin/page.tsx')))
    assert.ok(!archivos('app/api').some(f => /\/api\/(portal|lider|all-songs|reminder)/.test('/' + f) && new RegExp(`from\\(['"](${TABLAS.join('|')})['"]\\)[\\s\\S]{0,220}?\\.(insert|update|upsert|delete)\\(`).test(leer(f))), 'ni el portal, ni /api/lider, ni all-songs, ni el cron escriben aquí')
  })
  terminar(); process.exit(0)
})
