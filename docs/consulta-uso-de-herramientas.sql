-- Uso REAL de las herramientas de equipo, por organización y por tipo de herramienta.
-- SOLO LECTURA: únicamente `select` (no modifica nada ni crea nada). Para correr en el SQL Editor de Supabase de la base que
-- usa `main` (producción). NO la ejecutó Claude Code: la revisa y la corre Claudia.
--
-- Qué responde: antes de apagar Cronograma, Notas y «Subir archivo» en producción, ¿hay equipos o servicios con datos reales?
--   · «equipos_con_la_herramienta»  = filas en team_tools (el equipo tiene la herramienta activada, tenga datos o no).
--   · «equipos_con_datos»           = equipos distintos con al menos una fila real en la tabla de esa herramienta.
--   · «servicios_con_datos»         = servicios distintos con al menos una fila real.
--   · «filas»                       = total de filas reales.
-- «Real» = Cronograma: fila con texto o con hora; Notas: nota con texto no vacío; Checklist: lista con al menos un ítem.
-- «Subir archivo» (file_upload) no tiene tabla de datos ni archivos: hoy es un marcador («Todavía no está disponible»), así que
-- solo cuenta equipos que lo tienen activado. Los adjuntos de canciones (song_attachments) pertenecen a la biblioteca de
-- Canciones, que queda siempre disponible: no se cuentan aquí.
-- La organización de cada fila sale de teams.organization_id (la de services.organization_id debería coincidir; ver la 4.ª consulta).

-- ── 1. Resumen por organización y por herramienta ─────────────────────────────────────────────────────────────
with activadas as (
  select t.organization_id, tt.tool_type, count(distinct tt.team_id) as equipos_con_la_herramienta
  from team_tools tt
  join teams t on t.id = tt.team_id
  group by t.organization_id, tt.tool_type
),
datos as (
  -- Cronograma
  select t.organization_id, 'schedule'::text as tool_type, i.team_id, i.service_id
  from service_schedule_items i
  join teams t on t.id = i.team_id
  where coalesce(btrim(i.texto), '') <> '' or coalesce(btrim(i.hora), '') <> ''
  union all
  -- Notas
  select t.organization_id, 'notes', n.team_id, n.service_id
  from service_notes n
  join teams t on t.id = n.team_id
  where coalesce(btrim(n.texto), '') <> ''
  union all
  -- Checklist (listas con al menos un ítem)
  select t.organization_id, 'checklist', c.team_id, c.service_id
  from service_checklists c
  join teams t on t.id = c.team_id
  where exists (select 1 from service_checklist_items ci where ci.service_checklist_id = c.id)
),
con_datos as (
  select organization_id, tool_type,
         count(distinct team_id)    as equipos_con_datos,
         count(distinct service_id) as servicios_con_datos,
         count(*)                   as filas
  from datos
  group by organization_id, tool_type
)
select o.nombre as organizacion,
       a.tool_type as herramienta,
       a.equipos_con_la_herramienta,
       coalesce(d.equipos_con_datos, 0)    as equipos_con_datos,
       coalesce(d.servicios_con_datos, 0)  as servicios_con_datos,
       coalesce(d.filas, 0)                as filas
from activadas a
join organizations o on o.id = a.organization_id
left join con_datos d on d.organization_id = a.organization_id and d.tool_type = a.tool_type
order by o.nombre, a.tool_type;

-- ── 2. Detalle: qué equipo y cuántos servicios (solo herramientas que se apagarían: Cronograma, Notas) ──────
select o.nombre as organizacion,
       t.name as equipo,
       x.herramienta,
       count(distinct x.service_id) as servicios,
       count(*)                     as filas,
       max(s.fecha)                 as ultimo_servicio
from (
  select i.team_id, i.service_id, 'schedule'::text as herramienta
  from service_schedule_items i
  where coalesce(btrim(i.texto), '') <> '' or coalesce(btrim(i.hora), '') <> ''
  union all
  select n.team_id, n.service_id, 'notes'
  from service_notes n
  where coalesce(btrim(n.texto), '') <> ''
) x
join teams t on t.id = x.team_id
join organizations o on o.id = t.organization_id
join services s on s.id = x.service_id
group by o.nombre, t.name, x.herramienta
order by o.nombre, t.name, x.herramienta;

-- ── 3. Equipos que tienen la herramienta pero ningún dato (se pueden apagar sin pérdida visible) ────────────
select o.nombre as organizacion, t.name as equipo, tt.tool_type as herramienta
from team_tools tt
join teams t on t.id = tt.team_id
join organizations o on o.id = t.organization_id
where tt.tool_type in ('schedule', 'notes', 'file_upload')
  and not exists (select 1 from service_schedule_items i where tt.tool_type = 'schedule' and i.team_id = tt.team_id
                  and (coalesce(btrim(i.texto), '') <> '' or coalesce(btrim(i.hora), '') <> ''))
  and not exists (select 1 from service_notes n where tt.tool_type = 'notes' and n.team_id = tt.team_id
                  and coalesce(btrim(n.texto), '') <> '')
order by o.nombre, t.name, tt.tool_type;

-- ── 4. Comprobación de consistencia: filas de herramientas cuya organización del servicio no coincide con la del equipo ──
-- (devuelve dos filas, schedule y notes; las dos cuentas deben ser 0. Si alguna no lo es, la organización del resumen 1 puede ser engañosa para esas filas)
select 'schedule' as herramienta, count(*) as filas_con_organizacion_distinta
from service_schedule_items i
join teams t on t.id = i.team_id
join services s on s.id = i.service_id
where s.organization_id is distinct from t.organization_id
union all
select 'notes', count(*)
from service_notes n
join teams t on t.id = n.team_id
join services s on s.id = n.service_id
where s.organization_id is distinct from t.organization_id;
