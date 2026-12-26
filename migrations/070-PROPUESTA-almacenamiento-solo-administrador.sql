-- ═══════════════════════════════════════════════════════════════════════════════
-- 070 · Adjuntos de canciones: subir, reemplazar y borrar archivos DESDE EL NAVEGADOR, solo el administrador.
-- ESTADO: PROPUESTA. NO EJECUTADA. La ejecuta Claudia, a mano, y solo cuando el código de `canciones-movil` esté en main.
--
-- Por qué: las políticas de la 036 (song-audio) y la 062 (song-attachments) dejan que la sesión de un LÍDER con biblioteca suba, reemplace y borre archivos directo en el almacenamiento, sin pasar por la app. La tabla song_attachments ya es solo del
--   administrador (063), así que por ahí podría borrar un archivo y dejar su fila rota. Desde `canciones-movil` el líder usa /api/admin/canciones/adjuntos (llave de servicio, no pasa por estas políticas): el permiso sobra.
-- Qué cambia: can_manage_library_files → is_org_admin (023: owner o admin) en las SEIS políticas de escritura de los dos espacios. No toca lectura, tablas, filas, archivos ni otros espacios. can_manage_library_files no se borra.
-- ADMINISTRADOR EN ESCRITORIO: no lo afecta. Sube y quita desde el navegador con su sesión e is_org_admin es verdadero para él; la lectura no cambia.
-- ANTES de ejecutar: main ya no debe tener ninguna pantalla donde un líder suba o quite con su sesión. Hoy no la hay (en main solo /admin, que exige administrador), pero el orden seguro es código primero.
-- ═══════════════════════════════════════════════════════════════════════════════
-- 0 · ANTES (solo lectura)
-- a) Deben salir 6 filas, todas con usa_can_manage = true. Si no, NO ejecutar:
--   select policyname, cmd, coalesce(qual, '') || ' ' || coalesce(with_check, '') ilike '%can_manage_library_files%' as usa_can_manage
--   from pg_policies where schemaname = 'storage' and tablename = 'objects' and cmd <> 'SELECT' and (policyname like '%adjuntos de canciones' or policyname like 'biblioteca % audio de canciones') order by policyname;
-- b) Cada administrador debe dar true. Si alguno da false, NO ejecutar:
--   select m.id, public.is_org_admin(m.email, om.organization_id) as es_admin from organization_members om join members m on m.id = om.person_id where om.role in ('owner', 'admin');

begin;

-- song-attachments (PDF e imágenes): la ruta es {song_id}/…, sin la organización, por eso va fija como en la 062.
drop policy if exists "admins suben adjuntos de canciones" on storage.objects;
create policy "admins suben adjuntos de canciones" on storage.objects for insert to authenticated
  with check (bucket_id = 'song-attachments' and public.is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001'));
drop policy if exists "admins reemplazan adjuntos de canciones" on storage.objects;
create policy "admins reemplazan adjuntos de canciones" on storage.objects for update to authenticated
  using (bucket_id = 'song-attachments' and public.is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001'))
  with check (bucket_id = 'song-attachments' and public.is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001'));
drop policy if exists "admins borran adjuntos de canciones" on storage.objects;
create policy "admins borran adjuntos de canciones" on storage.objects for delete to authenticated
  using (bucket_id = 'song-attachments' and public.is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001'));

-- song-audio: la organización va por delante en la ruta.
drop policy if exists "biblioteca sube audio de canciones" on storage.objects;
create policy "biblioteca sube audio de canciones" on storage.objects for insert to authenticated
  with check (bucket_id = 'song-audio' and public.is_org_admin(auth.jwt()->>'email', public.storage_path_org(name)));
drop policy if exists "biblioteca reemplaza audio de canciones" on storage.objects;
create policy "biblioteca reemplaza audio de canciones" on storage.objects for update to authenticated
  using (bucket_id = 'song-audio' and public.is_org_admin(auth.jwt()->>'email', public.storage_path_org(name)))
  with check (bucket_id = 'song-audio' and public.is_org_admin(auth.jwt()->>'email', public.storage_path_org(name)));
drop policy if exists "biblioteca borra audio de canciones" on storage.objects;
create policy "biblioteca borra audio de canciones" on storage.objects for delete to authenticated
  using (bucket_id = 'song-audio' and public.is_org_admin(auth.jwt()->>'email', public.storage_path_org(name)));

commit;

-- ═══════════════════════════════════════════════════════════════════════════════
-- DESPUÉS (solo lectura): 6 filas, todas con solo_admin = true
--   select policyname, cmd, coalesce(qual, '') || ' ' || coalesce(with_check, '') ilike '%is_org_admin%' and coalesce(qual, '') || ' ' || coalesce(with_check, '') not ilike '%can_manage_library_files%' as solo_admin
--   from pg_policies where schemaname = 'storage' and tablename = 'objects' and cmd <> 'SELECT' and (policyname like '%adjuntos de canciones' or policyname like 'biblioteca % audio de canciones') order by policyname;
-- Y en la app: el administrador sube y quita un PDF y un audio de prueba en escritorio; el líder, en el teléfono.
--
-- VUELTA ATRÁS: volver a correr el bloque begin…commit de la 062 (song-attachments) y las tres políticas de escritura de la parte C de la 036 (song-audio).
-- ═══════════════════════════════════════════════════════════════════════════════
