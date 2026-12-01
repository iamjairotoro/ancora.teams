# Informe de preparación para main (SOLO LECTURA) · 26 nov 2026

No se tocó `main`. Solo `git fetch` y lecturas. `origin/main` = `3efc4e9` (igual al tag `pre-tira-dias-dev-2026-11-19`); `origin/dev` = `096d42d`. `dev` está 39 commits por delante y 0 por detrás: la mezcla sería un avance directo (fast-forward), sin conflictos posibles.

## 1. Qué tiene dev que main no tiene (39 commits, 368 archivos; 139 de app/components/lib, 80 de tests, 119 imágenes y documentos)
| Tanda | Commits | Qué es |
|---|---|---|
| Tira de días (19 nov) | `ee386b2` | Tira de días en el Home de teléfono en lugar del calendario |
| Animaciones M0–M6 (19–20 nov) | `f8ceeaa` … `e69c27c` (8) | Tokens de movimiento, respuesta al toque, entrada/salida de hojas, ventanas, avisos, cambio de pestaña |
| Estilo de botones, pasos 1–6 (21 nov) | `8ba4062` … `357a8cc`, `3bc9ce6`, `4970c0b` (+ `2e7f9c8` test) | Tipografía por tokens, botones anchos con ícono, selector «F», fichas de equipo, tarjeta del día, lista de Canciones y Personas en tarjetas, franja superior sin desenfoque |
| Panel de diagnóstico (21 nov) | `010e53a` | Panel del viewport para depurar el iPhone (ver punto 4) |
| Chats (21–25 nov) | `679b0a2`, `10da195` | Lista y conversación de Chats con el estilo nuevo, solo teléfono |
| Botones de texto, grupos b–i (25–26 nov) | `4339afe` … `f709d8a`, `6753a93`, `4a29e51`, `096d42d` | Botones con ícono, cuadrícula de herramientas, ventanas centradas, Cronograma (incl. subir/bajar), Notas |
| Capas y pruebas | `8cdc6ec`, `c5f5763`, `3ae0b35`, `eaab409` | Escala de z-index, escenarios del inventario, generador de galería |
| Bloqueo, carga y contraste (29–30 nov) | `1cfe0df`, `403c515`, `1396ec9`, `1f9a020` … | Hoja «Bloquear fecha» del teléfono, pantalla de carga «Se dibuja», auditoría de contraste y sus tandas. **Corrige error visible de ficha en oscuro:** en teléfono con tema oscuro, la ficha de persona mostraba nombre, títulos y valores casi invisibles (1,25:1); `main` lo tiene hoy (comprobado con un build de `origin/main`) y la mezcla lo arregla (12,8:1). |
| Documentos | `28b5b96`, `ab0d62c`, `0af9e27`, `02a95a5` | Referencias visuales, plan de chats por sala (EN PAUSA), inventario |

Casi todo es CSS y componentes del teléfono. Tocan también ambos tamaños, por lo que importa la prueba de escritorio: `app/globals.css` (+32/−4), `app/layout.tsx` (+6) y las hojas nuevas `ancora-movimiento.css` y `ancora-boton.css`; sus reglas viven dentro de `@media (max-width:768px)` y las capturas de escritorio salieron idénticas en cada tanda.

## 2. ¿Depende de la base de datos o de variables de entorno?
- **Base de datos: NO.** Cero archivos en `migrations/`, cero rutas en `app/api/`, ni `lib/auth`, `lib/lider` ni `middleware.ts` cambiados. Las líneas añadidas de `app/`, `lib/` y `components/` no contienen ninguna consulta nueva (`.from(`, `.rpc(`, `.select(`, `.insert(`, `.update(`): no leen tablas, columnas ni funciones que main no use ya. La base es compartida con producción y esta mezcla no pide ningún SQL ni cambio de políticas.
- **Variables de entorno: ninguna que tengas que crear.** La única nueva es `NEXT_PUBLIC_ANC_RAMA`, y la fabrica `next.config.js` a partir de `VERCEL_GIT_COMMIT_REF`, que Vercel pone sola. Existe solo para el panel de diagnóstico y desaparece al retirarlo. Las de siempre (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, VAPID, `GMAIL_*`, `CRON_SECRET`) no cambian.
- `package.json`: solo cambia la lista de `test:portal`. No hay dependencias nuevas.
- **Pendiente que NO depende de esta mezcla pero sigue vigente:** `messages` está abierta al rol público (chats por sala en pausa, ver `docs/PENDIENTES-code.md`).

## 3. Tags que solo están en local (hay que subir ANTES de mezclar)
Quince (actualizado el 1 dic): `pre-botones-texto-2026-11-25`, `pre-chats-estilo-2026-11-25`, `pre-diagnostico-viewport-2026-11-21`, `pre-franja-sin-blur-2026-11-21`, `pre-personas-tarjetas-2026-11-21`, `pre-bloqueo-carga-2026-11-29`, `pre-contraste-t1-2026-11-30`, `pre-contraste-t2-2026-11-30`, `pre-contraste-t3-2026-11-30`, `pre-contraste-t3c-2026-12-01`, `pre-contraste-t4-2026-12-01`, `pre-contraste-t5-2026-12-01`, `pre-contraste-borde-2026-12-01`, `pre-contraste-t6-2026-12-01`, `pre-bloqueo-equipos-inicio-2026-12-01`. Los de las tandas de contraste que vengan (t3, t4…) se agregan aquí. Los demás ya están en origin. Subirlos no cambia ningún despliegue; son los puntos de vuelta atrás de las tandas recientes. Todavía NO se han subido.

## 4. Panel de diagnóstico: estado y qué retirar
**DECISIÓN (29 nov 2026): el panel NO se retira todavía; se mezcla con el panel dentro hasta que haya capturas del iPhone.** Lo que muestra y por qué no es sensible está en `docs/PENDIENTES-code.md` (nota «Panel de diagnóstico del viewport»). La lista de abajo queda para cuando llegue ese momento.
Hoy en `main` el panel no se dibuja (`decidirDiagnostico` lo apaga si la rama es `main`; lo cubre `tests/portal/diagnostico-viewport.test.js`), pero el código seguiría dentro del paquete y el título de «Perfil» seguiría contando toques. La nota de `docs/PENDIENTES-code.md` («ANTES DE MEZCLAR dev A main») pide quitarlo del todo, en un solo commit con tag previo y `verificar.sh` en 0:
1. Borrar `components/DiagnosticoViewport.tsx` y `lib/diagnosticoViewport.ts`.
2. `app/layout.tsx`: quitar el `import` y `<DiagnosticoViewport />`.
3. `app/portal/_components/perfil/Perfil.tsx`: quitar `toqueEnTitulo` y los dos `onClick` de los `<h1>`.
4. `next.config.js`: quitar la clave `env: { NEXT_PUBLIC_ANC_RAMA … }` y su comentario.
5. Borrar `tests/portal/diagnostico-viewport.test.js` y `tests/e2e-menus/diagnostico-viewport.js`, y quitar su entrada de `test:portal`.
6. Ajustar las dos menciones que quedarían colgando: `tests/portal/personas-tarjetas.test.js` y `tests/e2e-menus/inventario-botones.js` (las encontré con búsqueda; hay que revisar qué dicen antes de editarlas).
7. Borrar la nota de PENDIENTES con ese mismo commit.
**Pregunta abierta:** esa nota dice que, si el arreglo del viewport del iPhone salió de lo que mostró el panel, va en su propio commit ANTES de retirarlo. No sé si ese fallo del iPhone quedó resuelto (el último intento fue `4970c0b`, franja sin desenfoque). Conviene que lo confirmes en el teléfono con el panel todavía puesto.

## 5. Pruebas que main no corre hoy
El `package.json` de main tiene las mismas seis órdenes (`test:portal`, `test:mutaciones`, `test:menus`, `test:correo`, `test:auth`, `test:textos`), pero `test:portal` de main no incluye estas 16 suites; las 15 que se quedan cubren:
- `tira-dias` (tira de días y su lógica), `movimiento-tokens`, `toque`, `hojas-movimiento`, `hojas-entrada`, `presente-m3`, `avisos-m4m5`, `pestanas-m6` (animaciones: que usen los tokens, respeten «reducir movimiento» y no cambien el escritorio);
- `selector-f`, `canciones-tarjetas`, `personas-tarjetas`, `chats-estilo`, `franja-superior-sin-blur` (el estilo de teléfono de cada pantalla);
- `botones-texto` (28 comprobaciones: grupos b–i de botones de texto, cada uno con su rama de escritorio intacta) y `capas-z` (escala de z-index con nombres);
- la 16.ª, `diagnostico-viewport`, se va con el panel.
También hay un chequeo nuevo, `scripts/verificacion/css-con-movimiento-por-tokens.js`, y `css-telefono.js` ampliado. Nada de esto se ejecuta en Vercel; corren en `scripts/verificacion/verificar.sh` (que main ya tiene), así que la protección real es correr `verificar.sh` sobre el HEAD que se va a mezclar. Último resultado en `dev`: portal 129 suites/1125 comprobaciones, auth 14/170, correo 1/22, textos 8/56, todo en 0.

## 6. Riesgos y cómo lo haría, en pasos
**Riesgos que veo**
1. **Tamaño:** 39 commits de golpe a una app con usuarios reales; todo visual y en teléfono. Si algo sale mal, se ve en las pantallas más usadas (Home, Canciones, Personas, Chats).
2. **Verificado con ojos solo en un navegador de pruebas** (390/360 px y escritorio 1280/820). Nunca en un iPhone instalado: ahí vive justo el problema del viewport, de la franja superior y del menú inferior.
3. **Panel de diagnóstico** (punto 4) y la pregunta abierta del arreglo del iPhone.
4. **Descarga de Google Fonts al construir:** `verificar.sh` ya falló una vez por red y pasó al reintento. En Vercel un fallo igual haría que el despliegue no salga; se arregla volviendo a desplegar.
5. **Cron y envíos:** no hay cambios en rutas de cron ni notificaciones, así que no hay riesgo de envíos nuevos; aun así, no se prueba ninguna ruta de cron en producción.
6. **Retorno de la base:** como no hay SQL, no hay nada que deshacer en la base; el retorno es solo de código.

**Pasos propuestos (cada uno pide tu visto bueno)**
1. (Decisión 29 nov: se salta por ahora; el panel se queda.) Confirmar en el iPhone, sobre la vista previa de `dev`, que hojas, franja superior y menú inferior se ven bien (esta es la prueba que falta) y guardar las capturas.
2. No avanzar `main` sin el OK explícito de Claudia.
3. Subir los cinco tags locales (más el del paso 1) y comprobar con `ls-remote --tags`.
4. Con tu OK explícito: traer `main` local al día con `origin/main`, avanzar `main` a `dev` solo con fast-forward (sin merge nuevo y sin `--force`), subir `main` y comprobar con `ls-remote` que `main` y `dev` tienen el mismo SHA.
5. Vigilar el despliegue de Vercel de `main` (que termine sin error de fuentes) y revisar en teléfono Home, Canciones, Personas, Chats y el Cronograma en producción; en escritorio, Servicio y Admin. Sin llamar a rutas de cron.
6. Si algo sale mal: volver `main` al tag `pre-tira-dias-dev-2026-11-19` (`3efc4e9`, el estado actual de main) o, para una sola tanda, a su tag `pre-…`; la forma exacta la detallo solo si me la pides.
