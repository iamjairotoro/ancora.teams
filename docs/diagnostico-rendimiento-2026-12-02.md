# Diagnóstico de rendimiento — fase 1 (solo lectura) · 2 dic 2026

Rama `dev` en `2101e21` (todo encendido por defecto). **No se cambió ningún código** en esta fase: todo lo medido salió de builds y copias de trabajo en `/tmp`, de lectura del código y de un navegador de pruebas. Los scripts de medición están fuera del repositorio.

## 0. Cómo se midió y qué NO se pudo medir

| Qué | Cómo |
|---|---|
| Peso del bundle | `next build` del árbol de trabajo (misma receta que `construir.sh`): tabla de rutas de Next, suma de `.next/static` y gzip -9. |
| Composición del bundle | Una **copia** del árbol en `/tmp/diag` compilada con `productionBrowserSourceMaps` y analizada con `source-map-explorer`. El repositorio no se tocó. |
| Recorte de herramientas | Segundo build con `NEXT_PUBLIC_TOOLS_ENABLED=setlist,checklist`, comparado byte a byte con el completo. |
| Arranque en navegador | Chrome sin ventana (CDP), caché desactivada y perfil nuevo en cada corrida, mediana de 3–5 corridas. **«Estrangulado» = Slow 4G (200 KB/s, 150 ms) y CPU ×4**, que imita un teléfono modesto; «sin estrangular» = esta Mac. |
| Código | Lectura de rutas, `armarPortal`, `PortalApp`, `middleware.ts`, migraciones. |

**Límites, a la vista:**
- **Las pantallas usan los simuladores de `tests/e2e-menus`** (datos de ejemplo, respuestas instantáneas). Mide el costo del **navegador** (descarga, análisis, hidratación), no la latencia real de los `/api` ni de Supabase. Esa parte se estima por código y queda para la tanda 1.
- **No hay acceso a la base ni a Vercel**: tamaños de tablas, tiempos de consulta, arranques en frío de las funciones e índices reales quedan **sin medir** (ver §5, con una consulta de solo lectura lista para que Claudia la corra).
- Los tiempos estrangulados varían mucho entre corridas (rango del portal: 2,9–6,6 s); la mediana orienta, no es una garantía. Los bytes sí son exactos.
- No hubo perfilado de React (re-renders): el costo de CPU se infiere por el TBT.

## 1. Mediciones base

### 1.1 Bundle (build de producción, todo encendido)

| Ruta | Código propio | First Load JS (Next) |
|---|---|---|
| `/login` | 1,85 kB | 158 kB |
| `/portal` · `/portal/[token]` (músico) | 0,8–1,5 kB | **261 kB** |
| `/home` (administrador y líder, escritorio) | 16,2 kB | 225 kB |
| `/home/servicios` (líder, teléfono) | 10,7 kB | 222 kB |
| `/admin` | **113 kB** | **344 kB** |
| Compartido por todas | — | 87,8 kB (React + Next, no reducible) |

| Totales | Sin comprimir | gzip -9 |
|---|---|---|
| JavaScript de todo el sitio (46 archivos) | 2 501 735 B | 718 691 B |
| CSS de todo el sitio | 457 857 B | 77 210 B |

**Qué pesa (sin comprimir, sobre lo que se carga en las pantallas):**
- `pdfjs-dist`: 489 KB, **pero es perezoso** (`next/dynamic`, solo al abrir un PDF; el worker de 1,3 MB va en `public/` con caché inmutable). No pesa en el arranque.
- Next: 240 KB · React DOM: 129 KB.
- **Cliente de Supabase** (`auth-js` 107 KB, `realtime-js` 32 KB, `phoenix` 26 KB, `storage-js` 22 KB, `postgrest-js` 16 KB, `supabase-js` 11 KB, `ssr` 10 KB, otros): **≈ 230 KB**.
- Código propio mayor: `TeamsAdminPanel` 33 KB, `OrdenDelServicio` 29 KB, `CancionesPanel` 27 KB, `Disponibilidad` 27 KB, `AdminServiceView` 24 KB, `admin/page` 23 KB, `home/page` 21 KB, `ScheduleTool` 17 KB.

### 1.2 Recorte de herramientas: cuánto pesa menos `main`

| | Completo | Recortado (`setlist,checklist`) | Diferencia |
|---|---|---|---|
| JS total sin comprimir | 2 501 735 B | 2 501 616 B | **−119 B (−0,005 %)** |
| JS total gzip -9 | 718 691 B | 718 327 B | **−364 B (−0,05 %)** |
| CSS total | 457 857 B | 457 857 B | 0 |
| First Load de cada ruta | — | — | idéntico en todas (±1 B) |

**El recorte no adelgaza el bundle**: filtra datos y pantallas en tiempo de ejecución, pero `ScheduleTool`, `FreeTextTool`, `PantallaHorario`, `PantallaNotas` y `CronogramaServicio` siguen importados de forma estática. Lo que pesan juntos es **≈ 23,6 KB sin comprimir (≈ 7 KB gzip)**, el 0,9 % del JS total y el 4,6 % del chunk de `/admin`. No justifica una tanda propia (ver B10).

### 1.3 Arranque en navegador (medianas)

| Ruta | Entorno | Contenido visible | FCP | Carga completa | TBT | JS | CSS | Imágenes | Peticiones |
|---|---|---|---|---|---|---|---|---|---|
| `/login` | estrangulado | 4,0 s (carga) | **0,86 s** | 3,96 s | 66 ms | 168 KB | 25 KB | **504 KB** | 16 |
| `/portal` (músico, Inicio) | estrangulado | **5,3 s** (2,9–6,6) | 5,2 s | 3,5 s | **2 220 ms** (8 tareas largas) | 270 KB | 72 KB | 73 KB | 34 |
| `/portal` | sin estrangular | 0,77 s | 0,72 s | 0,43 s | 101 ms | 270 KB | 72 KB | 73 KB | 34 |
| `/admin` (móvil) | estrangulado | 4,0 s | 1,08 s | 3,3 s | 760 ms | **354 KB** | 76 KB | 33 KB | 36 |
| `/admin` (escritorio) | sin estrangular | 0,55 s | 0,32 s | 0,29 s | 8 ms | 354 KB | 76 KB | 13 KB | 36 |

(JS y CSS = bytes transferidos, comprimidos. «Contenido visible» del portal = aparece «Tu semana»; antes solo se ve el giro de carga, que no cuenta como FCP. Los números **no incluyen latencia de `/api`**: las respuestas eran instantáneas.)

Lectura: en un teléfono modesto con red lenta, **el portal tarda ~5 s en mostrar el Inicio solo por descargar y ejecutar JS**, y esos ~5 s se suman a la espera real de la API (B2, B3). Con buena red y CPU normal no es un problema (0,8 s).

## 2. Cuellos de botella, con evidencia

### B1 · El cliente completo de Supabase viaja en el arranque del portal del músico (~69 KB gzip)
- **Evidencia:** `/portal` es de 261 kB frente a 88 kB del núcleo. El análisis del bundle pone **≈ 230 KB sin comprimir de Supabase** (≈ 32 % de los 729 KB mapeados de los chunks del portal), en los chunks `1440` (54,7 KB gzip) y `44530001` (14 KB gzip), ambos en el manifiesto de `/portal/t65`.
- **Causa:** el portal importa `lib/supabase` en solo dos sitios: `app/portal/_components/perfil/Perfil.tsx:9` (**solo para `supabase.auth.signOut()`**, línea 67) y `PortalLogin.tsx:3` (OAuth de Google). El resto del portal habla con `/api/...` y no usa el cliente.
- **Efecto:** ≈ −69 KB de 261 KB (**≈ −26 %** del First Load del músico) con solo cargarlo cuando se pulsa «Cerrar sesión» o «Entrar con Google» (importación dinámica dentro del manejador; ya existe `/api/portal/salir`).

### B2 · El Inicio del portal espera 4 etapas en serie antes de pintar
- **Evidencia:** `PortalApp.tsx:158-195` (`loadData`): (1) `me` + `all-services` en paralelo → (2) `all-songs` + `favoritos` → (3) `visita` → (4) `await cargarBloqueos()` → recién entonces `setLoading(false)` (línea ~195). La pantalla de carga (`if(loading)`, línea 435) se muestra hasta el final.
- **Por qué sobra:** el catálogo de canciones, las favoritas y los bloqueos no hacen falta para el primer pintado del Inicio (la tira de días ya admite el estado `'cargando'` de bloqueos, `lib/portal/bloqueosCarga.ts`). Con una API real de ~150–300 ms por etapa son ~0,5–1 s evitables.
- **Efecto:** el Inicio aparece tras la etapa 1; lo demás llega en segundo plano.

### B3 · `/api/portal/me` hace 5 rondas a la base en serie y lee tablas completas
- **Evidencia:** `lib/portal/armarPortal.ts`: `libraryAccessOrFalse` → `[services, banda, invitaciones]` → `[nómina, banda, bloques, invitaciones, cupos, cronograma]` → `team_positions` → `team_tools` (cada paso espera al anterior). Además `services.select('*')` **sin ventana de fechas** (se filtra después con `convocatoriaCerrada`) e `invitations.select('*')` de toda la historia de la persona. `/api/all-services` vuelve a leer `services` en la misma carga del cliente.
- **Efecto:** la latencia de `me` crece con los años de historial y con cada ronda; unas 5 idas y vueltas a Supabase por apertura.
- **Sin medir:** tamaño real de las tablas y tiempo de cada consulta (§5).

### B4 · El middleware pregunta a Supabase Auth en CADA petición, incluidas las de `/api`
- **Evidencia:** `middleware.ts` ejecuta `await supabase.auth.getUser()` y su `matcher` (`/((?!_next/static|_next/image|favicon.ico).*)`) cubre **todas** las rutas, también las `/api/...` (chat, bloqueos, favoritos…).
- **Efecto:** con sesión iniciada, `getUser()` es una consulta al servidor de Auth (no una verificación local del token) antes de cada respuesta: se suma una ida y vuelta a cada API. El chat abierto hace 3 peticiones cada 5 s (B5).
- **Riesgo y estado:** toca autenticación; no se puede validar sin Vercel y sesiones reales. **Medir primero** (tanda 1).

### B5 · Sondeo constante del chat
- **Evidencia:** `PortalApp.tsx:309-317`: resumen de chats cada **45 s** para todo músico con sesión (aunque nunca abra Chats). `:346-358`: con un chat abierto, **cada 5 s** se pide mensajes, se marca leído y se actualiza presencia (3 peticiones, ≈ 36 por minuto). Las tres pasan por el middleware (B4).
- **Efecto:** carga constante de funciones y de Supabase (coste en Vercel) y batería en el teléfono, sin ganancia visible. El administrador sí usa Realtime (`ChatModerationPanel`).

### B6 · El portal no divide el código por pestaña
- **Evidencia:** en todo el repositorio hay **un solo** `next/dynamic` (el visor de PDF). El primer arranque del portal incluye código de pestañas que no se ven al abrir: `Disponibilidad` 28,5 KB, `servicio` 27,9 KB, `lectura` 14,9, `perfil` 14,8, `chats` 11,1, `canciones` 11,4, etc. (≈ 80–110 KB sin comprimir, ≈ 25–30 KB gzip).
- **Efecto:** menos JS que analizar en el arranque (el TBT de 2,2 s del teléfono modesto viene de ahí y de la hidratación, B1).

### B7 · `/admin`: un único chunk de 410 KB y cargas completas al abrir
- **Evidencia:** `app/admin/page` pesa 113 kB de código propio (344 kB de First Load; chunk de 409 720 B). `app/admin/page.tsx` carga al arrancar `members.select('*')` (l. 197), `services.select('*')` (l. 170) y **`songs.select('*')`** (l. 242: toda la biblioteca, con letra y acordes) más `team_*`.
- **Efecto:** el costo crece con el tamaño de la biblioteca. Hoy lo usan pocas personas (administración), por eso el impacto es medio.
- **Sin medir:** el peso real de la respuesta de `songs` (depende de la base, §5).

### B8 · El CSS global se carga en todas las pantallas
- **Evidencia:** `app/layout.tsx` importa 12 hojas (`songs.css`, `admin-movil.css`, `person-drawer*.css`, `home.css`, `chats-movil.css`…). `/login` transfiere 25 KB de CSS y el portal 72 KB, con reglas de administración que no usan.
- **Efecto:** parte de esos 25 y 72 KB es CSS que la pantalla no usa (no se midió cuánta). Impacto estimado bajo-medio; **riesgo alto**: la cascada, las capas de z-index y los cuatro archivos protegidos «igual que main» dependen de este orden.

### B9 · La imagen de fondo del login pesa 470 KB
- **Evidencia:** `public/bg-ancora.jpg` (470 772 B, `app/login/page.tsx:42`); `/login` transfiere 504 KB de imágenes (carga completa de 4 s estrangulado; el FCP no se bloquea: 0,86 s). Se sirve con `Cache-Control: public, max-age=0` (revalida en cada visita).
- **Efecto:** pantalla de entrada más lenta en red lenta; solo afecta a quien no tiene sesión.

### B10 · El recorte de herramientas no reduce el bundle (ver §1.2)
`≈ 23,6 KB sin comprimir (≈ 7 KB gzip)` posibles con importaciones dinámicas. Beneficio pequeño; no se recomienda una tanda.

### B11 · Dependencia sin uso
- **Evidencia:** `package.json` declara `"motion": "^12.42"`, pero no hay ningún `import … 'motion'` en `app/`, `components/` ni `lib/`; el bundle no la contiene. No pesa en el navegador; solo en la instalación.

### B12 · Índices de la base: sin evidencia de que existan para las consultas del portal
- **Evidencia (solo del repositorio):** las migraciones crean índices para `banda_assignments(team_position_id)`, `invitations(team_id)`, `invitations(superseded_by)`, `service_position_slots(service_id)` y un índice único en `date_blocks`. **No aparece** ninguno para `banda_assignments(member_id)`, `invitations(member_id)`, `service_blocks(service_id)` ni `invitations(service_id)`, que son los filtros de `armarPortal`. Pueden existir en el esquema base que no está en el repositorio.
- **Estado:** **sin verificar**; requiere mirar `pg_indexes` y el tamaño de las tablas (§5). Cualquier índice sería una migración que corre Claudia, no Code.

### B13 · Crecimiento sin límite de servicios e invitaciones
Las lecturas de `services` (`armarPortal`, `all-services`, admin) y de `invitations` no tienen ventana de fechas. Con los años el costo sube de forma lineal. Sin medir (depende de cuántos servicios haya).

## 3. Clasificación

Impacto = cuánto mejora lo que la persona ve (o el consumo). Esfuerzo: S ≤ 0,5 día · M 1–3 días · L > 3 días. Riesgo: qué tan fácil es romper algo.

| # | Qué | Impacto | Esfuerzo | Riesgo | ¿Seguro antes del merge? |
|---|---|---|---|---|---|
| B1 | Cargar Supabase solo al cerrar sesión / iniciar con Google | **Alto** (−26 % de JS del músico) | S | Bajo | **Sí** (con test que impida importar `lib/supabase` estático en el portal) |
| B9 | Reducir la imagen del login (WebP/redimensionada) | Medio (solo `/login`) | S | Bajo | **Sí** (revisión visual en claro y oscuro) |
| B11 | Quitar `motion` de las dependencias | Nulo en bundle | XS | Bajo | **Sí** (cambia `package-lock`; verificar build) |
| B2 | Pintar el Inicio tras la etapa 1; el resto en segundo plano | **Alto** (percibido) | M | Medio (estados de carga, avisos de error, tests de carga) | No: después del merge, con sus pruebas |
| B3 | Aplanar y acotar `armarPortal`; ventana de fechas | Medio-alto (latencia real) | M | Medio (forma de datos; banco de pruebas) | No |
| B4 | Middleware sin `getUser()` en `/api` (o verificación local) | **Alto** (cada petición) | S–M | **Alto** (autenticación) | No: **medir antes** en Vercel |
| B5 | Sondeo del chat con pausa y retroceso, o Realtime | Medio | M | Medio | No |
| B6 | Dividir el portal por pestaña (`next/dynamic`) | Medio | M | Medio (animación y estado de pestañas) | No |
| B7 | Admin: biblioteca sin letra al abrir; ventanas de fechas | Medio (solo administración) | M–L | Medio-alto (RLS directa desde el navegador) | No |
| B12 | Índices en la base | Desconocido hasta medir | S (la migración) | Medio (la corre Claudia) | **Solo verificar** (§5); no tocar la base antes |
| B13 | Ventanas de fechas en las lecturas | Crece con el tiempo | M | Medio | No |
| B8 | CSS por ruta | Bajo-medio | L | **Alto** | No; probablemente nunca |
| B10 | Importaciones dinámicas de herramientas apagadas | Mínimo | S | Bajo | No vale la pena |

## 4. Plan en tandas

**Tanda 0 · Medir en serio (antes de optimizar lo de servidor; sin cambios de comportamiento)** — fase 2, necesita aprobación porque toca código mínimo:
- Corridas de §5 (la consulta de tamaños e índices la corre Claudia).
- Tiempos de servidor en `/api/portal/me`, `middleware` y `all-songs` (cabecera `Server-Timing` o registro de duración), solo en dev/Preview. Con eso se cierran B3, B4 y B12 con datos.
- *Seguro antes del merge:* sí, si solo agrega registro.

**Tanda 1 · Seguras antes del merge (juntas, de a un commit)**
1. B1: `signOut` y Google con importación dinámica, más un test que prohíba el import estático de `lib/supabase` en `app/portal`. Medida esperada: `/portal` de 261 kB a ≈ 190 kB.
2. B9: imagen de login reducida (objetivo < 80 KB) y nombre con hash para caché larga.
3. B11: quitar `motion`.
Cada una con su tag previo, `construir.sh`, `verificar.sh` en 0, capturas (390/320, claro/oscuro) donde haya efecto visual y la **misma medición de este informe** antes y después.

**Tanda 2 · Después del merge: carga del portal**
B2 (pintar rápido, resto en segundo plano) y B3 (aplanar `armarPortal`, ventana de fechas, no repetir `services`). Con tests de carga y de bloqueos ya existentes como red.

**Tanda 3 · Después del merge: servidor y red (solo con los datos de la tanda 0)**
B4 (middleware), B5 (chat) y B12/B13 si la medición los justifica. Cualquier cambio de autenticación se prueba con sesiones reales en Preview, no en los simuladores.

**Tanda 4 · Después del merge: división de código**
B6 (portal por pestaña) y B7 (admin). Con revisión de animaciones y de la barra de pestañas.

**No recomendadas:** B8 (CSS por ruta: riesgo alto, beneficio medio) y B10 (recorte dinámico de herramientas: beneficio de ≈ 7 KB).

### Qué cambia para `main` con la tanda 1
`main` con el recorte pesa lo mismo que `dev` (B10). Lo que de verdad lo aliviaría para el músico es la tanda 1 (≈ −69 KB gzip en el portal) y, después, B2/B3.

## 5. Lo que falta medir y cómo

1. **Tamaño de tablas e índices (consulta de solo lectura; NO ejecutada, para que Claudia la corra en el SQL Editor de la base de `main` y la revise primero quien corresponda):**
```sql
-- Filas aproximadas y tamaño de las tablas que leen el portal y el admin
select relname as tabla, n_live_tup as filas_aprox,
       pg_size_pretty(pg_total_relation_size(relid)) as tamano_total
from pg_stat_user_tables
where relname in ('services','invitations','banda_assignments','service_blocks','songs','members','date_blocks','messages','service_position_slots','team_tools')
order by pg_total_relation_size(relid) desc;

-- Índices existentes en esas tablas (para confirmar B12)
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('services','invitations','banda_assignments','service_blocks','date_blocks','messages','service_position_slots')
order by tablename, indexname;

-- Peso medio de una canción de la biblioteca (lo que baja el admin con songs.select('*'))
select count(*) as canciones, pg_size_pretty(avg(pg_column_size(s.*))::bigint) as peso_medio,
       pg_size_pretty(sum(pg_column_size(s.*))::bigint) as peso_total
from songs s;
```
2. **Latencia real de `/api/portal/me`, `all-songs` y del middleware:** con `Server-Timing` en Preview (tanda 0) y los registros de funciones de Vercel (duración y arranques en frío).
3. **Web Vitals de producción:** no hay medición de usuarios reales; Vercel Analytics / Speed Insights lo daría sin tocar la app a mano (decisión de Claudia: es un servicio externo).
4. **Perfil de React (re-renders de `PortalApp`, 535 líneas con muchos estados):** pendiente; el TBT de 2,2 s del teléfono modesto lo sugiere, no lo demuestra.

## 6. Cómo reproducir
- **Bundle:** `scripts/verificacion/construir.sh` (completo) y `NEXT_PUBLIC_TOOLS_ENABLED=setlist,checklist WORK=<otra carpeta> scripts/verificacion/construir.sh <puerto>` (recortado); la tabla de rutas queda en `construir-build.txt` de cada carpeta de trabajo.
- **Composición:** copiar el árbol, activar `productionBrowserSourceMaps` en la **copia**, compilar y correr `source-map-explorer --no-border-checks` sobre `.next/static/chunks`.
- **Arranque:** Chrome sin ventana (`tests/e2e-menus/cdp.js`) con los simuladores de `tests/e2e-menus`; `Network.emulateNetworkConditions` (latencia 150 ms, 200 KB/s) y `Emulation.setCPUThrottlingRate` ×4; métricas de `PerformanceObserver` (FCP, LCP, tareas largas) y `Resource Timing` (bytes comprimidos).
