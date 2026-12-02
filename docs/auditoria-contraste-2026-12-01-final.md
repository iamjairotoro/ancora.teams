# Auditoría de contraste — medición final (1-dic-2026)

Mismo medidor (`tests/e2e-menus/contraste-medir.js` + `contraste.js`), mismos escenarios, 390 px, claro y oscuro. Solo teléfono. Estado: `dev` con las tandas 1–6 y el borde de control aplicados.

| | Capturas | Combinaciones bajo el mínimo |
|---|---|---|
| Auditoría inicial (29-nov) | 558 | **349** |
| Misma muestra de 544 capturas, antes | 544 | 349 |
| Corrida completa tras la tanda 5 y el borde (1-dic) | 598 | 218 |
| **Final, tras la tanda 6 y su cierre** (corrida completa; los 59 escenarios afectados re-medidos con el build final) | 598 | **147** |

La corrida completa son 598 capturas (299 escenarios × claro/oscuro): los 279 originales más los escenarios `contraste-*` que se sumaron en las tandas. Las 147 restantes son:

| Clase | Combinaciones |
|---|---|
| Falso positivo del medidor | 0 |
| Decorativo a propósito (excepción aceptada) | 147 |
| Pendiente real | **0** |

## Excepciones aceptadas (147)

| Combinaciones | Qué es | Por qué se acepta |
|---|---|---|
| 84 | Borde de filas de menú, de hoja y de lista (`pantallas_filaHoja`, `persona-celda_fila`, `por-equipo_persona`, `pantalla-admin_fila`, `plantillas_fila`, `pantallas_opcion`, `mas_fila`, `por-equipo_gestionar`, filas peligro) | Decisión: `--anc-rule` queda como filo decorativo y las filas no llevan borde de control. |
| 6 | Borde de las flechas ‹ › del calendario (4) y de la fila «Domingo» de plantilla (2) | La flecha o el texto identifica el control. |
| 4 | Borde de filas inhabilitadas | Control inhabilitado: WCAG lo exime. |
| 13 | Íconos de flechas, steppers y botones de ícono solo inhabilitados en el tope (`schedule-telefono_mover`, `pantallas_stepperBoton`, `editor-cancion-movil_icono` y las flechas de Equipos) | Inhabilitados en el tope de la lista; WCAG los exime. La regla general de apagado los deja fuera a propósito. |
| 5 | Borde de color de equipo en tarjetas (`pantallas_tarjetaEquipo`, `home-admin-movil_tarjeta`) | Identidad del equipo. |
| 2 | Borde naranja de las partes «Coro» (`lectura-partes_circ`) | Color de parte. |
| 33 | Números de los días **pasados** del calendario del admin (11 px, `opacity .55`: 2,9–4,4:1) | Atenuación a propósito de lo que ya pasó. Aceptado explícitamente (1-dic): los días pasados quedan atenuados (`.past{opacity:.55}`). |

## Pendiente real (0)

Ninguno. «Agregar letra», el último, quedó resuelto en el cierre de la tanda 6 (opción C aprobada): en tema claro y solo en ese botón, azul `#4060E8` con texto `#FFFFFF` = 5,18:1 (medido en pantalla en los 9 escenarios que lo muestran; antes `#4C6EF5` con `#FAFAFA` = 4,14:1). `--anc-campo-foco` y el tema oscuro (6,9:1) no cambian.

## Qué cerró la tanda 6 (de 218 a 147)
- Apagado con `opacity` fuera de `.anc-bt`: regla general en `app/ancora-boton.css` (solo ≤768 px) con los colores de `.anc-bt--p:disabled`. Cubre `.btn`, filas de plantillas, de hojas, «Crear», etc. Quedan fuera los botones de ícono solo, los de color de equipo (`data-team`) y el interruptor.
- Opción «apagada» de Asignar (`pantallas_opcionApagada`): `--anc-ink-3` a plena opacidad.
- Campos con borde de control: `lista_entrada`, `pantallas_entrada`, `plantillas_entrada`.
- «Guardar como plantilla» y «Renombrar» (Cronograma, Orden, Checklist): borde propio `#858585` (3,27:1 sobre `#F2F1EE`, 3,18:1 sobre `#383838`); **excepción al token global**, documentada en `tests/portal/contraste-tokens.test.js`.
- × de «Borrar el texto» (claro): disco `#8E8E93` (token nuevo `--anc-borrar-disco`), × blanca a 3,26:1 (oscuro no cambia, 3,6–4,1).
- Texto de error en oscuro: `#FF8A8A` (4,96:1).
- Días de otro mes: `--anc-ink-3` a plena opacidad (calendario del admin y tira de días).
- «Agregar letra» (claro): azul `#4060E8` con texto blanco (5,18:1), solo en ese botón, mediante los tokens `--anc-ficha-letra-bg/fg` (solo ≤768 px).
