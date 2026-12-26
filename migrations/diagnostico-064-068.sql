-- DIAGNÓSTICO ANTES DE 064 A 068. SOLO LECTURA: no cambia nada. Correr UNA vez, antes del primer SQL.
-- Repite las comprobaciones que cada SQL hace al empezar. Esperado: `calza` = true en TODAS las filas. Si alguna dice false, no correr ese SQL ni los siguientes: `si_no_calza` dice qué pasa.
-- (La 066 comprueba además que la 064 ya se aplicó; aquí no aparece porque todavía no corresponde.) La última fila solo informa.
-- La 065 y la 066 hacen además una prueba real con sesiones dentro de su transacción; esa parte no se puede adelantar aquí porque necesita la política nueva.
select 1 as n, '064' as sql, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.invitations')), false)::text as calza, 'invitations no existe o no tiene RLS encendida.' as si_no_calza
union all
select 2 as n, '064' as sql, coalesce((select count(*) = 13 from information_schema.columns where table_schema = 'public' and table_name = 'invitations' and column_name in ('token', 'id', 'service_id', 'member_id', 'team_id', 'status', 'comentario', 'sent_at', 'needs_reassignment_confirm', 'declined_reason', 'superseded_by', 'email_status', 'email_error')), false)::text as calza, 'A invitations le falta alguna columna esperada.' as si_no_calza
union all
select 3 as n, '064' as sql, coalesce((select has_column_privilege('authenticated', 'public.invitations', 'token', 'select')), false)::text as calza, 'La columna token ya no se podía leer: esta migración parece aplicada.' as si_no_calza
union all
select 4 as n, '064' as sql, coalesce((select not has_any_column_privilege('anon', 'public.invitations', 'select')), false)::text as calza, 'anon todavía puede leer invitations: falta el cierre inmediato.' as si_no_calza
union all
select 5 as n, '064' as sql, coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['public read invitations']::text[] from pg_policies where schemaname = 'public' and tablename = 'invitations'), false)::text as calza, 'Las políticas de invitations no son las esperadas.' as si_no_calza
union all
select 6 as n, '064' as sql, coalesce((select has_table_privilege('service_role', 'public.invitations', 'select') and has_table_privilege('service_role', 'public.invitations', 'insert') and has_table_privilege('service_role', 'public.invitations', 'update') and has_table_privilege('service_role', 'public.invitations', 'delete')), false)::text as calza, 'El servidor no tiene los cuatro permisos (leer, crear, cambiar y borrar) sobre invitations.' as si_no_calza
union all
select 7 as n, '065' as sql, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.members')), false)::text as calza, 'members no existe o no tiene RLS encendida.' as si_no_calza
union all
select 8 as n, '065' as sql, coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['lideres leen members', 'org admins write members', 'personas leen su propia fila']::text[] from pg_policies where schemaname = 'public' and tablename = 'members'), false)::text as calza, 'Las políticas de members no son las esperadas.' as si_no_calza
union all
select 9 as n, '065' as sql, coalesce((select cmd = 'SELECT' and roles = '{authenticated}' and qual like '%is_any_team_leader%' from pg_policies where schemaname = 'public' and tablename = 'members' and policyname = 'lideres leen members'), false)::text as calza, 'La política que se reemplaza no es la que se conoce.' as si_no_calza
union all
select 10 as n, '065' as sql, coalesce((select prosecdef and prosrc like '%archived_at%' from pg_proc where oid = to_regprocedure('public.is_team_leader(text, uuid, uuid)')), false)::text as calza, 'is_team_leader no existe o no excluye los equipos archivados (migración 059).' as si_no_calza
union all
select 11 as n, '065' as sql, coalesce((select has_table_privilege('authenticated', 'public.team_members', 'select')), false)::text as calza, 'Con sesión no se puede leer team_members: el líder no vería a nadie.' as si_no_calza
union all
select 12 as n, '065' as sql, coalesce((select count(*) = 1 from pg_policies where schemaname = 'public' and tablename = 'team_members' and policyname = 'lideres leen su equipo en team_members' and cmd = 'SELECT' and permissive = 'PERMISSIVE' and roles = '{authenticated}' and qual like '%is_team_leader(%' and qual like '%email%' and qual like '%team_id, organization_id)%'), false)::text as calza, 'team_members no tiene la política «lideres leen su equipo en team_members» con is_team_leader (migración 052): el líder no vería a su gente.' as si_no_calza
union all
select 13 as n, '065' as sql, coalesce((select not exists (select 1 from pg_policy p join pg_depend d on d.classid = 'pg_policy'::regclass and d.objid = p.oid where p.polrelid = 'public.team_members'::regclass and d.refclassid = 'pg_class'::regclass and d.refobjid = 'public.members'::regclass)), false)::text as calza, 'Una política de team_members consulta la tabla members: las dos se llamarían en círculo.' as si_no_calza
union all
select 14 as n, '065' as sql, coalesce((select pg_has_role(current_user, 'authenticated', 'member') and not row_security_active('public.members') and not row_security_active('public.team_members') and not row_security_active('public.invitations') and not row_security_active('public.services')), false)::text as calza, 'Quien corre este SQL no puede hacer la prueba real (actuar como una sesión y ver todas las filas para comparar).' as si_no_calza
union all
select 15 as n, '065' as sql, coalesce((select exists (select 1 from public.members m join public.team_members tm on tm.member_id = m.id and tm.is_leader where m.email is not null) and exists (select 1 from public.members m join public.organization_members om on om.person_id = m.id and om.role in ('owner', 'admin') where m.email is not null) and exists (select 1 from public.members m where m.email is not null and exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id and t.archived_at is null where tm.member_id = m.id) and not exists (select 1 from public.team_members tm where tm.member_id = m.id and tm.is_leader) and not exists (select 1 from public.organization_members om where om.person_id = m.id and om.role in ('owner', 'admin')))), false)::text as calza, 'Falta un líder, un administrador o un voluntario con correo para la prueba real.' as si_no_calza
union all
select 16 as n, '066' as sql, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.invitations')), false)::text as calza, 'invitations no existe o no tiene RLS encendida.' as si_no_calza
union all
select 17 as n, '066' as sql, coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['public read invitations']::text[] from pg_policies where schemaname = 'public' and tablename = 'invitations'), false)::text as calza, 'Las políticas de invitations no son las esperadas.' as si_no_calza
union all
select 18 as n, '066' as sql, coalesce((select prosecdef from pg_proc where oid = to_regprocedure('public.is_org_admin(text, uuid)')), false)::text as calza, 'is_org_admin no existe o no es la esperada.' as si_no_calza
union all
select 19 as n, '066' as sql, coalesce((select has_table_privilege('authenticated', 'public.services', 'select') and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'services' and cmd in ('SELECT', 'ALL') and roles && '{authenticated,public}'::name[])), false)::text as calza, 'Con sesión no se puede leer services: el administrador no vería las convocatorias.' as si_no_calza
union all
select 20 as n, '066' as sql, coalesce((select pg_has_role(current_user, 'authenticated', 'member') and not row_security_active('public.members') and not row_security_active('public.team_members') and not row_security_active('public.invitations') and not row_security_active('public.services')), false)::text as calza, 'Quien corre este SQL no puede hacer la prueba real (actuar como una sesión y ver todas las filas para comparar).' as si_no_calza
union all
select 21 as n, '066' as sql, coalesce((select exists (select 1 from public.members m join public.team_members tm on tm.member_id = m.id and tm.is_leader where m.email is not null) and exists (select 1 from public.members m join public.organization_members om on om.person_id = m.id and om.role in ('owner', 'admin') where m.email is not null) and exists (select 1 from public.members m where m.email is not null and exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id and t.archived_at is null where tm.member_id = m.id) and not exists (select 1 from public.team_members tm where tm.member_id = m.id and tm.is_leader) and not exists (select 1 from public.organization_members om where om.person_id = m.id and om.role in ('owner', 'admin')))), false)::text as calza, 'Falta un líder, un administrador o un voluntario con correo para la prueba real.' as si_no_calza
union all
select 22 as n, '066' as sql, coalesce((select exists (select 1 from public.invitations i join public.services s on s.id = i.service_id join public.organization_members om on om.organization_id = s.organization_id and om.role in ('owner', 'admin'))), false)::text as calza, 'No hay ninguna convocatoria que un administrador deba ver: la prueba real no probaría nada.' as si_no_calza
union all
select 23 as n, '067' as sql, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.push_subscriptions')), false)::text as calza, 'push_subscriptions no existe o no tiene RLS encendida.' as si_no_calza
union all
select 24 as n, '067' as sql, coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['public read push_subscriptions', 'public write push_subscriptions']::text[] from pg_policies where schemaname = 'public' and tablename = 'push_subscriptions'), false)::text as calza, 'Las políticas de push_subscriptions no son las esperadas.' as si_no_calza
union all
select 25 as n, '067' as sql, coalesce((select has_table_privilege('anon', 'public.push_subscriptions', 'select') and has_table_privilege('anon', 'public.push_subscriptions', 'delete') and not has_any_column_privilege('authenticated', 'public.push_subscriptions', 'select')), false)::text as calza, 'Los permisos de push_subscriptions no son los que dejó el cierre inmediato.' as si_no_calza
union all
select 26 as n, '067' as sql, coalesce((select has_table_privilege('service_role', 'public.push_subscriptions', 'select') and has_table_privilege('service_role', 'public.push_subscriptions', 'delete')), false)::text as calza, 'El servidor no tiene permisos sobre push_subscriptions: los avisos dejarían de salir.' as si_no_calza
union all
select 27 as n, '068' as sql, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.messages')), false)::text as calza, 'messages no existe o no tiene RLS encendida.' as si_no_calza
union all
select 28 as n, '068' as sql, coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['admins borran messages', 'admins leen messages']::text[] from pg_policies where schemaname = 'public' and tablename = 'messages'), false)::text as calza, 'Las políticas de messages no son las que dejó el cierre inmediato.' as si_no_calza
union all
select 29 as n, '068' as sql, coalesce((select has_table_privilege('authenticated', 'public.messages', 'select') and has_table_privilege('authenticated', 'public.messages', 'delete') and not has_any_column_privilege('anon', 'public.messages', 'select')), false)::text as calza, 'Los permisos de messages no son los que dejó el cierre inmediato.' as si_no_calza
union all
select 30 as n, '068' as sql, coalesce((select has_table_privilege('service_role', 'public.messages', 'select') and has_table_privilege('service_role', 'public.messages', 'insert') and has_table_privilege('service_role', 'public.messages', 'delete')), false)::text as calza, 'El servidor no tiene permisos sobre messages: el chat dejaría de funcionar.' as si_no_calza
union all
select 31 as n, '068' as sql, coalesce((select not exists (select 1 from pg_publication where pubname = 'supabase_realtime' and puballtables)), false)::text as calza, 'El tiempo real publica todas las tablas: no se puede sacar solo messages.' as si_no_calza
union all
select 32, '068', case when exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then 'en tiempo real: sí' else 'en tiempo real: no' end, 'Informativo: sirve para el rollback de la 068.'
order by n;
