-- ═════════════════════════════════════════════════════════════════════════════════════
-- 059 · is_team_leader / is_any_team_leader IGNORAN los equipos archivados (teams.archived_at is null).
-- ESTADO: EJECUTADA por Claudia el 2026-12-12, a mano, en el editor SQL de Supabase (base real: dev y producción son una sola). Verificación 2a: 2 filas con filtra_archivados y security_definer en true; 2b: todos los líderes siguen siendo líderes. No volver a ejecutar (es idempotente, pero ya está aplicada).
-- Qué cambia: solo el resultado para quien es líder ÚNICAMENTE de equipos archivados (antes seguía siendo «líder»; después no). Para todo lo demás las dos funciones devuelven exactamente lo mismo que hoy.
-- Estado de la base al 2026-12-11 (consulta (b) del paso 0, corrida por Claudia): NINGÚN líder pertenece a un equipo archivado, así que HOY ejecutarla no cambia el acceso de nadie.
-- Qué depende de estas dos funciones (y por lo tanto cambia solo para equipos archivados): las políticas de lectura del líder (team_members, team_member_positions, banda_assignments, members, team_positions) y
--   las tres de escritura de storage.objects de adjuntos de canciones (INSERT, UPDATE, DELETE: «es administrador O es líder de algún equipo»), la entrada a /home y a Modo Líder (app/auth/callback, lib/AuthGateContext) y
--   las rutas del servidor (lib/auth/authorize.ts). El código del repo YA filtra los equipos archivados por su cuenta, así que funciona igual antes y después de ejecutar esta migración.
-- Es CREATE OR REPLACE de las dos funciones (misma firma, mismos permisos): no toca tablas, filas ni políticas. Atómica: o queda todo o no queda nada.
-- Orden: independiente de la 058 y de la 060/061 (ya ejecutadas). Puede ejecutarse antes o después de desplegar el código del commit 1.
-- ═════════════════════════════════════════════════════════════════════════════════════
-- 0 · ANTES (solo lectura): ¿a quién afecta? Debe devolver 0 filas para que la 059 no cambie el acceso de nadie.
--   select t.name, m.nombre, m.apellido, m.email from team_members tm join teams t on t.id = tm.team_id join members m on m.id = tm.member_id where tm.is_leader and t.archived_at is not null;

begin;

create or replace function is_team_leader(p_email text, p_team_id uuid, p_organization_id uuid)
returns boolean
language sql security definer set search_path = public
as $$
  select exists (
    select 1 from team_members tm
    join members m on m.id = tm.member_id
    join teams t on t.id = tm.team_id
    where lower(m.email) = lower(p_email)
      and tm.organization_id = p_organization_id
      and tm.team_id = p_team_id
      and tm.is_leader = true
      and t.archived_at is null
  );
$$;

create or replace function is_any_team_leader(p_email text, p_organization_id uuid)
returns boolean
language sql security definer set search_path = public
as $$
  select exists (
    select 1 from team_members tm
    join members m on m.id = tm.member_id
    join teams t on t.id = tm.team_id
    where lower(m.email) = lower(p_email)
      and tm.organization_id = p_organization_id
      and tm.is_leader = true
      and t.archived_at is null
  );
$$;

commit;

-- ═════════════════════════════════════════════════════════════════════════════════════
-- VERIFICACIÓN (solo lectura, después de ejecutar). Debe devolver una fila por función con filtra_archivados = true.
--   select p.proname, p.prosrc ilike '%t.archived_at is null%' as filtra_archivados, p.prosecdef as security_definer
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and p.proname in ('is_team_leader', 'is_any_team_leader') order by p.proname;
-- Y para las personas (solo lectura; cambia solo para equipos archivados): líder activo de verdad.
--   select is_any_team_leader(m.email, m.organization_id) as sigue_siendo_lider, m.nombre, m.apellido from members m
--   where m.id in (select tm.member_id from team_members tm where tm.is_leader);
-- ═════════════════════════════════════════════════════════════════════════════════════
-- VUELTA ATRÁS EXACTA (las definiciones de migrations/023-organization-roles.sql, PASO 5, que son las que hay hoy en la base: SIN filtro de archivados). Ejecutar solo si Claudia lo pide:
--   begin;
--   create or replace function is_team_leader(p_email text, p_team_id uuid, p_organization_id uuid)
--   returns boolean
--   language sql security definer set search_path = public
--   as $$
--     select exists (
--       select 1 from team_members tm
--       join members m on m.id = tm.member_id
--       where lower(m.email) = lower(p_email)
--         and tm.organization_id = p_organization_id
--         and tm.team_id = p_team_id
--         and tm.is_leader = true
--     );
--   $$;
--   create or replace function is_any_team_leader(p_email text, p_organization_id uuid)
--   returns boolean
--   language sql security definer set search_path = public
--   as $$
--     select exists (
--       select 1 from team_members tm
--       join members m on m.id = tm.member_id
--       where lower(m.email) = lower(p_email)
--         and tm.organization_id = p_organization_id
--         and tm.is_leader = true
--     );
--   $$;
--   commit;
