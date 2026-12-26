-- ============================================================
-- 071 — Comunidad: apodo («¿Cómo te dicen?») y primer ingreso («Queremos conocerte»)
--
-- Aditivo: dos columnas nuevas en `members`, vacías. No cambia políticas ni datos.
-- El código funciona con y sin esto: sin las columnas no aparece nada nuevo.
-- ⚠️ Al correrlo, la pantalla «Queremos conocerte» aparece a cada persona que entre desde un celular con el código nuevo.
-- Requisito: el 064 a 068 ya corridos (aquí se comprueba el 065; el resto, con diagnostico-064-068.sql).
-- Se puede correr más de una vez.
-- ============================================================

begin;

do $$ begin
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'members' and policyname = 'lideres leen members') then
    raise exception 'Falta correr el 065. No se cambió nada.';
  end if;
end $$;

alter table public.members add column if not exists apodo text;
alter table public.members add column if not exists bienvenida_at timestamptz;
alter table public.members drop constraint if exists members_apodo_largo;
alter table public.members add constraint members_apodo_largo
  check (apodo is null or char_length(btrim(apodo)) between 1 and 30);

commit;


-- ───────────────────────────────────────
-- VERIFICACIÓN (solo lectura)
-- ───────────────────────────────────────
-- Deben salir 2 filas (apodo · text, bienvenida_at · timestamp with time zone) y debajo 1 fila con 0 y 0:
--
-- select column_name, data_type from information_schema.columns
--  where table_schema = 'public' and table_name = 'members' and column_name in ('apodo', 'bienvenida_at') order by 1;
-- select count(apodo) as con_apodo, count(bienvenida_at) as ya_vieron_la_bienvenida from public.members;


-- ───────────────────────────────────────
-- REVERTIR (borra los apodos y quién ya vio la bienvenida; la app vuelve a comportarse como antes)
-- ───────────────────────────────────────
-- alter table public.members drop constraint if exists members_apodo_largo;
-- alter table public.members drop column if exists apodo, drop column if exists bienvenida_at;
