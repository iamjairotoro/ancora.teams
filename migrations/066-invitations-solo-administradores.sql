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
commit;

-- VERIFICACIÓN (solo lectura). Esperado: UNA fila — «admins leen invitations», SELECT, authenticated.
-- select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'invitations';

-- ROLLBACK (vuelve al estado que dejó el cierre inmediato)
-- begin;
-- drop policy "admins leen invitations" on public.invitations;
-- create policy "public read invitations" on public.invitations
--   for select to authenticated using (true);
-- commit;
