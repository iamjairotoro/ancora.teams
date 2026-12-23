-- 067 · push_subscriptions: solo el servidor (llave de servicio). NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: lib/push.ts con la llave de servicio tiene que estar en main. Con el código anterior, los avisos dejarían de salir SIN mostrar ningún error.
-- Qué cambia: el cierre inmediato dejó a la llave pública leer y borrar porque el envío de avisos la usaba. Ya no hace falta.

begin;
drop policy if exists "public read push_subscriptions" on public.push_subscriptions;
drop policy if exists "public write push_subscriptions" on public.push_subscriptions;
alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from public, anon, authenticated;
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
