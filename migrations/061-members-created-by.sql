-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 061 · members.created_by_member_id — quién creó a una persona (cuando la crea un líder desde «Gestionar equipo»).
-- ESTADO: EJECUTADA por Claudia el 2026-12-10, a mano en el editor SQL de Supabase, en la base real (la de dev y producción, que es una sola). La verificación devolvió 1 fila (columna nula, sin default). No volver a ejecutarla por script ni por despliegue; si hiciera falta, es idempotente (add column if not exists). Escrita el 11 dic 2026 (fecha del commit).
-- Solo ADITIVA: una columna nula con referencia a members (on delete set null). No toca filas, políticas ni funciones; independiente de la 059 y la 060.
-- El código EXIGE esta columna para CREAR personas nuevas desde «Gestionar equipo» del líder (falla cerrada: sin ella responde 503 con mensaje claro y no crea nada) y la usa para el tope de 20 personas nuevas por líder cada 24 h.
-- Agregar a alguien que YA existe no la necesita. Ya está ejecutada en la base real, así que «Crear persona nueva» funciona.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
begin;
alter table public.members add column if not exists created_by_member_id uuid references public.members(id) on delete set null;
commit;

-- Verificación (debe devolver una fila):
--   select column_name, data_type, is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'members' and column_name = 'created_by_member_id';

-- ROLLBACK (pierde solo el dato de quién creó a quién):
--   alter table public.members drop column if exists created_by_member_id;
