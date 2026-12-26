# Middleware: inventario de rutas y plan de pruebas (cambio 3, sin código)

> Solo referencia. El 25-12-2026 se decidió no programar el cambio 3.

## En corto

- **Autorización:** ninguna página ni ruta `/api` depende del middleware. Cada método se comprueba por su cuenta (tabla abajo).
- **Renovación de la sesión:** dos páginas **sí dependen de él**: `/` (`app/page.tsx`) y `/portal` (`app/portal/page.tsx`). Son componentes de servidor y no pueden escribir cookies: si la sesión está vencida, quien guarda la renovada en el teléfono es el middleware. El cambio 3 tiene que seguir renovando ahí.
- **Qué hace hoy:** en todo lo que cubre llama a Supabase Auth (`getUser`), renueva la cookie si hace falta y la pasa a la misma petición. No redirige ni concede nada.
- **Qué cubre:** todo menos `_next/static`, `_next/image`, `favicon.ico`, `manifest.json`, `sw.js`, `pdfjs/` e imágenes.

Cómo lo comprobé: leí las rutas y revisé método por método que llamen a un verificador. No probé cada ruta con peticiones.

## Rutas `/api` y de autenticación

| Cómo se comprueba | Rutas (todos sus métodos) |
|---|---|
| Sesión validada contra Auth (`getUser`) y rol de administrador (`requireOrgAdmin…`, `requireTeamAccess`) | `admin/canciones/acordes`, `admin/chats`, `admin/checklist`, `admin/member-access-link`, `admin/servicios-resumen`, `admin/teams/library-access`, `admin/youtube-oembed`, `delete-service`, `duplicate-service`, `reassignment-notify`, `send-ensayo-invites`, `send-invites`, `service-blocks`, `update-service` |
| `getUser` y rol de líder o administrador (`requireLiderDeLaSesion`, directo o por `entrar`/`entrarLectura`) | `lider/asignar`, `lider/cupos`, `lider/equipo`, `lider/equipo-ajustes`, `lider/estadisticas`, `lider/herramientas`, `lider/horario`, `lider/notas`, `lider/personas`, `lider/personas/buscar`, `lider/posiciones`, `lider/servicio`, `lider/servicios` |
| `getUser` propio | `lider/inicio`, `sesion`, `auth/callback` (además canjea el código de Google) |
| Identidad del portal: `getUser`, o la cookie opaca del enlace de acceso comprobada en la base (`requirePortalIdentity`) | `confirm-rsvp`, `portal/aceptar-aqui`, `portal/avatar`, `portal/bloqueos`, `portal/cambiar-convocatoria`, `portal/chat`, `portal/chat/presencia`, `portal/checklist`, `portal/checklist/marcar`, `portal/favoritos`, `portal/me`, `portal/preferencias`, `portal/push`, `portal/quitar-confirmacion`, `portal/visita` |
| Lo anterior, o token de invitación, o administrador (`requireLibraryAccess`, `requirePortalOrAdmin`) | `all-songs`, `all-services`, `portal/cancion`, `portal/cancion/firmar` |
| El token del enlace es la credencial, sin sesión | `member-portal`, `confirm/[token]`, `portal/acceso/[token]` |
| Secreto interno (lo llama la base) | `chat-notify`, `nomina-notify`, `rsvp-notify`, `setlist-notify` |
| Secreto del cron | `reminder` |
| No pide identidad: solo borra la sesión propia | `portal/salir` |

## Páginas

| Página | Cómo se comprueba |
|---|---|
| `/` | `getUser` en el servidor. **Depende del middleware para guardar la renovación** |
| `/portal` | Identidad del portal en el servidor. **Igual que la anterior** |
| `/portal/servicio/[id]` | Solo redirige a `/portal` |
| `/home`, `/home/servicios`, `/home/personas`, `/home/resumen`, `/admin` | En el navegador (`useAuthGate`): lee la sesión local y pregunta a `/api/sesion`, que la valida. Los datos llegan por rutas que validan o por consultas directas a la base, que valida la firma del token y aplica sus políticas (RLS). El middleware no interviene en ese permiso |
| `/portal/[token]` y subpáginas, `/confirm/[token]` | El token del enlace, comprobado por su ruta |
| `/login` | Pública |

Leer la cookie sin validarla no se usa en ninguna parte para autorizar. En el servidor no hay ningún `getSession()`.

## Propuesta para el cambio 3 (para aprobar)

Llamar a Auth solo cuando el token esté vencido o por vencer. Para decidirlo se lee la fecha de vencimiento de la cookie **sin validarla**, y solo sirve para eso: nunca para autorizar.

**Lo que cambia y conviene que sepas.** Hoy, si cierras la sesión desde otro dispositivo, el middleware lo nota en la siguiente petición y borra las cookies. Con el cambio:

- Las rutas y `/api/sesion` seguirían rechazando al instante, porque validan contra Auth.
- Las consultas directas del navegador a la base podrían seguir funcionando hasta que venza el token (una hora como máximo, según la configuración habitual de Supabase; la de este proyecto no la revisé).

## Plan de pruebas (en el banco, antes y después)

Cada caso se corre en: `/`, `/portal`, `/home`, `/admin`, una ruta de administrador, una de líder y una del portal; y con los roles administrador, líder y músico.

| Caso | Se espera |
|---|---|
| Sin sesión | Ingreso o 401. Ningún dato |
| Cookie alterada (firma mala u otra identidad) con vencimiento futuro | 401 o ingreso en cada ruta, aunque el middleware ya no llame a Auth. **El banco hoy no comprueba firmas: hay que agregarlo** |
| Vencida y renovable | Entra sin pasar por el ingreso; la cookie nueva queda guardada; no se borra lo guardado |
| Vencida y no renovable | Ingreso; se borran las cookies y lo guardado |
| Cerrada en otro dispositivo | Las rutas responden 401; la pantalla termina en el ingreso. Anotar cuánto duran las consultas directas. **Hay que simular la revocación** |
| 10 peticiones a la vez al renovar, con el menú tocado | Todas 200, una sola rotación, sesión viva. Con las reglas normales y sin la excepción del token anterior |
| Auth caído o lento | No se cierra la sesión por un error de red |
| Enlaces de correo y de avisos, invitación pendiente, cuenta que no es del equipo | Igual que hoy |

Además: medir apertura y pestañas antes y después, cinco veces cada caso, y contar las llamadas a Auth por apertura.

## Base ya medida (con el código actual)

Con el token vencido, 10 peticiones a la vez: una rotación y entre 10 y 13 reusos dentro de la ventana de 10 s, sin sesiones perdidas (también sin la excepción del token anterior). Cada petición renueva por su cuenta: es una razón más para el cambio 3. Las reglas de reuso las tomé de la documentación de Supabase; la configuración real del proyecto no la revisé.
