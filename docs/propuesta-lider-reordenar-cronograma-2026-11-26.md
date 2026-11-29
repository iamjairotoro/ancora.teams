# Propuesta (SIN CONSTRUIR) · reordenar el Cronograma desde la pantalla del líder

Estado: DISEÑO APROBADO (29 nov 2026) con tres condiciones; NO se construye todavía: entra DESPUÉS del paso de `dev` a `main`, para que esa mezcla no cambie rutas de API ni la base. No se cambió ningún archivo de la API ni de la pantalla del líder. En la pantalla del administrador los botones subir/bajar ya están (commit `096d42df`, solo teléfono).

## Lo que hay hoy
- `app/api/lider/horario/route.ts`: GET lee, POST hace `crear`, `editar` o `eliminar` UNA fila. Orden: siempre por `sort_order`; una fila nueva va al final (`máximo + 1`).
- `components/lider-movil/PantallaHorario.tsx`: lista de filas con hora, texto y papelera; no hay forma de cambiar el orden.
- Toda la validación ya existe y se reutiliza tal cual: `entrar()` (sesión de líder + solo los campos permitidos), `esId()`, `herramientaDe()` (la herramienta es de tipo `schedule`, y quien llama es líder de ESE equipo o administrador, con el equipo en su organización), `servicioDe()` (el servicio es de su organización), `cerrado()` (convocatoria cerrada → 409) y, para las filas, que `fila.service_id` y `fila.team_tool_id` coincidan con lo pedido (si no, 403 genérico).

## Cambio propuesto
**Ruta:** la misma, `POST /api/lider/horario`, con una acción nueva `mover` (no se crea ruta nueva). Se agrega `direccion` a la lista de campos permitidos (`CAMPOS`) y `'mover'` a `ACCIONES`.

**Pedido:** `{ servicio, herramienta, accion: 'mover', fila, direccion: 'subir' | 'bajar' }`.

**Por qué mover de a un paso y no mandar el orden completo:** el servidor decide el vecino; el cliente no puede enviar ids ajenos ni un orden inventado, y no hace falta validar listas ni límites de tamaño.

**Qué valida (en este orden, igual que `eliminar`):**
1. `entrar()`: sesión de líder; cualquier campo fuera de la lista → 400.
2. `servicio`, `herramienta`, `fila` son ids válidos; `direccion` es exactamente `subir` o `bajar`; si no, 400 con el mensaje genérico `E.pedido`.
3. `herramientaDe(…, 'schedule')`: el líder pertenece al equipo dueño del Cronograma (o es administrador) y el equipo es de su organización → si no, 403 genérico idéntico a los demás.
4. `servicioDe()`: el servicio es de su organización → si no, 403.
5. `cerrado(servicio)` → 409 (igual que crear/editar/eliminar).
6. La fila existe y es de ESE servicio y de ESA herramienta → si no, 403.
7. Se leen las filas de ese servicio y esa herramienta por `sort_order` (el mismo orden que el GET, con el tope de 200 filas); se busca el vecino en la dirección pedida. Si no hay vecino (primera subiendo, última bajando) → 200 sin escribir nada (idempotente; el botón ya está deshabilitado en el cliente).

**Qué escribe:** solo `service_schedule_items.sort_order`; nunca toca hora, texto ni otras tablas. Tres condiciones aprobadas:
- **(a) Atómico:** el intercambio va en UNA sola operación en la base, sin estados a medias. Hoy el administrador actualiza fila por fila con `Promise.all`; el líder no debe copiar eso. Se haría con una función de Postgres (`mover_item_cronograma(servicio, herramienta, fila, direccion)`, `security definer`, con `search_path` fijo) que lea, intercambie y escriba dentro de una transacción, o con un solo `UPDATE … FROM (VALUES …)` que cambie ambas filas a la vez. Cualquiera de las dos es un cambio de base: por eso va después de `main`, con su SQL revisado por ti antes de correrlo (la base es compartida con producción).
- **(b) Empates:** si el `sort_order` de la fila y el de su vecino son iguales, o hay empates en la lista, la misma operación renumera 0..n-1 en el orden actual (desempatando por `id`) y luego intercambia. Así el resultado es siempre determinista.
- **(c) Tope de 200 filas:** se leen como máximo 200 filas de esa herramienta y ese servicio; si hay más, 400 con el mensaje genérico y no se escribe nada. Se registra con `registrar(a, 'horario-mover', { servicio, equipo, herramienta, fila })` (sin textos de personas).

**Límites:** el cuerpo ya está acotado por `entrar()`; no hay listas en el pedido; máximo 200 filas (condición c). Sin límite de frecuencia nuevo (mismo que las demás acciones del líder).

**Pantalla del líder:** en `PantallaHorario.tsx`, dos botones `ChevronUp`/`ChevronDown` por fila (44 px, deshabilitados en los extremos, con `cerrado || ocupado`), con los mismos nombres accesibles que en el administrador («Subir ítem», «Bajar ítem»), llamando a `hacer({ accion: 'mover', fila, direccion })`. Después recarga la lista como ya hace con crear/editar/eliminar. Escritorio no cambia (esta pantalla es solo teléfono).

## Pruebas (en `tests/auth/lider-escritura.test.js`, con la base simulada que ya usa)
- Permisos: líder del equipo A mueve una fila de SU horario → 200 y SOLO se escribe `service_schedule_items.sort_order` (se revisa con `revisarEscrituras()`); el orden resultante intercambia con el vecino.
- Un líder de OTRO equipo (herramienta del equipo B), un participante sin liderazgo, sin sesión: 403 genérico idéntico y nada se escribe (`NO_ESCRIBIO()`).
- Fila de otra herramienta, de otro servicio, o inexistente: 403 idéntico.
- Herramienta de otro tipo (`notes`/`checklist`): 403.
- Servicio de otra organización o convocatoria cerrada: 403 / 409.
- Dirección inválida (`'arriba'`, número, vacío), campo extra (`team_id`, `sort_order`), fila sin id: 400.
- Extremos: subir la primera / bajar la última → 200 sin escrituras.
- Atomicidad: si la operación falla a la mitad (error simulado en la base), ninguna de las dos filas cambia.
- Empates: dos filas con el mismo `sort_order` (y listas con varios empates) terminan con 0..n-1 sin repetidos y el intercambio correcto.
- Tope: 201 filas → 400 y nada se escribe; 200 filas → funciona.
- Administrador puede mover en cualquier equipo de su organización (igual que en el resto de rutas).
- Prueba de contrato del GET: sigue devolviendo `orden` en el mismo formato.

## Riesgos
- Bajo: no cambia el esquema ni agrega columnas; solo escribe `sort_order`, que el portal y el administrador ya leen.
- Dos personas moviendo a la vez (administrador y líder): gana la última escritura; no hay pérdida de filas.
- La base es compartida con producción: ninguna prueba contra la base real; solo la simulada.

Orden de trabajo: primero la mezcla a `main` (sin cambios de rutas ni base); después este cambio, empezando por el SQL de la función, que se te entrega para revisar antes de correrlo.
