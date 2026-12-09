-- ════════════════════════════════════════════════════════════════════════════════════════════════
-- 058 · Restricción de motivo en date_blocks (NOT VALID).
-- ESTADO (9 dic 2026): se ejecuta A MANO en el editor SQL de Supabase (nunca por script ni por despliegue), con el SQL ya corregido (ver CORRECCIÓN).
-- Condiciones que ya se cumplieron: (1) la 057 está aplicada; (2) el código sin bandera (que usa set_date_blocks_v2 y valida el motivo en la ruta) está desplegado en `main`;
-- (3) ninguna ruta ni pantalla llama a la `set_date_blocks` vieja (lo comprueba tests/portal/fecha-flujo-guardado.test.js); (4) Claudia probó en producción bloquear una fecha con motivo y sin él.
-- Se ejecuta manualmente DESPUÉS de esa prueba en producción, con un respaldo local de date_blocks hecho justo antes (scripts/respaldo-date-blocks.js, fuera del repositorio).
-- NOT VALID: las filas ANTIGUAS no se revisan; la regla vale para toda fila nueva o cambiada. Hoy hay 1 fila legacy sin motivo (y sin serving_team_ids) que la violaría si se validara.
-- VALIDATE CONSTRAINT queda PENDIENTE (no va en este archivo) hasta decidir qué hacer con esa fila legacy: ponerle un motivo, borrarla o dejarla así. Con la fila sin resolver, VALIDATE fallaría.
-- CORRECCIÓN (9 dic 2026, aprobada): el CHECK original dejaba pasar NULL. Con SQL de tres valores, un `reason` NULL sin serving_team_ids hace que la segunda rama dé NULL (no false),
--   y un CHECK solo rechaza false: un bloqueo total con motivo NULL (el caso del Home viejo) habría entrado. Por eso la rama de bloqueo total ahora exige `reason is not null and`;
--   con eso NULL da false y se rechaza, igual que '', solo espacios y solo invisibles.
-- Verificación posterior: select conname, convalidated from pg_constraint where conname = 'date_blocks_motivo_o_sirve_en';   (debe existir, con convalidated = false)
-- ════════════════════════════════════════════════════════════════════════════════════════════════
alter table public.date_blocks
  add constraint date_blocks_motivo_o_sirve_en
  check (
    (serving_team_ids is not null and reason is null)
    or (serving_team_ids is null and reason is not null and char_length(btrim(reason)) between 1 and 500 and btrim(reason) !~ E'^[[:space:]\u200b-\u200d\u2060\ufeff]*$')
  ) not valid;

-- Cómo deshacerlo (solo si se pide):
-- alter table public.date_blocks drop constraint if exists date_blocks_motivo_o_sirve_en;
