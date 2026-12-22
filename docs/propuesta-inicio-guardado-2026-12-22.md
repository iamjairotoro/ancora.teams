# Propuesta (sin implementar): mostrar el último Inicio guardado al abrir la app

Teléfono (≤ 768 px). Punto 5 de «Movimiento y esperas». Nada de esto está en el código: espera el OK de Claudia.

## Qué cambiaría

Hoy, al abrir la app desde cero, se espera la sesión y la primera respuesta del servidor. Con esto, el último Inicio visto en ese
teléfono aparecería de inmediato, con el punto de «actualizando», y se cambiaría por lo nuevo al llegar.

## Qué se guardaría

| Se guarda | No se guarda |
| --- | --- |
| Próximos servicios: fecha, hora, título, equipo y color | Tokens, correos, teléfonos, fotos |
| Las posiciones de la persona y su estado de respuesta | Nombres de otras personas (tampoco cumpleaños) |
| Las cifras del Inicio del admin o del líder | Quién bloqueó una fecha y sus motivos |
| Fecha de guardado y versión del formato | Canciones, letras, checklist, chats, notas |

Un solo registro por teléfono, en `localStorage`, con tope de 20 KB. La clave lleva el identificador interno de la persona, la
organización y el rol.

## Cuándo se borra

- Al cerrar sesión, al cambiar de cuenta y si el servidor responde 401 o 403.
- A los 3 días, o si cambia la versión del formato.
- Si el guardado es de otra persona, organización o rol: se borra sin mostrarse.

## Cómo se mostraría

1. Solo lectura: ningún botón de lo guardado escribe ni abre nada hasta que el servidor responda.
2. Los días bloqueados no se guardan: la tira diría «revisando», igual que ahora.
3. Sin conexión: queda a la vista con «Última actualización: {fecha}».

## La decisión de fondo

La regla de esta tanda es que **nada se dibuja hasta confirmar sesión y rol**. Mostrar lo guardado al instante la rompe. Hay dos caminos:

- **A. Mostrar antes de confirmar.** Es lo más rápido. Quien abra un teléfono desbloqueado vería por un momento la agenda de la última
  persona, aunque su sesión haya vencido.
- **B. Mostrar al confirmar la sesión en el teléfono, sin esperar los datos.** Respeta la regla; se ahorra solo la espera de los datos.

**Recomiendo B, y empezar por el portal del músico.** Conviene decidirlo después de usar la Tanda 1 en el iPhone: si abrir la app ya se
siente bien, quizá no haga falta guardar nada en el teléfono.

## Límites

- iOS puede borrar lo guardado cuando quiera: es una ayuda, no una garantía.
- Una persona a la que le quitaron el acceso y abre la app sin conexión seguiría viendo su copia hasta 3 días.

## Qué se probaría

Aislamiento por persona, organización y rol; borrado en cada caso de arriba; que no se guarde ningún campo fuera de la lista; que un
registro dañado o viejo no rompa la pantalla.
