-- 066 · invitations: con sesión, solo un administrador de la organización del servicio puede leer las convocatorias (etapa B). NO EJECUTADA: la corre Claudia a mano.
--
-- ANTES DE CORRERLA: el código de /api/lider/inicio (lee las convocatorias con la llave de servicio y recorta lo del líder) tiene que estar en main, y la 064 ya aplicada.
-- Qué cambia: «public read invitations» dejaba que cualquier persona con sesión leyera las convocatorias de todas. El portal y las pantallas del líder no se afectan: van por el servidor.

begin;
drop policy "public read invitations" on public.invitations;
drop policy if exists "public write invitations" on public.invitations;
create policy "admins leen invitations" on public.invitations
  for select to authenticated
  using (exists (select 1 from public.services s
                 where s.id = invitations.service_id
                   and public.is_org_admin(auth.jwt() ->> 'email', s.organization_id)));
commit;

-- VERIFICACIÓN (solo lectura). Esperado: UNA fila — «admins leen invitations», SELECT, authenticated.
-- select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'invitations';

-- ROLLBACK (vuelve al estado que dejó el cierre inmediato)
-- begin;
-- drop policy "admins leen invitations" on public.invitations;
-- create policy "public read invitations" on public.invitations
--   for select to authenticated using (true);
-- commit;
