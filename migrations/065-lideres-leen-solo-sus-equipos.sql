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
  if not coalesce((select has_table_privilege('authenticated', 'public.team_members', 'select')), false) then raise exception 'Con sesión no se puede leer team_members: el líder no vería a nadie. No se cambió nada.'; end if;
  if not coalesce((select count(*) = 1 from pg_policies where schemaname = 'public' and tablename = 'team_members' and policyname = 'lideres leen su equipo en team_members' and cmd = 'SELECT' and permissive = 'PERMISSIVE' and roles = '{authenticated}' and qual like '%is_team_leader(%' and qual like '%email%' and qual like '%team_id, organization_id)%'), false) then raise exception 'team_members no tiene la política «lideres leen su equipo en team_members» con is_team_leader (migración 052): el líder no vería a su gente. No se cambió nada.'; end if;
  if not coalesce((select not exists (select 1 from pg_policy p join pg_depend d on d.classid = 'pg_policy'::regclass and d.objid = p.oid where p.polrelid = 'public.team_members'::regclass and d.refclassid = 'pg_class'::regclass and d.refobjid = 'public.members'::regclass)), false) then raise exception 'Una política de team_members consulta la tabla members: las dos se llamarían en círculo. No se cambió nada.'; end if;
  if not coalesce((select pg_has_role(current_user, 'authenticated', 'member') and not row_security_active('public.members') and not row_security_active('public.team_members') and not row_security_active('public.invitations') and not row_security_active('public.services')), false) then raise exception 'Quien corre este SQL no puede hacer la prueba real (actuar como una sesión y ver todas las filas para comparar). No se cambió nada.'; end if;
  if not coalesce((select exists (select 1 from public.members m join public.team_members tm on tm.member_id = m.id and tm.is_leader where m.email is not null) and exists (select 1 from public.members m join public.organization_members om on om.person_id = m.id and om.role in ('owner', 'admin') where m.email is not null) and exists (select 1 from public.members m where m.email is not null and exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id and t.archived_at is null where tm.member_id = m.id) and not exists (select 1 from public.team_members tm where tm.member_id = m.id and tm.is_leader) and not exists (select 1 from public.organization_members om where om.person_id = m.id and om.role in ('owner', 'admin')))), false) then raise exception 'Falta un líder, un administrador o un voluntario con correo para la prueba real. No se cambió nada.'; end if;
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

-- PRUEBA REAL, todavía dentro de la transacción: actúa como la sesión de cada líder, cada administrador, un voluntario y un correo que no es de nadie, y compara las filas que ve cada uno con las que debe ver.
-- Cualquier diferencia o error cancela todo. Los mensajes solo dicen el tipo de persona y un número de orden: ni correos ni nombres.
do $$
declare
  c record; visto uuid[]; esperado uuid[]; probados text[] := '{}'; con_filas boolean := false;
  usuario_previo text := current_user; rol_previo text := current_setting('role'); sesion_previa text := coalesce(current_setting('request.jwt.claims', true), '');
begin
  for c in
    select caso, email, row_number() over (partition by caso order by orden) as nro from (
      select 'líder' as caso, m.email::text as email, m.id::text as orden from public.members m
       where m.email is not null and exists (select 1 from public.team_members tm where tm.member_id = m.id and tm.is_leader)
      union all
      select 'administrador', m.email::text, m.id::text from public.members m
       where m.email is not null and exists (select 1 from public.organization_members om where om.person_id = m.id and om.role in ('owner', 'admin'))
      union all
      (select 'voluntario', m.email::text, m.id::text from public.members m
        where m.email is not null
          and exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id and t.archived_at is null where tm.member_id = m.id)
          and not exists (select 1 from public.team_members tm where tm.member_id = m.id and tm.is_leader)
          and not exists (select 1 from public.organization_members om where om.person_id = m.id and om.role in ('owner', 'admin'))
        order by m.id limit 1)
      union all
      select 'correo ajeno', 'nadie-' || gen_random_uuid() || '@prueba.invalid', ''
    ) casos
  loop
    -- Lo esperado se calcula leyendo las tablas como dueño, sin usar las funciones de rol que se están probando.
    select coalesce(array_agg(m.id order by m.id), '{}') into esperado from public.members m
     where lower(m.email) = lower(c.email)                                                    -- su propia fila
        or exists (select 1 from public.members yo join public.organization_members om on om.person_id = yo.id and om.role in ('owner', 'admin')
                    where lower(yo.email) = lower(c.email) and om.organization_id = m.organization_id)      -- administra su organización
        or exists (select 1 from public.members yo join public.team_members l on l.member_id = yo.id and l.is_leader
                     join public.teams t on t.id = l.team_id and t.archived_at is null
                     join public.team_members tm on tm.team_id = l.team_id and tm.organization_id = l.organization_id
                    where lower(yo.email) = lower(c.email) and tm.member_id = m.id and tm.organization_id = m.organization_id);   -- lidera un equipo activo donde está
    begin
      perform set_config('request.jwt.claims', json_build_object('email', c.email, 'role', 'authenticated')::text, true);
      set local role authenticated;
      select coalesce(array_agg(x.id order by x.id), '{}') into visto from public.members x;
    exception when others then
      raise exception 'La prueba real dio error para: % nº % (código %; 42P17 = políticas en círculo, 42501 = sin permiso). No se cambió nada.', c.caso, c.nro, sqlstate;
    end;
    perform set_config('role', rol_previo, true);
    perform set_config('request.jwt.claims', sesion_previa, true);
    if visto is distinct from esperado then
      raise exception 'La prueba real no calza para: % nº %. Ve % personas y debía ver % (o no son las mismas). No se cambió nada.', c.caso, c.nro, cardinality(visto), cardinality(esperado);
    end if;
    probados := probados || c.caso;
    con_filas := con_filas or (c.caso = 'líder' and cardinality(visto) > 1);
  end loop;
  if not probados @> array['líder', 'administrador', 'voluntario', 'correo ajeno'] or not con_filas then raise exception 'La prueba real quedó incompleta: faltó un tipo de persona o ningún líder vio a su gente. No se cambió nada.'; end if;
  if current_user <> usuario_previo or current_setting('role') <> rol_previo or coalesce(current_setting('request.jwt.claims', true), '') <> sesion_previa then raise exception 'No se pudo restaurar la sesión después de la prueba. No se cambió nada.'; end if;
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
