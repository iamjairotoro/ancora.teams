-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 060 · team_tools.hidden_at — «quitar» una herramienta de un equipo la OCULTA en vez de borrarla.
-- ESTADO: EJECUTADA por Claudia el 2026-12-10, a mano en el editor SQL de Supabase, en la base real (la de dev y producción, que es una sola). La verificación devolvió 1 fila (columna nula). No volver a ejecutarla por script ni por despliegue; si hiciera falta, es idempotente (add column if not exists). Escrita el 11 dic 2026 (fecha del commit).
-- Solo ADITIVA: una columna nula, sin default, sin índice nuevo. No toca filas, políticas ni funciones. Las filas existentes quedan visibles (hidden_at null).
-- Orden: va DESPUÉS de la 059 (archived_at en is_team_leader / is_any_team_leader, tema «convocar»; aún no escrita) pero NO depende de ella: son independientes, se pueden ejecutar en cualquier orden.
-- El código es tolerante a que la columna NO exista todavía (lee con select('*') y trata la ausencia de hidden_at como «visible»); lo único que necesita la columna es la acción de OCULTAR, que sin ella responde un error claro y nunca borra.
-- Por qué: la confirmación de «Quitar herramienta» decía «se borran sus datos» (team_tool_id ... on delete cascade en service_checklists, service_schedule_items y service_notes, migración 014). Ocultar deja todo intacto.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
begin;
alter table public.team_tools add column if not exists hidden_at timestamptz null;
commit;

-- Verificación (debe devolver una fila: hidden_at | timestamp with time zone | YES):
--   select column_name, data_type, is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'team_tools' and column_name = 'hidden_at';

-- ROLLBACK (solo si hiciera falta deshacer; pierde qué herramientas estaban ocultas, no los datos de las herramientas):
--   alter table public.team_tools drop column if exists hidden_at;
