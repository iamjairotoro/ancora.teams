# Plan de merge `dev` → `main` · 2 dic 2026 (SOLO PLAN: no se ejecuta hasta que Claudia lo autorice)

Nada de esto se ha ejecutado. `main` no se ha tocado. Para cada paso que cambia algo fuera de tu Mac se pide tu visto bueno explícito.

## 0. Resumen en diez líneas
- `dev` (`2befc94`) está **65 commits por delante y 0 por detrás** de `main` (`3efc4e9`): `main` es ancestro directo de `dev`, así que no hay conflictos posibles.
- **Cero migraciones y cero cambios de base de datos** (ningún archivo de `migrations/` ni `supabase-schema*` cambia). La base es compartida: el merge no la toca.
- Cambia **código de la app en 187 archivos** (casi todo teléfono: rediseño), 7 rutas de `/api` (solo la regla «herramienta apagada = 404») y `next.config.js` (dos variables de entorno derivadas). El resto son pruebas y documentos.
- Recomiendo **merge con commit de fusión (`--no-ff`), sin squash**: conserva los 65 commits y deja un único commit que se puede revertir sin forzar el empuje.
- **Orden crítico:** primero subir los tags, luego crear y subir `pre-merge-main-…`, luego poner `NEXT_PUBLIC_TOOLS_ENABLED=setlist,checklist` en Vercel (Production), y **solo entonces** empujar a `main` (así el primer despliegue ya sale con el recorte).
- Antes de empujar: merge **en una rama de prueba local**, `construir.sh` y `verificar.sh` sobre el árbol fusionado, y comparación contra `main` actual (escritorio sin diferencias inesperadas; teléfono = el rediseño).
- **Condiciones previas que siguen abiertas** (§8): prueba en el iPhone sobre la vista previa de `dev`; resultado de la consulta SQL de uso de Cronograma y Notas; URL de redirección de `main` confirmadas.

## 1. Estado de partida
| | Hash |
|---|---|
| `origin/main` | `3efc4e9a8f84d0bede84c0bd4f46fa98a5559f18` (lleva el tag `pre-tira-dias-dev-2026-11-19`) |
| `origin/dev` | `2befc94e8fce56e8662e120b558e11f0aa1b8f73` |
| Ancestro común | `3efc4e9` (= `main`): `dev` está 65 commits adelante, 0 atrás |

**Qué entra (458 archivos, +11 411 / −746 líneas):**
| Área | Archivos |
|---|---|
| Código de la app (`app/`, `components/`, `lib/`, `public/`, `scripts/`, `package*.json`, `next.config.js`) | 187 |
| Pruebas (`tests/`) | ~100 (nuevas y modificadas) |
| Documentos (`docs/`, en su mayoría capturas de verificación PNG) | 164 archivos, **14,6 MB** añadidos al historial de `main` |
| Rutas `/api` | 7 modificadas (guardas del recorte de herramientas); **0 nuevas, 0 borradas** (51 en `main`, 51 en `dev`) |
| `migrations/`, `supabase-schema*`, `vercel.json`, `middleware.ts`, `app/auth`, `lib/auth` | **0 cambios** |

**Decidido (Claudia, 2 dic):** las capturas y los documentos de `docs/` (14,6 MB) viajan al merge tal cual, sin sacar nada.

**Los cuatro archivos protegidos «igual que main»:**
| Archivo | ¿Cambia con el merge? |
|---|---|
| `app/songs.css` | No (idéntico a `main`) |
| `components/TeamsAdminPanel.tsx` | No (idéntico) |
| `components/personas/nuevo.module.css` | No (idéntico) |
| `components/canciones/CancionesPanel.tsx` | **Sí, 21 líneas** (11+/10−): dos `<Presente>` que animan la hoja del menú de la ficha y la pantalla de adjuntos en teléfono (movimiento M3) y su `import`. Es un cambio ya aprobado y cubierto por `presente-m3.test.js`. |

La protección «igual que main» de `CancionesPanel.tsx` (`tests/portal/ficha-admin-ui.test.js`) compara contra el tag `pre-mezcla-dev-main-2026-11-17` (ya remoto), no contra la rama `main`: sigue siendo válida después del merge. `capas-z.test.js` solo exime a los cuatro archivos de la regla de z-index.

Lista completa de los 65 commits: Apéndice A.

## 2. Tags
**2.1 Subir los tags previos que solo están en tu Mac.** El informe del 26 nov hablaba de quince; hoy son **diecisiete** (los dos últimos son de esta semana):

| # | Tag | Commit | Fecha |
|---|---|---|---|
| 1 | `pre-bloqueo-carga-2026-11-29` | `69dda18` | 2026-11-29 |
| 2 | `pre-bloqueo-equipos-inicio-2026-12-01` | `7d91a00` | 2026-12-01 |
| 3 | `pre-botones-texto-2026-11-25` | `10da195` | 2026-11-25 |
| 4 | `pre-chats-estilo-2026-11-25` | `ab0d62c` | 2026-11-21 |
| 5 | `pre-contraste-borde-2026-12-01` | `58f9fdd` | 2026-12-01 |
| 6 | `pre-contraste-t1-2026-11-30` | `1396ec9` | 2026-11-29 |
| 7 | `pre-contraste-t2-2026-11-30` | `1f9a020` | 2026-11-30 |
| 8 | `pre-contraste-t3-2026-11-30` | `5deb734` | 2026-11-30 |
| 9 | `pre-contraste-t3c-2026-12-01` | `6c2f63a` | 2026-11-30 |
| 10 | `pre-contraste-t4-2026-12-01` | `d2c2d06` | 2026-12-01 |
| 11 | `pre-contraste-t5-2026-12-01` | `268674c` | 2026-12-01 |
| 12 | `pre-contraste-t6-2026-12-01` | `ea02058` | 2026-12-01 |
| 13 | `pre-diagnostico-viewport-2026-11-21` | `4970c0b` | 2026-11-21 |
| 14 | `pre-franja-sin-blur-2026-11-21` | `2e7f9c8` | 2026-11-21 |
| 15 | `pre-herramientas-recorte-2026-12-02` | `ed89bb9` | 2026-12-01 |
| 16 | `pre-personas-tarjetas-2026-11-21` | `010e53a` | 2026-11-21 |
| 17 | `pre-tanda1-rendimiento-2026-12-02` | `d4fd76a` | 2026-12-01 |

Los tres que usan las pruebas de «igual que main» (`pre-mezcla-dev-main-2026-11-17`, `pre-tira-dias-dev-2026-11-19`, `pre-estilo-botones-2026-11-20`) **ya están en el remoto**.

```bash
# (cuando se autorice) subir solo esos 17, uno por nombre, no todos con --tags
git push origin pre-bloqueo-carga-2026-11-29 pre-bloqueo-equipos-inicio-2026-12-01 pre-botones-texto-2026-11-25 \
  pre-chats-estilo-2026-11-25 pre-contraste-borde-2026-12-01 pre-contraste-t1-2026-11-30 pre-contraste-t2-2026-11-30 \
  pre-contraste-t3-2026-11-30 pre-contraste-t3c-2026-12-01 pre-contraste-t4-2026-12-01 pre-contraste-t5-2026-12-01 \
  pre-contraste-t6-2026-12-01 pre-diagnostico-viewport-2026-11-21 pre-franja-sin-blur-2026-11-21 \
  pre-herramientas-recorte-2026-12-02 pre-personas-tarjetas-2026-11-21 pre-tanda1-rendimiento-2026-12-02
git ls-remote --tags origin | grep -c pre-      # verificar: deben aparecer los nuevos
```

**2.2 Punto de retorno.** Crear y subir `pre-merge-main-2026-12-02` apuntando **exactamente a `3efc4e9`** (el `main` de hoy), no a `dev`:
```bash
git tag pre-merge-main-2026-12-02 3efc4e9a8f84d0bede84c0bd4f46fa98a5559f18
git push origin pre-merge-main-2026-12-02
git ls-remote origin refs/tags/pre-merge-main-2026-12-02     # debe mostrar 3efc4e9…
```
(Si el merge se hace otro día, el tag lleva esa fecha.)

## 3. Estrategia
**Recomendación: `git merge --no-ff dev` en `main`, sin squash, con un mensaje que lleve la fecha y los hashes.**

| Opción | Historial | Retorno |
|---|---|---|
| **Merge con commit de fusión (`--no-ff`)** ← recomendada | Conserva los 65 commits y sus tags; un commit marca «aquí entró el rediseño» | Se **revierte un solo commit** (el de fusión) con un commit nuevo; **no hace falta forzar el empuje** |
| Avance directo (fast-forward) | Igual de limpio, pero `main` termina con el mismo hash que `dev` y no hay marca | Volver atrás exige **forzar el empuje** (`--force`), que es destructivo |
| Squash | 65 commits → 1 | Pierde el historial y deja huérfanos los tags `pre-…` (apuntan a commits que `main` ya no tendría) |

La fusión se hace **primero en una rama local de prueba** (`prueba-merge`, creada desde `main`) y solo se empuja a `main` lo ya verificado (§4).

**`dev` después del merge:** sigue como rama de trabajo. Como `main` tendrá un commit de fusión que `dev` no tiene, justo después se trae `main` a `dev` (será un avance directo y vacío) para que no se separen. `dev` sigue **congelado** hasta la prueba en iPhone (acuerdo previo); después de la prueba reabre para trabajo normal. Vercel: confirmar a qué proyecto/rama está enlazado cada despliegue (CLAUDE.md dice que `dev` está conectada a «producción» en Vercel): el empuje a `main` debe disparar **solo** el proyecto de `main` (`ancorateams.vercel.app`).

## 4. Verificación del resultado del merge, antes de empujar a `main`
1. Crear `prueba-merge` desde `main` y fusionar `dev` con `--no-ff` (sin empujar nada). Como `main` es ancestro de `dev`, el **árbol resultante es idéntico al de `dev` `2befc94`**: se comprueba con `git diff dev prueba-merge` (debe estar vacío).
2. `scripts/verificacion/construir.sh` sobre `prueba-merge` y `scripts/verificacion/verificar.sh` en **0**. Verificar también que `git status` quede limpio.
3. **Simular el despliegue de `main`:** un segundo build con `NEXT_PUBLIC_TOOLS_ENABLED=setlist,checklist NEXT_PUBLIC_ANC_ENTORNO=production NEXT_PUBLIC_ANC_RAMA=main`. Confirmar en él: ficha de equipo y «Añadir» solo con Setlist y Checklist; sin «Mi cronograma» en el portal; `GET /api/lider/horario` responde 404; el panel de diagnóstico del viewport **no** se dibuja (se apaga solo con la rama `main`).
4. **Comparación contra `main` actual** (build de `3efc4e9` en otra carpeta, mismos escenarios de `tests/e2e-menus`):
   - **Escritorio (1280 y 820, claro y oscuro):** sin diferencias inesperadas. **Diferencias esperadas:** el fondo de `/login` (WebP en vez de JPG; PSNR 45–48 dB, <0,2 % de píxeles distintos) y, con la lista de pruebas actual, nada más. Todo lo demás debe ser idéntico al píxel (en cada tanda del rediseño se verificó así contra la base anterior).
   - **Teléfono (390, 360, 320, claro y oscuro):** las diferencias son el rediseño; se revisan a ojo Inicio, Servicios, Servicio, Canciones, Personas, Chats, Perfil, Disponibilidad y las hojas, y se descarta cualquier cosa que no esté en la lista de §1 (no se puede comparar píxel a píxel porque casi todo cambió a propósito).
   - **Acceso:** `node tests/e2e-menus/acceso-sin-sesion.js` contra el build fusionado (sin sesión, `/admin` y `/home*` redirigen a `/login`).
5. Si algo falla: se corrige en `dev` (excepción al congelamiento: errores) y se repite desde el punto 1. **No se empuja a `main` con nada rojo.**

## 5. Variables de entorno en Vercel (proyecto de `main`)
Variables que usa el código (`process.env.*`) y su estado respecto a `main`:

| Variable | ¿Nueva en `dev`? | Qué hacer en el proyecto de `main` |
|---|---|---|
| `NEXT_PUBLIC_TOOLS_ENABLED` | **Sí** | Crear con valor `setlist,checklist`, **solo en el entorno Production** (en Preview y Development no se pone: allí se ven todas las herramientas). |
| `VERCEL_ENV`, `VERCEL_GIT_COMMIT_REF` | Sí (las lee `next.config.js`) | **No se crean a mano**: las pone Vercel. Hay que **confirmar** que está activo «Automatically expose System Environment Variables» (Settings → Environment Variables); sin eso el código ve «local» y, **sin** la variable de arriba, el recorte no se aplicaría. Con la variable puesta no depende de esto. |
| `NEXT_PUBLIC_ANC_RAMA`, `NEXT_PUBLIC_ANC_ENTORNO` | Sí | **No se crean**: `next.config.js` las deriva de las dos de arriba (si se crean a mano, la configuración las sobrescribe). |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `CRON_SECRET` | No (ya existen en `main`) | Solo verificar que siguen puestas en Production. |
| `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, `SEED_CONFIRM` | No | Solo para scripts locales; no van a Vercel. |

**Orden:** poner `NEXT_PUBLIC_TOOLS_ENABLED` **antes** de empujar el merge. Las `NEXT_PUBLIC_*` se fijan al compilar: si se pone después, hace falta **redeploy sin caché de compilación**. Tras el despliegue, confirmar que el recorte está activo (§7, paso 3).
Lista de variables **solo en `dev` y no en `main`**: las cinco primeras filas (una creada a mano, cuatro derivadas o del sistema).

## 6. Supabase y Google
- **Base de datos: sin migraciones ni cambios.** `migrations/` y `supabase-schema*` no cambian en este merge; todas las migraciones del repositorio ya están en `main` y aplicadas en la base compartida. La consulta `docs/consulta-uso-de-herramientas.sql` es de solo lectura y no se aplica.
- **Apagar herramientas en `main` no cambia nada en la base**; `dev` sigue viéndolas completas. Los datos de Cronograma y Notas no se tocan.
- **URL de redirección (Supabase → Authentication → URL configuration):** confirmar que están `https://ancorateams.vercel.app/auth/callback` (y la URL del sitio). El flujo de entrada no cambia (`/auth/callback`, `middleware.ts` y `lib/auth` idénticos), pero hoy el cliente de Supabase se carga distinto: conviene verlo funcionar en `main`. En Google (Cloud Console) el URI autorizado es el de Supabase (`…supabase.co/auth/v1/callback`), no el de la app: no cambia.
- **Si la vista previa de `dev` sirvió para probar el OAuth**, esas URL ya están autorizadas allí; `main` es otro dominio: se comprueba aparte.

## 7. Despliegue, revisión inmediata y retorno
**Cuándo:** fuera de horario de servicio (no sábado por la tarde ni domingo por la mañana). El cron de recordatorios (`vercel.json`, `/api/reminder`, 18:00 UTC) **no cambia**; no se prueba ninguna ruta de cron.

**Paso 0 (antes de cualquier otro; sin tocar nada, solo mirar en Vercel):**
- **Confirmar que empujar a `main` dispara SOLO el proyecto de `ancorateams.vercel.app`.** En Vercel, revisar qué proyectos están enlazados a este repositorio y qué «Production Branch» tiene cada uno. CLAUDE.md dice que `dev` está conectada a «producción»: si dos proyectos escucharan la misma rama, o si otro proyecto desplegara `main`, se ordena **antes** de seguir.
- **Confirmar que «Automatically expose System Environment Variables» está activo** en ese proyecto (Settings → Environment Variables). Sin eso `VERCEL_ENV` y `VERCEL_GIT_COMMIT_REF` no llegan al build (ver §5).
- Si cualquiera de las dos falla, **se detiene todo** y se corrige primero.

**Secuencia (cada paso con tu OK):** (0) paso 0 → (1) subir tags (§2.1) → (2) tag `pre-merge-main-…` (§2.2) → (3) `NEXT_PUBLIC_TOOLS_ENABLED` en Vercel (§5) → (4) verificación completa del resultado (§4) → (5) empujar `main` → (6) Vercel despliega; mirar el registro del build (si falla la descarga de Google Fonts, volver a desplegar).

**Revisión inmediata (smoke test, en el iPhone y en un navegador, sobre `ancorateams.vercel.app`). Con el recorte activo, comprobar expresamente los puntos 3, 6, 9, 11 y 13:**
1. **Entrar con Google** y quedarse dentro tras cerrar y reabrir la app.
2. **Inicio:** carga, tira de días, bloquear una fecha (todos / elegir equipos) y quitarla.
3. **Servicios** y un servicio: Orden, Equipo; **sin «Mi cronograma»**; Checklist del equipo si lo hay.
4. **Canciones:** lista, abrir una letra, favoritos.
5. **Setlist (Orden del servicio)** y **Checklist** (administrador): abrir, marcar un ítem.
6. **Ficha de equipo:** solo Setlist y Checklist; «Añadir» oculto o solo con lo que falta.
7. **Disponibilidad y bloqueo** de un rango.
8. **Chats** y **Perfil** (apariencia).
9. **Cerrar sesión** (y volver a `/portal`: debe pedir entrar).
10. **Administración** (`/admin`, `/home`): entrar, cambiar entre ambos, **abrir sin sesión → redirige a `/login`**.
11. **Recorte en el servidor:** `GET https://ancorateams.vercel.app/api/lider/horario` debe responder **404** (sin sesión); si responde 401 o 200, el recorte **no** está activo → revisar la variable y redesplegar.
12. En el registro de funciones de Vercel: sin errores 500 nuevos en los primeros 30 minutos.
13. **Ficha de equipo y servicio con el recorte activo:** en la ficha de un equipo y en un servicio, **solo** aparecen «Orden del servicio» y «Checklist» (ni Cronograma, ni Notas, ni Subir archivo, ni «Mi cronograma»).

**Retorno (descrito en texto; comandos solo si los pides):**
- **Lo más rápido, en Vercel:** abrir Deployments, elegir el último despliegue de producción anterior al merge y «Promote to Production» (Instant Rollback). Devuelve el sitio en segundos sin tocar git. No revierte variables de entorno (la de herramientas queda, es inofensiva con el código viejo).
- **En git (dejar `main` como estaba):** revertir el commit de fusión con un commit nuevo (se mantiene el historial y no se fuerza nada). **Solo con autorización expresa de Claudia.** Como el commit de fusión tiene dos padres, hay que indicar cuál se conserva: el **primero (`main` de antes)**, con `-m 1`:
  ```
  git revert -m 1 <hash-del-commit-de-fusión>
  ```
  (`<hash-del-commit-de-fusión>` se anota al hacer el merge; se comprueba con `git log --merges -1`.) Un revert sin `-m 1` falla. Después de revertir, `dev` ya no se puede volver a fusionar tal cual: habría que revertir el revert primero. Como alternativa extrema, volver `main` al tag `pre-merge-main-2026-12-02`, que exige forzar el empuje y solo se hace con tu autorización expresa.
- **Base de datos:** no hay nada que revertir (sin cambios).

## 8. Condiciones previas, y lo que NO entra / pendientes declarados
**Condiciones previas abiertas (bloquean el merge):**
1. Prueba en el iPhone sobre la vista previa de `dev` (lista entregada con la tanda 1: Google, persistencia de sesión, cerrar sesión, sin conexión, administrador, `/login`).
2. **Resultado de la consulta SQL de uso** (`docs/consulta-uso-de-herramientas.sql`, la corre Claudia): si algún equipo de producción usa Cronograma o Notas, esas pantallas **dejarán de verse** en `main`; decidir qué hacer antes.
3. URL de redirección de `main` autorizadas (§6) y variables puestas (§5).
4. Tu **OK explícito** de Claudia a este plan.

**No entra, o queda abierto a propósito:**
- **Recorte de herramientas solo de interfaz en el administrador de escritorio y en `/home`** (escriben directo a Supabase con RLS; sin candado de servidor). Documentado en `docs/PENDIENTES-code.md`.
- **Recorte de datos por rol en servidor:** el Home del líder se arma en el navegador con lecturas completas; sigue siendo recorte solo de pantalla.
- **Errores del iPhone que siguen abiertos** (según `docs/PENDIENTES-code.md`): el fallo del **viewport** del iPhone instalado (hojas, franja superior y menú inferior) no está confirmado como resuelto; por eso el **panel de diagnóstico se mezcla dentro, inerte en `main`**; el **teclado real de iPhone en el chat** sin verificar; y las **pruebas del punto 56** (pellizco, zoom y PDF grandes en iPhone real). Ninguno depende de este merge, pero ninguno está cerrado.
- **Rendimiento:** entra solo la **tanda 1** (Supabase bajo demanda, fondo de `/login`, sin `motion`). **Quedan para después del merge:** tanda 0 (medir con `Server-Timing`), B2 a B7, B12 y B13.
- **Vulnerabilidad conocida de Next.js** (aviso de diciembre de 2025; `main` y `dev` están en `next@14.2.3`): el merge **no** cambia la versión; actualizar es una tarea aparte con riesgo.
- **Tabla `messages` abierta al rol público** (lectura y escritura; chats por sala en pausa): **cerrarla antes de abrir la app a usuarios reales**; el merge no la cambia.
- **Chats por sala:** en pausa; su plan y SQL quedan solo como documentos.

## Apéndice A · Los 65 commits que entran (del más antiguo al más nuevo)
1. `ee386b2` feat: tira de días en el Home de teléfono (usuario, administración y líder) en lugar del calendario semana/mes
2. `f8ceeaa` feat: tokens de movimiento (etapa M0 del plan de animaciones), sin cambio visible
3. `547826d` feat: respuesta al toque en teléfono (etapa M1 del plan de animaciones)
4. `cdbe55c` feat: entrada y salida animadas de las hojas inferiores en teléfono (etapa M2 del plan de animaciones)
5. `602feb0` fix: devuelve la entrada animada en teléfono a las hojas que comparten hoja.module.css (arreglo de M2)
6. `a73b174` feat: ventanas, menús que crecen, pantalla Adjuntos y hojas del admin móvil con entrada y salida (etapa M3 del plan de animaciones)
7. `0c8d7b7` feat: la tira de días pasa a los tokens de movimiento y los avisos existentes se animan (etapas M4 y M5)
8. `e69c27c` feat: cambio de pestaña del portal del músico con entrada suave y la lente a los tokens (etapa M6 del plan de animaciones)
9. `8ba4062` estilo (paso 1): pesos y tamaños de la tipografía de teléfono, por tokens
10. `28b5b96` docs: agrega las dos referencias visuales del estilo de botones (taller de estilo y lista de canciones en tarjetas)
11. `b762cb0` estilo (paso 1, ajuste): el rol nombre sube a 14,1 px para coincidir con los mockups
12. `28d2972` estilo (paso 2): botones anchos con ícono a la izquierda (solo teléfono)
13. `5ec02fa` estilo (paso 3): selector «F» en el componente compartido Segmentado (solo teléfono)
14. `6854a57` estilo (paso 4): fichas de equipo compactas (Inicio y Perfil, solo teléfono)
15. `aa46f5f` estilo (paso 5): la tarjeta del día nace escondida y aparece solo al tocar (teléfono)
16. `357a8cc` estilo (paso 6): lista de Canciones en tarjetas (solo teléfono)
17. `2e7f9c8` test: agrega la prueba con toque de las hojas de la ficha de equipo (admin móvil)
18. `4970c0b` estilo: sin desenfoque en la franja de arriba en teléfono (cabecera del admin y barras del detalle de canción)
19. `010e53a` diagnóstico: panel en pantalla del viewport para depurar el iPhone (solo fuera de main)
20. `3bc9ce6` estilo: Personas y Equipos en tarjetas, selector F y buscador compacto (solo teléfono)
21. `ab0d62c` docs: plan de chats por sala (General, Servicio, Mis equipos, Directos) con su SQL para revisión
22. `0af9e27` docs: plan de chats por sala en pausa (versionado tal como está, con la marca «EN PAUSA») y nota en PENDIENTES
23. `679b0a2` estilo (chats, paso 1): la lista de Chats en tarjetas, con ficha BETA, ficha «Sin leer» y botón ancho (solo teléfono)
24. `10da195` estilo (chats, paso 2): la conversación con esquinas de botón y caja de escribir de 38 px (solo teléfono)
25. `02a95a5` docs: inventario de los botones y pestañas de texto del teléfono que faltan por pasar al estilo nuevo, con su herramienta
26. `4339afe` estilo (botones de texto, grupo b): botones con ícono claro en el estilo nuevo, solo teléfono
27. `729fdf4` estilo (botones de texto, grupo b): arregla Cerrar sesión del Admin en escritorio y pone Añadir del Orden en primario
28. `bb707c6` estilo (botones de texto, grupo c): pastillas de herramientas del equipo en cuadrícula de 2 columnas, solo teléfono
29. `a791b42` estilo (botones de texto, grupo d): selector de periodo del Resumen del líder pasa a Segmentado, solo teléfono
30. `c306918` estilo (botones de texto, grupo e): pares Guardar/Cancelar, Listo/Asignar, Cancelar de las hojas, enlace de acceso y Abrir servicio, solo teléfono
31. `e25af38` estilo (botones de texto, grupo f): ventanas centradas con los botones nuevos, solo teléfono
32. `f709d8a` estilo (botones de texto, grupo g): «Escribirle a…» con el ícono X y los nombres en peso 500, solo teléfono
33. `8cdc6ec` capas: escala de z-index con nombres y la ventana centrada sobre la ficha de persona
34. `c5f5763` cobertura: ad09/ad10/ad11 cargan la herramienta real (ruta por id de herramienta) y el simulador responde el checklist
35. `3ae0b35` pruebas: el inventario carga lo real en las 37 pantallas (ad02, ad14, ad18, po05) y propuesta de Cronograma y Notas
36. `6753a93` estilo (botones de texto, grupo h): Cronograma con los botones nuevos y el «×» de 44 px, solo teléfono
37. `4a29e51` estilo (botones de texto, grupo i): Notas con el campo de teléfono, solo teléfono
38. `eaab409` chore: guarda el generador de la galería de botones y ignora sus resultados
39. `096d42d` feat: Cronograma en teléfono — botones subir/bajar en lugar del asa de arrastre
40. `69dda18` docs: informe de preparación para main, propuesta de reordenar del líder y nota del panel de diagnóstico
41. `1cfe0df` estilo (bloqueo, paso 1): hoja «Bloquear fecha» en teléfono con «Todos / Elegir», cuerpo que se desplaza y pie fijo
42. `403c515` estilo (carga, paso 3): pantalla de arranque «Se dibuja», sin texto, que solo aparece si la carga pasa de 300 ms
43. `1396ec9` docs: auditoría de contraste del teléfono (solo informe) y herramientas de medición
44. `1f9a020` fix: contraste tanda 1 — ficha de persona en oscuro, «Guardar bloqueo», «Termina» a 320 px y etiqueta corta del rango
45. `5deb734` fix: contraste tanda 2 — botones apagados con colores explícitos (sin opacity .55)
46. `36ce212` fix: contraste tanda 3A — gris secundario, placeholder y botón de peligro en oscuro (solo teléfono)
47. `6c2f63a` chore: contraste tanda 3B — define --anc-borde-control (sin aplicar) y escenarios de vista previa
48. `d2c2d06` fix: contraste tanda 3C — --anc-ink-3 oscuro a #B8B8B8 y --anc-ink-4 claro a #666666 (solo teléfono)
49. `268674c` fix: contraste tanda 4 — letra sobre el color de equipo según su luminosidad (solo teléfono)
50. `58f9fdd` fix: contraste tanda 5 — fucsia #000, «Agregar» apagado, interruptor de biblioteca y medidor de íconos (solo teléfono)
51. `834fb0b` fix: contraste — aplica --anc-borde-control a campos, fichas y «Cancelar la búsqueda» (solo teléfono)
52. `ea02058` docs: medición final de la auditoría de contraste (349 → 218, clasificadas)
53. `8f0bb00` fix: contraste tanda 6 — cierra el apagado con opacity, campos, borrar, error en oscuro y días de otro mes (solo teléfono)
54. `7d91a00` fix: contraste — «Agregar letra» en claro a #4060E8 con texto blanco (5,18:1); informe final en 0 pendientes
55. `5be2880` feat: la hoja «Bloquear» del Inicio elige equipos (Todos / Elegir) con un selector compartido
56. `ed89bb9` fix: el aviso de motivo de la hoja de bloqueo del Inicio se adapta a los equipos (tus equipos / equipos elegidos); suma el tag a la lista del informe
57. `8ec5184` feat: interruptor de herramientas por entorno (lib/portal/herramientas.ts) y consulta de uso
58. `9951d40` feat: las herramientas apagadas no se ven (fuentes de datos y pantallas)
59. `2101e21` feat: los endpoints de las herramientas apagadas responden 404 y el test del recorte
60. `d4fd76a` docs: diagnóstico de rendimiento (fase 1, solo lectura) y dos correcciones de comentarios en la consulta SQL de uso de herramientas
61. `4ceb96a` perf: el cliente de Supabase se baja bajo demanda (portal del músico, «Cerrar sesión» y «Continuar con Google»)
62. `bddef7f` perf: fondo de /login en WebP a la medida de cada pantalla (470 KB -> 129 KB en teléfono, 222 KB en escritorio)
63. `560eda5` chore: quita la dependencia `motion` (sin ningún uso)
64. `b026cfa` docs: pendientes de rendimiento después del merge; dev congelado tras la tanda 1
65. `2befc94` test: la puerta de acceso de home y admin falla cerrada con el cliente de Supabase bajo demanda
