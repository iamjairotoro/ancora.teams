-- ============================================================
-- 072 — Comunidad: saludos de cumpleaños. NO EJECUTADA: la corre Claudia a mano.
--
-- Aditivo: una tabla nueva y vacía que SOLO lee y escribe el servidor (llave de servicio): RLS encendida, sin políticas y sin permisos para el navegador.
-- El código funciona con y sin esto: sin la tabla no aparece nada nuevo (queda la fila de cumpleaños de siempre).
-- Requisito: el 065 ya corrido. Se puede correr más de una vez.
-- ============================================================

begin;

do $$ begin
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'members' and policyname = 'lideres leen members') then
    raise exception 'Falta correr el 065. No se cambió nada.';
  end if;
end $$;

create table if not exists public.cumple_saludos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  cumpleanero_id uuid not null references public.members(id) on delete cascade,
  autor_id uuid not null references public.members(id) on delete cascade,
  anio smallint not null check (anio between 2026 and 2100),
  texto text not null check (char_length(btrim(texto)) between 1 and 280),
  creado_at timestamptz not null default now(),
  unique (cumpleanero_id, anio, autor_id)      -- uno por persona y por año; si autor = cumpleañero, es el «gracias»
);

create or replace function public.cumple_saludo_validar() returns trigger
language plpgsql security definer set search_path = public as $f$
begin
  if (select count(*) from public.members m
       where m.id in (new.autor_id, new.cumpleanero_id) and m.organization_id = new.organization_id)
     <> (case when new.autor_id = new.cumpleanero_id then 1 else 2 end)
  then raise exception 'saludo entre organizaciones distintas'; end if;
  return new;
end $f$;
drop trigger if exists cumple_saludo_validar on public.cumple_saludos;
create trigger cumple_saludo_validar before insert or update on public.cumple_saludos
  for each row execute function public.cumple_saludo_validar();

alter table public.cumple_saludos enable row level security;
revoke all on table public.cumple_saludos from public, anon, authenticated;
grant select, insert, update, delete on table public.cumple_saludos to service_role;

commit;

-- VERIFICACIÓN (solo lectura). Esperado: rls = true · anon_lee = false · sesion_lee = false · politicas = 0 · saludos = 0
-- select (select relrowsecurity from pg_class where oid = 'public.cumple_saludos'::regclass) as rls,
--        has_table_privilege('anon', 'public.cumple_saludos', 'select') as anon_lee,
--        has_table_privilege('authenticated', 'public.cumple_saludos', 'select') as sesion_lee,
--        (select count(*) from pg_policies where schemaname = 'public' and tablename = 'cumple_saludos') as politicas,
--        (select count(*) from public.cumple_saludos) as saludos;

-- ROLLBACK (borra los saludos; la app vuelve a mostrar la fila de cumpleaños de siempre)
-- begin;
-- drop table if exists public.cumple_saludos;
-- drop function if exists public.cumple_saludo_validar();
-- commit;
