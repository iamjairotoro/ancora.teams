-- ════════════════════════════════════════════════════════════════════════════════════════════════
-- 058 · Restricción de motivo en date_blocks. PROPUESTA — NO EJECUTAR TODAVÍA.
-- Esta capa ROMPE al Home de producción de antes del flujo nuevo, que sigue llamando a la `set_date_blocks` vieja y puede guardar un bloqueo
-- sin motivo (la base lo rechazaría con «violates check constraint»). Se aplica SOLO cuando:
--   (1) 057 ya está aplicada, y
--   (2) el código nuevo (que usa set_date_blocks_v2 y valida el motivo en la ruta) ya está desplegado en `main`, y
--   (3) se comprobó que ninguna otra ruta llama a la `set_date_blocks` vieja.
-- NOT VALID: las filas ANTIGUAS (hoy 1 sin motivo) no se revisan; la regla vale para toda fila nueva o cambiada.
-- ════════════════════════════════════════════════════════════════════════════════════════════════
alter table public.date_blocks
  add constraint date_blocks_motivo_o_sirve_en
  check (
    (serving_team_ids is not null and reason is null)
    or (serving_team_ids is null and char_length(btrim(reason)) between 1 and 500 and btrim(reason) !~ E'^[[:space:]\u200b-\u200d\u2060\ufeff]*$')
  ) not valid;

-- Cómo deshacerlo (solo si se pide):
-- alter table public.date_blocks drop constraint if exists date_blocks_motivo_o_sirve_en;
