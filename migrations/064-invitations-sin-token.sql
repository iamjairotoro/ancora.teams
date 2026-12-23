-- 064 · invitations: la columna `token` (la credencial del enlace del correo) deja de poder leerse desde el navegador. NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: el código de la etapa A tiene que estar en main. El código anterior lee todas las columnas (select '*') en /admin (servicio y ensayo): con este SQL esas lecturas darían «permission denied».
-- Las pestañas de administración abiertas desde antes del despliegue tienen que recargarse.
-- Qué hace: quita a `authenticated` todos los permisos de la tabla y le devuelve SOLO leer estas columnas. Escribir ya no se hacía desde el navegador (las rutas usan la llave de servicio).
-- Las políticas (RLS) no cambian. `anon` ya no tenía ningún permiso.

begin;
revoke all on table public.invitations from authenticated;
grant select (id, service_id, member_id, team_id, status, comentario, sent_at, needs_reassignment_confirm,
              declined_reason, superseded_by, email_status, email_error)
  on public.invitations to authenticated;
commit;

-- VERIFICACIÓN (solo lectura). Esperado: token_legible = false · id_legible = true · escribe = false · anon_lee = false
-- select has_column_privilege('authenticated', 'public.invitations', 'token', 'select') as token_legible,
--        has_column_privilege('authenticated', 'public.invitations', 'id', 'select')    as id_legible,
--        has_table_privilege('authenticated', 'public.invitations', 'insert, update, delete') as escribe,
--        has_any_column_privilege('anon', 'public.invitations', 'select') as anon_lee;

-- ROLLBACK (vuelve al estado anterior: leer todas las columnas con sesión)
-- begin;
-- grant select on table public.invitations to authenticated;
-- commit;
