-- 065 · members: con su sesión, un líder solo puede leer a las personas de los equipos que lidera. NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: el código que lee las personas de Inicio por el servidor (/api/lider/inicio) tiene que estar en main. Con el código anterior, el Inicio del líder dejaría lugares sin nombre.
-- Qué cambia: «lideres leen members» entregaba TODAS las personas de la organización, con todas sus columnas. La nueva política exige que la persona sea integrante de un equipo que quien pregunta lidera.
--   · Lidera varios equipos: ve a la gente de todos ellos.      · Equipo archivado: no cuenta (is_team_leader ya lo excluye, migración 059).
--   · Siguen igual: «personas leen su propia fila» y «org admins write members».
-- Sigue pudiendo leer TODAS las columnas de su propia gente (dirección, estado civil…): RLS filtra filas, no columnas.
-- Si algo no calza con lo esperado (antes o después del cambio), se detiene con un error y NO queda nada a medias: todo va en una sola transacción.

begin;
-- ANTES: ¿la base está como se espera?
do $$
begin
  if not coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.members')), false) then raise exception 'members no existe o no tiene RLS encendida. No se cambió nada.'; end if;
  if not coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['lideres leen members', 'org admins write members', 'personas leen su propia fila']::text[] from pg_policies where schemaname = 'public' and tablename = 'members'), false) then raise exception 'Las políticas de members no son las esperadas. No se cambió nada.'; end if;
  if not coalesce((select cmd = 'SELECT' and roles = '{authenticated}' and qual like '%is_any_team_leader%' from pg_policies where schemaname = 'public' and tablename = 'members' and policyname = 'lideres leen members'), false) then raise exception 'La política que se reemplaza no es la que se conoce. No se cambió nada.'; end if;
  if not coalesce((select prosecdef and prosrc like '%archived_at%' from pg_proc where oid = to_regprocedure('public.is_team_leader(text, uuid, uuid)')), false) then raise exception 'is_team_leader no existe o no excluye los equipos archivados (migración 059). No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('authenticated', 'public.team_members', 'select') and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'team_members' and cmd in ('SELECT', 'ALL') and roles && '{authenticated,public}'::name[])), false) then raise exception 'Con sesión no se puede leer team_members: el líder no vería a nadie. No se cambió nada.'; end if;
end $$;

drop policy "lideres leen members" on public.members;
create policy "lideres leen a las personas de sus equipos" on public.members
  for select to authenticated
  using (exists (select 1 from public.team_members tm
                 where tm.member_id = members.id
                   and tm.organization_id = members.organization_id
                   and public.is_team_leader(auth.jwt() ->> 'email', tm.team_id, tm.organization_id)));

-- DESPUÉS: ¿quedó como se quería?
do $$
begin
  if not coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['lideres leen a las personas de sus equipos', 'org admins write members', 'personas leen su propia fila']::text[] from pg_policies where schemaname = 'public' and tablename = 'members'), false) then raise exception 'Las políticas no quedaron como se esperaba. No se cambió nada.'; end if;
end $$;
commit;

-- VERIFICACIÓN (solo lectura). Esperado: 3 filas — «lideres leen a las personas de sus equipos» (SELECT), «org admins write members» (ALL), «personas leen su propia fila» (SELECT), todas para authenticated.
-- select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'members' order by policyname;
-- Cuántas personas verá cada líder (sin nombres ni correos). `vera` tiene que ser mayor que 0 y, salvo que lidere a todo el mundo, menor que `total`:
-- select row_number() over () as lider, count(distinct tm2.member_id) as vera,
--        (select count(*) from public.members m where m.organization_id = min(tm.organization_id::text)::uuid) as total
--   from public.team_members tm join public.teams t on t.id = tm.team_id and t.archived_at is null
--   join public.team_members tm2 on tm2.team_id = tm.team_id
--  where tm.is_leader group by tm.member_id;

-- ROLLBACK (vuelve a la política anterior)
-- begin;
-- drop policy "lideres leen a las personas de sus equipos" on public.members;
-- create policy "lideres leen members" on public.members
--   for select to authenticated
--   using (is_any_team_leader(auth.jwt() ->> 'email', organization_id));
-- commit;
