-- 069 · guardar_cancion: guardar una canción es TODO O NADA. PROPUESTA, NO EJECUTADA: la corre Claudia a mano.
--
-- Qué hace: crea UNA función. No cambia ninguna tabla, política ni dato. La app la usa sola en cuanto existe; mientras no exista, guarda paso a paso como siempre (lib/admin/guardarAcordes.ts → escribir).
-- Qué mejora: (1) si algo falla a mitad de un guardado, no queda nada escrito; (2) dos guardados en el mismo instante: el segundo espera, ve que la canción cambió y no escribe nada.
-- Es independiente de las 064 a 068: se puede correr antes o después. Conviene que el código de la etapa 5 ya esté en main (antes de eso nadie la usa, y no estorba).
-- Quién la llama: solo el servidor (llave de servicio), después de comprobar que la persona es administradora de la organización de la canción. El navegador no tiene permiso.
-- Si algo no calza con lo esperado (antes o después), se detiene con un error y NO queda nada a medias: todo va en una sola transacción.

begin;
-- ANTES: ¿la base está como se espera?
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'guardar_cancion') then raise exception 'Ya existe una función guardar_cancion. No se cambió nada.'; end if;
  if (select count(*) from information_schema.columns where table_schema = 'public' and (table_name, column_name) in (
        ('songs', 'letra'), ('songs', 'tono_original'), ('songs', 'default_arrangement'), ('songs', 'publicada'), ('songs', 'organization_id'),
        ('song_sections', 'song_id'), ('song_sections', 'code'), ('song_sections', 'name'), ('song_sections', 'sort_order'),
        ('song_section_variants', 'section_id'), ('song_section_variants', 'label'), ('song_section_variants', 'lines'), ('song_section_variants', 'is_default'), ('song_section_variants', 'formato'),
        ('song_text_backups', 'song_id'), ('song_text_backups', 'organization_id'), ('song_text_backups', 'letra'), ('song_text_backups', 'tono_original'), ('song_text_backups', 'motivo'))) <> 19
    then raise exception 'Falta alguna columna de las canciones. No se cambió nada.'; end if;
  if (select data_type from information_schema.columns where table_schema = 'public' and table_name = 'songs' and column_name = 'default_arrangement') is distinct from 'jsonb' then raise exception 'default_arrangement no es jsonb. No se cambió nada.'; end if;
  if not coalesce((select bool_and(has_table_privilege('service_role', 'public.' || t, 'select, insert, update')) from unnest(array['songs', 'song_sections', 'song_section_variants', 'song_text_backups']) t), false) then raise exception 'El servidor no tiene permisos sobre las tablas de canciones. No se cambió nada.'; end if;
end $$;

-- p_previo = lo que el servidor leyó; p_ops = las escrituras, en orden. Devuelve {"ok":true}, o {"ok":false,"motivo":"cambio"} si la canción ya no está como se leyó (y no escribe nada). Cualquier otra cosa rara es un error, que deshace todo.
-- security invoker: corre con los permisos de quien la llama; no le da poderes nuevos a nadie.
create function public.guardar_cancion(p_song uuid, p_previo jsonb, p_ops jsonb) returns jsonb
language plpgsql volatile security invoker set search_path = '' as $f$
declare
  v_song public.songs%rowtype; v_fila jsonb; v_op jsonb; v_val jsonb; v_tabla text; v_cols text; v_set text; v_n int;
  c_insertar constant jsonb := '{"song_text_backups": ["id","song_id","organization_id","letra","tono_original","motivo"], "song_sections": ["id","song_id","code","name","sort_order"], "song_section_variants": ["id","section_id","label","lines","is_default","formato"]}';
  c_cambiar  constant jsonb := '{"songs": ["letra","tono_original","publicada","default_arrangement","nombre","artista","autor","traductor","bpm","compas","caratula_url","link_spotify","link_letras","link_recursos","notas","duracion_min","original_title","ccli","copyright"], "song_sections": ["code","name","sort_order"], "song_section_variants": ["label","is_default"]}';
begin
  -- 1 · Bloquea la canción: otro guardado de la MISMA canción espera aquí hasta que este termine.
  select * into v_song from public.songs where id = p_song for update;
  if not found then return '{"ok": false, "motivo": "cambio"}'; end if;
  if jsonb_typeof(p_previo -> 'song') is distinct from 'object' or jsonb_typeof(p_previo -> 'secciones') is distinct from 'array' or jsonb_typeof(p_previo -> 'variantes') is distinct from 'array'
     or jsonb_typeof(p_ops) is distinct from 'array' or p_previo #>> '{song,id}' is distinct from p_song::text then raise exception 'guardar_cancion: datos no válidos'; end if;

  -- 2 · ¿Sigue todo como se leyó?
  v_fila := to_jsonb(v_song);
  if exists (select 1 from jsonb_each(p_previo -> 'song') x where not v_fila ? x.key or v_fila -> x.key is distinct from x.value)
     or (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'code', s.code, 'name', s.name, 'sort_order', s.sort_order) order by s.id), '[]') from public.song_sections s where s.song_id = p_song) is distinct from p_previo -> 'secciones'
     or (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'section_id', v.section_id, 'label', v.label, 'lines', v.lines, 'is_default', v.is_default, 'formato', v.formato) order by v.id), '[]')
           from public.song_section_variants v join public.song_sections s on s.id = v.section_id where s.song_id = p_song) is distinct from p_previo -> 'variantes'
  then return '{"ok": false, "motivo": "cambio"}'; end if;

  -- 3 · Las escrituras: solo estas tablas y columnas, solo filas de esta canción, y cada una tiene que tocar exactamente una fila.
  for v_op in select value from jsonb_array_elements(p_ops) loop
    v_tabla := v_op ->> 'tabla'; v_val := v_op -> 'valores'; v_n := 0;
    if jsonb_typeof(v_val) is distinct from 'object' or v_val = '{}' then raise exception 'guardar_cancion: datos no válidos'; end if;
    if v_op ->> 'tipo' = 'insert' then
      if not coalesce(c_insertar ? v_tabla, false) or exists (select 1 from jsonb_object_keys(v_val) k where not (c_insertar -> v_tabla) ? k) then raise exception 'guardar_cancion: tabla o columna no permitida'; end if;
      if v_tabla = 'song_section_variants' then
        if not exists (select 1 from public.song_sections s where s.id = (v_val ->> 'section_id')::uuid and s.song_id = p_song) then raise exception 'guardar_cancion: la sección no es de esta canción'; end if;
      elsif (v_val ->> 'song_id')::uuid is distinct from p_song then raise exception 'guardar_cancion: la fila no es de esta canción'; end if;
      if v_tabla = 'song_text_backups' and (v_val ->> 'organization_id')::uuid is distinct from v_song.organization_id then raise exception 'guardar_cancion: la fila no es de esta organización'; end if;
      select string_agg(format('%I', k), ', ') into v_cols from jsonb_object_keys(v_val) k;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)', v_tabla, v_cols, v_cols, v_tabla) using v_val;
    elsif v_op ->> 'tipo' in ('update', 'arreglo') then
      if not coalesce(c_cambiar ? v_tabla, false) or exists (select 1 from jsonb_object_keys(v_val) k where not (c_cambiar -> v_tabla) ? k) then raise exception 'guardar_cancion: tabla o columna no permitida'; end if;
      select string_agg(format('%I = r.%I', k, k), ', ') into v_set from jsonb_object_keys(v_val) k;
      execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r where t.id = $2 and %s', v_tabla, v_set, v_tabla,
        case v_tabla when 'songs' then 't.id = $3' when 'song_sections' then 't.song_id = $3' else 't.section_id in (select s.id from public.song_sections s where s.song_id = $3)' end)
        using v_val, (v_op ->> 'id')::uuid, p_song;
    else raise exception 'guardar_cancion: operación no permitida'; end if;
    get diagnostics v_n = row_count;
    if v_n <> 1 then raise exception 'guardar_cancion: una escritura no tocó exactamente una fila'; end if;
  end loop;
  return '{"ok": true}';
end $f$;

revoke all on function public.guardar_cancion(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.guardar_cancion(uuid, jsonb, jsonb) to service_role;
comment on function public.guardar_cancion(uuid, jsonb, jsonb) is '069 · Guarda una canción entera o nada. Solo el servidor.';

-- DESPUÉS: ¿quedó como se quería?
do $$
begin
  if not coalesce((select not prosecdef from pg_proc where oid = to_regprocedure('public.guardar_cancion(uuid, jsonb, jsonb)')), false) then raise exception 'La función no quedó como se esperaba. No se cambió nada.'; end if;
  if has_function_privilege('anon', 'public.guardar_cancion(uuid, jsonb, jsonb)', 'execute') or has_function_privilege('authenticated', 'public.guardar_cancion(uuid, jsonb, jsonb)', 'execute') then raise exception 'El navegador puede llamar a la función. No se cambió nada.'; end if;
  if not has_function_privilege('service_role', 'public.guardar_cancion(uuid, jsonb, jsonb)', 'execute') then raise exception 'El servidor no puede llamar a la función. No se cambió nada.'; end if;
end $$;
notify pgrst, 'reload schema';
commit;

-- VERIFICACIÓN (solo lectura). Esperado: existe true · con_poderes_extra false · anon false · sesion false · servidor true · no_guarda_nada {"ok": false, "motivo": "cambio"} (se llama con una canción que no existe).
-- select to_regprocedure('public.guardar_cancion(uuid, jsonb, jsonb)') is not null as existe,
--        (select prosecdef from pg_proc where oid = 'public.guardar_cancion(uuid, jsonb, jsonb)'::regprocedure) as con_poderes_extra,
--        has_function_privilege('anon', 'public.guardar_cancion(uuid, jsonb, jsonb)', 'execute') as anon,
--        has_function_privilege('authenticated', 'public.guardar_cancion(uuid, jsonb, jsonb)', 'execute') as sesion,
--        has_function_privilege('service_role', 'public.guardar_cancion(uuid, jsonb, jsonb)', 'execute') as servidor,
--        public.guardar_cancion('00000000-0000-0000-0000-000000000000', '{}', '[]') as no_guarda_nada;

-- ROLLBACK (la app vuelve sola a guardar paso a paso; no se pierde ningún dato)
-- begin;
-- drop function if exists public.guardar_cancion(uuid, jsonb, jsonb);
-- notify pgrst, 'reload schema';
-- commit;
