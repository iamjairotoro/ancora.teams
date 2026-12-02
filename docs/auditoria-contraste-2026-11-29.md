# Auditoría de contraste — teléfono, 390 px, claro y oscuro (29-nov-2026)

**Solo informe. No se cambió ningún token ni ningún estilo.** Espera tu OK.

## Qué se midió y con qué

- 279 escenarios del portal, `/home` y `/admin` en teléfono (390 px), claro y oscuro: **558 capturas, 56 038 mediciones** (texto, placeholders, bordes de botones y campos, trazos de íconos). Escritorio y 360/320 px **no** se recorrieron (solo 320 px en dos pantallas, abajo).
- Colores **calculados por el navegador**; el fondo efectivo se resuelve componiendo los fondos de los ancestros. Umbrales: texto normal ≥ 4,5:1; texto grande (≥ 18 px, o ≥ 14 px en negrita) ≥ 3:1; bordes de controles e íconos de estado ≥ 3:1.
- Herramientas: `tests/e2e-menus/contraste-medir.js` (medición en la página), `contraste.js` (agrega y ordena), `cap.js` con `CONTRASTE=1`. Tabla completa, de peor a mejor, 349 combinaciones: [auditoria-contraste-2026-11-29-tabla.md](auditoria-contraste-2026-11-29-tabla.md).

**Límites (honesto):**
1. El medidor no ve fondos que son un elemento hermano. Pasa en el selector segmentado: la opción elegida va sobre `.pieza` (`--anc-ink`). Primero salió 1,00:1; **es falso positivo**. Calculado a mano: claro #FFFFFF sobre #0A0A0A = 19,8:1; oscuro #2C2C2C sobre #F5F5F5 = 11,9:1. Se omiten esas 232 mediciones y queda dicho en el agregador.
2. «Bordes normales» incluye los filos finos decorativos de tarjetas (`--anc-rule`), que WCAG no exige. Los que sí cuentan son los de **campos y botones**; van separados abajo.
3. Casi todo lo «apagado» está exento de WCAG (controles deshabilitados), pero lo incluyo porque lo pediste.
4. Visto con los ojos: la ficha de persona en oscuro (hallazgo 1), la hoja «Bloquear un rango» a 320 px y el calendario a 320 px. El resto, solo por medición.

## Resumen por tipo

| Tipo / estado | Medidas | No cumplen |
|---|---|---|
| texto / normal | 24 425 | 119 |
| texto / no elegido | 11 303 | 134 |
| texto / insignia (letra sobre color de equipo) | 10 364 | 362 (≈ 3 %) |
| texto / apagado | 122 | 75 |
| texto / elegido, enlace | 1 385 | 0 |
| placeholder | 201 | 50 |
| ícono / normal | 3 293 | 44 |
| ícono / apagado | 146 | 102 |
| borde / campos y botones | ~530 | ~520 (casi todos por `--anc-rule`) |

## Hallazgos, de peor a mejor (agrupados)

| # | Dónde | Colores · razón | Tema | Causa |
|---|---|---|---|---|
| 1 | **Ficha de persona** (nombre, «Contacto», «En la app», «Equipos y posiciones», «Historial», valores, insignia «Alabanza») — pantallas b7-persona-ficha, ad14, w08… | #1A1A1A sobre #2C2C2C · **1,25:1** (insignia 1,63:1) | oscuro | Esos textos heredan `--ancora-txt` (legacy), que solo se aclara con la clase `.dark`; el portal usa `data-theme` y no pone `.dark`. **Visto con los ojos: el texto casi no se lee.** Es un error de componente, no de token. |
| 2 | Botón apagado **«Guardar bloqueo»** (hoja de rango) | #FAFAFA sobre #F5F5F5 · **1,04:1** (oscuro 1,07:1) | ambos | Texto con el color del fondo de página sobre `--anc-sunk`. Visto: la etiqueta desaparece. |
| 3 | Bordes de **campos de texto** y chips no elegidos | #EBEBEB sobre #FFF · **1,19:1**; oscuro #3F3F3F sobre #2C2C2C · **1,33:1** | ambos | `--anc-rule` también se usa como borde de control (50 campos distintos). Mínimo 3:1. |
| 4 | Ícono ✕ de borrar búsqueda; íconos apagados (subir/bajar ítem, Deshacer/Rehacer, stepper, filas de plantillas) | 1,6 – 2,6:1 | ambos | `.anc-bt:disabled{opacity:.55}` y variantes con `opacity` propio bajan el contraste de lo que ya era gris. |
| 5 | Texto secundario legacy: «Guardado», «Todavía no hay administradores», «Cada punto es un equipo…», «Elegir plantilla», flechas ‹ › del calendario | #AAAAAA sobre #FFF · **2,32:1**; oscuro #8B8B8B sobre #2C2C2C · 4,1:1 | ambos | `--ancora-muted` (claro #AAAAAA; oscuro blanco al 45 %). |
| 6 | **Placeholders** («Ej: Viaje familiar…», «Hora», «Buscar por nombre», «correo@gmail.com») | #9CA3AF sobre #FFF · **2,54:1**; sobre #F5F5F5 2,33:1; oscuro 3,83:1 | ambos | Gris fijo de Tailwind (`#9CA3AF`), fuera de los tokens `--anc-*`. |
| 7 | **Letra sobre color de equipo** (P, M, A, L en insignias y tarjetas) | naranja #F0772D: 2,6–2,7:1 · turquesa #16A7A3: 2,7–2,8:1 · rosa #E43F8B: 3,6–3,7:1 · violeta #9667E8: 3,6:1 · azul #4A7CE8: 3,6:1 | ambos | Texto `--anc-on-accent`/`--ink` claro sobre colores medios. Son letras de 11 px: cuentan como texto normal (4,5:1). |
| 8 | Botón **destructivo** en oscuro («Quitar del equipo», «Eliminar», «Vaciar») | #F5F5F5 sobre #F87171 · **2,54:1** | oscuro | Rojo claro con texto claro. |
| 9 | Números **fuera del mes** y días del calendario del equipo | #A0A0A0 sobre #FFF 2,62:1; #969696 2,96:1; #B2B2B2 2,12:1; oscuro 2,7 – 4,0:1 | ambos | Grises fijos (`tira-dias`, `team-blocks-calendar`). |
| 10 | Texto de filas **apagadas** («No hay ninguna plantilla…», «9 ítems · 3 posiciones», «Predeterminada», «Actualizar») | 2,1 – 3,3:1 | ambos | Combinación de gris fijo + opacidad. |
| 11 | Botones primarios apagados en oscuro («Guardar», «Agregar», «Crear») | #868686 sobre #F5F5F5 · 2,8 – 3,3:1 | oscuro | `.anc-bt:disabled{opacity:.55}` sobre botón claro. |
| 12 | Aro dorado/naranja de tarjetas «Producción» y círculos de parte «Coro» | #F0772D / #F59F00 sobre #FAFAFA · 2,0 – 2,7:1 | claro | Borde de 1–2 px con color de equipo. |
| 13 | Letra de «2 personas» (ficha de equipo, oscuro) y mensaje de error en rojo sobre rojo oscuro | 4,01:1 y 4,07:1 | oscuro | Casi pasan: faltan décimas. |

### Hallazgos que pediste incluir

- **`.anc-bt:disabled{opacity:.55}`** (`app/ancora-boton.css`): es la causa de los #4, #10 y #11. Sobre botón claro en oscuro queda en 2,8 – 3,3:1; sobre botón oscuro en claro, similar. En «Bloquear fecha» ya lo anulé localmente (texto `--anc-ink-2` sobre `--anc-sunk`, sin opacidad); la propuesta es hacerlo global.
- **«Bloquear un rango de fechas (ej. vacaciones)»** (`Disponibilidad.tsx:385`): botón `anc-bt anc-bt--s` con un texto de 44 caracteres dentro de `.anc-bt__txt`, que recorta con «…» a 320 px. **No lo medí en pantalla** (en las capturas de 320 px que hice el botón queda tapado por la hoja); está por código y por lo que reportaste. En la hoja de rango a 320 px vi otro problema: el campo «Termina» (fecha) se sale por la derecha de la pantalla.

## Propuesta de ajuste de tokens (NO aplicada)

Valores calculados contra los fondos reales; todos cumplen el mínimo.

| Token / sitio | Hoy | Propuesta | Razón resultante |
|---|---|---|---|
| `--ancora-muted` claro | #AAAAAA | #6B6B6B | 5,3:1 sobre blanco; 4,7:1 sobre #F2F1EE |
| `--ancora-muted` oscuro | blanco 45 % | blanco 60 % (≈ #AAAAAA) | 6,0:1 sobre #2C2C2C |
| Placeholder (`#9CA3AF` fijo) | 2,5:1 | `var(--anc-ink-3)` en ambos temas | claro ≈ 7,8:1; **verificar el valor oscuro** antes |
| Borde de control (nuevo `--anc-borde-control`) | `--anc-rule` 1,19 / 1,33 | claro #8C8C8C; oscuro #787878 | 3,3:1 / 3,2:1. `--anc-rule` queda solo para filos decorativos |
| Texto sobre color de equipo | claro `--anc-on-accent` | `--anc-ink` oscuro (#0A0A0A) sobre naranja, turquesa, rosa, violeta y azul | ≥ 5,3:1 en todos (naranja 7,2; turquesa 6,9; rosa 5,3) |
| Botón destructivo en oscuro | #F5F5F5 sobre #F87171 | texto #0A0A0A sobre #F87171 | ≈ 7,9:1 |
| `.anc-bt:disabled` | `opacity:.55` | sin opacidad: fondo `--anc-sunk`, texto `--anc-ink-2` (como en «Bloquear fecha») | ya medido ≥ 4,5:1 |
| Grises fijos del calendario (`#A0A0A0`, `#969696`, `#B2B2B2`, `#6A6A6A`, `#888`) | 2,1 – 4,0:1 | `var(--anc-ink-3)` | ≥ 7:1 claro |

Dos arreglos **no son de token**: la ficha de persona en oscuro (#1) necesita que esos textos usen `--anc-ink` (o que el portal ponga `.dark`), y el campo «Termina» a 320 px.

## Visto y no cambiado

Todo. Esta entrega solo agrega herramientas de medición y estos informes; no toca la app.

## Cómo se deshace

Es solo documentación y herramientas de prueba: borrar los dos `.md` de `docs/` y las líneas de `contraste*.js` y de `CONTRASTE` en `cap.js`. No hay efecto en la app. (Referencia: la base es el commit `403c515`.)
