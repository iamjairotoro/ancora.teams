-- ═════════════════════════════════════════════════════════════════════════════════════
-- 062 · Adjuntos de canciones (storage, bucket song-attachments): INSERT/UPDATE/DELETE solo para
--        administrador o líder de un equipo ACTIVO con teams.library_access = true («Alabanza»).
-- ESTADO: EJECUTADA por Claudia el 2026-12-12, a mano, en el editor SQL de Supabase (base real: dev y producción son una sola). Verificación A: 3 filas, todas con usa_can_manage y sin_is_any_team_leader en true; B: puede_gestionar = true solo para los administradores y el líder de Alabanza. No volver a ejecutar.
-- Qué cambia: reemplaza is_any_team_leader (cualquier líder de cualquier equipo; migración 023, PASO 9) por can_manage_library_files (migración 036: owner/admin, o líder de equipo activo con library_access).
-- La lectura («miembros leen adjuntos de canciones», 021) no se toca. No toca tablas, filas ni otros buckets (song-audio ya usa esta función).
-- La organización va FIJA (como en la 023) y no storage_path_org(name): los PDF e imágenes se guardan en {song_id}/… sin la organización por delante (lib/subirAdjunto.ts), y con storage_path_org la función daría null y negaría a todos.
-- Estado de la base al 2026-12-12 (consultas de Claudia): library_access = true solo en Alabanza (2 líderes); Montaje, Producción y Logística en false; las tres políticas de escritura usan hoy is_org_admin OR is_any_team_leader.
-- No rompe ninguna pantalla: subir y borrar adjuntos solo existe en /admin (solo administrador). Un líder de Montaje, Producción o Logística deja de poder escribir en este bucket con su sesión.
-- Insuficiente por sí sola: la tabla song_attachments (y songs, song_sections) seguían abiertas; eso lo cerró la 063 (también ejecutada el 2026-12-12).
-- ═════════════════════════════════════════════════════════════════════════════════════
-- 0 · ANTES (solo lectura): debe haber al menos un equipo con library_access = true y sus líderes; si no, solo los administradores podrán subir.
--   select t.name, t.library_access, t.archived_at, (select count(*) from team_members tm where tm.team_id = t.id and tm.is_leader) as lideres from teams t order by t.name;
--   select policyname, cmd from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like '%adjuntos de canciones' order by cmd;

begin;

drop policy if exists "admins suben adjuntos de canciones" on storage.objects;
create policy "admins suben adjuntos de canciones"
on storage.objects for insert
with check (
  bucket_id = 'song-attachments'
  and public.can_manage_library_files(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
);

drop policy if exists "admins reemplazan adjuntos de canciones" on storage.objects;
create policy "admins reemplazan adjuntos de canciones"
on storage.objects for update
using (
  bucket_id = 'song-attachments'
  and public.can_manage_library_files(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
)
with check (
  bucket_id = 'song-attachments'
  and public.can_manage_library_files(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
);

drop policy if exists "admins borran adjuntos de canciones" on storage.objects;
create policy "admins borran adjuntos de canciones"
on storage.objects for delete
using (
  bucket_id = 'song-attachments'
  and public.can_manage_library_files(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
);

commit;

-- ═════════════════════════════════════════════════════════════════════════════════════
-- VERIFICACIÓN (solo lectura, después de ejecutar)
-- A · Debe dar 3 filas (DELETE, INSERT, UPDATE), todas con usa_can_manage = true y sin_is_any_team_leader = true:
--   select policyname, cmd,
--          coalesce(qual, '') || ' ' || coalesce(with_check, '') ilike '%can_manage_library_files%' as usa_can_manage,
--          coalesce(qual, '') || ' ' || coalesce(with_check, '') not ilike '%is_any_team_leader%' as sin_is_any_team_leader
--   from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like '%adjuntos de canciones' and cmd <> 'SELECT' order by cmd;
-- B · Quién puede gestionar archivos de la biblioteca: true solo para administradores y líderes de Alabanza (library_access).
--   select m.nombre, m.apellido,
--          public.can_manage_library_files(m.email, '00000000-0000-0000-0000-000000000001') as puede_gestionar,
--          exists (select 1 from organization_members om where om.person_id = m.id and om.role in ('owner','admin')) as es_admin,
--          exists (select 1 from team_members tm where tm.member_id = m.id and tm.is_leader) as es_lider
--   from members m
--   where m.id in (select person_id from organization_members where role in ('owner','admin'))
--      or m.id in (select member_id from team_members where is_leader)
--   order by puede_gestionar desc, m.nombre;
-- ═════════════════════════════════════════════════════════════════════════════════════
-- VUELTA ATRÁS EXACTA (las políticas de migrations/023-organization-roles.sql, PASO 9). Ejecutar solo si Claudia lo pide:
--   begin;
--   drop policy if exists "admins suben adjuntos de canciones" on storage.objects;
--   create policy "admins suben adjuntos de canciones"
--   on storage.objects for insert
--   with check (
--     bucket_id = 'song-attachments'
--     and (
--       is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--       or is_any_team_leader(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--     )
--   );
--   drop policy if exists "admins reemplazan adjuntos de canciones" on storage.objects;
--   create policy "admins reemplazan adjuntos de canciones"
--   on storage.objects for update
--   using (
--     bucket_id = 'song-attachments'
--     and (
--       is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--       or is_any_team_leader(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--     )
--   )
--   with check (
--     bucket_id = 'song-attachments'
--     and (
--       is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--       or is_any_team_leader(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--     )
--   );
--   drop policy if exists "admins borran adjuntos de canciones" on storage.objects;
--   create policy "admins borran adjuntos de canciones"
--   on storage.objects for delete
--   using (
--     bucket_id = 'song-attachments'
--     and (
--       is_org_admin(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--       or is_any_team_leader(auth.jwt()->>'email', '00000000-0000-0000-0000-000000000001')
--     )
--   );
--   commit;
