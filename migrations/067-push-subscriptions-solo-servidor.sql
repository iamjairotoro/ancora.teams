-- 067 · push_subscriptions: solo el servidor (llave de servicio). NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: lib/push.ts con la llave de servicio tiene que estar en main. Con el código anterior, los avisos dejarían de salir SIN mostrar ningún error.
-- Qué cambia: el cierre inmediato dejó a la llave pública leer y borrar porque el envío de avisos la usaba. Ya no hace falta.
-- Si algo no calza con lo esperado (antes o después del cambio), se detiene con un error y NO queda nada a medias: todo va en una sola transacción.

begin;
-- ANTES: ¿la base está como se espera?
do $$
begin
  if not coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.push_subscriptions')), false) then raise exception 'push_subscriptions no existe o no tiene RLS encendida. No se cambió nada.'; end if;
  if not coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['public read push_subscriptions', 'public write push_subscriptions']::text[] from pg_policies where schemaname = 'public' and tablename = 'push_subscriptions'), false) then raise exception 'Las políticas de push_subscriptions no son las esperadas. No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('anon', 'public.push_subscriptions', 'select') and has_table_privilege('anon', 'public.push_subscriptions', 'delete') and not has_any_column_privilege('authenticated', 'public.push_subscriptions', 'select')), false) then raise exception 'Los permisos de push_subscriptions no son los que dejó el cierre inmediato. No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('service_role', 'public.push_subscriptions', 'select') and has_table_privilege('service_role', 'public.push_subscriptions', 'delete')), false) then raise exception 'El servidor no tiene permisos sobre push_subscriptions: los avisos dejarían de salir. No se cambió nada.'; end if;
end $$;

drop policy if exists "public read push_subscriptions" on public.push_subscriptions;
drop policy if exists "public write push_subscriptions" on public.push_subscriptions;
alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from public, anon, authenticated;

-- DESPUÉS: ¿quedó como se quería?
do $$
begin
  if not coalesce((select not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'push_subscriptions')), false) then raise exception 'Quedó alguna política. No se cambió nada.'; end if;
  if not coalesce((select bool_and(not has_any_column_privilege(r, 'public.push_subscriptions', 'select, insert, update') and not has_table_privilege(r, 'public.push_subscriptions', 'delete')) from unnest(array['anon', 'authenticated']) r), false) then raise exception 'El navegador todavía tiene algún permiso. No se cambió nada.'; end if;
end $$;
commit;

-- VERIFICACIÓN (solo lectura). Esperado: 0 políticas, RLS true, y las tres últimas columnas false.
-- select (select count(*) from pg_policies where schemaname = 'public' and tablename = 'push_subscriptions') as politicas,
--        (select relrowsecurity from pg_class where oid = 'public.push_subscriptions'::regclass) as rls,
--        has_table_privilege('anon', 'public.push_subscriptions', 'select') as anon_lee,
--        has_table_privilege('anon', 'public.push_subscriptions', 'delete') as anon_borra,
--        has_table_privilege('authenticated', 'public.push_subscriptions', 'select') as sesion_lee;

-- ROLLBACK (vuelve al estado que dejó el cierre inmediato)
-- begin;
-- grant select, delete on table public.push_subscriptions to anon;
-- create policy "public read push_subscriptions" on public.push_subscriptions for select to anon using (true);
-- create policy "public write push_subscriptions" on public.push_subscriptions for delete to anon using (true);
-- commit;
