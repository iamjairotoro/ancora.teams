# Auditoría de contraste — medición final (1-dic-2026)

Mismo medidor (`tests/e2e-menus/contraste-medir.js` + `contraste.js`), mismos escenarios, 390 px, claro y oscuro. Solo teléfono. Estado: `dev` con las tandas 1–6 y el borde de control aplicados.

| | Capturas | Combinaciones bajo el mínimo |
|---|---|---|
| Auditoría inicial (29-nov) | 558 | **349** |
| Misma muestra de 544 capturas, antes | 544 | 349 |
| Corrida completa tras la tanda 5 y el borde (1-dic) | 598 | 218 |
| **Final, tras la tanda 6** (corrida completa; los 50 escenarios afectados re-medidos con el build final) | 598 | **148** |

La corrida completa son 598 capturas (299 escenarios × claro/oscuro): los 279 originales más los escenarios `contraste-*` que se sumaron en las tandas. Las 148 restantes son:

| Clase | Combinaciones |
|---|---|
| Falso positivo del medidor | 0 |
| Decorativo a propósito (excepción aceptada) | 147 |
| Pendiente real | **1** |

## Excepciones aceptadas (147)

| Combinaciones | Qué es | Por qué se acepta |
|---|---|---|
| 84 | Borde de filas de menú, de hoja y de lista (`pantallas_filaHoja`, `persona-celda_fila`, `por-equipo_persona`, `pantalla-admin_fila`, `plantillas_fila`, `pantallas_opcion`, `mas_fila`, `por-equipo_gestionar`, filas peligro) | Decisión: `--anc-rule` queda como filo decorativo y las filas no llevan borde de control. |
| 6 | Borde de las flechas ‹ › del calendario (4) y de la fila «Domingo» de plantilla (2) | La flecha o el texto identifica el control. |
| 4 | Borde de filas inhabilitadas | Control inhabilitado: WCAG lo exime. |
| 13 | Íconos de flechas, steppers y botones de ícono solo inhabilitados en el tope (`schedule-telefono_mover`, `pantallas_stepperBoton`, `editor-cancion-movil_icono` y las flechas de Equipos) | Inhabilitados en el tope de la lista; WCAG los exime. La regla general de apagado los deja fuera a propósito. |
| 5 | Borde de color de equipo en tarjetas (`pantallas_tarjetaEquipo`, `home-admin-movil_tarjeta`) | Identidad del equipo. |
| 2 | Borde naranja de las partes «Coro» (`lectura-partes_circ`) | Color de parte. |
| 33 | Números de los días **pasados** del calendario del admin (11 px, `opacity .55`: 2,9–4,4:1) | Atenuación a propósito de lo que ya pasó. Si se quiere que se lean, quitar `.past{opacity:.55}` en teléfono. |

## Pendiente real (1)

- «Agregar letra» (`.anc-fichaVacia__letra`, `songs-movil.css`): texto `#FAFAFA` sobre el azul de identidad `#4C6EF5`, 4,14:1. **Espera tu OK**; el azul no se tocó. Opciones medidas:

| Opción | Razón | Qué cambia |
|---|---|---|
| A. Texto `#0A0A0A` | 4,58 | Solo la letra; el azul queda igual. |
| B. Texto `#000000` | 4,86 | Solo la letra; el azul queda igual. |
| C. Azul `#4060E8` con texto blanco | 5,18 | Azul ~1 tono más oscuro, solo en este botón. |
| D. Azul `#3B5BDB` con texto blanco | 5,67 | Azul más oscuro, solo en este botón. |

(Texto blanco `#FFFFFF` sobre el azul actual da 4,32: tampoco llega.) En oscuro este botón da 6,9:1 y no cambia.

## Qué cerró la tanda 6 (de 218 a 148)
- Apagado con `opacity` fuera de `.anc-bt`: regla general en `app/ancora-boton.css` (solo ≤768 px) con los colores de `.anc-bt--p:disabled`. Cubre `.btn`, filas de plantillas, de hojas, «Crear», etc. Quedan fuera los botones de ícono solo, los de color de equipo (`data-team`) y el interruptor.
- Opción «apagada» de Asignar (`pantallas_opcionApagada`): `--anc-ink-3` a plena opacidad.
- Campos con borde de control: `lista_entrada`, `pantallas_entrada`, `plantillas_entrada`.
- «Guardar como plantilla» y «Renombrar» (Cronograma, Orden, Checklist): borde propio `#858585` (3,27:1 sobre `#F2F1EE`, 3,18:1 sobre `#383838`); **excepción al token global**, documentada en `tests/portal/contraste-tokens.test.js`.
- × de «Borrar el texto» (claro): disco `#8E8E93` (token nuevo `--anc-borrar-disco`), × blanca a 3,26:1 (oscuro no cambia, 3,6–4,1).
- Texto de error en oscuro: `#FF8A8A` (4,96:1).
- Días de otro mes: `--anc-ink-3` a plena opacidad (calendario del admin y tira de días).
