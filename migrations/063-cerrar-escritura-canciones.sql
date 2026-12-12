-- ═════════════════════════════════════════════════════════════════════════════════════
-- 063 · songs, song_attachments y song_sections: la LECTURA sigue pública; INSERT/UPDATE/DELETE solo para un administrador (is_org_admin) CON SESIÓN (rol authenticated).
-- ESTADO: EJECUTADA por Claudia el 2026-12-12, a mano, en el editor SQL de Supabase (base real: dev y producción son una sola). Verificación A: sin filas; C: todos los administradores en true; D: los líderes que no son administradores en false; E: RLS activada en las tres tablas. No volver a ejecutar.
-- Estado de la base al 2026-12-12 (consultas de Claudia): las tres tablas tienen una política abierta (for all, rol public, using true; «public write» / «abierta»), y anon tiene insert/update/delete (has_table_privilege).
-- Qué cambia: se borran las políticas abiertas de ESCRITURA de esas tres tablas, se deja una política de lectura pública por tabla (select, using true) y se crean tres políticas de administrador por tabla (insert, update, delete; to authenticated).
--   · songs: is_org_admin(email de la sesión, songs.organization_id).
--   · song_sections y song_attachments no tienen organization_id: el administrador se comprueba contra la organización de SU canción (exists sobre songs).
-- is_org_admin (023, PASO 3) = owner O admin de organization_members: lo mismo que usan requireOrgAdmin, can_manage_library_files y el resto de las políticas de administrador.
-- NO toca song_favorites, song_section_variants (ya cerrada, 050c), service_blocks, storage ni permisos de tabla (anon conserva sus GRANT; sin política de escritura para él, RLS le deniega: insert da error 42501, update y delete afectan 0 filas).
-- Los escritores de estas tres tablas (auditados el 2026-12-12) y su credencial:
--   · Navegador, SESIÓN de administrador (cliente anon + JWT de la sesión = rol authenticated), solo desde /admin (exige is_org_admin): components/canciones/CancionesPanel.tsx (songs, song_attachments), NuevaCancionMovil.tsx (songs),
--     escritorio/EditorCancionEscritorio.tsx (songs), lib/subirAdjunto.ts (song_attachments). Son los ÚNICOS que usan la llave pública para escribir aquí.
--   · Servidor, LLAVE DE SERVICIO (no pasa por RLS): lib/admin/guardarAcordes.ts vía /api/admin/canciones/acordes (songs, song_sections; exige requireOrgAdmin). La RLS no lo afecta.
--   · Nadie escribe sin sesión de administrador: ni rutas /api (las del portal solo leen), ni el cron (/api/reminder solo lee), ni triggers o funciones de la base. Scripts: backup.js y verificaciones solo leen; seed-test-db.js escribe con anon
--     en la base de PRUEBA (otro proyecto, TEST_SUPABASE_URL), no en esta; scripts/acordes/convertir-a-grados.js usa la llave de servicio (y solo toca song_section_variants).
-- Los nombres de las políticas abiertas de songs no están en el repo (las de song_sections y song_attachments son las de la 017): el paso 1 las borra POR CONDICIÓN (cmd de escritura y condición true), no por nombre.
-- ═════════════════════════════════════════════════════════════════════════════════════
-- 0 · ANTES (solo lectura)
--   a) Las políticas actuales (para comparar con el rollback de abajo):
--      select tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname = 'public' and tablename in ('songs', 'song_attachments', 'song_sections') order by tablename, cmd, policyname;
--   b) is_org_admin de la base es la de la 023 (owner/admin de organization_members). Debe dar organization_members = true y owner_admin = true:
--      select p.prosrc ilike '%organization_members%' as organization_members, p.prosrc ilike '%''owner'',''admin''%' or p.prosrc ilike '%''owner'', ''admin''%' as owner_admin from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'is_org_admin';
--   c) Cada administrador debe dar true (si alguno da false, NO ejecutar):
--      select m.nombre, m.apellido, public.is_org_admin(m.email, m.organization_id) as es_admin from members m where m.id in (select person_id from organization_members where role in ('owner', 'admin'));

begin;

-- 1 · Borra las políticas abiertas de escritura (cualquier política de esas tres tablas que permita insert/update/delete/all con condición true). Las de lectura (select) no se tocan.
do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('songs', 'song_attachments', 'song_sections')
      and cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE') and (qual = 'true' or with_check = 'true')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- 2 · Lectura pública (la «for all» que se borró también leía)
drop policy if exists "lectura publica songs" on public.songs;
create policy "lectura publica songs" on public.songs for select to public using (true);
drop policy if exists "lectura publica song_attachments" on public.song_attachments;
create policy "lectura publica song_attachments" on public.song_attachments for select to public using (true);
drop policy if exists "lectura publica song_sections" on public.song_sections;
create policy "lectura publica song_sections" on public.song_sections for select to public using (true);

-- 3 · Escritura: administrador con sesión
drop policy if exists "admins insertan songs" on public.songs;
create policy "admins insertan songs" on public.songs for insert to authenticated
  with check (public.is_org_admin(auth.jwt()->>'email', songs.organization_id));
drop policy if exists "admins actualizan songs" on public.songs;
create policy "admins actualizan songs" on public.songs for update to authenticated
  using (public.is_org_admin(auth.jwt()->>'email', songs.organization_id))
  with check (public.is_org_admin(auth.jwt()->>'email', songs.organization_id));
drop policy if exists "admins borran songs" on public.songs;
create policy "admins borran songs" on public.songs for delete to authenticated
  using (public.is_org_admin(auth.jwt()->>'email', songs.organization_id));

drop policy if exists "admins insertan song_attachments" on public.song_attachments;
create policy "admins insertan song_attachments" on public.song_attachments for insert to authenticated
  with check (exists (select 1 from public.songs s where s.id = song_attachments.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)));
drop policy if exists "admins actualizan song_attachments" on public.song_attachments;
create policy "admins actualizan song_attachments" on public.song_attachments for update to authenticated
  using (exists (select 1 from public.songs s where s.id = song_attachments.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)))
  with check (exists (select 1 from public.songs s where s.id = song_attachments.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)));
drop policy if exists "admins borran song_attachments" on public.song_attachments;
create policy "admins borran song_attachments" on public.song_attachments for delete to authenticated
  using (exists (select 1 from public.songs s where s.id = song_attachments.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)));

drop policy if exists "admins insertan song_sections" on public.song_sections;
create policy "admins insertan song_sections" on public.song_sections for insert to authenticated
  with check (exists (select 1 from public.songs s where s.id = song_sections.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)));
drop policy if exists "admins actualizan song_sections" on public.song_sections;
create policy "admins actualizan song_sections" on public.song_sections for update to authenticated
  using (exists (select 1 from public.songs s where s.id = song_sections.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)))
  with check (exists (select 1 from public.songs s where s.id = song_sections.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)));
drop policy if exists "admins borran song_sections" on public.song_sections;
create policy "admins borran song_sections" on public.song_sections for delete to authenticated
  using (exists (select 1 from public.songs s where s.id = song_sections.song_id and public.is_org_admin(auth.jwt()->>'email', s.organization_id)));

commit;

-- ═════════════════════════════════════════════════════════════════════════════════════
-- VERIFICACIÓN (solo lectura, después de ejecutar; no escribe nada)
-- A · NO debe devolver ninguna fila (ya no hay escritura abierta):
--   select tablename, policyname, cmd from pg_policies where schemaname = 'public' and tablename in ('songs', 'song_attachments', 'song_sections') and cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE') and (qual = 'true' or with_check = 'true');
-- B · Debe dar 12 filas: por tabla, un select (roles {public}) y tres de administrador (insert/update/delete, roles {authenticated}); las de administrador mencionan is_org_admin:
--   select tablename, policyname, cmd, roles, coalesce(qual, '') || ' ' || coalesce(with_check, '') ilike '%is_org_admin%' as usa_is_org_admin from pg_policies where schemaname = 'public' and tablename in ('songs', 'song_attachments', 'song_sections') order by tablename, cmd, policyname;
-- C · Sigue siendo true cada administrador (como el 0c):
--   select m.nombre, m.apellido, public.is_org_admin(m.email, m.organization_id) as es_admin from members m where m.id in (select person_id from organization_members where role in ('owner', 'admin'));
-- D · Un líder que no es administrador debe dar false (ya no puede escribir en estas tablas):
--   select m.nombre, m.apellido, public.is_org_admin(m.email, m.organization_id) as es_admin from members m where m.id in (select member_id from team_members where is_leader) and m.id not in (select person_id from organization_members where role in ('owner', 'admin'));
-- E · RLS sigue activada en las tres (true, true, true) y song_favorites NO se tocó (su política no cambió respecto del 0a):
--   select relname, relrowsecurity from pg_class where oid in ('public.songs'::regclass, 'public.song_attachments'::regclass, 'public.song_sections'::regclass);
-- ═════════════════════════════════════════════════════════════════════════════════════
-- PRUEBAS MANUALES DE CLAUDIA, como ADMINISTRADORA, justo después de ejecutarla (se dejaron en el encabezado como referencia; si hubo que revertir, la vuelta atrás sigue abajo) (SOLO con una canción de PRUEBA que crees para esto, p. ej. «ZZ prueba 063»; ninguna canción real; al terminar, bórrala):
--   1. Canciones → «Nueva canción» (la canción de prueba): debe crearse como borrador.                         [insert en songs]
--   2. Edítale el título, el tono o el BPM y guarda; recarga la página y comprueba que quedó.                  [update en songs]
--   3. Adjuntos de la canción de prueba: agrega un ENLACE, y sube un PDF pequeño de prueba; ábrelos; bórralos. [insert/delete en song_attachments + storage]
--   4. Abre el editor de acordes de la canción de prueba, cambia algo y guarda.                                [song_sections, por la llave de servicio]
--   5. En un servicio de PRUEBA (no uno real): agrega una canción al orden, muévela de lugar y quítala.        [service_blocks, ruta del servidor: no lo cambia esta migración, pero se confirma que todo sigue igual]
--   6. Borra la canción de prueba.                                                                              [delete en songs]
--   7. (Opcional) Con una persona que sea líder y NO administradora, abre la app en el teléfono: debe ver la biblioteca de canciones como siempre (la lectura no cambia).
-- SEÑAL PARA REVERTIR (aplicar la VUELTA ATRÁS de inmediato): cualquiera de los pasos 1-6 falla para una administradora con un error de guardado, o en la consola del navegador aparece «new row violates row-level security policy» / código 42501,
--   o un guardado dice «listo» pero al recargar no cambió nada (update/delete que afecta 0 filas). También si cualquier pantalla de lectura (lista de canciones, portal del músico) queda vacía.
-- ═════════════════════════════════════════════════════════════════════════════════════
-- VUELTA ATRÁS (restaura las políticas abiertas actuales: for all, rol public, using true; los nombres de las de song_sections y song_attachments son los de la 017; las de songs, «public read/write songs» según el patrón del repo,
-- funcionalmente idénticas). Ejecutar solo si Claudia lo pide:
--   begin;
--   drop policy if exists "lectura publica songs" on public.songs;
--   drop policy if exists "admins insertan songs" on public.songs;
--   drop policy if exists "admins actualizan songs" on public.songs;
--   drop policy if exists "admins borran songs" on public.songs;
--   drop policy if exists "lectura publica song_attachments" on public.song_attachments;
--   drop policy if exists "admins insertan song_attachments" on public.song_attachments;
--   drop policy if exists "admins actualizan song_attachments" on public.song_attachments;
--   drop policy if exists "admins borran song_attachments" on public.song_attachments;
--   drop policy if exists "lectura publica song_sections" on public.song_sections;
--   drop policy if exists "admins insertan song_sections" on public.song_sections;
--   drop policy if exists "admins actualizan song_sections" on public.song_sections;
--   drop policy if exists "admins borran song_sections" on public.song_sections;
--   create policy "public write songs" on public.songs for all using (true) with check (true);
--   create policy "abierta song_attachments" on public.song_attachments for all using (true) with check (true);
--   create policy "abierta song_sections" on public.song_sections for all using (true) with check (true);
--   commit;
