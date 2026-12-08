-- ════════════════════════════════════════════════════════════════════════════════════════════════
-- 057 · «Sirve en otro equipo» (flujo «Seleccionar equipo» / «Bloquear fecha»). PROPUESTA — NO EJECUTADA.
-- 100 % ADITIVA: no cambia ni borra nada de lo que usa `main` (producción) hoy. La base es única (dev y producción).
--   · una columna NUEVA y NULA en date_blocks (sin relleno, sin tocar las filas antiguas);
--   · una función de escritura NUEVA (set_date_blocks_v2); la actual `set_date_blocks` (7 parámetros) queda INTACTA;
--   · una función de lectura NUEVA (team_blocks_in_range_v2); la actual `team_blocks_in_range(date, date)` queda INTACTA.
-- Por qué funciones con nombre nuevo y no «la misma con un parámetro más»: en Postgres, dos funciones del mismo nombre
-- donde una solo añade un parámetro con valor por defecto hacen AMBIGUA la llamada de la vieja («function is not unique»)
-- y romperían a producción. Con otro nombre no hay ambigüedad posible.
-- Antes de correr: respaldo de date_blocks (scripts/respaldo-date-blocks.js) y revisión de Claudia.
-- ════════════════════════════════════════════════════════════════════════════════════════════════

-- 1 · Columna. Una fila «sirve en» lleva en `serving_team_ids` los equipos donde la persona SÍ sirve ese día; su `team_id` es uno de los
--     OTROS equipos (donde figura como no disponible) y `reason` queda nulo. Una fila de bloqueo normal deja la columna nula.
alter table public.date_blocks add column if not exists serving_team_ids uuid[];

-- 2 · Escritura. Reemplaza las filas de la persona en esa fecha (igual que set_date_blocks) y exige lo que la vieja no exige:
--     · bloqueo (p_serving_team_ids nulo o vacío): el motivo es OBLIGATORIO (sin espacios ni caracteres de ancho cero), máximo 500;
--     · «sirve en» (p_serving_team_ids con equipos): deben ser equipos de la persona; se guarda una fila por cada otro equipo ACTIVO
--       (si sirve en todos sus equipos no queda nada que marcar: borra y termina); el motivo se ignora y queda nulo.
create or replace function public.set_date_blocks_v2(
  p_member_id         uuid,
  p_date              date,
  p_team_ids          uuid[],      -- solo bloqueo: NULL = todos; lista = esos equipos; '{}' = ninguno (borra). Ignorado en «sirve en».
  p_reason            text,
  p_start_date        date,
  p_end_date          date,
  p_service_id        uuid,
  p_serving_team_ids  uuid[]       -- NULL o '{}' = bloqueo; lista = «sirve en» esos equipos
)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_mine    uuid[];   -- equipos ACTIVOS de la persona
  v_all     uuid[];   -- todos sus equipos (también archivados): para validar pertenencia
  v_serving uuid[];
  v_ids     uuid[];
  v_reason  text := nullif(btrim(p_reason), '');
begin
  if p_member_id is null or p_date is null then raise exception 'persona y fecha son obligatorias'; end if;

  select coalesce(array_agg(distinct tm.team_id), '{}') into v_all from team_members tm where tm.member_id = p_member_id;
  select coalesce(array_agg(distinct tm.team_id), '{}') into v_mine
    from team_members tm join teams t on t.id = tm.team_id and t.archived_at is null where tm.member_id = p_member_id;

  v_serving := coalesce(p_serving_team_ids, '{}');

  if cardinality(v_serving) > 0 then
    -- «Sirve en»: sus equipos deben ser de la persona; la lista no puede traer ids ajenos.
    if exists (select 1 from unnest(v_serving) x where not (x = any (v_all))) then raise exception 'un equipo no pertenece a la persona'; end if;
    select coalesce(array_agg(distinct x), '{}') into v_serving from unnest(v_serving) x;
    delete from date_blocks where member_id = p_member_id and blocked_date = p_date;
    -- Los equipos ACTIVOS donde NO sirve: ahí figura como no disponible.
    select coalesce(array_agg(x), '{}') into v_ids from unnest(v_mine) x where not (x = any (v_serving));
    if cardinality(v_ids) = 0 then return; end if;
    insert into date_blocks (member_id, blocked_date, reason, start_date, end_date, service_id, team_id, serving_team_ids)
    select p_member_id, p_date, null, p_date, p_date, p_service_id, x, v_serving from unnest(v_ids) x;
    return;
  end if;

  -- Bloqueo normal: el motivo es obligatorio salvo que sea «ninguno» (borrar).
  if p_team_ids is not null then
    select coalesce(array_agg(distinct x), '{}') into v_ids from unnest(p_team_ids) x;
    if exists (select 1 from unnest(v_ids) x where not (x = any (v_all))) then raise exception 'un equipo no pertenece a la persona'; end if;
    if cardinality(v_ids) = 0 then
      delete from date_blocks where member_id = p_member_id and blocked_date = p_date;
      return;
    end if;
  end if;
  if regexp_replace(coalesce(p_reason, ''), E'[[:space:]\u200b-\u200d\u2060\ufeff]', '', 'g') = '' then raise exception 'el motivo es obligatorio'; end if;
  if char_length(v_reason) > 500 then raise exception 'el motivo es demasiado largo'; end if;

  delete from date_blocks where member_id = p_member_id and blocked_date = p_date;
  if p_team_ids is null or (cardinality(v_mine) > 0 and v_mine <@ v_ids) then
    insert into date_blocks (member_id, blocked_date, reason, start_date, end_date, service_id, team_id, serving_team_ids)
    values (p_member_id, p_date, v_reason, coalesce(p_start_date, p_date), coalesce(p_end_date, p_date), p_service_id, null, null);
  else
    insert into date_blocks (member_id, blocked_date, reason, start_date, end_date, service_id, team_id, serving_team_ids)
    select p_member_id, p_date, v_reason, coalesce(p_start_date, p_date), coalesce(p_end_date, p_date), p_service_id, x, null from unnest(v_ids) x;
  end if;
end;
$$;
revoke all on function public.set_date_blocks_v2(uuid, date, uuid[], text, date, date, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.set_date_blocks_v2(uuid, date, uuid[], text, date, date, uuid, uuid[]) to service_role;

-- 3 · Lectura. Igual que team_blocks_in_range (mismas reglas de visibilidad: administración de la organización o líder de ESE equipo) más
--     `serving_names`: los nombres de los equipos ACTIVOS donde la persona sirve ese día (en el orden de la app), y `serving_other`: verdadero
--     si hay equipos donde sirve que ya no existen o están archivados («Sirve en otro equipo»). Nulo/falso en un bloqueo normal.
create or replace function public.team_blocks_in_range_v2(p_from date, p_to date)
returns table(member_id uuid, team_id uuid, blocked_date date, reason text, serving_team_ids uuid[], serving_names text[], serving_other boolean)
language sql stable security definer set search_path = public, pg_temp
as $$
  with me as (select lower(auth.jwt() ->> 'email') as email),
  filas as (
    select db.member_id, tm.team_id, db.blocked_date, db.reason, db.serving_team_ids
      from date_blocks db
      join team_members tm on tm.member_id = db.member_id
      join teams t on t.id = tm.team_id and t.archived_at is null
      cross join me
     where db.blocked_date between p_from and p_to
       and (db.team_id is null or db.team_id = tm.team_id)
       and (is_org_admin(me.email, tm.organization_id) or is_team_leader(me.email, tm.team_id, tm.organization_id))
    union all
    select db.member_id, null::uuid, db.blocked_date, db.reason, db.serving_team_ids
      from date_blocks db
      join members m on m.id = db.member_id
      cross join me
     where db.blocked_date between p_from and p_to
       and not exists (select 1 from team_members tm join teams t on t.id = tm.team_id and t.archived_at is null where tm.member_id = db.member_id)
       and is_org_admin(me.email, m.organization_id)
  )
  select f.member_id, f.team_id, f.blocked_date, f.reason, f.serving_team_ids,
         case when f.serving_team_ids is null then null
              else (select array_agg(t.name order by t.sort_order, t.name) from teams t where t.id = any (f.serving_team_ids) and t.archived_at is null) end,
         case when f.serving_team_ids is null then false
              else exists (select 1 from unnest(f.serving_team_ids) s where not exists (select 1 from teams t where t.id = s and t.archived_at is null)) end
    from filas f
$$;
revoke all on function public.team_blocks_in_range_v2(date, date) from public, anon;
grant execute on function public.team_blocks_in_range_v2(date, date) to authenticated;

-- ── Comprobaciones de solo lectura (después de correr) ──
-- select column_name, data_type from information_schema.columns where table_name = 'date_blocks' and column_name = 'serving_team_ids';
-- select proname, pronargs from pg_proc where proname in ('set_date_blocks', 'set_date_blocks_v2', 'team_blocks_in_range', 'team_blocks_in_range_v2') order by 1;
--   (deben salir las dos viejas, con 7 y 2 argumentos, y las dos nuevas, con 8 y 2)

-- ── Cómo deshacerlo (solo si se pide; la columna es nula y nadie más la usa) ──
-- drop function if exists public.team_blocks_in_range_v2(date, date);
-- drop function if exists public.set_date_blocks_v2(uuid, date, uuid[], text, date, date, uuid, uuid[]);
-- alter table public.date_blocks drop column if exists serving_team_ids;
