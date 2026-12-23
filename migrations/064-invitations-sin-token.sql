-- 064 · invitations: la columna `token` (la credencial del enlace del correo) deja de poder leerse desde el navegador. NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: el código de la etapa A tiene que estar en main. El código anterior lee todas las columnas (select '*') en /admin (servicio y ensayo): con este SQL esas lecturas darían «permission denied».
-- Las pestañas de administración abiertas desde antes del despliegue tienen que recargarse.
-- Qué hace: quita a `authenticated` todos los permisos de la tabla y le devuelve SOLO leer estas columnas. Escribir ya no se hacía desde el navegador (las rutas usan la llave de servicio).
-- Las políticas (RLS) no cambian. `anon` ya no tenía ningún permiso.
-- Ojo al comprobar permisos: has_table_privilege con varios separados por coma da true si tiene CUALQUIERA. «Tiene todos» se pregunta de a uno; la lista con coma solo sirve para «no tiene ninguno».
-- Si algo no calza con lo esperado (antes o después del cambio), se detiene con un error y NO queda nada a medias: todo va en una sola transacción.

begin;
-- ANTES: ¿la base está como se espera?
do $$
begin
  if not coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.invitations')), false) then raise exception 'invitations no existe o no tiene RLS encendida. No se cambió nada.'; end if;
  if not coalesce((select count(*) = 13 from information_schema.columns where table_schema = 'public' and table_name = 'invitations' and column_name in ('token', 'id', 'service_id', 'member_id', 'team_id', 'status', 'comentario', 'sent_at', 'needs_reassignment_confirm', 'declined_reason', 'superseded_by', 'email_status', 'email_error')), false) then raise exception 'A invitations le falta alguna columna esperada. No se cambió nada.'; end if;
  if not coalesce((select has_column_privilege('authenticated', 'public.invitations', 'token', 'select')), false) then raise exception 'La columna token ya no se podía leer: esta migración parece aplicada. No se cambió nada.'; end if;
  if not coalesce((select not has_any_column_privilege('anon', 'public.invitations', 'select')), false) then raise exception 'anon todavía puede leer invitations: falta el cierre inmediato. No se cambió nada.'; end if;
  if not coalesce((select coalesce(array_agg(policyname::text order by policyname::text collate "C"), '{}') = array['public read invitations']::text[] from pg_policies where schemaname = 'public' and tablename = 'invitations'), false) then raise exception 'Las políticas de invitations no son las esperadas. No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('service_role', 'public.invitations', 'select') and has_table_privilege('service_role', 'public.invitations', 'insert') and has_table_privilege('service_role', 'public.invitations', 'update') and has_table_privilege('service_role', 'public.invitations', 'delete')), false) then raise exception 'El servidor no tiene los cuatro permisos (leer, crear, cambiar y borrar) sobre invitations. No se cambió nada.'; end if;
end $$;

revoke all on table public.invitations from authenticated;
grant select (id, service_id, member_id, team_id, status, comentario, sent_at, needs_reassignment_confirm,
              declined_reason, superseded_by, email_status, email_error)
  on public.invitations to authenticated;

-- DESPUÉS: ¿quedó como se quería?
do $$
begin
  if not coalesce((select not has_column_privilege('authenticated', 'public.invitations', 'token', 'select')), false) then raise exception 'La columna token sigue legible. No se cambió nada.'; end if;
  if not coalesce((select bool_and(has_column_privilege('authenticated', 'public.invitations', c, 'select')) from unnest(array['id', 'service_id', 'member_id', 'team_id', 'status', 'comentario', 'sent_at', 'needs_reassignment_confirm', 'declined_reason', 'superseded_by', 'email_status', 'email_error']) c), false) then raise exception 'Falta permiso para leer alguna columna. No se cambió nada.'; end if;
  if not coalesce((select not has_any_column_privilege('authenticated', 'public.invitations', 'insert, update') and not has_table_privilege('authenticated', 'public.invitations', 'delete')), false) then raise exception 'authenticated todavía puede escribir. No se cambió nada.'; end if;
  if not coalesce((select has_table_privilege('service_role', 'public.invitations', 'select') and has_table_privilege('service_role', 'public.invitations', 'insert') and has_table_privilege('service_role', 'public.invitations', 'update') and has_table_privilege('service_role', 'public.invitations', 'delete')), false) then raise exception 'El servidor perdió permisos. No se cambió nada.'; end if;
end $$;
commit;

-- VERIFICACIÓN (solo lectura). Esperado: token_legible = false · id_legible = true · escribe = false · anon_lee = false
-- select has_column_privilege('authenticated', 'public.invitations', 'token', 'select') as token_legible,
--        has_column_privilege('authenticated', 'public.invitations', 'id', 'select')    as id_legible,
--        has_table_privilege('authenticated', 'public.invitations', 'insert, update, delete') as escribe,
--        has_any_column_privilege('anon', 'public.invitations', 'select') as anon_lee;

-- El rollback no devuelve los permisos de escribir que tenía `authenticated`: no servían, porque ninguna política deja escribir con sesión.
-- ROLLBACK (vuelve al estado anterior: leer todas las columnas con sesión)
-- begin;
-- grant select on table public.invitations to authenticated;
-- commit;
