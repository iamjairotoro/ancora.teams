-- 068 · messages: solo el servidor (llave de servicio). Cierra el chat. NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: el código de Admin › Chats por el servidor (/api/admin/chats) tiene que estar en main. Con el código anterior, ese panel dejaría de mostrar y de borrar mensajes.
-- Qué cambia: hoy un administrador lee y borra `messages` desde el navegador, y ahí le llegan también los mensajes DIRECTOS. Con esto nadie los lee desde el navegador: el portal y el panel van por el servidor.
-- También saca `messages` de los avisos en tiempo real de Supabase: solo los usaba ese panel.
-- Si algo no calza con lo esperado (antes o después del cambio), se detiene con un error y NO queda nada a medias: todo va en una sola transacción.

begin;
-- ANTES: ¿la base está como se espera?
do $$
begin
  if not coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.messages')), false) then raise exception 'messages no existe o no tiene RLS encendida. No se cambió nada.'; end if;
  if not coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['admins borran messages', 'admins leen messages']::text[] from pg_policies where schemaname = 'public' and tablename = 'messages'), false) then raise exception 'Las políticas de messages no son las que dejó el cierre inmediato. No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('authenticated', 'public.messages', 'select') and has_table_privilege('authenticated', 'public.messages', 'delete') and not has_any_column_privilege('anon', 'public.messages', 'select')), false) then raise exception 'Los permisos de messages no son los que dejó el cierre inmediato. No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('service_role', 'public.messages', 'select') and has_table_privilege('service_role', 'public.messages', 'insert') and has_table_privilege('service_role', 'public.messages', 'delete')), false) then raise exception 'El servidor no tiene permisos sobre messages: el chat dejaría de funcionar. No se cambió nada.'; end if;
  if not coalesce((select not exists (select 1 from pg_publication where pubname = 'supabase_realtime' and puballtables)), false) then raise exception 'El tiempo real publica todas las tablas: no se puede sacar solo messages. No se cambió nada.'; end if;
end $$;

drop policy "admins leen messages" on public.messages;
drop policy "admins borran messages" on public.messages;
revoke all on table public.messages from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime drop table public.messages;
  end if;
end $$;

-- DESPUÉS: ¿quedó como se quería?
do $$
begin
  if not coalesce((select not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'messages')), false) then raise exception 'Quedó alguna política. No se cambió nada.'; end if;
  if not coalesce((select bool_and(not has_any_column_privilege(r, 'public.messages', 'select, insert, update') and not has_table_privilege(r, 'public.messages', 'delete')) from unnest(array['anon', 'authenticated']) r), false) then raise exception 'El navegador todavía tiene algún permiso. No se cambió nada.'; end if;
  if not coalesce((select not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages')), false) then raise exception 'messages sigue en el tiempo real. No se cambió nada.'; end if;
end $$;
commit;

-- VERIFICACIÓN (solo lectura). Esperado: 0 políticas · rls true · las cuatro últimas columnas false.
-- select (select count(*) from pg_policies where schemaname = 'public' and tablename = 'messages') as politicas,
--        (select relrowsecurity from pg_class where oid = 'public.messages'::regclass) as rls,
--        has_table_privilege('authenticated', 'public.messages', 'select') as sesion_lee,
--        has_table_privilege('authenticated', 'public.messages', 'delete') as sesion_borra,
--        has_table_privilege('anon', 'public.messages', 'select') as anon_lee,
--        exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'messages') as tiempo_real;

-- ROLLBACK (vuelve al estado que dejó el cierre inmediato: solo un administrador lee y borra desde el navegador)
-- begin;
-- grant select, delete on table public.messages to authenticated;
-- create policy "admins leen messages" on public.messages for select to authenticated
--   using (exists (select 1 from public.members m where m.id = messages.member_id
--                  and public.is_org_admin(auth.jwt() ->> 'email', m.organization_id)));
-- create policy "admins borran messages" on public.messages for delete to authenticated
--   using (exists (select 1 from public.members m where m.id = messages.member_id
--                  and public.is_org_admin(auth.jwt() ->> 'email', m.organization_id)));
-- alter publication supabase_realtime add table public.messages;   -- solo si el diagnóstico previo decía «en tiempo real: sí»
-- commit;
