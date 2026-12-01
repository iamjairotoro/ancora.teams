# Auditoría de contraste — medición final (1-dic-2026)

Mismo medidor (`tests/e2e-menus/contraste-medir.js` + `contraste.js`), mismos escenarios, 390 px, claro y oscuro, sobre `dev` en `834fb0b` (tandas 1–5 y borde de control aplicados). Solo teléfono.

| | Capturas | Mediciones | Combinaciones bajo el mínimo |
|---|---|---|---|
| Auditoría inicial (29-nov) | 558 | 56 038 | **349** |
| Misma muestra de 544 capturas, antes | 544 | 55 118 | 349 |
| Misma muestra de 544 capturas, ahora | 544 | 54 896 | **218** |
| Corrida completa ahora (incluye los escenarios `contraste-*` nuevos) | 598 | 58 436 | 218 |

(La muestra de 544 son las capturas que existen en las dos corridas; 14 de las 558 originales ya no tienen escenario con ese nombre. Las 54 capturas de más de la corrida completa son los escenarios de verificación de las tandas.)

## Clasificación de las 218 que quedan

| Clase | Combinaciones |
|---|---|
| Falso positivo del medidor | 0 (el medidor ya descarta la pieza hermana del segmentado y lee el trazo real de los íconos; el chevron «Elegir otro mes» era el último) |
| Decorativo a propósito | 175 |
| Pendiente real | 43 |

### Decorativo a propósito (175)
- 86: borde de filas de menú, lista y hoja, y fila de plantilla (decisión: no se tocan; `--anc-rule` queda como filo decorativo).
- 55: días de otro mes atenuados (calendario del admin y tira de días, 2,3–2,6:1). Son botones con aria-label; si se quiere que se lean, pasar a `--anc-ink-3`.
- 12: borde de filas inhabilitadas.
- 11: flechas y steppers inhabilitados en el tope (control inhabilitado, WCAG lo exime).
- 5: borde de color de equipo en tarjetas (identidad).
- 4: borde de las flechas ‹ › del calendario (la flecha identifica el control).
- 2: borde naranja de las partes «Coro» (color de parte).

### Pendiente real (43)
- 24: texto de botones y filas apagados con `opacity` fuera de `.anc-bt` (`plantillas_fila`, `orden-telefono_subHoja/txtHoja`, `lista_crear`, `pantallas_opcionAv`, 2,1–4,4:1).
- 5: ícono de esas mismas filas apagadas.
- 6: campos sin borde de control: `lista_entrada` (Nuevo servicio) y `pantallas_entrada` (horario), 4 combinaciones; campo «Renombrar» de la plantilla del Cronograma, 2.
- 2: token de borde insuficiente sobre fondos heredados (`#F2F1EE` claro y `#383838` oscuro de «Guardar como plantilla»): `--anc-borde-control` da 2,7–2,9:1 ahí.
- 2: × de «Borrar el texto» (blanco sobre disco gris, 2,2–2,5:1).
- 1: texto de error en oscuro (`#F87171` sobre `#493636`, 4,07:1).
- 1: «Agregar letra» (`#FAFAFA` sobre `#4C6EF5`, 4,14:1).
