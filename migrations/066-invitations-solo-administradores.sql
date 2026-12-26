-- 066 · invitations: con sesión, solo un administrador de la organización del servicio puede leer las convocatorias (etapa B). NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: el código de /api/lider/inicio (lee las convocatorias con la llave de servicio y recorta lo del líder) tiene que estar en main, y la 064 ya aplicada.
-- Qué cambia: «public read invitations» dejaba que cualquier persona con sesión leyera las convocatorias de todas. El portal y las pantallas del líder no se afectan: van por el servidor.
-- Si algo no calza con lo esperado (antes o después del cambio), se detiene con un error y NO queda nada a medias: todo va en una sola transacción.

begin;
-- ANTES: ¿la base está como se espera?
do $$
begin
  if not coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.invitations')), false) then raise exception 'invitations no existe o no tiene RLS encendida. No se cambió nada.'; end if;
  if not coalesce((select not has_column_privilege('authenticated', 'public.invitations', 'token', 'select') and has_column_privilege('authenticated', 'public.invitations', 'id', 'select')), false) then raise exception 'Falta aplicar la 064. No se cambió nada.'; end if;
  if not coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['public read invitations']::text[] from pg_policies where schemaname = 'public' and tablename = 'invitations'), false) then raise exception 'Las políticas de invitations no son las esperadas. No se cambió nada.'; end if;
  if not coalesce((select prosecdef from pg_proc where oid = to_regprocedure('public.is_org_admin(text, uuid)')), false) then raise exception 'is_org_admin no existe o no es la esperada. No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('authenticated', 'public.services', 'select') and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'services' and cmd in ('SELECT', 'ALL') and roles && '{authenticated,public}'::name[])), false) then raise exception 'Con sesión no se puede leer services: el administrador no vería las convocatorias. No se cambió nada.'; end if;
  if not coalesce((select pg_has_role(current_user, 'authenticated', 'member') and not row_security_active('public.members') and not row_security_active('public.team_members') and not row_security_active('public.invitations') and not row_security_active('public.services')), false) then raise exception 'Quien corre este SQL no puede hacer la prueba real (actuar como una sesión y ver todas las filas para comparar). No se cambió nada.'; end if;
  if not coalesce((select exists (select 1 from public.members m join public.team_members tm on tm.member_id = m.id and tm.is_leader where m.email is not null) and exists (select 1 from public.members m join public.organization_members om on om.person_id = m.id and om.role in ('owner', 'admin') where m.email is not null) and exists (select 1 from public.members m where m.email is not null and exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id and t.archived_at is null where tm.member_id = m.id) and not exists (select 1 from public.team_members tm where tm.member_id = m.id and tm.is_leader) and not exists (select 1 from public.organization_members om where om.person_id = m.id and om.role in ('owner', 'admin')))), false) then raise exception 'Falta un líder, un administrador o un voluntario con correo para la prueba real. No se cambió nada.'; end if;
  if not coalesce((select exists (select 1 from public.invitations i join public.services s on s.id = i.service_id join public.organization_members om on om.organization_id = s.organization_id and om.role in ('owner', 'admin'))), false) then raise exception 'No hay ninguna convocatoria que un administrador deba ver: la prueba real no probaría nada. No se cambió nada.'; end if;
end $$;

drop policy "public read invitations" on public.invitations;
drop policy if exists "public write invitations" on public.invitations;
create policy "admins leen invitations" on public.invitations
  for select to authenticated
  using (exists (select 1 from public.services s
                 where s.id = invitations.service_id
                   and public.is_org_admin(auth.jwt() ->> 'email', s.organization_id)));

-- DESPUÉS: ¿quedó como se quería?
do $$
begin
  if not coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['admins leen invitations']::text[] from pg_policies where schemaname = 'public' and tablename = 'invitations'), false) then raise exception 'Las políticas no quedaron como se esperaba. No se cambió nada.'; end if;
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
    select coalesce(array_agg(i.id order by i.id), '{}') into esperado from public.invitations i
      join public.services s on s.id = i.service_id
     where exists (select 1 from public.members yo join public.organization_members om on om.person_id = yo.id and om.role in ('owner', 'admin')
                    where lower(yo.email) = lower(c.email) and om.organization_id = s.organization_id);   -- solo quien administra; un líder o un voluntario, ninguna
    begin
      perform set_config('request.jwt.claims', json_build_object('email', c.email, 'role', 'authenticated')::text, true);
      set local role authenticated;
      select coalesce(array_agg(x.id order by x.id), '{}') into visto from public.invitations x;
    exception when others then
      raise exception 'La prueba real dio error para: % nº % (código %; 42P17 = políticas en círculo, 42501 = sin permiso). No se cambió nada.', c.caso, c.nro, sqlstate;
    end;
    perform set_config('role', rol_previo, true);
    perform set_config('request.jwt.claims', sesion_previa, true);
    if visto is distinct from esperado then
      raise exception 'La prueba real no calza para: % nº %. Ve % convocatorias y debía ver % (o no son las mismas). No se cambió nada.', c.caso, c.nro, cardinality(visto), cardinality(esperado);
    end if;
    probados := probados || c.caso;
    con_filas := con_filas or (c.caso = 'administrador' and cardinality(visto) > 0);
  end loop;
  if not probados @> array['líder', 'administrador', 'voluntario', 'correo ajeno'] or not con_filas then raise exception 'La prueba real quedó incompleta: faltó un tipo de persona o ningún administrador vio convocatorias. No se cambió nada.'; end if;
  if current_user <> usuario_previo or current_setting('role') <> rol_previo or coalesce(current_setting('request.jwt.claims', true), '') <> sesion_previa then raise exception 'No se pudo restaurar la sesión después de la prueba. No se cambió nada.'; end if;
end $$;
commit;

-- VERIFICACIÓN (solo lectura). Esperado: UNA fila — «admins leen invitations», SELECT, authenticated.
-- select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'invitations';

-- ROLLBACK (vuelve al estado que dejó el cierre inmediato)
-- begin;
-- drop policy "admins leen invitations" on public.invitations;
-- create policy "public read invitations" on public.invitations
--   for select to authenticated using (true);
-- commit;
