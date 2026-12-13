# Plan: cerrar la lectura pública del token de `invitations`

Estado: **solo plan. No se ejecuta nada antes del servicio del domingo 13 de diciembre de 2026.** Nada a `main` ni a la base sin OK de Claudia.

## Problema
La política viva «public read invitations» (SELECT, `{public}`, `using (true)`) deja que la llave pública lea TODAS las columnas de `invitations`, incluida `token` (64 hex al azar, único). Ese token es una credencial: abre el portal de esa persona (`x-portal-token`, `/api/member-portal?token=`, `/portal/[token]`) y permite responder convocatorias (`/api/confirm-rsvp`, `/api/confirm/[token]`), leer y escribir el chat, cambiar foto, bloqueos y preferencias. No da acceso de administrador ni de líder.

## Principio
Las rutas nuevas no devuelven `token` ni ninguna columna que la pantalla no use. Se cierra en tres tiempos, en este orden, y **cada tiempo termina con verificación antes de empezar el siguiente**.

## Paso (a) — Auditoría y columnas explícitas (código, en `dev`)
1. Inventario de TODA lectura de `invitations` desde el navegador (código que corre en el cliente, con la llave pública). Punto de partida (a confirmar con `grep`):
   - `app/home/page.tsx` (4 lecturas: `select('*')` ×2, columnas explícitas ×2)
   - `app/admin/page.tsx` (`select('*,member:members(*)')`, columnas explícitas ×2)
   - `components/StatsPanel.tsx`, `components/EnsayoPanel.tsx` (`select('*, member:members(*)')`)
   - lecturas con unión desde otras tablas (`service:services(...)` es hacia `services`, no expone token) y cualquier `select` con `invitations(*)` anidado desde `services` o `members`: **buscarlas también**, porque `select('*')` anidado trae `token`.
2. Cada `select('*')` pasa a **columnas explícitas sin `token`**.
3. Si algún flujo del administrador necesita el token (enlaces para copiar o reenviar), pasa a una **ruta de servidor con `requireOrgAdmin`** que lo devuelve solo a quien administra, no a la llave pública.
4. Las rutas agregadas de rendimiento (`/api/lider/inicio`, `/api/admin/inicio`, `/api/admin/servicio`) nacen ya sin `token` (acordado).
5. Prueba **(c)**: falla si cualquier archivo que corre en el navegador pide `token` o `select('*')` sobre `invitations` (incluido anidado). Mutación: reintroducir `select('*')` y comprobar que la prueba falla.
6. Un commit por cambio, tag previo, `verificar.sh` = 0, en `dev`.

## Debe estar en `main` ANTES del paso (b)
- Todo el paso (a) mergeado a `main` y desplegado (los dos proyectos de Vercel en Production OK). **Motivo:** la migración afecta la base compartida por dev y producción. Si `main` todavía lee `token` o usa `select('*')` con la llave pública, el `revoke` rompe la producción.
- Confirmar con un `grep` sobre `main` y con la prueba (c) que ningún cliente pide `token`.
- Confirmar que la app que corre `/portal/[token]` y `/api/*` usa la llave de servicio (servidor), no la pública, para leer `invitations.token` (lo hacen `lib/portal/rsvp.ts` y `lib/auth/portalIdentity.ts`).
- Fuera del fin de semana de servicio, con Claudia disponible.

## Paso (b) — Migración (la ejecuta Claudia a mano, tras ver SQL + rollback + verificación)
Forma correcta en Postgres: un `REVOKE` de columna **no** funciona si existe el privilegio a nivel de tabla. Hay que:
1. `REVOKE SELECT ON public.invitations FROM anon, authenticated;`
2. `GRANT SELECT (todas las columnas EXCEPTO token) ON public.invitations TO anon, authenticated;` (lista explícita; hay que incluir las columnas de las migraciones 035, 037b y siguientes: se arma desde `information_schema.columns` el día de ejecutar, no de memoria).
3. Efecto secundario a vigilar: toda consulta con `select('*')` o que pida `token` desde la llave pública empieza a fallar con «permission denied». Por eso va DESPUÉS de (a) en `main`. `service_role` no se ve afectado. Las políticas RLS no cambian.
4. Rollback: `GRANT SELECT ON public.invitations TO anon, authenticated;` (devuelve el privilegio de tabla; los grants de columna quedan redundantes y pueden retirarse).
5. Verificación de solo lectura (antes y después): `has_column_privilege('anon','public.invitations','token','SELECT')` debe pasar de `true` a `false`; y para una columna usada, p. ej. `status`, seguir en `true`; más una lectura de la REST como anon pidiendo `select=status` (200) y `select=token` (error de permiso). Todo de solo lectura.
6. Aviso: **`INSERT ... RETURNING` / `.select()` tras escribir** pide columnas; `token` tiene `DEFAULT`. Revisar cada escritura desde el navegador que encadene `.select()` o `returning` y que dependa de `token` (en `lib/convocatoria.ts` hay un `update`; auditar en (a)).

## Paso (c) — Candado permanente
- La prueba de (a)5 se queda en `verificar.sh` para que nadie vuelva a pedir `token` o `select('*')` desde el navegador.
- Cuando los pendientes 053a/b/c (cerrar la escritura) estén en `main`, revisar que no contradigan esta migración.

## Rotación (decisión de Claudia, aparte)
Los tokens ya fueron legibles con la llave pública. Cerrar la lectura no invalida los que alguien ya haya copiado. Rotar los 42 tokens (nuevo valor, y reenviar el enlace a quien lo use) es una decisión aparte, con su propia comunicación a las personas.

## Discrepancias a resolver antes de ejecutar
- `docs/PENDIENTES-code.md` dice que 053a/b/c cerraron `services`/`service_blocks`/`invitations` en la base, pero `pg_policies` vivo (12-dic) aún muestra «public read invitations» `using (true)` y «public read services/service_blocks». Confirmar el estado real con una consulta de solo lectura a `pg_policies` y `information_schema.role_table_grants` antes de armar el SQL.
- La rama `cerrar-services-invitations` no está en `main` ni en `dev`.

## Orden de ejecución
1. (a) auditoría + columnas explícitas + prueba (c), en `dev`. Pasadas las pantallas, revisión de Claudia.
2. Merge a `main` con OK de Claudia, fuera de días de servicio, y despliegue verificado.
3. Verificación de solo lectura del estado real de privilegios y políticas.
4. (b) SQL + rollback + verificación mostrados a Claudia; ella ejecuta a mano; se verifica.
5. Decidir la rotación de tokens.
