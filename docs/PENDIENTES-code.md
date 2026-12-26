# Pendientes para Claude Code — lote acumulado

> Archivo vivo. Se le van sumando puntos y se manda **completo, una sola vez**,
> cuando esté cerrado. Mandarlo de a uno cuesta mucho más en tokens.
>
> Regla general de todos los puntos: el mockup manda. Si algo acá se contradice
> con `docs/mockup-admin-editorial.html`, gana el mockup.

---

## 1 · El ⋯ de las herramientas está fuera del panel

**Síntoma:** en las herramientas del servicio (Cronograma, Notas y las demás), el
menú de tres puntos aparece flotando arriba a la derecha, **por fuera** de la
tarjeta, con un hueco entre ambos.

**Causa:** se está renderizando como hermano del `.anc-panel`, no dentro de él.

**Corrección:** el ⋯ va **dentro** de `.anc-panel__head`, al final de la fila, en
la misma línea del título. Nunca como elemento suelto antes o después del panel.

Estructura correcta:

```tsx
<section className="anc-panel">
  <div className="anc-panel__head">
    <h2>Cronograma</h2>
    <span className="anc-n">3 items</span>
    <span className="anc-spacer" />
    <button className="anc-rowMore" aria-label="Acciones de Cronograma">⋯</button>
  </div>
  …contenido…
</section>
```

Aplica a **todas** las herramientas del servicio, no solo a las dos de la captura.

**Verificación:** ningún `.anc-rowMore` puede ser hermano directo de un
`.anc-panel`. Siempre descendiente de `.anc-panel__head` o de una fila.

---

## 2 · El ⋯ como patrón estándar en toda la app

El menú de tres puntos que ya existe en setlist es el patrón de la app.
Replicarlo en el resto, sin inventar variantes.

**Dónde tiene que existir, a nivel de fila** (aparece en hover, fijo en táctil):

- Canciones → cada fila de la lista
- Equipos → cada integrante de la tabla
- Personas → cada fila
- Servicio → cada slot de la nómina
- Servicio → cada item del orden del servicio *(ya está)*
- Adjuntos → cada archivo
- Chats → cada mensaje

**Dónde a nivel de cabecera** (siempre visible):

- Equipos → cabecera del equipo, junto a Ajustes
- Canciones → cabecera del detalle de canción
- Servicio → barra superior *(ya está)*
- Servicio → cabecera de **cada herramienta** (ver punto 1)

**Qué va adentro,** en este orden:

1. Acciones normales: Duplicar, Mover a…, Descargar, Copiar enlace
2. Separador
3. Destructivas al final: Archivar, Eliminar, Quitar del equipo

**Qué no debe pasar:**

- Ninguna acción destructiva visible en la fila. Ni X rojas, ni tachos, ni
  «Eliminar» como texto suelto.
- No duplicar una acción: si está en el menú, no va también en la fila.
- No inventar acciones que no existan hoy en esa pantalla.

**Implementación:** usar la clase `.anc-rowMore` que ya está en
`ancora-editorial.css`. No crear clases nuevas ni estilos por pantalla: el menú
debe verse idéntico en todas. Comportamiento ya definido ahí — `opacity:0` en
reposo, `1` en hover y en `:focus-visible`, y fijo bajo `@media (hover:none)`.

---

## 3 · Títulos de herramienta en caja mixta

**Síntoma:** las herramientas muestran `CRONOGRAMA` y `NOTAS` en mayúscula con
tracking.

**Corrección:** van como el resto de los títulos de panel — caja mixta, peso 700,
`font-size:.875rem`, la clase `h2` dentro de `.anc-panel__head`. «Cronograma»,
«Notas».

Las mayúsculas quedan **solo** para abreviaturas reales de posición: AG, VX1, MD,
SON. Es una decisión del rediseño, no una preferencia de una pantalla.

---

## 4 · El botón «+» del cronograma

**Síntoma:** es un cuadrado gris relleno al costado del campo de texto.

**Corrección:** usar el sistema de botones. Es una acción secundaria dentro de un
panel, así que va `.anc-btn .anc-btn--quiet`, o `.anc-btn--accent` si se decide
que es la acción primaria de esa herramienta. No un cuadrado con estilo propio.

Además, el campo «Hora» y el de texto deben usar el mismo estilo de input que el
resto de la app, no bordes propios.

---

## 5 · El chart de la canción está mostrando el texto crudo

**Síntoma:** en «All Hail King Jesus» el cuerpo muestra el texto pegado tal cual —
incluye el título, «Escrito por…», «Tono: E | BPM: 74 | Compas: 4/4» y los
encabezados `VERSO 1` como si fueran letra.

**Causa:** `lib/parseChart.ts` no se está usando, o su salida no se está guardando
en `song_sections` / `song_section_variants`. Lo que se guardó fue el bloque de
texto completo.

**Corrección:** pasar el texto por `parseChart()` **antes** de guardar. Los
metadatos que el parser no reconoce como sección (título, autores, la línea de
Tono/BPM) no van al cuerpo: se descartan o se ofrecen para rellenar los campos
del formulario, pero nunca se guardan como letra.

**Verificación:** ninguna canción debería tener una línea de letra que contenga
`BPM` o `Escrito por`.

---

## 6 · Las pastillas de estructura repiten el nombre

**Síntoma:** dicen «Pre-coro PRE CORO», «Coro CORO», «Bridge PUENTE».

**Causa:** se está concatenando el nombre de la sección con su código, y el código
quedó guardado como texto largo en vez de abreviatura.

**Corrección:** la pastilla muestra **solo el código corto**: `V1`, `PC`, `C`,
`P`. El nombre largo va en el encabezado de la sección dentro del chart
(`V1 · Estrofa 1`), no en la pastilla.

Los códigos válidos son los que genera `parseChart.ts`: IN, V1, V2, PC, C, P,
INT, TAG, OUT. Si en la base quedaron guardados como «PRE CORO», hay que
normalizarlos.

**Lo que sí funciona y no hay que tocar:** las pastillas ya navegan al hacer
clic. Eso está correcto.

---

## 7 · Las tarjetas del chart se ven sin cerrar

**Síntoma:** los bloques de sección se ven «no terminados», sin borde inferior ni
canto definido.

**Corrección:** cada sección del chart es un `.anc-panel` completo, con su anillo
de 1px y su filo superior, o no es un panel en absoluto y se separa solo por
espacio. **Lo que no puede quedar es a medio camino** — con fondo pero sin canto.
Mira `docs/ejemplo-nadie-como-el-senor.html`: ahí las secciones no llevan caja,
solo espacio y un encabezado en pastilla.

---

## 8 · No hay cómo editar una canción ya creada

**Síntoma:** una vez creada la canción no hay forma de volver a entrar a editarla,
ni de cambiar la tipografía o el tamaño del chart.

**Corrección:**

- El ⋯ de la cabecera del detalle debe incluir **Editar canción**, que abre el
  mismo flujo de creación con los datos cargados.
- La hoja de **Preferencias** hoy dice «Todavía no hay preferencias configurables
  acá». Tiene que traer lo que está en `docs/mockup-cancion-musico.html`:
  vista (Ambos / Acordes / Letras), tamaño de texto, notación, dos columnas y
  modo escenario.
- Las preferencias son **por persona**, no por canción: se guardan en el perfil y
  aplican a todos los charts.

---

## 9 · Botones que envuelven a dos líneas

**Síntoma:** «+ Posición» y otros botones con icono parten el texto en dos
renglones cuando el contenedor es angosto.

**Corrección:** todo `.anc-btn` lleva `white-space:nowrap` — ya está en el CSS, así
que si envuelve es porque se creó un botón con estilos propios. Usar las clases
del sistema. Y el `+` va como icono dentro del botón, no como elemento aparte.

---

## 10 · Quitar la pestaña «Posiciones» del equipo

En Equipos › [equipo] la pestaña **Posiciones** muestra «Próximamente». Ya no
corresponde: las posiciones se administran desde el riel de la pestaña
Integrantes.

**Corrección:** eliminar la pestaña. Quedan **Integrantes** y **Ajustes**.

---

## 11 · Paleta nueva para toda la app

**Archivo:** `app/ancora-tokens-v4.css`

Off white · Ivory · Nude · Obsidian, más los tres estados de confirmación en
color. Reemplaza los tokens de `ancora-editorial.css` **sin tocarlo**: es una
capa de sobreescritura que se importa justo después.

```tsx
import './globals.css';              // Tailwind / Bootstrap
import './ancora-editorial.css';
import './ancora-tokens-v4.css';     // ← acá
import './songs.css';
import './person-drawer.css';
import './home.css';
```

Cambios de fondo respecto a lo instalado:

- **Se va el degradado de fondo y el vidrio.** El fondo es un color plano
  (Ivory) y los paneles son superficie sólida casi blanca. Ya no hay
  `backdrop-filter` en `.anc-panel` — el archivo lo anula. Eso además mejora el
  rendimiento en móvil, que era el punto más caro del diseño anterior.
- **Lo que separa las tarjetas es la sombra**, no el contraste de superficies:
  entre el fondo y la tarjeta hay unos siete puntos. Si alguna vez hubiera que
  bajar las sombras, la salida es devolverle calidez al fondo, no subirlas más.
- **El blanco de las tarjetas no es `#FFFFFF`.** Un blanco puro junto a un fondo
  cálido se percibe azulado. No «corregirlo».
- **El texto sobre Obsidian es marfil, no blanco.** El blanco sobre negro produce
  halación.
- El modo oscuro viene incluido y también cambia de paleta.

**Los tres estados de confirmación son la única excepción al monocromo.** Y la
forma se conserva siempre además del color: círculo relleno con check = confirmó,
contorno = pendiente, tachado = no puede. **No quitar la forma porque ya hay
color** — cerca del 8% de los hombres no distingue rojo de verde.

---

## 12 · Pantalla Home (nueva)

**Archivos:** `components/home/Home.tsx` + `app/home.css`
**Referencia visual:** `docs/mockup-home.html`

Es la nueva pantalla de inicio para líderes y admins. Seis bloques:

1. **Próximo servicio** — tarjeta oscura con convocados / confirmados / sin
   cubrir, y acción para recordar a los pendientes.
2. **Calendario del mes** — punto en los días con servicio o ensayo.
3. **Necesita atención** — lista de cosas que hacer, ordenadas por urgencia, cada
   una con su acción. Es el corazón del Home, no un resumen decorativo.
4. **Próximos servicios** — los dos siguientes.
5. **Cumpleaños** — quien cumple hoy en bloque oscuro con botón de saludar; el
   resto del mes como lista. **Si no hay nadie hoy, el bloque oscuro no se
   renderiza.**
6. **Nómina por equipo** en pestañas — muestra quién viene al próximo servicio,
   no la lista de integrantes del equipo.
7. **Dos gráficos** — ver abajo.

### Los gráficos, y el límite

- **«Respuesta por equipo»** mide al equipo, no a las personas: cuánta gente
  contesta la convocatoria. Un equipo con 40% de «no respondió» tiene un problema
  de comunicación.
- **«Cómo se reparte la carga»** muestra cuántas veces sirvió cada persona en tres
  meses, ordenado de más a menos. **El dato valioso está abajo:** quién no ha
  servido nunca, quién está quedando fuera de la rotación.

**NUNCA agregar un porcentaje de cumplimiento ni un puntaje de confiabilidad
individual.** «Claudia, 8 veces» es un hecho de distribución. «Claudia cumple el
72%» sería una evaluación de desempeño sobre una persona voluntaria, y ahí la app
cambia de naturaleza. No agregarlo aunque sea trivial de calcular.

### Conexión con lo que ya existe

Cada nombre de persona del Home abre el `PersonDrawer` vía
`usePersonDrawer().open(id)`. Aplica a los cumpleaños y a la lista de carga.

---

# ══ LOTE 2 ══ (puntos 13 a 19)

## 13 · Dos destructivas sueltas que quedaron del lote anterior

`TeamPanel.tsx:399` («🗑️ Eliminar» visible en la barra del perfil) y
`ServicePanel.tsx:78` (🗑 rojo visible). Ambas violan la regla del punto 2:
las acciones destructivas van en el menú `⋯`, nunca visibles en la fila.

Además, los emoji de tacho se reemplazan por iconos de `lucide-react`.

---

## 14 · Roles de organización

Hoy solo existe `team_members.is_leader`, que es liderazgo **de un equipo**.
Falta la capa de organización.

```sql
create table organization_members (
  organization_id uuid references organizations(id) on delete cascade,
  person_id       uuid references <TABLA_DE_PERSONAS>(id) on delete cascade,
  role            text not null check (role in ('owner','admin','member')),
  primary key (organization_id, person_id)
);
```

**Matriz de permisos:**

| | Owner | Admin | Líder de equipo | Integrante |
|---|---|---|---|---|
| Nombrar admins, borrar la organización | ✓ | | | |
| Crear y editar servicios (fecha, setlist, estructura) | ✓ | ✓ | | |
| Administrar cualquier equipo | ✓ | ✓ | | |
| Administrar **su** equipo (agregar, quitar, posiciones) | ✓ | ✓ | ✓ | |
| Asignar personas a los slots de **su** equipo en un servicio | ✓ | ✓ | ✓ | |
| Ver y confirmar | ✓ | ✓ | ✓ | ✓ |

**La distinción clave:** el líder de Alabanza llena su nómina, pero no cambia
la fecha, ni el setlist, ni la estructura, ni toca a Producción.

`/home` hoy está restringido a admins. Con esto pasa a ser accesible también
para líderes, mostrándoles solo lo de su equipo.

---

## 15 · Home v2 — layout y calendario útil

**Referencia visual:** `docs/mockup-home-v2.html`

- **Se van los huecos.** La segunda fila pasa de dos columnas desparejas a tres
  iguales: Necesita atención · Próximos servicios · Cumpleaños.
- **El calendario se achica casi a la mitad**: celdas menores, sin leyenda al
  pie, encabezados de día a 8px.
- **El hero gana un cuarto número: canciones.** Un servicio con 0 items es un
  problema tan grande como uno sin gente.
- **El calendario pasa a ser interactivo.** Al tocar un día se abre un panel
  debajo con el servicio de esa fecha (con acceso directo) y quién bloqueó ese
  día.

**La regla del panel de bloqueos:** se separa en dos grupos. Las personas **del
equipo de quien mira**, con nombre y posición. El resto, **solo como conteo**
(«2 personas de Producción y 1 de Logística»).

Un líder de Alabanza necesita saber que Cristopher no está el 6; no necesita el
detalle de quién falta en Logística. Sin esa separación el calendario se
convierte en un registro de ausencias de gente que no administra.

Dos marcas distintas por día: **punto abajo** = hay servicio o ensayo,
**cuadrito arriba a la derecha** = alguien bloqueó esa fecha. Pueden coincidir.

---

## 16 · Tipos de servicio · se elimina «Ensayo» del menú

**Referencia visual:** `docs/mockup-home-v2.html` (modal al final)

«Ensayo» sale del menú superior. Todo vive en **Servicios**. Al crear uno, lo
primero que se elige es el tipo: **Servicio**, **Ensayo** u **Otro**.

**La decisión de modelo:** un ensayo **no es independiente, pertenece a un
servicio**. Hereda sus canciones y su nómina, así no hay que convocar dos veces
a la misma gente ni mantener dos setlists en paralelo.

```sql
alter table services add column kind text not null default 'service'
  check (kind in ('service','rehearsal','other'));
alter table services add column parent_service_id uuid references services(id);
-- parent_service_id solo tiene sentido cuando kind = 'rehearsal'
```

Al elegir «Ensayo» en el formulario aparece un campo para indicar de qué
servicio depende. «Otro» no hereda nada y no exige setlist.

Migrar los ensayos existentes a `kind='rehearsal'` enlazándolos al servicio más
cercano, o dejándolos sin padre si no se puede determinar.

---

## 17 · El selector de Lead solo muestra a quien está en ese servicio

En el orden del servicio, el desplegable de **Lead** hoy lista a todas las
personas. Debe listar **solo a quienes están asignados a ese servicio en una
posición de voz**.

Si las voces del domingo son Juan, Pedro y María, esas son las tres opciones.
No todo el repertorio de cantantes de la organización.

Fuente: las asignaciones de ese servicio filtradas por las posiciones de la
sección Voces del equipo correspondiente.

---

## 18 · Resumen del servicio: lista, no selectores

**Referencia:** la pestaña «Resumen» de un servicio.

Hoy muestra selectores desplegables por posición, iguales a los de la pestaña
de edición. **El Resumen es para consultar, no para editar.**

Debe mostrar **una tarjeta por equipo** con la lista final de quienes
confirmaron — sin desplegables, sin posibilidad de mover gente. El formato de
«Equipo del domingo» que ya está abajo, pero separado por equipo.

Las vacantes y los pendientes se muestran como texto, no como control editable.
Para modificar, se va a la pestaña del equipo.

---

## 19 · Espaciado de la columna Tono en el orden del servicio

**Referencia:** captura del orden del servicio. La columna Tono queda pegada al
chevron y sin aire respecto a Links y Lead. Revisar los anchos de
`.anc-col--key` y sus vecinas contra `docs/mockup-admin-editorial.html`.

---

# ══ LOTE 3 · Ajustes estéticos ══ (puntos 22 a 24)

**Referencia visual de los tres:** `docs/mockup-servicio-ajustes.html`

## 22 · «Nuevo servicio» en una sola línea

Al crear un servicio, el selector de tipo (Servicio / Ensayo / Otro) muestra una
descripción bajo cada opción y eso lo hace muy alto.

- Las descripciones pasan a `title` (tooltip). No se muestran en la tarjeta.
- Selector segmentado (`.anc-seg`), no tarjetas.
- Campos de 30px de alto, con la etiqueta chica arriba (8px).
- Todo en una fila: Tipo · [Depende de] · Fecha · Hora inicio · Hora fin · Crear · ✕.
- «Depende de» aparece en esa misma fila solo cuando el tipo es Ensayo, y baja a
  una segunda línea únicamente si no cabe.

## 23 · «+ Posición» descuadrado

En Equipos › Integrantes, el botón del riel de posiciones muestra el «+» arriba
a la izquierda y la palabra centrada abajo.

**Ojo: es el botón del riel, NO `.anc-btn`.** El punto 9 arregló «Agregar a
equipo» y este quedó sin tocar. Buscá el que está al pie de la lista de
posiciones.

Corrección: `display:inline-flex; align-items:center; gap:6px; white-space:nowrap`,
con el ícono de ancho fijo (13px) dentro del mismo botón.

## 24 · Posiciones del servicio agrupadas, estilo Planning Center

Hoy una posición con varios cupos se repite: «VX1, VX1, VX1». Debe verse como un
grupo.

- **Un grupo por posición.** Cabecera con el NOMBRE COMPLETO («Voces»), no el
  código («VX1»). Banda hundida de 34px, con `n/total` al lado.
- Debajo, una fila por persona asignada: avatar + nombre + punto de estado.
- Las vacantes son **UNA sola fila** con un número («2 sin asignar»), no una fila
  por cupo. Al hacer clic abre el selector de persona.
- **Stepper − N +** a la derecha de la cabecera. Invisible en reposo, aparece al
  pasar el mouse (o `:focus-within`). Debe **reservar su ancho siempre**, para
  que nada salte al hacer hover. En `@media (hover:none)` queda visible.
- El **−** se deshabilita cuando `slots <= max(1, personas asignadas)`. No se
  pueden quitar cupos que ya tienen a alguien: primero se libera a la persona.
- La vacante usa un chip NEUTRO de borde punteado. **No el rojo:** el rojo ya
  significa «declinó», y una vacante no es un rechazo.

Dato: `service_position_slots.slots_needed` ya es la fuente. Probablemente el
cambio sea solo de presentación (agrupar por posición), no de esquema. Confirmalo
antes de crear una migración.

---

# ══ LOTE 4 · Plantillas ══ (punto 25)

**Referencia visual:** `docs/mockup-plantillas.html`
**Va en su propia sesión, DESPUÉS de los puntos 22 a 24.** Toca esquema.

## 25 · Plantillas por herramienta

Se pueden guardar la estructura de una herramienta como plantilla y aplicarla en
otro servicio. Herramientas cubiertas: **Cronograma, Checklist y Orden del
servicio** (sin canciones).

### Reglas de diseño, todas decididas

1. **Una plantilla guarda ESTRUCTURA, nunca personas.** No es «Duplicar»: eso
   copia el domingo entero con banda y setlist. Son cosas separadas.
2. **Las horas del Cronograma se guardan RELATIVAS al inicio** (`offset_min`:
   -60, 0, +75), no como hora fija. Al aplicar, se calculan con la hora de inicio
   de ese servicio. Así una plantilla sirve para un domingo a las 10:00 y otro a
   las 11:00. En el Checklist, al aplicar, todo entra sin marcar.
3. **Se aplica como COPIA, no como vínculo vivo.** Editar la plantilla no cambia
   los servicios ya creados. Guardá en el servicio de qué plantilla vino
   (`applied_template_id`, nullable) solo para mostrar el rótulo y habilitar
   «Actualizar».
4. **Orden del servicio:** se conservan los bloques fijos (Bienvenida, Ofrenda,
   Palabra, Cierre) y en el lugar de las canciones queda un marcador «Bloque de
   canciones». Las canciones NO se guardan en la plantilla.
5. **Predeterminada por tipo de servicio.** Cada herramienta puede tener una
   plantilla predeterminada por `kind` (`service` / `rehearsal` / `other`). Al
   crear un servicio de ese tipo, la herramienta nace ya armada. Una sola
   predeterminada por (herramienta, tipo): un índice único parcial lo garantiza.
6. **Permisos:** solo owner y admin crean, editan y eliminan plantillas. Los
   líderes de equipo no (no tocan la estructura del servicio).

### Menú `⋯` de cada herramienta (dentro de su cabecera)

- **Aplicar plantilla…** → selector. Si la herramienta tiene contenido, pregunta
  *Reemplazar* o *Agregar al final*. Si está vacía, aplica directo sin preguntar.
- **Guardar como plantilla**
- **Actualizar «{nombre}»** → lleva los cambios del servicio a la plantilla.
  Deshabilitado (con el motivo a la vista) si no hay una aplicada.
- Separador, y al final la destructiva: **Vaciar**.

En el selector, cada plantilla tiene su propio `⋯` con: renombrar, cambiar la
predeterminada, eliminar.

### Antes de tocar nada

**No conozco cómo están guardadas hoy las herramientas.** Mapealo primero: qué
tabla o columna guarda el Cronograma, el Checklist y el Orden. El modelo de abajo
es una propuesta, ajustalo a lo que exista:

```sql
create table if not exists tool_templates (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  tool            text not null check (tool in ('schedule','checklist','order')),
  name            text not null,
  content         jsonb not null,   -- items con offset_min, texto, orden
  default_for_kind text check (default_for_kind in ('service','rehearsal','other')),
  created_by      uuid,
  created_at      timestamptz default now()
);
create unique index if not exists tool_templates_default_uq
  on tool_templates (organization_id, tool, default_for_kind)
  where default_for_kind is not null;
```

RLS con `is_org_admin`. Migración idempotente (la 023 falló por no serlo).

**Dame el plan en 10 líneas antes de implementar.** Y el selector de tipo del
punto 22 es donde se dispara la aplicación de predeterminadas: coordinalo con eso.

---

# ══ LOTE 5 · Personas, Admins y alta de personas ══ (puntos 26 a 28)

**Referencia visual:** `docs/mockup-agregar-persona.html`

## 26 · «Admins» pasa de ítem del menú a pestaña de Personas

**Síntoma:** el ítem «Admins» aparece en unas pantallas y en otras no (en Home
no sale; en el resto sí). Cada pantalla arma su propio menú.

**Corrección:**
- El menú termina en **Chat · Personas**. «Admins» deja de ser un ítem, en TODAS
  las pantallas, y se saca de `ADMIN_MENU_ITEMS`. No muevas la línea vertical ni
  reordenes ningún otro ítem.
- Personas pasa a tener **tres pestañas: Personas · Equipos · Admins**. Mismo
  patrón de pestañas, y el título y el botón primario siguen a la pestaña.
- **La pestaña Admins la ve SOLO el owner**, con la misma condición que usa hoy
  el ítem. Para un admin que no es owner la pestaña NO EXISTE: no se muestra
  deshabilitada, no se renderiza. No amplíes ni recortes quién puede nombrar
  administradores: solo cambia de lugar.
- Compatibilidad: `?tab=admins` abre Personas con la pestaña Admins. Si quien
  llega no es owner, cae en la pestaña Personas, en silencio.
- No cambies el contenido de `AdminsPanel`. Si ya tiene su propia acción de
  alta, exponela con una prop opcional (`onRequestNew`), igual que en los otros
  paneles. Si no la tiene, la pestaña no lleva botón primario.

## 27 · Dos botones «Agregar persona» en la pestaña Personas

Hay uno en el encabezado de la página (junto al título) y otro en el cuerpo de
la pestaña. **Eliminá el del cuerpo y dejá solo el del encabezado.**

El del encabezado dispara la misma acción que ya disparaba el del cuerpo (la
prop `onRequestNew` de `TeamPanel`). Después de este punto esa acción abre el
pop-up del punto 28.

## 28 · «Agregar persona» como pop-up minimalista

Hoy es un formulario grande y tosco en el centro de la pantalla. Pasa a ser un
pop-up centrado.

- **400px de ancho, campos de 32px de alto**, título de 15px, un solo botón
  primario. En <620px se convierte en una hoja que sube desde abajo.
- **Este diseño es un modelo visual. Los CAMPOS son los que tiene hoy el
  formulario: no agregues ni quites ninguno, y no cambies validaciones ni la
  lógica de guardado.** Solo se mueven de lugar.
- Visibles siempre: nombre, apellido, correo, teléfono. El resto de los campos
  del formulario actual va bajo **«Más datos»**, que se despliega animando
  `grid-template-rows` de 0fr a 1fr (no `max-height` a ojo).
- **«Agregar otra al guardar»**: interruptor en el pie. Encendido, al guardar se
  vacía el formulario, el cursor vuelve al primer campo y aparece un aviso breve
  («Se agregó Ana Pérez»). Apagado, el pop-up se cierra al guardar.
- **Errores en el campo**, nunca en `alert()`: borde y texto en `--anc-no`,
  `aria-invalid`, mensaje bajo el campo. Casos: falta el nombre, falta el
  correo, correo con formato inválido, y correo que ya existe en la
  organización («Ya existe una persona con ese correo»).
- Enter envía. Escape cierra. Tocar el fondo cierra SOLO si el formulario está
  vacío: un clic de más no puede borrar lo que la persona ya escribió.
- Foco inicial en el primer campo. Al cerrar, el foco vuelve al botón que lo
  abrió. Respetar `prefers-reduced-motion`.
- Mismos tokens `--anc-*` y mismas sombras que el resto. Nada de colores sueltos.

Alcance: SOLO «Agregar persona». «Agregar equipo» y el resto de Equipos quedan
como están.

## 29 · Botón primario del encabezado de Personas: versión compacta

**Referencia visual:** `docs/variantes-boton-agregar.html`, opción **A**.

El botón «Agregar persona» del encabezado es muy grande. Pasa a la versión
compacta, que es la misma en las tres pestañas (Personas, Equipos, Admins).

- **28px de alto** (hoy 32), `padding: 0 11px 0 9px`, `gap: 6px`, fuente
  `.71875rem`, radio `--anc-r`, fondo `--anc-accent`, texto `--anc-on-accent`.
- **Ícono «+» de 12px dentro del botón**, y la etiqueta CORTA que sigue a la
  pestaña: «Persona» / «Equipo» / «Admin». El `aria-label` conserva la frase
  completa («Agregar persona», «Agregar equipo», «Agregar admin»).
- **Siempre `display:inline-flex; align-items:center; justify-content:center;
  white-space:nowrap`.** Esa es la causa del «+ Posición» descuadrado: que el
  ícono y la palabra no compartan línea.
- **Hover:** un punto más claro, derivado de `--anc-accent` con `color-mix`.
  Sin hex suelto. `:active` con `scale(.97)`. `:focus-visible` con contorno de
  2px. Transiciones de 140ms y respeto a `prefers-reduced-motion`.
- **Área de toque:** bajo `@media (pointer:coarse)` el botón conserva su aspecto
  de 28px pero su zona clicable se amplía a unos 40px con un pseudo-elemento
  `::before { inset: -6px }`.
- Implementalo como **modificador del sistema de botones** (`.anc-btn--sm`), no
  como una clase suelta de esa pantalla.

Alcance: SOLO este botón. NO toques el «Guardar» del pop-up del punto 28 (queda
en 32px, acompañando a sus campos), ni «+ Posición», ni «+ Añadir» de las
herramientas. Si la pestaña Admins no tiene acción de alta (punto 26), no lleva
botón.

---

# ══ LOTE 6 · Disponibilidad y conflictos entre equipos ══ (puntos 30 a 33)

**Referencia visual:** `docs/mockup-disponibilidad-equipos.html`

## Lo que dejó el mapeo (léelo antes de tocar nada de este lote)

- `invitations` es **una fila por (servicio, persona)**, con `unique(service_id,
  member_id)`. NO tiene equipo ni posición. Una persona en dos equipos del mismo
  servicio tiene UNA sola invitación y la acepta o rechaza entera.
- Por eso «aceptar en un equipo y quedar declinada en los otros» (sección 3 del
  mockup) **no se puede representar hoy**. El mockup es el DESTINO de la fase 2,
  no algo construible sobre el esquema actual.
- El equipo de una persona en un servicio se deduce por NOMBRE de posición
  (`banda_assignments.posicion` contra `team_positions.name`). Es frágil.
- `date_blocks` solo la escribe el portal (vía `/api/date-blocks`). Desde el lado
  admin no hay ninguna escritura, y la tabla no está en ninguna migración.
- Las políticas RLS de `invitations` y otras son `for all using (true)`.

## FASE 2 · se diseña junto con el portal del músico (lado del usuario)

**30 · Bloqueos por equipo** y **31 · Una confirmación por persona y horario**
quedan DIFERIDOS. Sin portal rediseñado no hay quien los escriba, y construir
las migraciones antes sería armar columnas que nadie usa. Las reglas decididas
se conservan para ese diseño:

- Bloqueo con `team_id` opcional; NULL = todos los equipos (es lo que significan
  hoy las filas existentes, no hay backfill). Cada líder ve a la persona como
  no disponible solo si el bloqueo aplica a SU equipo, y nunca puede deducir en
  qué otros equipos bloqueó.
- Convocatoria por equipo (`invitations` con `team_id`). Al aceptar en uno, las
  demás pendientes que se solapen en horario pasan a `declinado` con
  `declined_reason='conflict'` y `superseded_by`. Es reversible, aplica en la
  base (con bloqueo contra carreras), se ve «Aceptó en {equipo}» y NO cuenta como
  «No pudo» en ningún historial ni conteo.
- Antes de implementarlo: filtrar `trg_notify_rsvp_change` para que no avise
  «no podrá asistir» por una declinación por conflicto.
- Pendiente de decisión: interruptor por equipo «se puede combinar con otros
  equipos» (por ejemplo Montaje).

## 32 · AHORA · Aviso al asignar, sin cambios de esquema

Es la versión de este lote que sí se puede hacer hoy con los datos que existen.

- En el selector para asignar a una posición, cada persona muestra:
  **Disponible**, **Bloqueó este día** (usando `date_blocks.blocked_date`, NO
  `service_id`) o **Ya asignado en {equipo}** (a partir de `banda_assignments`
  del mismo servicio, cuando el equipo es distinto al de quien asigna).
- Se avisa, NO se impide: el líder decide. Disponibles primero.
- Se nombra el equipo de la asignación (es información que la organización ya
  ve en el servicio). Nunca se muestran bloqueos de otros equipos.
- **Corregí de paso** el marcado de «bloqueados» del selector de servicio de
  `app/admin/page.tsx` (~línea 292): hoy usa `date_blocks.service_id` y no ve los
  bloqueos creados antes que el servicio ni con dos servicios el mismo día.
- ANTES de implementar: consulta de solo lectura que busque nombres de posición
  repetidos entre equipos distintos. Si los hay, el aviso «Ya asignado en
  {equipo}» es ambiguo para esos nombres: decime cómo lo resolvés.

## REGLA · Varias posiciones dentro de un MISMO equipo (vale para el 32 y la fase 2)

Una persona puede ser convocada a más de una posición del mismo equipo en un
servicio (voz y guitarra acústica; guitarrista y MD). NUNCA es un conflicto.

- **32:** el aviso «Ya asignado en {equipo}» aparece solo si el equipo es
  DISTINTO. Dentro del mismo equipo, una etiqueta neutra «Ya tiene {posición}»,
  sin color de alerta.
- No se puede asignar a la misma persona dos veces a la MISMA posición (dos cupos
  de «Voces»): excluirla del selector de esa posición.
- **Conteos:** «convocados», «confirmados» y «servicios este año» cuentan
  PERSONAS y SERVICIOS distintos, no asignaciones. Una persona con dos posiciones
  en un servicio cuenta 1. «Sin cubrir» sigue contando cupos. Revisar el hero del
  Home, «Cómo se reparte la carga», PersonDrawer y StatsPanel.
- **Historial** (PersonDrawer): una fila por servicio y equipo, con las
  posiciones juntas («Voz 1 · Guitarra acústica»), no una fila por posición.
- Una invitación por persona y servicio cubre todas sus posiciones del equipo:
  es lo que ya hace el modelo. En la fase 2 la confirmación de un equipo cubre
  TODAS sus posiciones en ese equipo. Pendiente de decisión: si se puede aceptar
  solo una de las dos.
- Leer `trg_flag_reassignment_if_changed` e informar qué ocurre al agregar una
  segunda posición a alguien que ya confirmó. No cambiarlo sin consultar.

## 33 · AUDITORÍA DE SEGURIDAD · solo lectura, no cambiar nada

Las políticas `for all using (true)` dejan que cualquiera con la llave pública
(que viaja en el navegador) lea y escriba esas tablas.

Informá, sin modificar nada:
1. Qué tablas tienen políticas abiertas a anon y qué cmd permiten.
2. Qué datos sensibles exponen: correos, teléfonos, fechas de nacimiento y, sobre
   todo, **si los tokens del portal viven en esas tablas** (invitations,
   members). Si se pueden leer, alguien podría abrir el portal de otra persona.
3. Qué rutas y componentes escriben con la anon key.
4. Un plan para cerrarlo SIN romper el portal (por ejemplo, que las rutas de
   servidor usen la llave de servicio y la anon quede de solo lo necesario).

---

# ══ LOTE 7 · Seguridad y datos heredados ══ (puntos 34 a 36)

## 34 · FASE DE SEGURIDAD · bloquea la migración del equipo real

**Hallazgos de la auditoría** (confirmados con conteos usando la anon key, sin
escribir nada):
- `invitations`: los tokens del portal de cada persona son LEGIBLES con la llave
  pública (42 tokens, 40 ya enviados). Con un token se abre el portal de esa
  persona y se responde su convocatoria.
- `members`: correos, teléfonos, fechas de nacimiento y direcciones legibles y
  escribibles. `members.id` es además la credencial de `/portal/member_<id>`, y
  `/api/portal-by-member` no pide autenticación.
- `messages` (incluidos los directos), `date_blocks` (con el motivo escrito por
  la persona), `availability` y `push_subscriptions`: legibles y escribibles.
- Posible toma de control de un admin (NO probada): `is_org_admin` resuelve el
  rol por `members.email` y `members` es escribible por anon.
- No existe llave de servicio en el repo: todas las rutas `/api` usan la anon.

**COMPUERTA:** ningún dato real del equipo ni invitaciones reales a personas
desde la plataforma nueva hasta completar la fase S3.

- **S0 · ahora, migración 027, pequeña:** trigger que impide cambiar
  `members.email` salvo a un admin con sesión (o con la llave de servicio).
  Cierra el vector de toma de control. Idempotente y reversible (`drop trigger`).
  ANTES: confirmar que el perfil del portal no edita el correo.
- **S1:** `SUPABASE_SERVICE_ROLE_KEY` solo en el servidor (jamás `NEXT_PUBLIC`) y
  un cliente de servidor.
- **S2:** el lado del usuario y el portal rediseñado se construyen sobre rutas
  `/api` que validan el token en el servidor. Sin escrituras directas con anon.
  Chat por polling en vez de realtime anónimo. Credencial nueva para el músico
  (token secreto), no `members.id`. **Es el mismo trabajo que el rediseño del
  lado del usuario: NO parchear el portal viejo.**
- **S3:** cerrar políticas UNA tabla por vez, con prueba del portal. Orden:
  `invitations` (sin SELECT para anon), `members`, `messages` y `chat_presence`,
  `date_blocks` y `availability`, `push_subscriptions`; borrar `admin_emails`
  (legado); el resto con el patrón `is_org_admin` / `is_any_team_leader` de la 023.
  Storage: portadas sin subida anónima. Al final, rotar los tokens y reemitir
  los enlaces.

## 35 · Posiciones con códigos viejos

**DECIDIDO (Claudia, octubre 2026): NO hay migración de mapeo.** TODOS los datos de la base son de
ejemplo; las personas reales se cargarán desde cero después del punto 50. Los códigos viejos
(`VX1`, `AG1`, `SONIDO1`… y las variantes `bass` / `Bass` / `BASS`) se eliminan con la limpieza de los
datos de prueba. No se escribe nada para ellos.

- Hecho en el 52 (migración `037a`): `banda_assignments.team_position_id` (la posición por id), así
  que renombrar o repetir el nombre de una posición ya no rompe nada. Las filas heredadas quedan con
  `team_position_id` NULL (solo se rellenan las que coinciden EXACTAMENTE con el nombre de UNA posición
  vigente) y se ignoran como «sin equipo» hasta la limpieza.
- Se retiran MÁS ADELANTE, no ahora: las listas fijas de `lib/equipos.ts` (`POSICIONES_*`,
  `LABEL_TECNICA`) y `components/ServicePanel.tsx` (código muerto: nadie lo importa). En la limpieza
  final también: `banda_assignments.posicion` y `invitations.confirmed_posiciones` (texto, sin uso).

## 36 · Bandera de reconfirmación

Agregar una segunda posición, aunque sea del MISMO equipo, a alguien que ya
confirmó pone `needs_reassignment_confirm = true` («Tu rol cambió — aún no
confirmas»). Hipótesis a verificar en un servicio de prueba: si la persona vuelve
a confirmar en el portal sin que el admin reenvíe, la bandera queda puesta para
siempre. Si se confirma, corregirlo en `/api/confirm-rsvp` (no en `app/portal`):
al confirmar, bajar la bandera y refrescar `confirmed_posiciones`.

**VERIFICADO (octubre 2026, con los SQL reales v20 y v22):** la hipótesis es cierta. El trigger
`trg_snapshot_confirmed_posiciones` solo actuaba si `status` CAMBIABA, y `applyRsvp` escribe
`confirmado` sobre `confirmado`. Caminos reales: «Cambiar respuesta» en `/confirm/<token>` (el
portal no ofrece botón con la bandera puesta) y la llamada directa a `/api/confirm-rsvp`.
**CORREGIDO en la migración `037a`** (en el trigger, no en la ruta: cubre todos los caminos): la foto
de las posiciones se toma y la bandera baja también cuando cambia `responded_at`. Matiz asumido: quien
reconfirma con el enlace VIEJO del correo acepta lo nuevo sin haberlo visto; es lo que se decidió.

---

# ══ LOTE 8 · Alta de personas dirigida a equipos ══ (puntos 37 a 39)

## 37 · El pop-up «Agregar persona» ofrece EQUIPOS, no instrumentos

Hoy el pop-up muestra los 10 instrumentos fijos (AG, EG, Piano…): son las
«posiciones antiguas». La idea es que la persona nazca dirigida a sus equipos y
que las posiciones se asignen después, dentro de cada equipo, en la pestaña
Equipos.

- Campo **«Equipos»**: chips multi-selección con los equipos reales de la
  organización, leídos de la base (nunca una lista fija en el código). Excluir los
  archivados si existe esa marca. Texto de ayuda: «Después le asignas posiciones
  desde Equipos».
- Al guardar: `insert` en `members` y luego una fila en `team_members` por cada
  equipo elegido. Sin posiciones: las posiciones se asignan en Equipos.
- **Fallo parcial:** si la persona se crea pero falla agregarla a un equipo, NO
  cierres en silencio ni digas «Se agregó». Mostrá «La persona se creó, pero no
  se pudo agregar a {equipo}. Agrégala desde Equipos».
- **Los instrumentos NO se borran.** Alimentan `esConvocableAEnsayo`
  (`lib/equipos.ts`), que decide a quién se convoca a ensayo. Una persona sin
  instrumentos no recibiría convocatorias a ensayo. Pasan a «Más datos», con la
  etiqueta «Instrumentos (para convocatorias a ensayo)». Cuando las
  convocatorias se rediseñen, esto se derivará de los equipos y posiciones.
- ANTES de implementar: confirmá que la lista de Integrantes de un equipo muestra
  a quien es miembro pero aún no tiene ninguna posición (el filtro «Todos los
  integrantes»). Si esa lista se arma a partir de `team_member_positions`, estas
  personas no aparecerían: PARÁ y decímelo.

## 38 · «Editar» vive en el panel de la persona, no en el menú ⋯

Al abrir una persona (PersonDrawer) no hay forma de editarla ahí dentro.

- Botón **«Editar»** en las acciones del panel, junto a «Asignar a un servicio».
- Se **saca «Editar» del menú ⋯** de la fila. El menú conserva solo lo que ya
  tenía (la acción destructiva, al final).
- **«Editar» abre el MISMO pop-up del alta, en modo edición**, con los datos
  cargados. El formulario inline grande de hoy quedaría detrás del panel y
  forzaría a cerrarlo: ese camino no sirve.
- Mismos campos y misma lógica de guardado que hoy. El pop-up de edición queda
  POR ENCIMA del panel (revisá el apilamiento: mismo problema que ya tuvimos con
  otros menús). Tras guardar, el panel y la lista se refrescan con los datos
  nuevos.
- Visible solo si quien mira puede editar (`canEdit`): un líder sigue sin verlo.
- La protección del correo (trigger de la 027) sigue vigente: un admin con sesión
  puede cambiarlo, cualquier otro recibe el error. Mostralo en el campo.

## 39 · Personas nuevas o editadas no aparecen en Equipos

Al agregar o editar a alguien en Personas, la pestaña Equipos y el selector de
asignar no se actualizan. Hipótesis: la lista de `members` está desactualizada.
Confirmarlo leyendo el código. Si es de refresco: una sola fuente de verdad para
`members` en el padre, con una función de recarga tras cualquier alta, edición
o borrado, y UNA prop opcional (`onMembersChanged`) en `TeamPanel` y
`TeamsAdminPanel`. Si es un problema de DATOS (un campo que la persona nueva no
tiene y que la lista filtra), PARAR y avisar antes de arreglar.

---

# ══ LOTE 9 · Posiciones en vez de instrumentos, y decisiones nuevas ══ (punto 40)

## Decisiones tomadas (octubre 2026)

- **Ensayos en pausa.** No es prioridad. No se trabaja en ellos hasta nuevo
  aviso. NO se quita el tipo «Ensayo» de «Nuevo servicio» ni se toca su código.
- **Nadie usa todavía lo que se programa.** Se comparte con el equipo recién
  cuando esté terminado y se hayan visto la versión responsive y las vistas del
  usuario. Consecuencia: el portal SÍ se puede modificar sin riesgo de
  producción, y la COMPUERTA del punto 34 se aplica «antes de compartir».
- **Los calendarios** son: (a) bloquear fechas equipo por equipo y (b) aceptar
  la convocatoria de UN solo equipo. Los puntos 30 y 31 YA NO están diferidos:
  forman parte de la fase del lado del usuario, junto con la seguridad (34).
- **El conflicto entre equipos es ESTRICTO.** Solo se permiten varias posiciones
  dentro de un MISMO equipo. El interruptor «se puede combinar con otros
  equipos» queda DESCARTADO.
- **Las posiciones asignadas dentro de cada equipo son la única fuente de verdad**
  de «qué hace» una persona. Los instrumentos antiguos se retiran de la interfaz.

## 40 · Retirar los instrumentos de la interfaz

1. ANTES de cambiar nada: un grep de `instrumentos`, `ALL_INSTRUMENTOS`,
   `Instrument` y `SHORT` y la lista de TODOS los lugares donde la interfaz los
   muestra o los edita. Si algo toca el portal o la lógica de ensayos, mostrámelo
   antes de seguir.
2. Quitar de la interfaz de admin: los chips de instrumentos del pop-up de alta
   y edición (incluida «Más datos»), y las etiquetas de instrumentos en las
   filas, el perfil y el panel de la persona.
3. **En su lugar, mostrar las POSICIONES** asignadas en `team_member_positions`,
   agrupadas por equipo y en chips compactos (por ejemplo «Alabanza: Voces ·
   Acoustic Guitar»). Sin posiciones, no mostrar nada.
4. **NO borrar la columna `members.instrumentos`** ni ninguna migración. El
   `insert` y el `update` NO deben enviar esa clave: si se envía vacía, se pisan
   los valores existentes. Verificar que la columna admite quedar sin valor.
5. **Ensayos:** NO tocar `esConvocableAEnsayo`, `send-ensayo-invites` ni
   `EnsayoPanel`. Anotar en el README que la convocatoria por instrumento queda
   obsoleta y que, cuando se retome, debe derivarse de equipos y posiciones.
6. Limpiar las exportaciones de `lib/personForm.ts` que queden sin uso.

---

# ══ LOTE 10 · Paleta v5, tema y colores de equipo ══ (puntos 41 a 46)

**Referencia visual:** `docs/mockup-colores-equipo-v3.html`, con los controles en
**Fondo «Casi blanco»**, **Sombra «Media»** y **Visión «Normal»**.
**Va DESPUÉS del punto 40 (instrumentos) y de sus pruebas.** Un commit por punto.

## Decisiones tomadas

- Fondo casi blanco (`#FAFAFA`). La tarjeta es blanca y se despega por la
  SOMBRA, no por el contraste. Sombra de nivel «media».
- Tema: **Sistema / Claro / Oscuro**, y por defecto Sistema.
- Oscuro **«Más suave»**: fondo `#1E1E1E`, tarjeta `#2C2C2C`, fila resaltada
  `#363636`. NUNCA negro puro. La tarjeta destacada del Inicio es un gris elevado
  (`--anc-hero`), no un bloque blanco. Los tokens ya traen estos valores.
- Se diseña para visión normal, con redundancia para daltonismo: el estado se lee
  SIEMPRE por su forma, y cada equipo lleva un monograma además del color.
- Escala neutra: la de Tailwind Neutral. Colores de equipo: 7 colores modernos
  (Cobalto, Rosa, Violeta, Turquesa, Cielo, Naranja, Fucsia), con ese orden de
  asignación automática.

## 41 · Paleta v5: escala neutra, sombras y limpieza de colores cálidos

0. **Antes de instalar, verificá** que `docs/ancora-tokens-v5.css` sea la versión
   final: debe contener `--anc-hero` y el fondo oscuro `#1E1E1E`. Si no, PARÁ y
   avisá: no instales una versión vieja.
1. Instalá `ancora-tokens-v5.css` tal cual. **REEMPLAZA los valores de
   `ancora-tokens-v4.css`**: renombrá el archivo a v5, actualizá el import en
   `app/layout.tsx` y CONSERVÁ, sin tocar, el bloque «capa de compatibilidad
   temporal» del final de la v4 (los alias `--surface`, `--v3-*`…). Apunta a
   `--anc-*` y sigue funcionando.
2. El archivo ya trae las reglas de `.anc .anc-panel` y `.anc .anc-top` con los
   valores nuevos. **Borrá las versiones viejas de esas dos reglas** para que no
   haya duplicados.
3. **El anillo de 1px YA viene dentro de `--anc-e1`.** No le sumes un borde a las
   tarjetas. Campos, botones secundarios e interruptores SÍ conservan borde
   visible (`--anc-ring`).
4. **Limpiá los colores cálidos sueltos** que quedaron de la paleta marfil. Hacé
   este grep y reemplazá cada resultado por un token (`--anc-sunk`, `--anc-rule`,
   `--anc-ink-3`…):
   `grep -rniE "#(E7E2D6|EAE4D7|E0D8C7|E6D9BE|2A2722|F8F5EF|F2EEE4|E3DBCC|EDE7DA|FDFCF8|FFFFFE|F3F0E9|4A453C|6E6659|9A9082|D6CCB8)" app components --include=*.css --include=*.tsx`
   En `home.css` hay varios (pista de las barras, avatares, puntos de carga, trama).
5. **Texto secundario:** `--anc-ink-3` (#525252). `--anc-ink-4` (#737373) solo sobre
   blanco o en texto grande: sobre #F5F5F5 da 4,3:1 y no llega a AA.
   Revisá dónde se usa `--anc-ink-4` para texto pequeño sobre `--anc-sunk`.
6. La sombra sube un nivel al pasar el mouse sobre una tarjeta (ya lo hace
   `.anc-panel:hover`).
7. **Tarjeta destacada:** el «próximo servicio» del Inicio y el cumpleaños de hoy
   usan hoy `--anc-accent` como fondo, y en oscuro quedarían como un bloque blanco.
   Pasalos a `--anc-hero` (texto `--anc-on-hero`). Verificá los nombres reales de
   las clases con `grep -n "anc-accent" components/home.css`.

## 42 · Tema: Sistema, Claro u Oscuro

- Por defecto **Sistema**: `<html>` sin atributo `data-theme`, y el CSS sigue
  `prefers-color-scheme`. No hace falta JavaScript para eso.
- Control «Apariencia» con tres opciones. En el admin, en el menú del avatar o en
  los Ajustes; en el músico, en Perfil. **Reutilizá `useDarkMode` y la columna
  `members.theme`** que ya existen: extendelos a tres valores. Mapeá los valores
  actuales; si ya guardan `light` o `dark`, se respetan, y `null` pasa a ser Sistema.
- **Sin parpadeo:** además de `members.theme`, escribí una cookie espejo
  `anc-theme` (`light` o `dark`; para Sistema, borrá la cookie). El layout del
  servidor la lee y renderiza `<html data-theme="…">`. Con Sistema, sin atributo.
- Agregá `<meta name="color-scheme" content="light dark">` y dos
  `<meta name="theme-color">` con `media`: `#FAFAFA` para claro y `#1E1E1E` para
  oscuro (el fondo del tema oscuro, NO negro puro).
- Cambiar el tema NO remonta pantallas ni cierra paneles.
- Pruebas: forzar Claro, forzar Oscuro, y con Sistema cambiar la preferencia del
  sistema operativo.

## 43 · Color de equipo

**Instalá `lib/teamColors.ts` tal cual. No lo reimplementes.** Trae el orden de
asignación, las distancias ya calculadas y los avisos.

- **Migración** (siguiente número libre), **idempotente** y reversible:
  `alter table teams add column if not exists color text` con un `check` de las
  7 claves (`cobalto`, `rosa`, `violeta`, `turquesa`, `cielo`, `naranja`,
  `fucsia`). **Se guarda el NOMBRE del color, nunca el código.** Relleno: a los
  equipos sin color, asignales en el orden de `TEAM_COLOR_ORDER` según su
  antigüedad; no toques los que ya tengan.
- Al crear un equipo: `nextFreeColor(coloresEnUso)`.
- **Selector** en Equipos › Ajustes del equipo: 7 círculos, como en la sección 3
  del mockup. Se muestra el aviso de `colorWarnings`: mismo color, «se parece a
  {equipo}», o «se parece a {equipo} para quien tiene daltonismo». **Se avisa,
  NUNCA se impide.** Solo owner y admin.
- El elemento que representa al equipo lleva `data-team={color}` y hereda las
  variables. Dónde se usa: encabezado del equipo (franja y monograma), banda de
  cada equipo en Servicio, puntos del calendario del Home, etiquetas de posición
  (`.anc-teamChip`) y «Mis equipos y posiciones».
- Dónde NO: botones primarios, menú, tarjeta oscura, ni dentro de los gráficos
  del Home (usan los colores de estado; ahí, solo un punto junto al nombre).
- **El texto nunca lleva el color de equipo.** El nombre del equipo es gris
  oscuro de la escala neutra.
- Monograma = primera letra del nombre en mayúscula. Equipo sin color: neutro.
- **El estado se lee siempre por su forma.** No cambies los círculos de estado.

## 44 · Personas del administrador: lista + panel (alternativa D)

**Referencia visual:** `docs/mockup-personas-alternativas.html`, alternativa
**D · Lista + panel** (probá también «Teléfono»).
**Va DESPUÉS de los puntos 41 al 43**: usa los tokens v5 y el color de equipo.
Antes de implementar, plan en 6 líneas. Un commit.

**Estructura de la pantalla:** título «Personas» con el «+ Persona» compacto (ya
existe), pestañas (Personas · Equipos · Admins; Admins solo owner), buscador,
filtros por equipo y, debajo, la lista a la izquierda y la ficha a la derecha.

- **Filtros:** «Todos», un chip por equipo (monograma del color y conteo) y
  **«Sin equipo»** con conteo. Es la forma de encontrar a quien se acaba de crear.
  Sin consultas por fila: usá las listas que `/admin` ya carga.
- **Fila de la lista:** avatar con iniciales (neutro), nombre, una línea resumen
  (hasta 3 posiciones; si no hay posiciones, los nombres de sus equipos; si no
  está en ningún equipo, «Sin equipo» como etiqueta ámbar), puntos de color de sus
  equipos a la derecha y el menú `···` con SOLO «Eliminar persona…» (con la
  confirmación que ya existe). El correo y el teléfono van en la ficha.
- **Selección:** la fila seleccionada lleva fondo `--anc-sunk` y una marca de 3px
  a la izquierda. ↑ y ↓ mueven la selección. Si la persona seleccionada queda
  fuera del filtro, se selecciona la primera visible. `?person=<id>` conserva la
  selección. Sin resultados: «No hay nadie con ese filtro».
- **Ficha (derecha, fija, 400px, `position: sticky` bajo el menú):**
  **REUTILIZÁ el contenido de `PersonDrawer`**: extraelo a un componente
  compartido (`PersonDetail`) y usalo en el panel fijo y en el cajón existente.
  **NO lo dupliques.** Contenido: monograma grande, nombre y correo; acciones
  «Editar» (abre el pop-up de edición que ya existe). **NO hay «Asignar a un
  servicio»**: ese flujo no existe hoy (asignar vive dentro de cada servicio);
  sección EQUIPOS Y POSICIONES con una banda por equipo (monograma, nombre y
  etiqueta «Líder» si corresponde) y los chips de posiciones, o «Sin posiciones
  asignadas todavía»; si no está en ningún equipo, «Aún no está en ningún equipo»
  y el botón «Agregar a un equipo»; sección CONTACTO: correo, teléfono, cumpleaños.
- **Responsive:** con viewport de **1024px o más**, panel fijo. Por debajo, la lista
  ocupa todo el ancho y al tocar una fila se abre el cajón existente (a pantalla
  completa en teléfono, con «‹ Personas»).
- **Colores:** solo tokens `--anc-*` y `data-team`. El color de equipo nunca lleva
  texto. Los chips de posición llevan el tinte y el punto del equipo.
- **NO cambiar:** el pop-up de alta y edición, la lógica de guardado, los permisos,
  ni las pestañas Equipos y Admins.
- **Dos vistas de persona:** la «Vista de perfil» completa de `TeamPanel` pasa a
  `?profile=<id>` sin cambiar su comportamiento (tiene quitar posiciones, salir del
  equipo, «🔗 Portal», disponibilidad y la corona). Se llega desde «Ver perfil
  completo». **SUPERADO por el punto 46: se retira.**
- **Commit (c), después de probar el (b):** etiqueta «Admin» junto al nombre en la
  fila y en la ficha, SOLO para owner y admin (nunca para líderes ni en solo
  lectura), de solo lectura; sección «EN LA APP» en la ficha, solo owner/admin
  (última conexión en fecha relativa, «Nunca» si es null, y «App instalada»);
  foto de perfil (`avatar_url`) con iniciales de respaldo; búsqueda por correo y
  teléfono sin distinguir tildes ni mayúsculas; los puntos de color de la fila con
  `title` y `aria-label` con el nombre del equipo.

## 45 · Rol de administrador desde el pop-up de «Editar»

**Referencia visual:** `docs/mockup-personas-alternativas.html`, alternativa D
(probá el control «Vista como»: Propietario, Administrador y Líder, y pulsá
«Editar» en una persona). **Va DESPUÉS del 44, incluido su commit (c).**
Toca PERMISOS: primero LEER y plan en 6 líneas. NO cambies políticas ni RLS sin
consultarme. Un commit por parte, con pausa tras la primera.

**Qué se ve:**
- **Etiqueta junto al nombre** («Admin», «Propietario») en la fila y en la ficha:
  ya la trae el 44(c). NO la dupliques. Solo la ven owner y admin.
- **Pop-up de edición** (`AddPersonDialog` en modo edición, NO en el alta): una fila
  «ROL» con una **píldora pequeña** (26px), «Integrante ▾», y un mini-menú de dos
  opciones (Integrante, Administrador) con una línea que explica qué puede hacer
  cada una. No es una sección grande. **Elegir no aplica nada: el rol se aplica al
  guardar.** Si cambió, la píldora lleva un borde y debajo dice «Se aplicará al
  guardar, con una confirmación».
- **Alerta al guardar un cambio de rol**, con `role="alertdialog"`: título
  «¿Estás seguro de dar permisos de administrador a {nombre}?» (o «…de quitarle los
  permisos de administrador a {nombre}?»), cuerpo con lo que podrá hacer y con qué
  cuenta de Google entrará (el correo), botones «Cancelar» y «Sí, dar permisos» /
  «Sí, quitar permisos». **El foco empieza en «Cancelar»**; Escape cancela.
  Cancelar vuelve al pop-up SIN aplicar nada. Sin cambio de rol, guarda sin preguntar.
- **Liderazgo por equipo:** botón pequeño «Hacer líder» / «Quitar liderazgo» dentro
  de la banda de cada equipo en la ficha (owner y admin). Sin confirmación.
- **Filtro «Administradores»** junto a «Sin equipo», con conteo (owner y admin).

**Reglas de permisos (son las de hoy; NO las amplíes):**
- Solo el **propietario** nombra o quita administradores. **La píldora de rol del
  pop-up la ve SOLO el propietario**: para un administrador no se muestra.
- El propietario no se cambia desde aquí («El propietario no se cambia desde
  aquí»). Nadie cambia su propio rol («No puedes cambiar tu propio rol»). Nunca
  debe quedar la organización sin propietario.
- Un administrador y el propietario asignan líderes en cualquier equipo.
- Un líder no ve la píldora, ni «Editar», ni las etiquetas (como hoy).

**Guardado:** primero los datos (flujo actual), después el rol. Si los datos se
guardan y el rol falla, o el `update` afecta 0 filas (RLS), NO cierres el pop-up
como si todo hubiera salido bien: dejalo abierto, mostrá el error, y no repitas el
guardado de datos. Tras guardar bien, refrescá las listas del padre (`/admin`) para
que la etiqueta, el filtro y los conteos cambien sin recargar.

**ANTES de planificar, LEÉ sin cambiar nada:** cómo escriben hoy la corona de
administrador (`toggleAdmin` en `TeamPanel`) y la pestaña Admins (`AdminsPanel`): en
qué tabla (`organization_members`) y con qué política; si la política actual deja
escribir al propietario; y qué hacen hoy con una persona que aún no existe.

**Decisiones por defecto (confirmar):**
- **La pestaña Admins SE MANTIENE** (decisión de Claudia): **solo la ven los
  propietarios** y **ahí se da acceso a toda la aplicación**. NO se retira.
  **Verificá que escribe en `organization_members`**, la tabla que gobierna el
  acceso (`is_org_admin`), y no solo en `team_admins`: si hoy solo escribiera en
  `team_admins`, la pestaña PARECERÍA dar acceso sin darlo. Si es así, PARÁ y
  decímelo antes de seguir.
- **La píldora de rol del pop-up es un atajo a la MISMA acción** que la pestaña
  Admins: una sola función compartida (`setOrgRole`), nunca dos escrituras
  distintas. Ambas dejan el mismo resultado, y las dos listas se refrescan.
- **Avisos a los administradores (`team_admins`):** `app/api/rsvp-notify` lee
  `team_admins` (`team_id` null) para saber a quién avisar cuando alguien confirma o
  declina un servicio. `setOrgRole` escribe PRIMERO `organization_members` (la que da
  acceso) y DESPUÉS mantiene `team_admins` (`team_id` null) sincronizada. Si la
  segunda falla, avisá «Se dieron permisos, pero no se actualizó la lista de avisos»
  y NO reviertas el acceso. Es un parche temporal: se retira cuando `rsvp-notify`
  lea `organization_members` (necesita la llave de servicio: fase de seguridad).
  **COMPUERTA: no compartir la app con el equipo sin esto.** La pestaña Admins
  también debe pasar por `setOrgRole`.
- **Se implementan las DOS formas a propósito** (decisión de Claudia: probar ambas y
  retirar la que no convenza). Por eso: UNA sola función `setOrgRole` con TODA la
  lógica (escritura de `organization_members`, sincronización de `team_admins`,
  manejo de errores y de 0 filas, refresco de listas), y cada interfaz (pestaña
  Admins y píldora del pop-up) es una pieza DELGADA que solo la llama. Retirar una
  de las dos debe ser borrar esa pieza, sin tocar la función ni la otra. Que
  ninguna interfaz contenga lógica de permisos propia.
- **«Editor» NO existe y queda fuera:** sería un nivel nuevo (migración, permisos y
  reglas) y hay que decidir qué puede hacer. Diseñarlo aparte si hace falta.
- **Registro de cambios de permisos** (quién cambió qué y cuándo): mejora posible,
  NO incluida.
- **Alerta de «Eliminar persona…»:** el texto debe decir lo que realmente se borra
  en cascada. LEÉ el código y escribí el texto con eso, sin prometer de más.

## 46 · Retirar la «Vista de perfil» y el enlace «Ver perfil completo»

**Decisión de Claudia:** la ficha de Personas ya muestra toda la información, así
que se elimina el enlace «Ver perfil completo» y la vista `?profile=<id>`.
**Va DESPUÉS de publicar los commits del 44.** Un commit por parte.

**ANTES de borrar nada, LEÉ sin cambiar nada** y listame CADA función que tiene hoy
la vista de perfil de `TeamPanel`, con archivo y línea, y dónde vive el equivalente
en el resto de la app. Sabemos de estas: quitar posiciones, «Salir del equipo»,
el enlace «🔗 Portal» (`/portal/member_<id>`), la disponibilidad por equipo y la
corona de administrador. **La ficha muestra la información, pero NO tiene esas
acciones.** Si alguna no tiene equivalente en otro lado, PARÁ y decímelo: no se
puede dejar sin camino.

**Decisiones tras la lectura de Code (octubre 2026):**
- **Quitar posiciones y «Salir del equipo»:** ya viven en Equipos › el equipo.
- **Disponibilidad por equipo** (`team_members.availability`): **SE RETIRA.** Nadie la
  usa: las 12 filas valen `unrestricted` (el valor por defecto) y ninguna regla de
  la app la lee. NO se mueve a Equipos. Quitá su edición (`updateAvailability`) y
  **también dejá de mostrarla**: el texto de Equipos (`TeamsAdminPanel.tsx:~692`) y
  la línea de la ficha que viene de `app/admin/page.tsx:~248`. **CUIDADO: en la
  ficha esa línea también muestra las fechas bloqueadas (`date_blocks`); ESAS SE
  QUEDAN. Solo se quita lo de `team_members.availability`.** NO borres la columna ni
  hagas migración. README: «`team_members.availability` quedó sin uso; la
  disponibilidad real vive en `date_blocks` (y por equipo en la fase del músico)».
- **«Ver portal ↗»:** ANTES de agregarlo, verificá si abrir `/portal/member_<id>`
  escribe `members.last_seen` o `instalado_pwa_at`. **Si lo escribe, NO agregues el
  enlace**: falsearía «En la app» (marcaría una conexión que no ocurrió). Anotalo en
  el README para la fase del músico (modo de vista para admin sin escrituras). Si no
  lo escribe, va en «EN LA APP» (solo owner/admin).
- **Corona de administrador:** SE RETIRA. **NO toques los datos de `team_admins`.**
  Mantener esa tabla sincronizada es del punto 45 (`setOrgRole`).
- **README, deuda y COMPUERTA:** `app/api/rsvp-notify/route.ts:28` lee `team_admins`
  (`team_id` null) para decidir a quién avisar cuando alguien confirma o declina un
  servicio. Hoy un administrador agregado desde Admins (que escribe
  `organization_members`) NO recibe esos avisos. **No compartir la app con el equipo
  hasta que `setOrgRole` sincronice `team_admins`.**

**Después de la lectura y mi OK:**
(a) «Ver portal» si corresponde y README. (b) Quitar el enlace «Ver perfil completo» y
retirar la disponibilidad por equipo (ya NO hay un tercer commit para moverla):
`?profile=` y su estado (`selectedProfileId`, `addingTeam`), y borrar el código que
quede sin uso en `TeamPanel`. Los enlaces de Home que usan `?person=` siguen igual.
README: quitar la nota de las dos vistas de persona.

---

# ══ LOTE 11 · Base segura y portal del músico ══ (puntos 47 a 50)

**Referencia visual de TODO el lado del músico:** `docs/mockup-musico-v2.html`
(mirala UNA vez por punto; probá «Teléfono», los tres iPhone, y el tema Oscuro).
**Es UN solo trabajo con el rediseño del portal:** para cerrar los problemas de
seguridad hay que rehacer cómo habla el portal con la base. NO se parchea el portal
viejo (`app/portal/**`): se reconstruye. **Cada punto: plan en 6 líneas antes de
implementar, un commit por parte, y pausa para que Claudia pruebe.**
**Nada de este lote está hecho. COMPUERTA: no se comparte la app con el equipo
hasta cerrar el punto 50.**

## Decisiones del lado del músico (confirmadas por Claudia, octubre 2026)

1. Dos posiciones del MISMO equipo: **una tarjeta, una aceptación.**
2. **El motivo de un bloqueo de fecha lo ven la persona, quienes administran y los
   LÍDERES de los equipos a los que aplica el bloqueo.** Nunca los líderes de otros
   equipos.
3. El músico **ve los nombres de sus compañeros** en la nómina del servicio.
4. **Disponibilidad vive dentro de Servicios**, junto a las convocatorias.
5. Orden del menú: **Inicio · Servicios · Canciones · Chats · Perfil.**
6. Apariencia: **Sistema por defecto**, con Claro y Oscuro en Perfil.
7. Miniatura del video de YouTube: **se muestra.**
Más lo ya decidido antes: menú flotante translúcido (transparencia alta, etiquetas
todas, movimiento suave), tema oscuro «Más suave», letra primero en la canción,
YouTube estándar y archivo propio excepcional con reproductor flotante, PDF en visor
dentro de la app, aceptar UN solo equipo, bloqueos por equipo, ensayos en pausa.

## Lo que hace Claudia A MANO (Code no puede)

- Crear `SUPABASE_SERVICE_ROLE_KEY` en Vercel (Production y Preview) y en
  `.env.local`, y **no pegarla en ningún chat ni dársela a Code**: él trabaja sin verla.
- Correr cada migración en el editor SQL de Supabase, **leyéndola antes**.
- Probar en un iPhone real (punto 56).
- Decidir el plan de pago de Supabase y la fecha de paso del equipo.

## 47 · Llave de servicio y cliente de servidor (S1)

- `SUPABASE_SERVICE_ROLE_KEY`: solo servidor, JAMÁS `NEXT_PUBLIC_*`. Code NO la ve,
  no la imprime y no la escribe en archivos del repo.
- `lib/supabase/admin.ts`: cliente con esa llave, con `import 'server-only'`. Solo se
  usa en `app/api/**` y server components. NUNCA desde un componente cliente:
  comprobalo con grep.
- Una ruta de salud que confirme que la llave existe SIN mostrarla.
- Regla nueva en `CLAUDE.md`: «la llave de servicio nunca sale del servidor».

## 48 · Identidad del músico: sesión de Google y enlaces de acceso (S2)

**Contexto (Claudia, octubre 2026):** hoy el 99% de los músicos entra con su cuenta de
Google (en la app antigua); solo unos pocos casos recibieron un enlace por un problema
puntual. En la plataforma NUEVA no entra nadie todavía (solo ella, probando), así que
**invalidar los enlaces viejos no cuesta nada.** Ella agrega a cada persona con su correo y
la persona entra con ese correo.
Hoy `members.id` es una credencial (`/portal/member_<id>`), los tokens de `invitations` se
pueden leer con la llave pública y `/api/portal-by-member` no pide autenticación.

- **Camino principal: la sesión.** El servidor identifica a la persona por el correo de su
  sesión (VERIFICADO) comparado con `members.email` **sin distinguir mayúsculas ni
  espacios**, con el cliente de servicio. El portal pasa a una ruta SIN id (`/portal`): la
  identidad sale de la sesión, **nunca de la URL**. Ya hay un `/auth/callback` que resuelve
  roles: LEÉLO antes de proponer nada.
- **Si el correo no coincide:** pantalla amable («No encontramos tu correo en esta
  organización. Pídele a tu líder que lo revise»), sin revelar nada más. Tené presente que el
  correo de la cuenta de Google puede diferir del que se escribió (puntos o alias de Gmail).
- **Camino excepcional: enlace de acceso**, para los pocos casos que no entran con Google. Lo
  genera un owner o admin desde la ficha («Generar enlace de acceso»); es de UNA persona, con
  **vencimiento** (por defecto 14 días), **revocable**, y **se guarda solo su hash**: la base
  nunca contiene un enlace válido. El admin lo ve UNA sola vez al generarlo. Tabla nueva
  (p. ej. `member_access_links`: `member_id`, `token_hash`, `expires_at`, `created_by`,
  `revoked_at`, `last_used_at`). **Code propone el esquema (migración) en su plan antes de
  tocar nada.** Token aleatorio de al menos 32 bytes.
- `/portal/member_<id>` deja de funcionar («enlace no válido»). Los tokens de `invitations` se
  resuelven en el punto 52.
- `Referrer-Policy` que no filtre ningún enlace con token.
- NO se agrega login por otros correos en este punto: ver el 57 (opcional).

## 49 · Portal por rutas de servidor

Todo lo que el portal hoy lee o escribe con la llave pública pasa a `app/api/portal/**`
con el cliente de servicio, validando la identidad del 48 y devolviendo SOLO los datos
de esa persona:
- Perfil (nombre, apellido, teléfono, nacimiento, foto, preferencias; NO el correo).
  `last_seen` e `instalado_pwa_at` los escribe el servidor.
- Chat: mensajes y presencia; **el realtime anónimo se reemplaza por polling**
  (cada ~5 s con la pestaña visible).
- Favoritos, convocatorias (→ 52), bloqueos de fechas (→ 51).
- **Enlaces firmados de adjuntos y audio: se firman AL PULSAR**, tras validar la
  identidad (el de la lista caduca a la hora y un músico sin sesión de Google hoy no
  puede firmar).
- `app/confirm/[token]` pasa por el servidor.
- «Ver portal» para admin: un modo de vista que NO escribe `last_seen` (ver la nota
  del 46). Se quita `localStorage['ancora-dark-mode']` del portal.

### Decisiones del plan del 49 (octubre 2026)

Relevamiento de Code: el chat manda al navegador los últimos 300 mensajes de TODOS (los
directos ajenos se descartan en el cliente); `/api/reminder` no exige secreto; `/api/all-songs`
y `/api/all-services` no piden autenticación; `/confirm/[token]` devuelve la fila completa de
la persona; las fotos tienen ruta predecible en un almacén público.
- **Orden:** (0) `/api/reminder` con `CRON_SECRET`, cierra por defecto (sin la variable,
  rechaza todo, salvo en local); (1) base y perfil; (2) favoritos; (3) chat lectura; (4) chat
  escritura; (5) bloqueos; (6) push; (7) invitaciones y cierre. **Pausas solo tras 0, 1, 3, 4 y
  7.** Los commits 2, 5 y 6 van seguidos.
- **`useDarkMode`** lo comparten portal y administración: el cambio por
  `/api/portal/preferencias` es SOLO del portal; la administración conserva su guardado directo.
- **Chat:** hilo abierto ~5 s; resumen de no leídos 30-60 s; solo con la pestaña visible; el
  servidor filtra por persona. **`/api/portal/salir`** cierra la sesión de enlace.
- **Avatar:** solo imágenes (tipo comprobado en el servidor), máx. 2 MB, nombre aleatorio.
- **«Ver portal» para admin** y la sesión de enlace en `/confirm` quedan fuera del 49.
- **Los crons de Vercel solo corren en producción (`main`):** definir `CRON_SECRET` en
  Production ANTES de desplegar a `main`, o los recordatorios dejan de salir.
- **Aviso para el 50:** cerrar las políticas de `members` afecta también a la administración,
  que escribe ahí desde el navegador con la sesión de Google: hará falta una política para
  owners y admins, no solo cerrar.

## 50 · Cerrar las políticas RLS abiertas (S3)

**Una tabla por vez**, cada una con su migración, su prueba del portal y de `/admin`
antes de pasar a la siguiente. Orden: `invitations` (sin SELECT anónimo), `members`,
`messages` y `chat_presence`, `date_blocks` y `availability`, `push_subscriptions`;
borrar `admin_emails` (legado); el resto con el patrón `is_org_admin` /
`is_any_team_leader` de la 023. Storage: quitar la subida anónima de portadas.
- **`rsvp-notify`** pasa a leer `organization_members` con la llave de servicio y se
  RETIRA la sincronización de `team_admins` (cierra la deuda del 45).
- Al final, reemitir los enlaces del portal.
- **Prueba de cierre:** con la llave pública, un `select` a cada una de esas tablas
  devuelve 0 filas o 401, y el portal y `/admin` siguen funcionando.
- **`updateSlotsNeeded` pasa a una ruta de servidor que valida** (hoy el navegador solo rechaza `< 1` y escribe directo a `service_position_slots`): (a) el cupo NO puede ser menor que el **último cupo ocupado** de esa posición en ese servicio (es decir, nunca deja a una persona asignada fuera de los cupos 1..N: hoy esas filas quedan ocultas pero siguen convocadas, recordadas y visibles en el portal, y `resumenServicios` las sigue contando); (b) el cupo NO puede pasar de **20**; (c) la posición y el servicio deben ser de la organización de quien llama; (d) devolver un error que la pantalla muestre (hoy el `upsert` ignora su `error`: un rechazo de la base se ve como éxito hasta recargar). La pantalla de teléfono ya acota el cupo a ese rango (`cupoDentroDeLimites`, un solo lugar); el stepper de ESCRITORIO todavía usa la cantidad de personas y no el último cupo ocupado (mismo hueco que se corrigió en teléfono): corregirlo junto con esta ruta. `assignBanda` también escribe directo desde el navegador y se cambia a una ruta en el mismo lugar.
- Pendiente de Claudia: confirmar si los datos de «Ancora - Teams» son reales o
  anonimizados (consulta de `@test.local`), y la prueba sin sesión de la 027.

---

# ══ LOTE 12 · Datos por equipo ══ (puntos 51 y 52)

## 51 · Bloqueos de fecha por equipo

**DECIDIDO (Claudia, octubre 2026): versión B.** Se hace JUSTO DESPUÉS del punto 49, con los
datos y las reglas de privacidad COMPLETOS y los interruptores por equipo en el calendario
ACTUAL del portal (`DisponibilidadCalendar`). Esa pantalla es PROVISIONAL: el punto 54 la rehace
con el diseño final; lo que no se tira es la tabla, las funciones y el panel de los líderes.
**Caso que lo motivó:** una persona sirve en 1 de 3 equipos; bloquea los otros 2 y queda
disponible donde sí quiere servir. Por defecto un bloqueo vale para todos sus equipos, y ella
suelta el que quiere servir. Plan en 6 líneas y migración con el SQL a la vista, como siempre.

Referencias: `docs/mockup-disponibilidad-equipos.html` y la pantalla Disponibilidad de
`docs/mockup-musico-v2.html`.
- `date_blocks.team_id` (nullable; **NULL = todos los equipos**, que es el significado
  de hoy: sin backfill). Índice único `(member_id, blocked_date, coalesce(team_id,
  uuid_nil))`. NO borres el índice viejo hasta que la API nueva esté desplegada.
- **Valor por defecto al bloquear: todos los equipos de la persona**, y ella libera los
  que quiera. En el calendario: cuadro lleno = todos; esquina marcada = algunos.
- **Privacidad:** un líder ve a una persona como no disponible SOLO si el bloqueo aplica
  a SU equipo; nunca puede deducir en qué otros equipos bloqueó. **El motivo lo ven la
  persona, quienes administran y los líderes de los equipos a los que aplica.**
- Reescribí `blocked_others_summary` y el panel de bloqueos del Home con esa regla, sin
  exponer filas de otros equipos (funciones `security definer` o rutas de servidor).
- El aviso al asignar (punto 32) ya usa `blocked_date`: ahora respeta el equipo.

### Decisiones del plan del 51 (octubre 2026)

Hallazgos de Code: (1) con `date_blocks` de lectura abierta, la privacidad entre líderes NO se puede
exigir: Home, admin y `AvailabilityPanel` leen filas crudas con la clave pública; (2)
`blocked_others_summary` confía en un `p_email` que manda el navegador: las funciones nuevas leen
`auth.jwt()->>'email'` (sin distinguir mayúsculas), `security definer` y `set search_path = public, pg_temp`.
- **Migraciones:** 031 (A, aditiva: `team_id`, índice único nuevo, funciones `set_date_blocks` y
  `team_blocks_in_range`, `blocked_others_summary` reescrita con el mismo nombre y firma); desplegar la API
  nueva; 032 (B: borrar el índice viejo `date_blocks_member_date_uniq`, del que depende el `upsert` actual);
  033 (C: cerrar lectura y escritura públicas).
- **Índice:** `coalesce(team_id, '00000000-0000-0000-0000-000000000000'::uuid)` con el literal, NO `uuid_nil()`.
- **`set_date_blocks`:** solo la ejecuta la llave de servicio (revocar a public, anon y authenticated).
- **`blocked_others_summary`:** cuenta solo a quienes bloquearon ESE equipo y EXCLUYE a quienes también son del
  equipo del líder (si no, el líder deduciría en qué otro equipo bloqueó alguien que ya ve).
- **Un solo motivo por fecha** en la pantalla provisional (la tabla guarda uno por fila; el punto 54 podrá
  ofrecer uno por equipo).
- **La parte C (033) se aprueba EN PRINCIPIO** (decisión de Claudia), pero va al final, con el SQL a la vista y su
  OK. **Antes de C:** (a) Claudia corre `select policyname, cmd, qual from pg_policies where
  tablename='date_blocks';` para nombrar bien el bloque de revertir; (b) `grep` de TODO lector y escritor de
  `date_blocks` en el repo; (c) cada lector probado en el navegador con sesión real. Cerrar una tabla con un
  lector olvidado NO da error: devuelve vacío, y un líder vería a todos disponibles.

**Estado del 51 (octubre 2026):** migraciones 031, 032 y 033 APLICADAS y VERIFICADAS en la base real:
`date_blocks` sin políticas, con RLS activada y sin FORCE, y con permisos de tabla solo para `postgres` y
`service_role` (la clave pública recibe «permission denied»). Falta: (1) la prueba del Home con una sesión de
LÍDER real (segunda cuenta de Google de Claudia); (2) el caso de Claudia en pantalla (servir en 1 de 3
equipos); (3) confirmar que las pantallas que leen por funciones (Home, Disponibilidad, aviso al asignar)
muestran los bloqueos tras el cierre. Si alguna pantalla mostrara vacío, el REVERTIR de la 033 está
probado. NO seguir la sugerencia «GRANT SELECT … TO anon» que imprime Postgres.
**Actualización (octubre 2026):** la prueba del Home con una sesión de LÍDER real (segunda cuenta de Google de Claudia) fue hecha por ella y pasó.

## 52 · Convocatorias por equipo

- Hoy `invitations` es UNA fila por (servicio, persona), sin equipo. Pasa a una por
  (servicio, persona, equipo): `team_id`. **El conflicto es ESTRICTO:** solo se permiten
  varias posiciones dentro de UN mismo equipo; NO hay interruptor «combinable». Varias
  posiciones del mismo equipo = una tarjeta, una aceptación.
- Al confirmar en un equipo, las demás convocatorias PENDIENTES de la misma persona que
  se solapen en horario pasan a `declinado` con `declined_reason='conflict'` y
  `superseded_by`. **Reversible**, aplicado EN LA BASE con bloqueo contra carreras
  (`pg_advisory_xact_lock` por persona). Nunca toca las ya confirmadas. Solape por
  `hora_inicio` / `hora_fin` (nulos: 10:00 y 14:00; solape estricto; fin ≤ inicio no
  choca con nada).
- **Una declinación por conflicto NO es «No pudo»:** el historial (PersonDrawer, Home,
  StatsPanel, AdminServiceView, EnsayoPanel) dice «Aceptó en otro equipo» y no cuenta
  como rechazo. En la nómina del líder: círculo tachado con «Aceptó en {equipo}».
- «Aceptar aquí en su lugar»: saca al equipo anterior (queda vacante y aparece en
  «Necesita atención» de ese líder) y confirma en el nuevo. «Quitar mi confirmación»
  devuelve las declinadas por conflicto a pendiente.
- **No avisar** «no podrá asistir» al líder por una declinación por conflicto
  (`trg_notify_rsvp_change` y `rsvp-notify`). LEÉ `trg_snapshot_confirmed_posiciones` y
  `trg_flag_reassignment_if_changed` antes de escribir un trigger nuevo: tienen que convivir.
- **Datos viejos (DECIDIDO, octubre 2026): no hay mapeo ni histórico.** Los datos son de ejemplo y se
  limpian después (punto 35). Las invitaciones existentes que NO son de ensayo se BORRAN en la
  migración `037b` (solo `invitations`; lo aprobó Claudia). Los ensayos conservan `team_id` NULL.
- **Vencimiento de las invitaciones (hallazgo del 49) — DECIDIDO:** se puede responder hasta el
  FINAL DEL DÍA del servicio en la zona America/Santiago; después, «Esta convocatoria ya cerró».
  Vale para `/api/confirm-rsvp` y `/api/confirm/[token]` (los dos pasan por `applyRsvp`).
- Los ensayos siguen en pausa.
- **Decisiones de diseño (Claudia):** (a) se borran las invitaciones que no son de ensayo; (b) UN correo
  y UN push por equipo; (c) Postgres 17.6: `unique nulls not distinct` sirve; (d) `/api/portal/me`
  deja de crear invitaciones (las crea solo la convocatoria del admin).
- **Estado:** commits 1 (`037a`), 2 (`037b`), 3 (`037c`, el conflicto) y 4 (interfaz) HECHOS, aplicados y probados. Commit 5 (vencimiento, `037d`) HECHO en el repo: pendiente de aplicar y de probar en el Preview
  (`docs/PRUEBA-vencimiento.md`). Con él el punto 52 queda completo.
- **Listas del portal hasta el cierre (hecho tras el 5, commit aparte):** `/api/portal/me`, `/api/member-portal` y el filtro de `PortalApp` (`allServices`) conservan el servicio hasta el cierre de la
  convocatoria (fin del día en America/Santiago, `lib/convocatoriaCerrada.ts`), ya no hasta su hora de fin ni hasta la fecha UTC. Consecuencia anotada en el punto 54: el Inicio debe elegir el siguiente
  servicio que aún no termina.
- **Pendiente heredado (fuera del 52):** `lib/equipos.ts` (listas fijas) y `ServicePanel` están muertos. Los avisos «no podrá asistir» (también el de «Declinar» sobre una confirmada) salen cuando se reconecten
  los triggers `notify_*` en la fase de notificaciones.
- **Orden de commits (con pausa después de cada uno):** 1 · `037a` posición por id (+ arreglo del 36);
  2 · `037b` `invitations.team_id`, unicidad `(service_id, member_id, team_id)`, triggers por equipo,
  `send-invites` por equipo; 3 · `037c` `declined_reason`, `superseded_by` y las funciones del conflicto
  (con `pg_advisory_xact_lock`); 4 · interfaz del conflicto; 5 · vencimiento.
- **Los triggers de aviso ESTÁN APAGADOS a mano** (ver «Notificaciones por trigger»): no confiar en
  que `trg_notify_rsvp_change` ni `trg_notify_nomina_removal` avisen hasta la fase de notificaciones.
  Los cambios que el 52 les haga (no avisar por conflicto) se definen igual, desde el repo.

---

# ══ LOTE 13 · La app del músico ══ (puntos 53 a 56)

## 53 · Envoltura: tokens, menú, zona segura y tema

- El portal adopta los tokens v5 (los mismos del administrador): se retiran los colores en
  línea y el sistema de dos estados. Tema Sistema / Claro / Oscuro con el control
  «Apariencia» en Perfil, con el mismo `useDarkMode` y la cookie `anc-theme`.
- **Menú flotante translúcido.** Teléfono: píldora inferior. Escritorio: píldora superior,
  con la marca a la izquierda y el perfil a la derecha como piezas sueltas. Transparencia
  «alta»: **70% en claro y 78% en oscuro** (mínimo calculado para que la etiqueta se lea
  en el peor caso). Etiquetas SIEMPRE visibles, y las inactivas con el gris MÁS oscuro de
  la escala (`#404040` en claro, `#D4D4D4` en oscuro), no `--anc-ink-3`. Íconos de 16px en
  un círculo de 36px.
- **El indicador circular SE MUEVE** entre ítems: es UN solo elemento que persiste. **El
  menú se construye UNA vez; no se redibuja al navegar** (si no, la animación es
  imposible). Movimiento «suave»: 300 ms, `cubic-bezier(.2,.8,.2,1)`; el ícono nuevo se
  pone claro recién cuando el círculo llega. Con `prefers-reduced-motion`, salta sin
  animar. Sin `backdrop-filter` o con `prefers-reduced-transparency`, fondo sólido.
  El desenfoque va en UN solo elemento (14 a 20px); si va a tirones en un teléfono, se
  pasa a «sólido» sin tocar nada más.
- En el administrador, el mismo menú con «Personas» separada por una línea fina.
- **Zona segura del iPhone:** `viewport-fit=cover`; `env(safe-area-inset-top / bottom /
  left / right)` en los cuatro lados; el menú, las hojas inferiores y la barra de inicio
  respetan la inferior; degradado bajo la barra de estado. **NUNCA píxeles fijos.** En la
  app INSTALADA el estilo de la barra de estado (`apple-mobile-web-app-status-bar-style`)
  cambia entre versiones de iOS: probar las opciones en un iPhone real antes de decidir.
- Escala de z-index: menú 20 · visor de PDF 28 · reproductor flotante 29 · velo 30 ·
  hoja 31 · avisos 40 · alertas 45.
- Contraste: el texto tenue en oscuro (`#9E9E9E`) sobre la fila resaltada da 4,5:1 justo:
  vigilarlo.

### Decisiones del plan del 53 (octubre 2026)

Relevamiento de Code: el portal tiene ~280 colores en línea (187 `PortalApp`, 45 `ServicioDetalle`, 36
`DisponibilidadCalendar`, 10 `PortalLogin`) y una paleta propia de dos estados (`LIGHT_*`/`DARK_*`) duplicada en 3 archivos;
los tokens v5 ya cargan en toda la app y casi no se usan; `useDarkMode` ya admite `system` pero el portal no lo pide;
`/api/portal/preferencias` ya acepta `theme: null` (Sistema); el menú está escrito DOS veces (`Sidebar` y barra inferior de
`PortalApp`), sin indicador; no hay `viewport-fit=cover`; z-index sueltos (30, 40, 100, 200, 300).
- **Alcance:** SOLO la envoltura (colores a tokens, menú, zona segura, tema, z-index). Cada color se mapea a su token
  equivalente SIN rediseñar nada; las pantallas nuevas son del punto 54. La regla 4 de CLAUDE.md se levanta SOLO para este punto.
- **Commits y pausas:** (a) tokens y tema (`system: true`, control «Apariencia» en Perfil, `viewport-fit=cover`, `themeColor`
  con los valores de los tokens): PAUSA, es lo más delicado (~280 colores); (b) menú único `PortalNav` con indicador: PAUSA,
  prueba en teléfono; (c) zona segura, escala de z-index y limpieza (borrar `Sidebar.tsx` aquí, no antes).
- **Colores de estado** (rojos, ámbares, marrones fijos): a los tokens de ESTADO; el estado se lee por la forma, no solo por color.
- **Menú:** 4 ítems sin acceso a la biblioteca y 5 con ella (punto 59, se conserva); zonas táctiles de MÍNIMO 44 px; `nav` con
  nombre, ítem activo con `aria-current`, indicador `aria-hidden`.
- **Chats:** se adaptan a la escala SIN cambiar su comportamiento; el menú NO debe tapar el campo para escribir (seguir el
  mockup; si no lo define, el menú se esconde mientras hay un chat abierto, e informar).
- **Pruebas sin iPhone real:** 390×844 y 375×667; `env()` simulado (59/34, 47/34, 20/0); claro, oscuro y Sistema; reducción de
  movimiento y de transparencia; contraste de etiquetas. Lo que exige un dispositivo real es del punto 56.

**Prueba en iPhone 12 Pro Max (octubre 2026, Claudia, rama Preview por enlace de acceso):** el menú «se ve bien»
(muesca 47/34). Dos ajustes pedidos: (1) **no ve transparencia en la barra**: sospecha técnica a verificar: Safari/iOS necesita
`-webkit-backdrop-filter`, y si el bloque `@supports not (...)` de `portal-nav.module.css` solo prueba la forma sin prefijo, un
iOS antiguo cae al modo SÓLIDO (Chrome de escritorio no lo muestra). También pueden influir «Reducir transparencia» de iOS y que
sobre fondos claros el 70% blanco no se distingue; (2) **tamaño:** la tipografía está bien; ÍCONOS más grandes (16 → 20 px) o
barra más baja (propuesta: ambas, poco; zonas táctiles ≥ 44 px). Tamaños como variables CSS al inicio del módulo para afinar. **RESUELTO en parte (commits 50b87fe y facff19):** causa real de la falta de transparencia: autoprefixer
BORRABA `-webkit-backdrop-filter` del CSS compilado (el proyecto no declara `browserslist`) y iOS < 18 solo entiende la forma
con prefijo; se conserva con `/* autoprefixer: ignore next */` y se agregó un respaldo para `color-mix`. Tamaños: barra 67 → 50 px,
ícono 16 → 20, círculo 36 → 32, zona táctil 44 de alto, etiqueta 9 px sin cambio, trazo 1,9 → 1,5, punto de «sin leer» más
pegado a la esquina. **RESUELTO de raíz en `38b2535`:** `browserslist` explícito en `package.json` (`ios_saf >= 15`, `safari >= 15`, `chrome`, `edge` y `firefox >= 100`). Efecto medido: el JS compartido queda igual (87,1 kB) y cada ruta baja entre 0,02 y 1,3 kB; `-webkit-backdrop-filter` reaparece en `AppShell` (barra y paneles de la administración), `ui.module` (tarjetas y botón secundario de Equipos y Personas), Canciones (`SongChart`) y los velos de `PersonDrawer` y «Agregar persona»; desaparecen prefijos viejos de Firefox y Opera. `AdminServiceView` NO estaba afectado: usa `WebkitBackdropFilter` como estilo en línea. **Consecuencia:** un iPhone anterior a iOS 15 (6, 5s) queda fuera del piso soportado. **AJUSTE DEL VIDRIO (octubre 2026, `263aebc` y `62cd72b`):** con un pantallazo del iPhone se vio que el borde gris grueso se
leía como un marco y que detrás de la barra solo había fondo blanco (251-254 contra 250/255): el desenfoque funcionaba pero no se
veía. Claudia eligió la variante **C** (simulación sobre su pantallazo: `simulacion-menu-transparencia.png`): borde de 1 px con
`--anc-ring` al 55 %, una sola sombra suave, reflejo interior de 1 px con `--anc-edge`, desenfoque 19 px y saturación 1,6; relleno
**50 % claro / 55 % oscuro** (antes 70/78). Para poder bajar la opacidad, la etiqueta inactiva en CLARO pasa a `--anc-ink`
(`--nav-label`); contraste medido: 5,33:1 sobre la tarjeta negra, 19,8:1 sobre blanco; oscuro 7,7-10,3:1. **Regla:** el contraste
se mide contra los fondos REALES del portal; EXCEPCIÓN a revisar en los puntos 54 y 55 (carátulas/fotos bajo el menú): blanco puro
en oscuro (2,30:1 al 55 %; exigiría ≥ 77,2 %). **Deuda:** `--anc-ink-2` está definido en `ancora-tokens-v5.css` y en `globals.css`;
gana el v5 por orden de importación (`layout.tsx`); invertir los imports crea un ciclo. Prueba en iPhone: pendiente. La barra de
herramientas negra que se ve en el borde derecho de las pruebas es la de Vercel para las ramas de prueba (no existe en producción).

**ESTADO DEL PUNTO 53 (octubre 2026): CERRADO por Claudia.** Probado en un iPhone 12 Pro Max real: el menú «se ve bien»; sobre la
transparencia dijo «no hay transparencias, pero se ve limpio, dejémoslo así». NO se persigue más transparencia (la paleta clara casi
no deja lucir el vidrio; el desenfoque y el prefijo ya están correctos). Lo que queda de este punto es del 56: app INSTALADA en la
pantalla de inicio (cookie por separado, estilo de la barra de estado), giro horizontal y rendimiento del desenfoque en uso real.

## 54 · Las pantallas del músico

- **Inicio:** tarjeta destacada del próximo servicio (`--anc-hero`), «Mis equipos y
  posiciones» (monograma y posiciones, SIN instrumentos), próximos servicios con su estado,
  cumpleaños.
  **La tarjeta destacada muestra el siguiente servicio que aún NO TERMINA** (su hora de fin, en
  America/Santiago), aunque las listas lo conserven hasta el cierre de la convocatoria (fin del
  día): desde el commit «servicios en las listas hasta el cierre», un servicio que ya terminó esta
  mañana sigue en `/api/portal/me`, `/api/member-portal` y en Servicios hasta las 00:00 de Chile, así
  que el Inicio NO puede tomar «el primero de la lista» como el próximo. Hoy la tarjeta del Inicio
  (`PortalApp.tsx`: `const next = services[0]`) no distingue; hay que separar «sigue en la lista»
  de «aún no termina». NO implementado todavía.
- **Servicios:** pestañas Convocatorias | Disponibilidad. Convocatorias: una tarjeta por
  equipo con su franja de color; Aceptar / No puedo; las otras quedan «Declinada ·
  aceptaste en X»; «Aceptar aquí en su lugar» con hoja de confirmación.
- **Servicio:** Orden (lectura; «Lead: tú» cuando toca) | Equipo (nómina por equipo; **el
  músico ve los nombres de sus compañeros**) | Mi cronograma (el de su equipo, calculado
  con la hora de inicio del servicio).
- **Canciones:** buscador y Todas / Favoritas / Del domingo. **Chats.** **Perfil:** datos,
  equipos y posiciones, Apariencia, tipografía de la letra, notificaciones, «Administración»
  solo si tiene rol, y cerrar sesión.
- **El músico NO ve porcentajes ni conteos de sus compañeros.**
- Depende de los puntos 51 y 52 para Disponibilidad y Convocatorias por equipo.

### Plan del 54 APROBADO (octubre 2026) — un commit por pantalla, con pausa para probar en el iPhone

**Orden:** 0 datos compartidos (sin cambio visible) · **0b** menú `PortalNav` rediseñado (píldora activa, proporciones del menú inferior de WhatsApp en iOS; se prueba junto a WhatsApp) · 1 Perfil ·
2 Canciones · 3 Servicios (Convocatorias) · 4 Disponibilidad (reemplaza `DisponibilidadCalendar` y su hoja; `/portal/[token]/disponibilidad` pasa a redirigir; se conservan la tabla,
`/api/portal/bloqueos` y `set_date_blocks`) · 5 Servicio · 6 Chats · 7 Inicio.

**Decisiones:** (1) **Mi cronograma** lee `service_schedule_items` tal cual (sin migración), solo de los equipos donde la persona confirmó y solo con servicio confirmado; el «60 antes» se calcula contra la
hora de inicio ACTUAL. (2) **Equipo:** de los compañeros solo «Confirmó» / «Sin confirmar», **nunca quién rechazó**; vacantes sin número («Falta batería»). (3) **Cumpleaños:** solo quienes comparten equipo
con la persona; día y mes, nunca el año. (4) **Chats por equipo: fuera de este punto**; los tres tipos actuales (general, por servicio, directos) con el estilo de la maqueta. (5) **Búsqueda de canciones:** solo
título y artista. (6) **Perfil:** «Mis datos» (editar nombre, teléfono, nacimiento); «Mis instrumentos» sale de la pantalla (la columna `members.instrumentos` no se toca). (7) **Administración** en Perfil:
owner y admin → `/admin`; líderes de equipo → `/home`; sin rol, la fila no existe; **solo con sesión de Google** (una sesión de enlace de acceso nunca la ve); el indicador se calcula en el servidor.

**Arquitectura:** Servicio y Canción viven DENTRO de la envoltura (`PortalApp`) y **la URL cambia al entrar** a un servicio o a una canción, para que el gesto de volver del iPhone y el botón atrás del
navegador funcionen. Los enlaces de los correos (`/portal/servicio/[id]?equipo=` y `/portal/<token>`) siguen funcionando. La tarjeta destacada del Inicio muestra el siguiente servicio que aún NO termina.

**Commit 5 del 54 (Servicio) — lo visto en el iPhone (octubre 2026) en la pantalla ACTUAL, para corregirlo al rehacerla:**
- **Orden:** cada canción se abre (`CancionPortal`, con «Volver») si la persona tiene acceso a la biblioteca; sin acceso, lista de nombres sin abrir (el acceso se decide en el servidor, punto 59).
- **Fecha en español correcto:** «Domingo, 18 de octubre» (hoy sale «Domingo, 18 De Octubre»: el `capitalize` pone mayúscula a «De» y a «Octubre»; solo la primera letra va en mayúscula).
- **La persona en su propia nómina NO va en un bloque blanco:** en oscuro encandila. Marca suave con tokens (`--anc-sunk` / anillo) y el texto «Tú».
- **Títulos de sección en caja mixta** (regla del punto 3): nada de «TU ROL ESTE DÍA» ni «ORDEN DEL SERVICIO» en mayúsculas espaciadas.
- **DECIDIDO por Claudia (ver el diseño de Servicio más abajo: ambas acciones van dentro del «⋯»):** «Declinar» y «Quitar mi confirmación» visibles juntos confunden (las dos hacen que la persona deje de estar confirmada, pero una la
  deja «declinada» y avisa al líder, y la otra la devuelve a «pendiente»). Propuesta: UNA sola acción visible («Ya no puedo ir») y la otra dentro de un menú.

**Diseños aprobados por Claudia (octubre 2026) para Servicio (commit 5) e Inicio (commit 7).** Mismo estilo que el Perfil: títulos de sección 13 px/600 tinta tenue en caja mixta, tarjetas de radio 16–22 px con sombra, filas ≥ 52 px, solo tokens `--anc-*`, claro y oscuro, espacio inferior con `--portal-nav-total`.

SERVICIO (commit 5), de arriba hacia abajo:
1. Barra: «‹ Servicios» a la izquierda (vuelve con el historial, como Canciones) y botón «⋯» redondo de 44 px a la derecha. El «⋯» abre las acciones de la convocatoria: «Ya no puedo ir» (= Declinar) y «Quitar mi confirmación», con la `HojaConfirmacion` de siempre. Ya no van como botones sueltos en la pantalla (**resuelve la decisión pendiente** de Declinar / Quitar mi confirmación).
2. Tarjeta destacada (`--anc-hero`, radio 22, sombra): franja de 5 px arriba con el color del equipo; línea chica «Mañana · Alabanza» (13 px/600); fecha «Domingo, 18 de octubre» (28 px/700, con `lib/portal/fechas.ts`); horario (15 px); fila «Tu rol» con las posiciones en píldoras y el estado a la derecha (círculo lleno con check + «Confirmado»; por forma, no solo color).
3. Selector Orden | Equipo | Mi cronograma: el componente segmentado de Apariencia, con sombra.
4. Orden: tarjeta con filas numeradas (número en columna fija de 22 px, `tabular-nums`). Canciones: título (16 px/600, una línea con «…»), artista debajo, píldora «Lead: tú» cuando corresponda, tono en caja de ANCHO FIJO alineada (misma regla que la lista de Canciones) y flecha; se abren en `CancionPortal` con «Volver». Bloques sin canción (Bienvenida, Palabra): texto tenue y duración a la derecha. Sin acceso a la biblioteca: sin tono ni flecha, no se abren.
5. Equipo: grupos por sección con su título (Voces, Banda…), cada persona en una fila con avatar de 34 px, nombre, posición debajo cuando el grupo mezcla posiciones, y el estado a la derecha: «Confirmó» círculo lleno con check, «Sin confirmar» círculo vacío (con `aria-label`). La propia persona: fila con un tono más claro, una marca de 3 px a la izquierda y píldora «Tú» (nunca bloque blanco). Vacante: avatar de borde punteado y «Falta batería», sin números. Nunca se muestra quién rechazó.
6. Mi cronograma: misma tarjeta, filas con hora a la izquierda en columna fija y texto.

INICIO (commit 7), de arriba hacia abajo:
1. «Hola, {nombre}» (15 px tenue) y título «Tu agenda» (34 px/700).
2. Franja de la semana actual en una tarjeta: 7 columnas iguales, letra del día (11 px) y número (16 px); días pasados en tinta tenue, HOY con fondo un tono más claro, y un punto de 6 px con el color del equipo bajo los días con servicio.
3. Tarjeta destacada «Tu próximo servicio» (`--anc-hero`, radio 22, sombra): el siguiente que AÚN NO TERMINA (`lib/servicioTerminado.ts`); píldora relativa a la derecha («Hoy», «Mañana», «En 5 días»); fecha (28 px/700) y horario; caja interna con monograma del equipo, equipo, posiciones y estado; botón ancho «Ver servicio ›» (48 px). Si confirmó en varios equipos ese día, una caja por equipo.
4. «Lo que viene»: SOLO los DOS servicios siguientes (sin repetir el de la tarjeta). Cada uno: bloque de fecha a la izquierda (52 px: «DOM», número 24 px, mes), equipo y posición, horario y estado en texto. Una convocatoria pendiente trae «Acepto» / «No puedo» dentro (las acciones de `convocatorias/`); las demás llevan flecha y abren el servicio.
5. «Cumpleaños de tus equipos»: tarjeta con hasta 4 personas en fila (avatar 44 px, nombre, «Hoy» o día y mes; nunca el año). Solo quienes comparten equipo con la persona. Sin cumpleaños próximos, la sección no se muestra.
Fuera del Inicio: Favoritos y «Bloquear fecha» (viven en Canciones y Servicios).

**Estado del 54 (último):** **PUNTO 54 COMPLETO** (commits 0 a 7 y la escala del 85 % en teléfono, todo en `origin/dev` = `4dc3183`) **a falta de los ajustes que salgan de la prueba de Claudia en el iPhone**.
**Decisiones y deudas anotadas al cerrar el 54:**
- **Barra superior del teléfono QUITADA** (commit 7): sin «Hola, Ana» le quedaban solo el logo y la foto, y la foto repite la pestaña Perfil. Cada pantalla lleva su título grande y `.contenido` (`portal.module.css`) pone el margen de la muesca. **Opción si Claudia echa de menos la marca: volver a poner SOLO el logo** (sin saludo ni foto). En escritorio la marca y el perfil siguen en el menú.
- **Vacantes («Falta …») en Equipo:** si hay ruido, no existe un dato de «posición requerida» por servicio o equipo (solo `service_position_slots.slots_needed` ≥ 1 y `team_positions.default_slots`, que la administración no lee): todas las posiciones activas de un equipo con gente en el servicio cuentan como pedidas. Limitarlo exigiría una migración (p. ej. cupo 0 / «no se pide» por servicio).
- **Disponibilidad con el endpoint caído (RESUELTO):** si `/api/portal/bloqueos` no carga, Disponibilidad muestra «No pudimos cargar tus bloqueos. Reintentar» (sin calendario: no se puede marcar ni bloquear) y Servicios no marca ningún día como bloqueado (`lib/portal/bloqueosCarga.ts`); una recarga que falla después de haber cargado bien deja lo que había.
- Otras: recalcular el cronograma al cambiar la hora de inicio de un servicio; el teclado real de iPhone en la vista del chat (sin verificar); la escala en escritorio (hoy `--esc` = 1; ampliar si Claudia lo pide); el correo «omitido» del Perfil no se persiste.
**Estado del 54 (actualizado):** 0, 0b (probado en el iPhone) y ajuste al 61 HECHOS; **commit 1 (Perfil) HECHO, con el REDISEÑO de Claudia encima (commit aparte; pendiente de probar en el iPhone)** (`app/portal/_components/perfil/`): título, tarjeta de la persona con la cámara, «Mis equipos» (solo el nombre, tarjetas de alto fijo en dos columnas), Apariencia, Cuenta («Mis datos» y «Administración») y el bloque final (Notificaciones y Cerrar sesión). Se retiraron del Perfil la tipografía de la letra (vive solo en el «Aa» de la canción), la lista de posiciones y la fila «Mi disponibilidad» (su lugar es Servicios, commit 4; entre tanto el calendario se abre desde «Bloquear fecha» del Inicio); «Mis instrumentos» salió sin tocar la columna. Siguen: 2 Canciones · 3 Servicios · 4 Disponibilidad · 5 Servicio · 6 Chats · 7 Inicio.
**Estado anterior del 54:** commit 0 (armador de datos) y pruebas del 59 en el repo HECHOS; **0b (menú rediseñado) HECHO en el repo, pendiente de probar en el iPhone junto a WhatsApp** — las medidas se afinan SOLO en
`app/portal/_components/portal-nav-medidas.css` (variables `--nav-*`; `--portal-nav-total` es el alto total que usan las pantallas para su espacio inferior).

**Deuda anotada:** al cambiar la hora de inicio de un servicio, la administración debería ofrecer **recalcular el cronograma** (las horas de `service_schedule_items.hora` se guardan ya calculadas al aplicar la
plantilla y no se recalculan solas; el portal las muestra tal cual y calcula el «N antes» contra la hora de inicio vigente, así que tras un cambio de hora puede salir un «antes» distinto del de la plantilla).

## 55 · La canción: letra, PDF y audio

- **Orden:** primero la letra; debajo, Adjuntos y después Audio. Solo letra (los acordes
  viven en adjuntos). «Aa»: fuente y tamaño, guardados en el perfil.
- **Visor de PDF dentro de la app** (hoja a pantalla completa; en escritorio, ventana
  centrada): PDF.js cargado SOLO al abrir; zoom con botones − / + / Ajustar, doble toque,
  pellizco y arrastre; Ctrl+rueda y teclas + − 0 en escritorio; ◐ invierte los colores; ↗
  «Abrir en el visor del teléfono» como salida. El enlace se firma AL PULSAR «Ver».
  **Antes:** comprobar que el almacenamiento permite leer el archivo desde el navegador
  (CORS). **Riesgos a probar en iPhone:** fluidez del pellizco (programado a mano),
  nitidez a zoom alto (el lienzo tiene un límite), y memoria con PDFs de muchas páginas
  (dibujar solo las visibles). Si el pellizco no se siente bien, ese zoom se deja al visor
  nativo.
- **Audio.** YouTube es el estándar; subir un archivo es excepcional. **Solo enlaces de
  YouTube:** extraer el identificador de 11 caracteres y armar la URL de
  `youtube-nocookie.com` en la app; **NUNCA incrustar lo pegado tal cual.** El reproductor
  se carga al pulsar play, suena uno solo a la vez, trae «Abrir en YouTube» de respaldo y
  se detiene al salir de la canción (con aviso). Al agregar el enlace, consultar oEmbed en
  el servidor para guardar el título y avisar si no se puede incrustar. La miniatura se
  muestra (decidido). Revisar `Referrer-Policy` (YouTube exige la referencia del sitio) y
  la CSP (`frame-src`, `script-src`).
- **Archivo propio** (solo administración): mp3 o m4a, máximo 20 MB **impuesto en el
  bucket** (límite y tipos permitidos), no solo en la pantalla. `<audio preload="none">`,
  enlace firmado al pulsar, `Media Session`. **Reproductor flotante** sobre el menú en
  cualquier pantalla, incluida la letra: contraído (título, play, tiempo) o expandido
  (barra, ±10 s, velocidad 1× / 1,25× / 0,75×); se cierra con ✕; baja con el menú cuando
  este se esconde al desplazar la letra. Al pulsar un video de YouTube, el archivo propio
  se detiene. **NO existe mini-reproductor para YouTube** (hasta donde conozco las
  condiciones de YouTube, el video tiene que verse y no se puede reproducir solo el
  audio: confirmarlo en las condiciones vigentes).
- **Spotify y Apple Music** dejan de ofrecerse: salen del formulario SIN borrar datos.

### Decisiones del plan del 55 (octubre 2026)

Relevamiento de Code: el portal NO recibe hoy letra, adjuntos ni audio (`/api/all-songs` no los trae); la letra vive en `songs.letra`
(`song_sections` inactiva desde la 020; se reutilizan `parseLyrics.ts` y `LyricSheet.tsx`, NUNCA se reimplementan los parsers); el campo
«Link YouTube» del formulario guarda en `link_spotify` (nombre heredado); un audio propio es un adjunto `kind='audio'`; `AttachmentsList`
firma TODOS los adjuntos por 1 h al cargar (contradice la regla 14); el bucket `song-attachments` se creó a mano (límites desconocidos); el
músico del portal NO es usuario de Supabase Auth: solo el servidor con la llave de servicio puede firmar sus enlaces; `members.chart_prefs`
ya existe (el «Aa» se guarda por `/api/portal/preferencias`, sin migración); no hay Referrer-Policy ni CSP.
- **Bucket NUEVO `song-audio`** (privado, 20 MB, solo mp3/m4a impuestos por el bucket); `song-attachments` sigue para PDF e imágenes.
- **Migración 036** (SQL a la vista; la corre Claudia): bucket, políticas y `song_attachments.bucket` + `embebible`. **Ruta de los archivos con
  la organización por delante** (`{organization_id}/{song_id}/{archivo}`) y las políticas comparan esa carpeta con la organización de quien pide:
  NO fijar el id de una organización en el SQL. **Lectura, subida y borrado exigen acceso a la biblioteca** (función `has_library_access`,
  `security definer`): subir/borrar = owner/admin o líder de un equipo con acceso; NO basta ser miembro.
- **Firmado al pulsar, con `POST /api/portal/cancion/firmar` (llave de servicio solo en el servidor):** PDF 5 min (se descarga ENTERO al abrir y
  se pasa a PDF.js, así no hay peticiones tardías); **audio 60 min**, con re-firmado automático si falla a mitad de la reproducción.
- **`pdfjs-dist`: versión LEGACY**, versión exacta con más de 14 días, worker servido desde el propio dominio, `import()` solo al abrir; informar
  licencia y peso. Visor condicionado al CORS de las URL firmadas (comprobación manual de Claudia): si falla, solo la salida ↗ al visor del teléfono.
- **Spotify y Apple Music salen de TODO el portal** (Inicio y detalle del servicio) sin borrar datos, y se quitan de `saveSong` para no
  sobrescribirlos. Un `link_spotify` que no sea YouTube NO se muestra en el portal (los datos se conservan).
- Formulario de administración: valida tipo y tamaño ANTES de subir, con mensajes claros.
- Cabeceras: `Referrer-Policy: strict-origin-when-cross-origin` explícita en todo el sitio; CSP solo `Report-Only` en `/portal/:path*`.
- **Deuda anotada:** la política de lectura de `song-attachments` (021/023) deja leer a cualquier miembro con sesión de Google y fija el id de la
  primera organización: se revisa en el punto 50 y en la compuerta de la segunda organización.
- **CORS VERIFICADO (Claudia, octubre 2026):** `fetch` de una URL firmada de `song-attachments` desde `localhost:3000` devolvió
  `estado 200 application/pdf`: el visor de PDF DENTRO de la app es viable. No prueba pellizco, zoom ni PDFs grandes en iPhone (punto 56);
  repetir la comprobación desde la rama de prueba y desde producción cuando se despliegue.
- **ESTADO DEL 55 (octubre 2026):** pasos (1) letra + «Aa» (`6bf5447`) y (2) YouTube (`0f6481a`) PROBADOS por Claudia: «el YouTube está
  perfecto; las letras se ven bien y cambian la tipografía». Siguiente: (3) visor de PDF. **ORDEN en la pantalla de canción (decidido):
  LETRA → ADJUNTOS (PDF) → AUDIO (YouTube / archivo propio)**; hoy la tarjeta de audio va justo bajo la letra y el portal todavía no
  muestra adjuntos (por eso Claudia no ve el PDF subido): el paso (3) añade la sección «Adjuntos» ENTRE la letra y el audio.
- **REVISIÓN DE LA 036 y la 036b (Claudia las subió; octubre 2026):** APROBADAS con UNA corrección. (1) `has_library_access` y
  `can_manage_library_files` hacen `revoke ... from public` pero NO `from anon`: en Supabase los permisos por defecto sobre funciones nuevas
  de `public` incluyen `anon`, así que hay que agregar `revoke all ... from anon` (como en la 031); Claudia lo corre justo después de la 036 y el
  archivo del repo se corrige para que coincida con lo ejecutado. (2) Las verificaciones de la 036 NO están comentadas (a-h, algunas listan
  correos): copiar solo hasta el final de la sección D y correrlas por separado, usando las versiones SIN correos para f y g. (3) El REVERTIR hace
  `delete from storage.buckets`, que Supabase bloquea por SQL («Direct deletion from storage tables is not allowed»): el bucket se borra desde
  el panel de Storage, vacío. (4) La verificación g solo devuelve filas si ALGÚN equipo tiene `library_access = true`: Claudia marca Alabanza
  desde la app ANTES. (5) La subida de PDF/imagen también debe usar un tipo canónico (`application/pdf`, `image/...`) para no chocar con la 036b.
  **DEUDA:** las funciones reciben el correo como parámetro (igual que las de la 023): cualquier usuario con sesión podría preguntar si OTRA
  persona tiene acceso; se revisa en el punto 50. Las políticas de storage no se pueden probar desde el editor SQL (corre como administrador):
  la prueba real es subir un audio con la sesión de Google y probar el rechazo de uno de más de 20 MB.
- **DATOS REALES (consultas de Claudia, octubre 2026):** `song-attachments` (privado) y `song-covers` (público) NO tienen límite de tamaño
  ni de tipos; hay UN solo adjunto (1 PDF de 0,1 MB) y NINGÚN audio propio; de las canciones, 18 tienen un enlace en `link_spotify` y las 18 son de
  YouTube (0 de otro servicio). **Por eso se propone (**Claudia ELIGIÓ «A»: se construye TODO, incluidos el audio propio, el bucket `song-audio` y el reproductor flotante**):** B = letra, luego YouTube, luego visor de PDF; el
  **archivo de audio propio, su bucket `song-audio` y el reproductor flotante SE APLAZAN** hasta que suba el primer audio (el diseño queda en este
  punto); el enlace de YouTube se valida con oEmbed SOLO al guardar en el formulario de administración (avisa si no existe o no se puede incrustar)
  SIN guardar nada nuevo; la migración 036 se reduce a ponerles tope a los buckets actuales (`song-attachments`: 25 MB y solo PDF e imágenes; es
  una RESTRICCIÓN, no abre permisos). `song-covers` (público, sin límites ni restricción de subida anónima) se revisa en el punto 50.
- **Commits y pausas (ORDEN FINAL, elegido «A»):** (1) letra y ruta `/api/portal/cancion` + «Aa»: PAUSA; (2) YouTube (iframe de `youtube-nocookie`, validación oEmbed solo al guardar, sin columnas nuevas): PAUSA; (3) visor de PDF: PAUSA; (4) migración 036 (bucket `song-audio`, políticas con la organización por delante, `has_library_access`, `song_attachments.bucket`; bloque OPCIONAL aparte para ponerles tope a los buckets actuales: `song-attachments` 25 MB y solo PDF e imágenes) + subida de audio validada en administración + ruta de firmado (audio 60 min): SQL a la vista y PAUSA; (5) reproductor flotante: PAUSA; (6) limpieza de Spotify/Apple Music (portal y `saveSong`) y cabeceras (Referrer-Policy, CSP Report-Only). El reproductor flotante va en la capa 29 (sobre el menú, capa 20) y el visor de PDF en la 28; respeta la zona segura. Un solo reproductor a la vez; el audio propio se detiene al pulsar un video de YouTube. Lo que NO se puede probar sin iPhone real (audio con la pantalla bloqueada, `Media Session`, MIME de un `.m4a` de iOS) es del punto 56.

## 56 · Pruebas en un iPhone real (no se pueden verificar desde el escritorio)

Pellizco y doble toque del visor; nitidez a 400%; audio propio con la pantalla bloqueada y
controles en el bloqueo; el reproductor flotante contra la barra de inicio; zona segura en
un modelo con Dynamic Island, con muesca y sin ella; app instalada: estilo de la barra de
estado en claro y oscuro; rendimiento del menú con desenfoque; que el menú no tape el
último contenido; cambio de tema sin parpadeo; y los enlaces firmados tras más de una hora
con la pantalla abierta.

## 57 · (Opcional) Entrar con cualquier correo, no solo con Google

Claudia lo quiere si no es engorroso. Se puede: Supabase Auth permite entrar con un **código de
un solo uso enviado al correo** (o un enlace mágico), para cualquier correo (iCloud, Outlook,
etc.). Lo único engorroso es el ENVÍO de correos: el remitente que trae Supabase tiene límites
muy bajos y no sirve para un equipo; hace falta un servicio de correo propio (SMTP). La
identidad se resuelve igual que con Google: correo de la sesión = `members.email`. **No bloquea
ni cambia el 48:** se agrega después del 56, con su plan.

## 58 · (Pendiente, NO urgente) Home por equipo

**Pedido de Claudia (octubre 2026):** hoy el Home muestra información general de todas las
personas. Cada Home debe ser distinto según el rol: **si soy líder de Alabanza, veo los gráficos,
los cumpleaños, etc. de Alabanza.** El gráfico principal: **quién ha participado en mayor
cantidad**, dentro del equipo. No es urgente: se anota para cuando se verifique esa sección.

- **Quién ve qué:** el líder ve su(s) equipo(s); si lidera más de uno, un selector de equipo
  (el color es identidad, nunca lleva texto). Owner y admin ven todos los equipos, con filtro
  por equipo. El músico NO usa este Home: tiene el Inicio del punto 54.
- **Qué se filtra por equipo:** gráfico de participación, cumpleaños, próximos servicios del
  equipo, «Necesita atención», convocatorias pendientes y bloqueos de fecha (solo los que aplican
  a su equipo: regla de privacidad del punto 51).
- **Regla 5 (sin porcentajes de cumplimiento individual):** el gráfico de participación muestra
  CONTEOS por persona y período, nunca porcentajes ni «cumplimiento». Confirmar el diseño del
  gráfico con Claudia antes de construirlo.
- **Dependencias:** (a) el mapeo de códigos de posición viejos (punto 35): 55 de las 78
  asignaciones no se pueden atribuir a un equipo, y sin él el gráfico por equipo saldría
  incompleto; (b) los puntos 51 y 52 (datos por equipo); (c) hoy el líder llega al Home pero no a
  `/admin`: leer qué datos puede leer un líder ANTES de cerrar las políticas (punto 50).
- **Primer paso cuando se retome (solo lectura):** inventario de los widgets del Home y de cada
  consulta; cuáles ya aceptan filtro por equipo; qué puede leer un líder hoy; y una propuesta de
  diseño en un mockup antes de tocar código.

## 59 · Acceso a la biblioteca de canciones por equipo

**Regla de Claudia (octubre 2026):** lo que tiene que ver con contenido y acceso a la biblioteca de
canciones es SOLO para los músicos **y las voces**, y las notas de las canciones son para músicos. Los demás
equipos ven las canciones DE ESE DOMINGO y el detalle del servicio, pero NO los recursos.

- **Cómo se decide quién es «músico» (DECIDIDO):** un campo por EQUIPO, no por nombre
  (otras organizaciones tendrán equipos con otros nombres): `teams.library_access boolean not null
  default false`. Owner y admin lo cambian en Ajustes del equipo («Este equipo accede a la
  biblioteca de canciones y a sus recursos»). **Cierra por defecto:** la migración NO adivina; Claudia
  marca sus equipos. Una persona accede si pertenece a AL MENOS UN equipo activo con ese campo;
  owner y admin siempre. Un líder de un equipo sin el campo, no.
- **Equipos de Claudia (decidido):** Alabanza reúne a los músicos y las voces, y no hay nadie en ese
  equipo que no toque ni cante: se marca con `library_access`. Sonido y técnica son del equipo
  **Producción**: SIN acceso a los recursos. No hace falta un acceso por posición. Las notas del bloque del
  setlist (`service_blocks.notas`) las ven todos los asignados: son parte del detalle del servicio.
- **Nivel A, para toda persona asignada al servicio:** título y artista de las canciones del
  servicio, su orden, y el detalle del servicio (bloques, horas, notas del bloque).
- **Nivel B, SOLO con acceso a la biblioteca:** la lista completa de canciones, favoritas, letra,
  adjuntos, audio, enlaces (Spotify, letras, recursos), **notas de la canción**, y tono, BPM y compás
  (estos tres: **músicos y VOCES**; decidido por Claudia).
- **Se hace cumplir en el SERVIDOR, no solo en pantalla:** `/api/all-songs` y `/api/portal/favoritos`
  exigen acceso; `/api/portal/me` devuelve, para las canciones del setlist, solo id, nombre y artista
  si no hay acceso (y la lista explícita de columnas si lo hay); los enlaces firmados de adjuntos y
  audio (punto 55) solo se firman con acceso.
- **Pantalla:** sin acceso, el ítem «Canciones» del menú no aparece (el menú queda de 4 ítems) y en
  Servicio las canciones se ven como lista de nombres, sin abrir.
- **Pruebas:** una persona solo en un equipo SIN el campo ve las canciones del domingo y el detalle, y
  recibe 403 en `all-songs` y en cualquier recurso; una persona en un equipo con y otro sin el campo
  tiene acceso; un líder de un equipo sin el campo, no.
- Si algún equipo (p. ej. proyección) necesita la letra, se le da el campo: no hay excepciones por
  código. Sin cambios de RLS (eso es del punto 50): hasta entonces, quien tenga la clave pública podría
  leer `songs` desde el navegador. Migración con el SQL a la vista, como siempre.

## 51b · Desbloquear un equipo: fallo y confirmación (portal) — octubre 2026

**Fallo reportado por Claudia:** en el calendario del portal, tras bloquear un día para dos equipos, apagar
UNO en el panel «Bloqueado en» no actualiza la pantalla. Reproducir antes de corregir; NO suponer la causa.
**Confirmación (decidida):** al apagar un equipo en un día YA bloqueado, `alertdialog` con foco en «Cancelar»:
«¿Desbloquear {equipo} el {fecha}? Desde ese momento, el líder de {equipo} te verá disponible y podrá
asignarte.» Si es el ÚLTIMO equipo bloqueado, dice que el día quedará completamente libre. Bloquear NO pide
confirmación; apagar un interruptor mientras se CREA un bloqueo nuevo tampoco.

## 60 · Calendario de administración por equipo (DECIDIDO: alternativa A + panel «Por persona»)

Referencia visual: `docs/mockup-calendario-admin.html` (alternativa A; probá el domingo 18 y los dos temas).
- **Calendario (Home):** cada día muestra un punto por equipo afectado con el número de personas que
  bloquearon para ese equipo (número en gris; el color es identidad y NUNCA lleva texto). Días pasados
  atenuados, «hoy» marcado, domingos con el número en negrita.
- **Panel del día (Home y pestaña Disponibilidad):** por defecto **«Por persona»**: cada persona con un punto
  por equipo, **lleno = bloqueado, vacío (aro) = disponible**, una frase («Bloqueó Alabanza y Producción.
  Disponible en Bienvenida.» o «Bloqueó todos sus equipos») y el motivo. El botón «Por equipo» se conserva
  (bloques por equipo con «n de N bloquearon» y la etiqueta «Todos sus equipos» / «Solo: …»).
- **PRIVACIDAD (regla del punto 51):** el LÍDER ve SOLO los equipos que lidera, tanto en los puntos del
  calendario como en el panel. NUNCA los puntos de otros equipos de la persona ni «disponible en …» de
  equipos que no lidera. Owner y admin ven todos. `team_blocks_in_range` ya entrega solo lo permitido.
- Datos: solo `team_blocks_in_range` (persona, equipo, fecha, motivo) y el tamaño de cada equipo; SIN
  migración. Accesibilidad: cada punto con `title` y `aria-label` («Alabanza: bloqueado / disponible»); la celda
  del día con un `aria-label` que resuma. Solo tokens `--anc-*` (sin hex nuevos); claro y oscuro.
- **No confundir** con `blocked_others_summary` (conteos de «otros equipos» del Home): se queda como está.
- **DECIDIDO (Claudia, octubre 2026):** el líder solo necesita ver QUIÉN BLOQUEÓ para su equipo; NO se construye una
  lista de su equipo con «disponible / bloqueado» por persona. El resumen de «otros equipos» del Home
  (`blocked_others_summary`: solo números por equipo, sin nombres) SE MANTIENE.
- **ESTADO (octubre 2026):** commits 1 y 2 hechos y probados por Claudia («funciona»). **Revisión visual
  POSPUESTA por ella («lo revisamos después»).** Posibles ajustes para ese día: tamaño y color de los puntos, el
  número, los domingos con el número SIEMPRE en negrita (el servicio se distingue por un puntito arriba a la
  izquierda), y el doble refresco en administración (dos llamadas al volver a la pestaña, inofensivo).
- **HALLAZGO que motiva este punto (octubre 2026):** tras desbloquear UN equipo en el portal, la base guardó UNA
  fila por equipo (verificado en la base real) y las funciones devuelven un solo equipo; pero el Home y
  `AvailabilityPanel` parecían mostrar «los dos equipos bloqueados». Causa (Code): (a) el panel del día del Home
  rotula con `positionLabelFor` (`app/home/page.tsx:86-98`), que une las posiciones de TODOS los equipos de la
  persona, y `uniqueDateMember` (`lib/teamBlocks.ts:15-25`) descarta el `team_id`; (b) `AvailabilityPanel`
  (`:172`) pinta un chip por cada equipo de la persona (`positionsByMember`, `app/admin/page.tsx:170`) y no por
  equipo bloqueado; (c) Home carga los bloqueos UNA vez (`loadBase`, `:184-224`) y la administración solo al
  cambiar de servicio. El aviso al asignar es correcto. **Reglas añadidas al 60:**
  1. Las POSICIONES (Voz, Teclado…) se muestran SOLO de los equipos bloqueados; nunca la unión de todos los equipos
     de la persona. Para un líder, solo de los equipos que lidera.
  2. El panel por persona se arma desde lo bloqueado POR EQUIPO: conservar el `team_id` (no descartarlo como hace
     `uniqueDateMember`); los chips por equipo de la persona desaparecen.
  3. Home y administración REFRESCAN los bloqueos al volver a la pestaña (`visibilitychange`) y al abrir un día.
  4. Prueba obligatoria: persona en 2 equipos con UNA fila para el equipo A → admin: A punto lleno, B aro; líder de
     B: nada; y que tras cambiar el bloqueo en otra ventana, volver a la pestaña actualiza.

### Decisiones del plan del 59 (octubre 2026)

Relevamiento de Code: `GET /api/service-blocks` NO pide autenticación y devuelve `songs(*)` y notas a cualquiera con la
URL (solo lo usa `EnsayoPanel`, de administración); los correos (`send-invites`, `reassignment-notify`, `reminder`,
`send-ensayo-invites`) mandan nombre, artista y TONO del bloque a todos los asignados; el portal no entrega aún
adjuntos, audio ni letra (punto 55).
- **Cerrar `GET /api/service-blocks`** con `requireOrgAdmin` (confirmar con grep que solo lo usa `EnsayoPanel`).
- **Tono del bloque (`service_blocks.tono`): se QUITA sin acceso**, igual que tono, BPM y compás de la canción. Las
  NOTAS del bloque se quedan para todos los asignados.
- **El interruptor `library_access` se guarda por una RUTA DE SERVIDOR** con `requireOrgAdmin`, comprobando que el
  equipo es de la organización del que pide; nunca con `supabase.from('teams').update` desde el navegador.
- **Correos:** commit APARTE al final: el correo omite el tono para quien no tiene acceso (se calcula por destinatario).
- **Migración 034:** `alter table public.teams add column if not exists library_access boolean not null default false;`
  (verificación: `select name, library_access from public.teams order by name;`, todos en false; sin `sort_order`).
  Claudia la corre ANTES de probar el código; Alabanza se marca después desde los ajustes del equipo.
- **LÍMITE conocido:** Home y administración (`CancionesPanel`, `home/page.tsx`, `admin/page.tsx`) leen canciones directo con
  la clave pública; hasta el punto 50, un LÍDER de un equipo sin acceso podría ver recursos desde esas pantallas. El 59
  cierra el portal y las rutas de servidor.
- **Pruebas:** el JSON de `/api/portal/me` y de `/api/member-portal` sin acceso NO debe traer tono, BPM, compás, notas de
  la canción, enlaces, carátula ni `service_blocks.tono` (buscar textos «secretos» como en el punto 49).

## 61 · Convocatorias por correo: resultado por destinatario (octubre 2026)

**Origen:** Claudia envió una convocatoria desde la administración (rama de prueba): la pantalla dijo «Se envió la invitación a una
persona», el aviso DESAPARECIÓ enseguida y no llegó (usó un correo inventado). Diagnóstico de Code (sin cambios): el correo sale por
**Gmail SMTP con `nodemailer`** (variables `GMAIL_USER` y `GMAIL_APP_PASSWORD`; el README dice Resend y está MAL); «enviada» cuenta cuando
Gmail ACEPTÓ el mensaje (se ignoran `accepted` y `rejected`), no cuando llegó, y un correo inventado casi nunca falla al enviar (el
rebote vuelve a la bandeja del remitente y la app no lo ve); `sent_at` se escribe ANTES de enviar; el aviso vive dentro del bloque
`teamStats.newToInvite > 0` (`AdminServiceView.tsx:747-754`), que se desmonta al recargar y siempre sale verde; `admin/page.tsx:569`
muestra «Enviadas ✓» cuando la respuesta es un ERROR (401, 403, 404, 400); quien no tiene email se descarta en silencio (y si ninguno tiene,
dice «todos ya recibieron su invitación»); sin token se omite sin reportar; el fallo del push solo va al log; `send-ensayo-invites` es una
copia con los mismos problemas; `sendEmail` está duplicada en 5 rutas; el envío es secuencial y sin `maxDuration`.
**DECISIONES (Claudia):**
- **NO limpiar `sent_at` cuando el correo falla:** significa «la invitación está publicada para la persona» (Home, portal, conteo de convocados);
  el resultado del correo se guarda APARTE.
- **A + B:** (A) sin migración: helper `sendEmail` compartido (`lib/email.ts`), la API devuelve `results: [{nombre, email, estado:
  'enviado'|'falló'|'omitido', motivo, push}]` («enviado» solo si `info.accepted` la incluye y `rejected` está vacío; sin email o sin token =
  «omitido» CON motivo; el código HTTP real en los errores), panel de resultados PERSISTENTE en `AdminServiceView` (fuera del bloque que se
  desmonta; ✓/✗ por persona con el motivo, el estado leído por la FORMA y no solo por color, solo se cierra con «Cerrar»; los `data.error`
  en rojo, nunca «Enviadas ✓»), texto «aceptado por el servidor de correo» (no «entregado»); (B) migración **035** aditiva en `invitations`:
  `email_status`, `email_error` (recortado a ~200 caracteres, sin claves) y `email_attempted_at`, todas NULL por defecto, con el SQL a la vista;
  chip de estado por persona y botón **«Reintentar correo»** que reintenta solo el correo, sin tocar `sent_at`.
- **Validación del dominio SÍ** (sintaxis + consulta MX con tiempo límite de ~2 s): bloquea solo NXDOMAIN o sin MX ni A/AAAA; si la consulta falla
  o tarda, NO bloquea («no se pudo validar»). Un buzón inventado en un dominio real no se puede detectar.
- **Cambio de proveedor (Resend u otro con webhooks): PENDIENTE aparte.** Hoy el remitente es `Ancora Setlist <GMAIL_USER>` (nombre del producto
  viejo; en multi-organización cada una querrá su remitente) y Gmail tiene límites diarios; los rebotes reales solo se ven con webhooks.
- Envío con concurrencia limitada (~5) y `maxDuration` declarado; el push entra en el resultado por destinatario; mismos cambios en
  `send-ensayo-invites` (que usa el helper). Corregir el README (Gmail, no Resend). Compatible con el punto 52 (invitaciones por equipo).
- Pruebas SIN enviar correos reales: envío simulado que captura los mensajes; la prueba real, con direcciones de Claudia.

**ESTADO DEL PUNTO 61 (octubre 2026): código COMPLETO** en tres commits: `245ef22` (helper `lib/email.ts`, resultado por destinatario,
validación de dominio, panel persistente), `f87b13b` (estado del correo guardado + chip por persona + «Reintentar correo») y
`2014409` (ensayos y las otras rutas con el helper; ahora SOLO `lib/email.ts` importa nodemailer). **Migración 035 aplicada y verificada**
(columnas `email_status`, `email_error`, `email_attempted_at` y sus dos CHECK). Pendiente: prueba de Claudia en el Preview con
direcciones suyas; la revisión de `reassignment-notify`, `reminder` y `availability` en uso real (solo pasaron tsc y build).
**AJUSTE AL 61 (octubre 2026, decisión de Claudia): el resultado del correo SOLO se muestra cuando hay un problema.** Se retiraron el panel «Resultado de la convocatoria» y el chip «Correo aceptado» por persona (con éxito no se
muestra nada, en la nómina de equipo y en el ensayo). Si el correo FALLÓ, se OMITIÓ o la persona NO TIENE CORREO CARGADO (`members.email` vacío: se sabe antes del primer envío, sin base), un ícono «!» (triángulo con «!»,
`aria-label` «Problema con el correo de {nombre}») en su fila abre un globo con el motivo y, si falló, «Reintentar correo»; se cierra con Escape, tocando fuera o con Tab. La notificación en la app NO genera un «!» por sí sola: su
estado solo sale dentro del globo cuando ya hay un problema de correo. Los errores generales (401, 403, 500, sin conexión) siguen en rojo y no se van solos (`MensajeConvocatoria`); los mensajes `info` son una línea discreta que se va
sola a los 6 s. Lógica pura en `lib/problemasCorreo.ts` (`npm run test:correo`). **Límite conocido (sin base):** «omitido» no se guarda en `invitations`, así que ese «!» vive en el último resultado de la pantalla y se pierde al
recargar o cambiar de servicio (el de «falló» y el de «sin correo» sí sobreviven). Si Claudia quiere que «omitido» persista, hace falta una columna (migración).
**PENDIENTES DEL 61 (antes de pasar a producción / `main`):** (1) `reminder` sigue SECUENCIAL, sin `maxDuration`, y marca
`last_reminder_at` AUNQUE EL CORREO FALLE (mismo fallo silencioso que se arregló en las convocatorias): hacerlo antes de desplegar a
`main`, que es donde corre el cron; (2) el remitente sigue siendo `Ancora Setlist <GMAIL_USER>` (el de disponibilidad pasó de «Ancora -
Services» a este): se resuelve con el cambio de proveedor (Resend u otro con webhooks, remitente por organización); (3) estado de los
recordatorios fuera de `email_status` (es solo del correo de convocatoria).

## Orden de ejecución recomendado

47 → 48 → 49 → **51 (versión B, decidida)** → **59** → 53 → 55 → 52 → 54 → 50 → 56. La envoltura (53) y la canción (55) no
dependen de los datos por equipo; las pantallas (54) sí, por eso van después de 51 y 52; las
políticas (50) se cierran cuando ya nada anónimo depende de ellas.

## COMPUERTAS antes de compartir la app con el equipo

1. Punto 50 cerrado (seguridad). 2. `rsvp-notify` migrado y `team_admins` sin sincronizar.
3. Saber si los datos son reales o de prueba, y cargar las 19 canciones sin letra ni
adjuntos. 4. Mapear los códigos de posición viejos (punto 35). 5. Punto 56 en un iPhone
real. 6. Decidir el plan de pago de Supabase (pausas y copias de seguridad). 7. La fecha en
que el equipo pasa a la plataforma. 8. Punto 59 (acceso a la biblioteca por equipo): hoy el portal le muestra a CUALQUIER persona las notas, los enlaces y la lista completa de canciones. 9. `scripts/backup.js`: su lista de tablas NO incluye las nuevas (`teams`, `team_members`, `organization_members`, etc.): actualizarla antes de cargar datos reales, o apoyarse en las copias de Supabase (plan de pago, punto 6).

## Pruebas DIFERIDAS por Claudia (no prioridad; octubre 2026)

Los 18 commits del punto 49 y anteriores están publicados en `dev` (Preview, despliegue «Ready»,
`8e13cde`). Quedan SIN probar a mano, por decisión de Claudia: (1) chat (general, de servicio y
directo, llegada en ~5 s); (2) servicios; (3) canciones; (4) calendario de disponibilidad (bloquear y
desbloquear); (5) responder una invitación; (6) página `/confirm/<token>`; (7) consola sin errores.
También: la consulta de columnas reales de `messages` (¿existe `organization_id`?) y la prueba sin
sesión de la migración 027. **Probadas y OK:** «Cerrar sesión» con el enlace de acceso, revocar el
enlace, push (activar y desactivar), `/admin` cerrado para la sesión del enlace.

## Antes de crear una SEGUNDA organización (compuerta; no urgente con una sola)

Hallazgo de Code en el commit 4 del 49: `messages` NO tiene `organization_id` en el esquema del
repo (que es una reconstrucción: confirmar la real con
`select column_name from information_schema.columns where table_name='messages';`). El chat
general («team», con `service_id` y `recipient_member_id` nulos) es UN solo hilo para toda la base,
`chat-notify` avisa por push a TODOS los `members` sin filtrar por organización, y las políticas
RLS de `messages` están abiertas.
- **Decidido (Claudia):** NO migrar ahora. **Ahora:** `/api/portal/chat` filtra el hilo general
  por la organización del REMITENTE (cada mensaje tiene `member_id`), sin migración.
- **Compuerta para la segunda organización:** migración `messages.organization_id` con relleno
  desde `members.organization_id`; el servidor escribe y filtra por esa columna; `chat-notify`
  filtra destinatarios por organización; cierre de RLS (punto 50).

**El nombre de la organización está escrito en el código** («Iglesia Áncora») y hay que LEERLO de la base (`organizations.name`, de la organización de quien está en sesión) antes de cargar una segunda organización
(el tablero de Menú · A ya muestra «Fundación Summer»). Dónde aparece hoy:
- `app/admin/page.tsx`: `orgName` de la pantalla «Verificando acceso» (línea ~675) y de la barra (`AppShell`, ~732), y `nombreOrg` de la hoja «Más» (~741).
- `app/home/page.tsx`: `orgName` de «Verificando acceso» (~600) y de la barra (~681), y `nombreOrg` de la hoja «Más» (~685).
- `components/AppShell.tsx` lo muestra en el selector de organización de la barra de escritorio; la hoja «Más» (`components/admin-movil/HojaMas.tsx`) en su cabecera.
- Parecido, pero en la MARCA de los correos y avisos (no es el nombre de la organización, pero tampoco sirve para otra): «Áncora - Services» y «Servicio Ancora» en `app/api/send-invites`, `send-ensayo-invites`, `reassignment-notify`, `reminder` y `duplicate-service` (el título que se le pone a un servicio duplicado), y el remitente «Ancora Setlist» de `lib/email.ts`.
- Además, `DEFAULT_ORGANIZATION_ID` se usa en 73 lugares del código (`lib/constants.ts`): es la otra mitad de la misma compuerta.

## Notificaciones por trigger: APAGADAS A MANO en «Ancora - Teams»

**Corrección (octubre 2026): la versión anterior de esta sección («INACTIVAS, comentadas») era FALSA.**
Los cuatro triggers de aviso estaban ACTIVOS en esta base, y sus funciones apuntan a
`ancora-setlist.vercel.app` (la app VIEJA, donde están los usuarios reales). Claudia los APAGÓ con
`alter table … disable trigger …`:

| Trigger | Tabla | Función |
|---|---|---|
| `trg_notify_chat_message` | `messages` | `notify_chat_message` |
| `trg_notify_rsvp_change` | `invitations` | `notify_rsvp_change` |
| `trg_notify_setlist_change` | `service_blocks` | `notify_setlist_change` |
| `trg_notify_nomina_removal` | `banda_assignments` | `notify_nomina_removal` |

Por lo tanto: los mensajes del chat, las respuestas, los cambios de setlist y las bajas de nómina NO
generan push (es lo esperado, no un error).

**Reglas hasta la fase de notificaciones:**
1. Una función de aviso que haya que cambiar se define NORMAL desde el repo, con la URL de la app vieja
   ELIMINADA (marcador claro, sin URL real): se reconectan en esa fase. NO usar `pg_get_functiondef`
   ni reemplazo de texto sobre la definición vigente.
2. Si una migración hace `drop`/`create` de cualquiera de esos cuatro triggers, tiene que TERMINAR con
   `alter table … disable trigger …` para cada uno, y llevar una verificación comentada que lo
   compruebe (`pg_trigger.tgenabled = 'D'`; la consulta está al final de `migrations/037a`).
3. NO ejecutar `test-schema/enable-notification-triggers.sql` tal cual: apunta a la app vieja con un
   secreto de relleno. Antes: la URL de la plataforma nueva, un secreto real definido también en
   Vercel, y una prueba con una persona de prueba.

## Punto 50 · Cerrar las políticas abiertas (RLS): estado (octubre 2026)

**Orden aprobado:** 0a (las rutas del servidor pasan a la llave de servicio, cada una verificando primero a quien llama) → 0b (llevar `dev` a `main`; ANTES de hacerlo se
pide el OK: `CRON_SECRET` en Production, `NEXT_PUBLIC_APP_URL` de producción, URLs de Supabase Auth, `git log dev..main`) → cerrar tablas (050d `members` el MISMO día que 0b; luego
`invitations`, luego revocar EXECUTE de funciones, luego el resto). Las migraciones 050a, 050b y 050c las corre Claudia en el editor SQL; 050d NO se aplica antes del 0b.

**Paso 0a (hecho en `dev`, sin publicar hasta que Claudia confirme en Vercel, Production y Preview, que existen `SUPABASE_SERVICE_ROLE_KEY`, `INTERNAL_API_SECRET` y `CRON_SECRET`):**
ayudantes (`lib/auth/secretoInterno.ts`, `pertenencia.ts`, `camposPermitidos.ts`); las 4 rutas de aviso (secreto interno OBLIGATORIO: sin `INTERNAL_API_SECRET` responden 401, nunca «pasa»);
convocatorias y reinvitación; update/delete/duplicate-service y service-blocks (listas blancas sacadas de los llamadores reales, columna de más → 400 con su nombre); cron de recordatorios;
eliminadas `/api/availability` y `/api/member-by-id`; `/api/portal/preferencias` guarda también el tema y las preferencias de lectura de /admin y /home. Pruebas: `npm run test:auth`.

**ROTAR `INTERNAL_API_SECRET` (se hace en la fase de notificaciones, NO ahora; hoy los 4 triggers están apagados). Tres pasos, sin que los avisos dejen de llegar:**
1. Poner el valor NUEVO en Vercel (Production y Preview) como `INTERNAL_API_SECRET_NUEVO`. La app ya acepta los dos (`INTERNAL_API_SECRET` e `INTERNAL_API_SECRET_NUEVO`).
2. Reescribir las 4 funciones de la base (`notify_chat_message`, `notify_rsvp_change`, `notify_nomina_removal`, `notify_setlist_change`) por SQL, con el valor nuevo en la cabecera `x-internal-secret`
   (definirlas normales desde el repo, según las reglas de la sección de notificaciones; la URL real se pone en esa fase).
3. Pasar el valor nuevo a `INTERNAL_API_SECRET`, borrar `INTERNAL_API_SECRET_NUEVO` y retirar el viejo.

**Cosas que el 0a dejó anotadas para las tablas que faltan (no se tocaron):**
- `lib/push.ts` lee y borra `push_subscriptions` con la llave PÚBLICA: pasarlo a la llave de servicio ANTES de cerrar esa tabla.
- Escrituras que siguen saliendo del navegador con la llave pública y se rompen al cerrar su tabla: `members` (alta/baja en `components/TeamPanel.tsx` y `TeamsAdminPanel.tsx`, edición en `app/admin/page.tsx`;
  solo /admin, que exige administrador: cubiertas por la regla (a) de 050d), `service_blocks` (`AdminServiceView.tsx:562`, `lib/toolTemplates.ts`), y las que ya figuran en el diagnóstico.
- **La pestaña «Servicio» de `/admin` (Setlist, nómina y herramientas) escribe estas tablas desde el NAVEGADOR y necesita una ruta del servidor ANTES de cerrarlas** (inventario del área 1, octubre 2026):
  `services` (crear un servicio), `banda_assignments` (asignar a una persona, `upsert`), `service_position_slots` (cupos por posición, `upsert`), `team_tools` (agregar o quitar una herramienta), `tool_templates` (crear, actualizar, renombrar, archivar y marcar predeterminada:
  en `AdminServiceView`, `ChecklistTool` y `ScheduleTool`), `service_applied_templates`, `service_checklists` y `service_checklist_items`, `service_schedule_items` (incluido reordenar), `service_notes` y `service_blocks` (borrar o insertar al aplicar una plantilla, en `lib/toolTemplates.ts`).
  Ya van por ruta (con administrador verificado en el servidor): `update-service`, `delete-service`, `duplicate-service`, `service-blocks`, `send-invites`, `reassignment-notify` y `send-ensayo-invites`.
  - **Crear un servicio inserta en `services` SIN `organization_id`** (cae en la organización por defecto, y sin avisar si falla): compuerta de la segunda organización.
  - **Los errores se ignoran** en `services`, `banda_assignments` y `service_position_slots` (`app/admin/page.tsx`): al cerrar las tablas, esas escrituras fallarían EN SILENCIO. La ruta nueva debe devolver el error y la pantalla mostrarlo.
  - Las migraciones 011 y 012 declaran políticas «solo administradores» para `team_tools`, `service_schedule_items`, `service_notes` y `service_checklists`: confirmar con el bloque 2 del diagnóstico si están aplicadas (entonces esas tablas ya están protegidas).
  - Otros hallazgos del área (no son del punto 50): el texto «créalos en Personas → Equipos» ya no existe (ahora es «Gestionar equipos»); «Nuevo servicio» tiene dos disparadores; la herramienta «Subir archivo» está visible pero dice «Todavía no está disponible»; `computeTeamStats` (nómina) y `resumenServicios` calculan lo mismo por separado.
- **`lib/AuthGateContext.tsx` (la entrada de /admin y /home) lee `invitations` y `members` desde el NAVEGADOR con la sesión** (`findMemberByEmail` y el token del portal: `supabase.from('invitations').select('token')`). Antes de cerrar `members`
  (050d: las reglas (b) y (c) lo siguen permitiendo a la propia persona, pero hay que probarlo) y SOBRE TODO antes de cerrar `invitations`, ese dato debe llegar por una ruta del servidor (p. ej. ampliando `/api/portal/me`, que ya resuelve a la persona por su sesión de Google).
- **El Home lee `invitations` y `banda_assignments` desde el NAVEGADOR** (`app/home/page.tsx`: las del próximo servicio, las del segundo y las de los últimos 3 meses para «Respuesta por equipo» y «Carga»; y la ficha de la persona). Hay que moverlas a una ruta del
  servidor antes de cerrar esas tablas. La ruta `GET /api/admin/servicios-resumen` ya cubre la vista «Hoy» del administrador en teléfono (solo conteos y estados); falta la respuesta por equipo, la carga y la nómina, y una versión para LÍDERES (la ruta actual exige administrador).
- **El recorte por rol del Home es solo de PANTALLA** (`lib/home/recorteLider.ts`): un líder ve en el Home solo lo de su equipo, pero esas lecturas siguen llegando COMPLETAS al navegador (y por la API con su sesión) hasta que se muevan a una ruta del servidor que filtre por equipo.
- Las rutas con lista blanca responden 400 si una pantalla manda una columna nueva: la prueba `tests/auth/servicios.test.js` vuelve a sacar las columnas del código de `AdminServiceView` para avisarlo.

## Administración en teléfono y Home móvil: lo que falta ANTES de llevarlos a `main` (octubre 2026)

- **El Home móvil (`/home` ≤ 768 px: Hoy · Calendario · Equipos) YA NO depende de la 2b** (fase 3 · A1 y A2, local, octubre 2026): `/admin` entiende `?servicio=&equipo=&herramienta=` (`lib/admin/urlServicio.ts`), «Abrir servicio», «Recordar», «Asignar», el día del calendario y las filas de «Próximos servicios» abren ESE servicio y ese equipo, y en teléfono Servicio abre en la lista (`components/servicio-movil/ListaServicios.tsx`).
  Falta de la fase 3 el bloque B (vista del servicio y del equipo en teléfono, hojas de cupos y de asignar, herramientas); hasta entonces, dentro de un servicio en teléfono se ve la misma vista de escritorio bajo la barra «‹ Servicios».
- El resto de la administración en teléfono (detalle del servicio, Admin · C, y las demás secciones) sigue pendiente; la barra provisoria de dos filas de la fase 1b ya no existe (la reemplazó el menú inferior de la 2a).
- **Aviso «Al crear este servicio» (plantillas por defecto) en teléfono:** hoy se muestra como nota que se puede cerrar en la pantalla del servicio recién creado, bajo la tarjeta principal (el escritorio conserva su banda). **Pendiente:** repetirlo en la pantalla del EQUIPO afectado (p. ej. «Checklist de Producción: había 2, se usó el primero por orden» dentro del equipo Producción, junto a sus herramientas). Hoy el texto lo arma `applyDefaultTemplatesForNewService` (`app/admin/page.tsx`) como una sola cadena; para ubicarlo por equipo hay que guardar los avisos con su `teamId`.
- **Selector de vista de Personas (decisión de Claudia pendiente para ESCRITORIO):** en teléfono las vistas se llaman «Personas» y «Equipos» y Personas abre siempre en «Personas» (`?vista=equipos` abre «Equipos»; no se recuerda la última vista). El escritorio comparte el selector y sigue diciendo «Lista» y «Por equipo» (`lib/textos/personas.ts`: `vistaListaEscritorio`, `vistaPorEquipoEscritorio`); si se decide igualarlo, es cambiar esas dos claves por las de teléfono y quitar la condición de `PersonasPanel`. Lo mismo con el despliegue automático del primer equipo en «Por equipo»: en teléfono «Equipos» abre todo cerrado, el escritorio sigue abriendo el primer equipo con gente (`components/personas/PorEquipo.tsx`, `telefono !== false`); igualarlo es quitar esa rama.
- **El recordatorio a los pendientes todavía NO existe** (queda para la fase de notificaciones). Hoy «Ver al pendiente» / «Ver a los N pendientes» (tarjeta del próximo servicio) y «Ver» (fila «Sin confirmar a menos de 24 horas» de «Necesita atención») solo abren el servicio; antes decían «Recordar…» y prometían un envío que nunca hubo. Cuando se construya (un envío por persona pendiente, con su confirmación y su propio texto), recuperar el verbo «Recordar» en `lib/textos/home.ts`. Los recordatorios AUTOMÁTICOS sí existen (cron de `vercel.json`: 24 h antes y pendientes de aceptación).
- **«Notificar a N nuevos» pregunta antes de convocar, en teléfono Y en escritorio** (octubre 2026, decisión de Claudia): la misma hoja (`HojaConfirmarNotificar`, `components/servicio-movil/HojasServicio.tsx`) con «¿Notificar a N personas nuevas?» / «Les llegará la convocatoria por correo.» / «Notificar» · «Cancelar»; solo «Notificar» llama a `sendInvites`. Sin «y notificación»: la notificación en la app no está activa; al activarla, el cuerpo (`TEXTOS_SERVICIO.confirmarNotificarCuerpo`) debe volver a mencionarla.
- **Botones que envían correos o avisos y NO piden confirmación (lista de octubre 2026; sin cambiar):** (1) «Enviar a N seleccionados» / «Reenviar a N seleccionados» del ensayo (`components/EnsayoPanel.tsx`, → `/api/send-ensayo-invites`); (2) «Reintentar correo» de cada persona (`components/ProblemaCorreo.tsx` → `reintentarCorreo`, un correo a una persona); (3) en `components/ServicePanel.tsx`, «Enviar invitaciones» / «Reenviar» (el componente no se usa en ninguna pantalla hoy: código muerto). «Recordar a los N pendientes» del Home y «Recordar» de «Necesita atención» NO envían nada: solo abren el servicio (`router.push`). La ruta `/api/reassignment-notify` (`reinvitar`) llega por prop pero ningún botón la llama. Además hay avisos AUTOMÁTICOS sin botón: disparadores de la base (cambio de setlist, quitar de la nómina, reasignación, mensaje de chat, respuesta a una convocatoria) y los recordatorios programados (`vercel.json`: 24 h antes y pendientes).
- Las pruebas del Home y del resumen de servicios usan un RELOJ FIJO (`fijarReloj` en `tests/portal/_banco.js`); las capturas de navegador (fuera del repo) también conviene hacerlas con la fecha fija.

## Abierto tras el rediseño de teléfono (23 de octubre de 2026)

Rediseño hecho en `dev` (Servicios, Home de usuario y de admin, Canciones, Chats, Admins, Personas, ventanas y menús); todo detrás de la condición de teléfono, con el escritorio idéntico (HTML y píxeles comparados contra un build del commit anterior).
Lo que NO quedó cerrado:

1. **Home del líder sin captura real.** El simulador de pruebas (`tests/e2e-menus/homeadmin-mock.js`) solo representa a un administrador, así que el Home de teléfono de un líder (todo recortado a sus equipos, SIN botones ni
   tarjetas que lleven a `/admin`) está cubierto por una prueba que dibuja el componente de verdad (`tests/portal/home-lider-destinos.test.js`) pero **nunca se miró en pantalla con una cuenta de líder**. Falta una captura 390/360, claro y
   oscuro, con una cuenta real de líder (o un simulador con rol de líder). Un líder tampoco tiene hoy ningún destino desde el Home en teléfono: la vista de su equipo no existe; si se quiere, es una pantalla nueva.
2. **Fechas repetidas y filas «Nominación pendiente» en el ESCRITORIO del portal.** En teléfono la lista de Servicios del portal ya es UNA ficha por servicio (`lib/portal/listaServicios.ts`); el escritorio conserva la lista de siempre
   (agrupada por día, una tarjeta por equipo, `Dia` / `TarjetaConvocatoria` / `TarjetaOtra`), donde «1 de noviembre» sale repetido y los servicios sin convocatoria dan una fila «Nominación pendiente» cada uno. No se arregló para respetar
   «escritorio idéntico». Cuando se rediseñe el escritorio del portal, usar `filasDeServicios` también ahí.
3. **Radios de las tarjetas del portal** (1 rem ≈ 13,6 px, no los 15,3 del tablero) y **hojas del portal del músico**: decisión de Claudia, no se tocan (solo la confirmación pasó a ventana centrada). **Ensayo** sigue en pausa. **Cupo 0** («No se necesita»): sin migración 038, sin cambios de lógica.
4. **Puntos de seguridad pendientes ANTES de llevar nada a `main`** (resumen; el detalle está en «Punto 50», «Notificaciones por trigger» y «Pruebas DIFERIDAS» de este archivo):
   - **Punto 50 / políticas abiertas:** hoy TODAS las políticas de las tablas de la app siguen en `using (true)` (la llave pública lee y escribe todo). Orden aprobado: 0a (rutas con llave de servicio; hecho en `dev`, NO publicar hasta que
     `SUPABASE_SERVICE_ROLE_KEY`, `INTERNAL_API_SECRET` y `CRON_SECRET` existan en Vercel, Production y Preview) → 0b (llevar `dev` a `main`, pidiendo el OK antes) → cerrar tablas (050d `members` el MISMO día que 0b; luego `invitations`, revocar EXECUTE de
     funciones, el resto). Cerrar cualquier tabla rompe lo que todavía escribe o lee desde el navegador con la llave pública: la pestaña Servicio de `/admin` (services, banda_assignments, service_position_slots, team_tools, tool_templates, checklists,
     cronogramas, notas, service_blocks), `lib/AuthGateContext.tsx` (lee `invitations` y `members`), el Home (lee `invitations` y `banda_assignments`) y `lib/push.ts`. Antes de cerrarlas, rutas del servidor que devuelvan el error (hoy se ignora en silencio).
   - **El recorte por rol es solo de pantalla.** El Home de un líder (también el nuevo de teléfono) se arma en el navegador con lecturas que llegan COMPLETAS (`lib/home/recorteLider.ts`, `resumenLider` calculado en el cliente, `teamMembersFlat`, `miembrosVisibles`);
     `/api/admin/servicios-resumen` exige administrador. Falta una ruta del servidor que filtre por equipo para líderes. Lo mismo con «Con la app» (lee `instalado_pwa_at` de `members`).
   - **Cierre de `banda_assignments` y `team_positions` (migración `050e`, escrita, NO corrida):** son las dos únicas tablas del checklist/nómina abiertas a anon (el resto exige admin; confirmado por Claudia con `pg_policies`). Se corre el MISMO DÍA que 0b (`dev` → `main`) y, en todo caso, ANTES de cargar usuarios reales: en `main` (`d4a47e5`) las rutas `member-portal`, `portal-by-member`, `reminder`, `send-invites` y `chat-notify` leen `banda_assignments` con la llave ANON, y la base es una sola; en `dev` ya usan la llave de servicio. Verificación aparte en `migrations/050e-verificacion.sql` (anon rechazado; simulación de admin, líder y persona sin rol); el reverso se escribe solo si se pide.
     **Líderes, transitorio:** la 050e les da lectura de `banda_assignments` y `team_positions` a NIVEL DE ORGANIZACIÓN (`is_any_team_leader`, igual que `members` en la 050d), sin escritura. Un líder sigue pudiendo leer, con la llave pública y su sesión, la nómina de equipos ajenos; la restricción POR EQUIPO queda pendiente de la ruta de servidor del punto 50 (la misma que filtra el Home del líder). No se promete aislamiento entre equipos hasta entonces.
   - **Notificaciones:** los cuatro triggers siguen APAGADOS a mano y sus funciones apuntan a la app vieja; rotar `INTERNAL_API_SECRET` en tres pasos en esa fase; NO ejecutar `test-schema/enable-notification-triggers.sql` tal cual.
   - **Antes de unir `dev` con `main`:** `git log dev..main` y `main..dev`, simular el merge, averiguar qué versión corre hoy en `main` (la base es una sola; cerrar políticas la puede romper), `CRON_SECRET` en Production,
     `NEXT_PUBLIC_APP_URL` = `https://ancorateams.vercel.app`, URLs de Supabase Auth, y probar en `https` el enlace de acceso (cookie HttpOnly/Secure, Chrome y Safari), que el enlace NO abra `/admin`, y `/api/reminder` sin cabecera = 401.
   - **Backlog de endurecimiento (no hecho):** validación de entrada con zod (y el `update-service` con listas blancas), manejo de errores uniforme, cabeceras de seguridad (CSP, HSTS…), vencimiento de tokens de invitación, límite de peticiones, y Next.js 14.2.3
     tiene una vulnerabilidad conocida (aviso de diciembre de 2025): actualizar es una tarea aparte con riesgo.
4b. **Restaurar posiciones archivadas desde la app** (hoy solo editando `archived_at` en la base): «Archivar posición» (Personas › Equipos › detalle) no tiene deshacer en pantalla; la confirmación no promete restaurar.
4c. **Columna `service_checklist_items.assigned_member_id` sin uso en el modelo por posición** (el checklist se divide por posición, migración 051): queda como legado; el conteo en seco dio 0 ítems en la base, así que no hay relleno que migrar. Evaluar eliminarla más adelante (el checklist de escritorio todavía la usa para «Sin encargado»).
5. **Riesgo conocido: `usePortalUrl` solo sigue a `popstate`.** `app/portal/_components/usePortalUrl.ts` lee `?servicio=&equipo=&cancion=&chat=` dentro de un `useEffect` y al disparar `popstate`; `router.push` NO dispara `popstate`. Hoy ningún código hace `router.push` hacia el propio portal (solo hay `redirect()` del servidor y un `router.replace` en `/portal/[token]/disponibilidad`), así que no falla. Si alguien agrega un `router.push('/portal?servicio=…')` desde dentro del portal, la URL cambiaría y la pantalla no. Arreglo preventivo si hiciera falta: que el hook también siga a `useSearchParams`. Anotado el 26 de octubre de 2026; no se hizo a propósito.
6. **`/admin`: `router.push` hacia la propia página (resuelto el 26 de octubre de 2026).** «Ir a Personas» y «Editar las posiciones del equipo» (Servicio, teléfono) cambiaban la URL pero no la pantalla. Ahora `tab` y la gestión de Personas siguen a la URL cuando cambia por navegación (`pestanaPedida`, `gestionPedida`, `pedidoDeVista` en `lib/admin/urlPestana.ts`, con pruebas que incluyen que nuestras escrituras con `replaceState` no pelean). Capturas del antes en `docs/verificacion-rediseno/admin-url-router-push/`, del después en `.../admin-url-router-push-despues/`.
7. **Herramientas guardadas:** `scripts/verificacion/verificar.sh` (tsc + build del HEAD exacto + las cuatro suites), `scripts/verificacion/construir.sh` (sirve el árbol de trabajo para capturas) y `tests/e2e-menus/` (arnés de menús, capturas por escenario,
   comparación de escritorio y simuladores; ver `tests/e2e-menus/LEEME.md`). Las capturas de las verificaciones están en `docs/verificacion-*` (sin versionar).

## Pruebas DIFERIDAS hasta desplegar a `main` (decisión de Claudia, octubre 2026)

**Contexto confirmado en Vercel:** la rama de producción es `main` (`ancorateams.vercel.app`,
último despliegue a producción: 25 de agosto, commit `d4a47e5` «fundación de seguridad»).
`dev` se despliega como **Preview**, en una dirección de rama protegida con el inicio de
sesión de Vercel: por eso un enlace abierto en incógnito ahí pide una cuenta de Vercel (no es
un error del enlace). La base de datos es UNA sola para ambos. Se acordó seguir adelante y
revisar los enlaces de acceso cuando se despliegue a `main`. **Nada de esto está probado en
`https` todavía.**

1. **Enlace de acceso con el dominio real:** abrirlo en incógnito desde
   `https://ancorateams.vercel.app`: redirige a `/portal` SIN el token en la barra; la cookie
   `ancora-portal` lleva HttpOnly y Secure; probar en Chrome Y en Safari.
2. **Dominio del enlace:** el endpoint de admin debe armar el enlace con el origen REAL de la
   petición (`x-forwarded-host` y `x-forwarded-proto` detrás de Vercel), con
   `NEXT_PUBLIC_APP_URL` solo como respaldo. **NUNCA** `VERCEL_URL` ni `VERCEL_BRANCH_URL`.
   `NEXT_PUBLIC_APP_URL` debe valer `https://ancorateams.vercel.app` en Production. Los
   correos de invitación usan esa misma base: hoy un enlace generado desde Preview apuntaría a
   una dirección protegida. Pequeño, hacerlo antes del punto 50.
3. **El enlace NO abre la administración:** con la sesión de un enlace de acceso, `/admin` y
   `/home` no deben dejar entrar. **VERIFICADO EN LOCAL con la base real (7 de octubre):** en
   incógnito, con la sesión del enlace, `/admin` pidió el inicio de sesión de Google y solo
   entró después de iniciar sesión con la cuenta de propietaria de Claudia. Repetir en `https`
   al desplegar a `main`.
4. **Revocar y vencer** cortan la sesión en la petición siguiente (ya probado con base falsa).
5. **Google en el dominio público:** `https://ancorateams.vercel.app` debe estar entre las URL
   permitidas de Supabase Auth (Site URL y Redirect URLs).
6. **Antes de unir `dev` con `main`:** `git log dev..main` y `git log main..dev`; ¿`dev` contiene
   `d4a47e5`?; simular el merge y listar conflictos. Averiguar QUÉ versión corre hoy en `main`.
7. **Políticas (punto 50):** cerrarlas rompe cualquier versión que use la llave pública. La
   versión actual de `main` podría ser una. Decidir qué hacer con ella ANTES del punto 50.
10. **Prueba real de `/api/reminder` tras desplegar a `main`:** `curl -i https://ancorateams.vercel.app/api/reminder`
    (SIN cabecera) debe responder 401. NO probarla a mano en local: en `next dev` sin `CRON_SECRET`
    la ruta se ejecuta y envía recordatorios reales. Definir `CRON_SECRET` también en `.env.local`
    la deja cerrada en local.
9. **`CRON_SECRET` definido en Production antes de desplegar a `main`** (los crons solo corren allí;
   `/api/reminder` rechaza todo sin esa variable).
8. Migraciones 029 (y 030, si se corre) están en la base compartida: la versión vieja de `main`
   las ignora.

## Limpieza de datos de prueba (la pide Claudia cuando avance; NO antes)

**Hoy** (octubre 2026): las personas con correo `@test.local` (backup anonimizado) y las
`@example.com` creadas a mano **no son de nadie**; Claudia las deja por ahora y sirven para
probar. Las cuentas REALES de esa base son pocas: la de Claudia y las de sus administradores.
Cuando Claudia pida «empezar limpios», el plan es, en este orden:
1. **Respaldo** de la base ANTES de borrar nada.
2. **Vista previa, solo lectura:** cuántas filas se irían por tabla relacionada
   (`team_members`, `team_member_positions`, `banda_assignments`, `invitations`,
   `date_blocks`, `availability`, `messages`, `song_favorites`, `push_subscriptions`,
   `member_access_links`, `member_portal_sessions`, `organization_members`).
3. **Borrar SOLO por dominio** (`test.local`, `example.com`). NUNCA a Claudia ni a los
   administradores reales, ni sus filas de `organization_members`. Un SQL revisado por ella
   antes de correrlo, en UNA transacción.
4. Verificar las cascadas y que queden solo las cuentas reales.
5. Decidir aparte si también se borran los servicios y las canciones de prueba.
No hacerlo mientras se prueben pantallas con esos datos.

---

## Orden del servicio en teléfono: reordenar los ítems (carencia importante · octubre 2026)

**Hoy no se pueden reordenar los ítems del Orden del servicio desde el teléfono.** El reordenar de
escritorio usa arrastre HTML5 (`draggable`, `onDragStart`, `onDrop` en `components/OrdenDelServicio.tsx`),
que **no funciona con el dedo en iOS**, y la fila de teléfono no tiene manija ni botones de subir y bajar.
Quien arma el orden desde el iPhone tiene que borrar y volver a agregar.

**Propuesta (commit aparte, NO incluida en el rediseño de la tarjeta del Orden):**
- Una **manija a la izquierda** de cada fila (zona táctil de 44 px) y `touch-action: none` **solo sobre la
  manija**, para que el scroll de la lista siga funcionando en el resto de la fila.
- Mover con eventos de puntero (pointer events), no con el arrastre HTML5; reordenar al soltar.
- Alternativa accesible: «Subir» y «Bajar» como acciones de la fila (o en la hoja del ítem), para quien no
  puede arrastrar.
- Guardar con la misma ruta de siempre (`PATCH /api/service-blocks` con el nuevo `orden`); sin cambios de
  datos ni de reglas.
- El arrastre de escritorio se queda exactamente como está.

---

## Orden de trabajo

Hacer en este orden y **parar después de cada bloque** para mostrar:

1. ~~Puntos 11 y 12 — paleta y Home.~~ **HECHO**
2. ~~Puntos 1, 2, 3, 4, 9, 10 — arreglos de interfaz.~~ **HECHO** (commit 10d6a0d)
3. **Bloque 3 · Canciones** — puntos 5, 6, 7, 8. El más grande: esquema, parser
   y flujo de creación. Merece una sesión completa.
4. **Bloque 4 · Ajustes de interfaz** — puntos 13, 15, 17, 18, 19. Rápidos.
5. **Bloque 5 · Modelo** — puntos 14 y 16. Roles de organización y tipos de
   servicio. Los dos tocan esquema, van juntos y al final.

---

## Verificación al terminar

```bash
# 1 · ningún ⋯ suelto fuera de un panel o una fila
grep -rn "anc-rowMore" components/ | head -30

# 2 · ninguna acción destructiva fuera de un menú
grep -rniE "eliminar|borrar|trash" components/ --include=*.tsx | grep -v rowMore

# 3 · sin mayúsculas forzadas en títulos
grep -rn "text-transform" app/ components/ --include=*.css

# 4 · sin colores sueltos
grep -rn "#[0-9a-fA-F]\{3,6\}" components/ --include=*.tsx

# 5 · la paleta nueva se está importando en el orden correcto
grep -n "import" app/layout.tsx

# 6 · ningún porcentaje de cumplimiento individual
grep -rniE "cumplimiento|confiabilidad|asistencia.*%|reliability" components/

# 7 · el Home es el mío
grep -rn "anc-bdayToday\|anc-stDot" components/
```

Todos deberían salir limpios o solo con resultados esperados. El 6 tiene que
salir vacío.

---

## Mensaje para pegar

> Lee `docs/PENDIENTES-code.md` completo. Son 12 puntos acumulados.
>
> Instala tal cual, sin modificarlos:
> `app/ancora-tokens-v4.css`, `app/home.css`, `components/home/Home.tsx`.
> El CSS se importa desde `app/layout.tsx` en el orden que indica el punto 11.
>
> Trabaja en el orden de la sección «Orden de trabajo» y **pará después de cada
> bloque** para mostrarme antes de seguir. No hagas los 12 puntos de una.
>
> No reimplementes `chords.ts` ni `parseChart.ts`. No agregues porcentajes de
> cumplimiento individual. No escribas JSX de las pantallas que vienen como
> componente.
>
> Al terminar cada bloque, corre los greps de la sección de verificación y
> muéstrame la salida.

---

## Quitar a alguien del equipo con servicios próximos (noviembre 2026)

**Problema:** `POST /api/lider/equipo` con `quitar` (y, igual, el administrador en `TeamsAdminPanel.tsx`) borra solo `team_member_positions` y `team_members`. Dejaba colgando las asignaciones en servicios próximos (`banda_assignments`) y sus convocatorias (`invitations`), y el cron de recordatorios (`app/api/reminder/route.ts`, el bloque de «aceptación pendiente») toma toda invitación `pendiente` con `sent_at` de un servicio futuro sin mirar si la persona sigue en el equipo: le seguía mandando correo y push diarios.

**Opción A, APLICADA (rama `lider-quitar-bloqueo`):** la ruta responde 409 y no escribe nada si la persona tiene, en servicios con la convocatoria abierta, una asignación en una posición DE ESE EQUIPO o una convocatoria DE ESE EQUIPO. El equipo sale de la fila del integrante, nunca del pedido. El mensaje dice cuántas y en qué servicios (fecha y título, hasta 5 y «y N más») y «Pide a quien administra que lo resuelva». Lo de otros equipos, de otras organizaciones y lo pasado no cuenta (`lib/lider/proximos.ts`).

**Opción B, PARA DESPUÉS DE LA ETAPA 3 (decisión de Claudia):** limpiar con confirmación (liberar sus posiciones y cancelar sus convocatorias de ese equipo en servicios abiertos, y recién entonces sacarla). Solo con una **función SQL atómica** que se entrega para revisar ANTES (`security definer`, solo `service_role`, con bloqueo de fila y recomprobación final, como `cambiar_convocatoria`): en una sola transacción, `banda_assignments.member_id = null` en las posiciones de ese equipo, las convocatorias confirmadas pasan primero a «pendiente» (el trigger `release_superseded` libera a quienes esa confirmación había desplazado por conflicto) y se borran las de ese equipo, y se borran sus posiciones y su fila de `team_members`. Es una ampliación de lo que el líder puede escribir (`banda_assignments` e `invitations` de SU equipo): necesita el OK explícito de Claudia.

**Cron (rama `lider-cron-membresia`, en vista previa, a `main` solo con el OK de Claudia):** `app/api/reminder/route.ts` ignora las invitaciones de personas sin fila en `team_members` del `team_id` de la invitación, en sus dos bloques (el de «mañana es el servicio» y el de «aceptación pendiente»); los ensayos (sin equipo) quedan igual. Solo REDUCE envíos: nunca agrega destinatarios, mensajes ni escrituras. Si la consulta de pertenencia falla, OMITE los recordatorios del día, responde 500 y deja un error muy visible en los registros de Vercel (`[recordatorios] ¡ERROR!`); no envía como antes. Lo omitido no marca `last_reminder_at`, así que se reanuda si la persona vuelve al equipo. Después del despliegue, mirar en los registros el conteo `[recordatorios] N invitaciones omitidas` del siguiente cron. No se prueba contra producción (el cron envía correos y push reales).

## Migración 052 aplicada (2026-11-02): los líderes ya no escriben team_members ni team_member_positions

La 052 (`migrations/052-lideres-sin-escritura-en-su-equipo.sql`, verificación en `052-verificacion.sql`) eliminó «team leaders write own team_members» y «team leaders write own team_member_positions» (migración 023, paso 7), que dejaban a un líder cambiar `is_leader` y agregar personas o posiciones a su equipo desde el navegador. Creó dos políticas de SOLO LECTURA con la misma condición (`is_team_leader`) porque el Home del líder lee esas tablas con su sesión y no tenía otra política de lectura. Los administradores siguen escribiendo por «org admins write …» (`is_org_admin`). Verificada por Claudia: el líder no cambia `is_leader`, no agrega personas ni posiciones, sigue leyendo su equipo y el administrador sigue escribiendo (V1 y V3 en OK; V2, que no queda ninguna política de escritura de líder en ninguna tabla, pendiente de confirmar).

## Etapa 3 del líder: Personas (noviembre 2026, rama `lider-etapa3-personas`)

El menú inferior del líder (solo teléfono) pasa a Home, Servicios, Personas y Mi espacio. `/home/personas` le muestra SU equipo (nombre, posiciones, teléfono y correo; solo iniciales, nunca la foto `avatar_url`) y los demás equipos plegados en «Solo lectura» con nombre y posiciones (sin ids, teléfono, correo ni nacimiento). Escribe por `/api/lider/equipo` de la etapa 2 (agregar una persona que YA existe, quitar con el bloqueo de servicios próximos, cambiar posiciones); NO crea personas, no toca líderes, roles ni datos personales. Rutas nuevas de solo lectura: `GET /api/lider/personas` y `GET /api/lider/personas/buscar` (máximo 30, solo id, nombre y apellido, al menos 2 letras, comodines de LIKE escapados). El selector de «Equipo» de Servicios usa la misma búsqueda: `GET /api/lider/equipo` ya no entrega la lista de personas, así que ninguna ruta del líder la entrega completa. NO incluye la opción B de «quitar» (limpiar con confirmación), que sigue pendiente y solo con una función SQL atómica entregada antes para revisar.

## Autoalojar la fuente con `next/font/local` (opcional, NO ahora)

El `next build` baja la fuente de Google Fonts (`next/font/google`) y a veces falla por la red (dos veces en un día: `TypeError … reading '1'` en `@next/font/dist/google/loader.js`; el reintento pasa). Mientras tanto, `scripts/verificacion/verificar.sh` repite UNA sola vez el build y solo si el error es exactamente esa descarga (`scripts/verificacion/es-error-de-fuentes.sh`); cualquier otro error falla a la primera. Quitar la dependencia de Google con `next/font/local` (archivos de la fuente dentro del repositorio) evitaría el fallo y las llamadas externas, pero NO se hace ahora: puede cambiar píxeles (métricas y renderizado de la fuente). Si se hace, con capturas antes y después a 390 y 360 (claro y oscuro) y escritorio y tablet idénticos.

## Etapa 4 del líder: servicio en el teléfono y Resumen (noviembre 2026, rama `lider-etapa4-resumen`)

- **Menú del líder:** Home, Servicios, Personas y Resumen. «Mi espacio» ya no está en el menú (queda «Modo Usuario» arriba). Ruta nueva `/home/resumen` (solo teléfono) y `GET /api/lider/estadisticas?equipoId=&periodo=mes|3m|anio` (solo lectura, solo equipos que lidera, también para un administrador).
- **«Sirvió»:** servicio ya pasado (fecha anterior a hoy en America/Santiago) con invitación **confirmada** en ese equipo y la persona **todavía asignada** a una posición de ese equipo. Servicios del período = pasados con al menos una asignación del equipo.
- **Ensayos:** SÍ se distinguen en la base (`services.tipo = 'ensayo'` y `kind = 'rehearsal'`). Hoy cuentan igual si el equipo tuvo asignación en ellos (`INCLUIR_ENSAYOS = true` en `lib/lider/estadisticas.ts`). Pendiente de Claudia: decidir si el Resumen debería excluirlos o separarlos; cambiarlo es una línea.
- **«Última vez» y «Aún sin servicios»:** se mira hacia atrás 400 días (no solo el período, para que «Este mes» no marque a casi todos como inactivos). Quien sirvió por última vez hace más de 400 días sale como «Aún sin servicios».
- **Persona que sirvió y ya no está en el equipo:** no sale en la lista ni en «personas que sirvieron» (sus cupos sí cuentan en el %).
- **Lecturas:** `banda_assignments`, `service_position_slots`, `invitations` y `members` se leen en trozos de 60 ids y páginas de 1000 (PostgREST corta cada respuesta en 1000 filas); `services` se pide con `.range(0, 999)`: bastan unos 150 servicios en 400 días, pero con muchos ensayos o varias reuniones por semana habría que paginar también esa lectura.
- **«Bloqueó este día» en la ventana de asignar:** deshabilitado SOLO en la pantalla; `/api/lider/asignar` no cambia y no lo impide (igual que en administración, donde solo se avisa). Si se quiere impedir de verdad, es un cambio aparte en el servidor.
- **Doble defensa del bloqueo:** la consulta ya filtra por equipos que lidera y `armarEquipos` vuelve a filtrar; una mutación de una sola capa no la detecta la prueba (las dos juntas sí).

## Dónde viven hoy las migraciones 052 y 053a-c (actualizado el 2026-11-04)

- **052** (`migrations/052-lideres-sin-escritura-en-su-equipo.sql` y su verificación): ya está en `main` y en `dev` (llegó con la etapa 2, commit `1cedab2` dentro de `c37d29a`). Aplicada y verificada en la base.
- **053a, 053b y 053c** (`migrations/053a-*`, `053b-*`, `053c-*`, con sus verificaciones) y las notas de PENDIENTES sobre ellas (fases A, B y C de la seguridad de `services`, `service_blocks` e `invitations`, otras tablas abiertas, el estado intencional «RLS sin políticas: acceso solo por servidor» y la política de Storage «miembros leen adjuntos de canciones»): viven SOLO en la rama `cerrar-services-invitations` (commit `451632e`). Las tres están aplicadas y verificadas en la base de producción, pero **no están en `main` ni en `dev`**. Se suben a `main` y `dev` junto con la fase B, que sale de un `main` posterior.
- **Corrección del 2026-12-13 (con el `pg_policies` vivo del 12-dic):** lo de arriba de que 053 «cerró `invitations`» es **solo la ESCRITURA**. En la base viva `invitations` tiene una única política, «public read invitations» (SELECT, `{public}`, `using (true)`), y ninguna de escritura: la llave pública sigue leyendo TODAS las columnas, incluido `token`. `services` («public read services») y `service_blocks` («public read blocks») también siguen con lectura pública. La lectura NO está cerrada. El plan para cerrarla (columnas explícitas sin `token` → `main` → migración de privilegios) está en `docs/plan-seguridad-invitations-2026-12-13.md`. Decisión de Claudia (2026-12-13): **no rotar los tokens ahora** (rompería enlaces ya enviados y sesiones del portal); se reconsidera solo ante señales de uso indebido.

## Líder · etapa 1b: cerrar la lectura amplia del líder (PRIORIDAD SIGUIENTE · octubre 2026)

**Dónde estamos:** la etapa 1 (rama `lider-menu-servicios`) da al líder un menú de 3 ítems (Home, Servicios, Mi espacio) y «Servicios» servido por `/api/lider/*`, con el recorte hecho en el servidor: de los equipos ajenos solo nombre, posición, nombre de la persona y «Confirmó» / «Sin responder» (nunca «Declinó», teléfono, correo, nacimiento, motivos ni bloqueos). **Eso vale en la pantalla nueva; no es una frontera de seguridad.** Hoy las políticas «lideres leen members» (050d) y «lideres leen banda_assignments» (050e) dejan a un líder leer TODA la organización desde el navegador, y el Home del líder sigue leyendo `members`, `invitations` y `banda_assignments` desde el navegador y recortando en pantalla (`lib/home/recorteLider.ts` lo dice).

**Orden decidido (después de la prueba de Claudia con una cuenta de líder):**
1. **Mover el Home del líder al servidor:** una ruta (`/api/lider/home` o similar) que devuelva ya recortado lo que el Home necesita (su(s) equipo(s), cumpleaños de sus equipos, respuestas y carga de sus equipos), con la llave de servicio, la persona y la organización desde la sesión, el mismo 403 genérico y `Cache-Control: no-store`. Lista blanca de campos con prueba propia.
2. **Migración de endurecimiento (se entrega ANTES para revisar, no se corre sola):** «lideres leen members» → un líder lee solo a las personas de SUS equipos (y su propia fila); «lideres leen banda_assignments» → solo las posiciones de SUS equipos; mirar `invitations` con una consulta de solo lectura y hacer lo mismo si hoy un líder las lee completas. Los datos de otros equipos solo salen por las rutas del servidor. No abre ninguna tabla a anon.
3. Recién ahí, dar el rol de líder a más personas sin que la lectura amplia sea un hueco.

**Etapas siguientes de la vista del líder (cada una con su OK):** Personas y Canciones en el menú; «Asignar personas» con `POST /api/lider/asignar` (el servidor deriva el equipo de la POSICIÓN, exige `is_team_leader` de ese equipo o administrador, valida que la persona sea de ese equipo y que el servicio no esté cerrado, escribe con la llave de servicio y responde el mismo 403) y, como segunda barrera, una política de escritura de líder acotada a las posiciones de su equipo; avisos a las personas asignadas (hoy apagados) aparte.

**Decisiones ya tomadas:** `is_team_leader` no hereda a los equipos hijos (el administrador de un equipo sí hereda por `is_team_admin`); en equipos ajenos nunca se muestra «Declinó».

**Próximo ajuste de la vista del líder (octubre 2026):** en «Servicios» del líder, un «Declinó» por `superseded_by` (la persona confirmó en otro equipo del mismo horario) debe mostrarse como «Sin responder», no como «Declinó». Hoy `lib/lider/servicioLider.ts` muestra «Declinó» para cualquier invitación declinada del equipo del líder. Se corrige junto con la prueba de la lista blanca de estados. **La etapa 1b (Home del líder al servidor y luego la migración de endurecimiento) sigue siendo la prioridad siguiente.**

## Arnés del navegador de «acordes sobre la letra» (baja prioridad · 6 nov 2026)

`tests/e2e-menus/acordes-sobre-letra.js` ya espera con sondeo (15 s / 100 ms), reintenta el caso hasta 2 veces como AVISO y dice en qué paso se cortó (commit `8b82a37`). En 10 corridas seguidas, 4 mostraron avisos de reintento y ninguna terminó en falla; ninguno fue del editor. Quedan dos arreglos solo de arnés, sin tocar la app:

1. **Confirmar la navegación:** tras cada `Page.navigate`, esperar a que `location.pathname` sea el esperado y reenviar la navegación una vez si en 5 s no llegó (hoy, a veces la página se queda en `/portal/t65` en vez de pasar a `/admin?tab=canciones`). Con eso se puede quitar la pausa fija de 600 ms.
2. **`tests/e2e-menus/cdp.js` (`lanzar`):** si Chrome no responde en el puerto de depuración o no hay pestaña de tipo página, reintentar la lectura y esperar a que se libere el puerto antes de lanzar (hoy falla con `Cannot read properties of undefined (reading 'find')`).

## Editor móvil v2: el guardado empareja las secciones por POSICIÓN (riesgo aceptado · 8 nov 2026)

**Qué pasa:** `planificar` (`lib/admin/guardarAcordes.ts`) reutiliza la fila de sección número `i` para la sección `i` del texto nuevo (actualiza su `code` y su `name`). El arreglo (`songs.default_arrangement`, `{sectionId, label, repeat}`) y el lector resuelven por `sectionId`. Si se **inserta o se borra una sección en medio**, las filas se corren: una entrada del arreglo puede quedar apuntando a otro contenido. Cambiar el tipo, el nombre o el número de una sección EN SU LUGAR no corre nada y es seguro. Ya pasaba al editar el texto; el editor v2 lo hace más fácil (botones «+ Verso…», «Borrar sección»).

**Medido el 8 nov 2026 (consulta de solo lectura que corrió Claudia):** `canciones_con_arreglo = 1` y `con_acordes_formato_2 = 0`. Hay 1 canción con arreglo y ninguna tiene acordes en formato 2, así que hoy nada se rompe. Claudia aceptó el riesgo.

**Mientras tanto:** en la canción que tiene arreglo NO se deben insertar ni borrar secciones en medio con el editor móvil (sí se puede editar su letra, sus acordes y cambiar tipo o nombre en su lugar). Si el número de canciones con arreglo y acordes en formato 2 deja de ser 0 (volver a correr la consulta), esto deja de estar aceptado.

**Salida cuando haga falta:** emparejar las secciones por **código** en vez de por posición: cada sección del texto nuevo reutiliza la fila activa con el mismo `code` (los códigos que solo existen en lo nuevo crean fila; las filas cuyo código ya no está se dan de baja con `__`, como hoy; nada se borra y la variante vieja sigue pasando a «Respaldo ·»). Pruebas: insertar y borrar en medio con el arreglo intacto, renombrar, códigos repetidos (`-2`), más mutaciones. Cuidado: el código se deriva del nombre (`codigoDeSeccion`), así que renombrar una sección cambia su código y habría que decidir qué fila corresponde (por ejemplo, por posición cuando el código no aparece en ninguna otra parte).

Consulta para volver a medirlo (solo lectura): ver el mensaje del 8 nov 2026 de esta sesión; cuenta canciones con `default_arrangement` no vacío y, de ellas, las que tienen una sección activa (`code` sin `__`) con una variante viva (`label` sin `Respaldo · ` ni `Nuevo · `) en `formato = 2`.

**Actualización 9-10 nov 2026 (rama `endurecimiento-editor-acordes`, sin mezclar a main):** el 8 nov este riesgo se materializó en «All Hail King Jesus» (el editor reescribió código, nombre y orden por posición y dio de baja una sección que el arreglo usaba). La rama agrega: oferta de «Cargar desde las secciones guardadas»; resumen antes de guardar; confirmación explícita (`confirmarArreglo`, 409 del servidor) si el guardado desactiva o cambia de tipo una sección del arreglo; aviso en la ficha; respaldo de `songs.letra` y `tono_original` (migración 055, sin aplicar); y guardar solo las secciones que cambiaron. **El emparejamiento sigue siendo por posición**: lo que cambió es que ya no ocurre sin avisar. La salida de fondo (emparejar por código) sigue pendiente.

## «Nueva canción» (teléfono): lo que quedó fuera del paso A (10 nov 2026, rama `nueva-cancion-flujo`)

- **«Prefiero pegar la letra completa» (C4):** fuera de alcance de este flujo. Hoy el editor ya acepta pegar la letra en el modo Texto; falta el atajo de la maqueta que arma las secciones al pegar. Se decide aparte.
- **`archived_at` no se respeta en catálogo, ficha ni setlists (hallazgo, sin cambiar):** `songs.archived_at` solo se filtra en el panel «Canciones» del administrador (`CancionesPanel.tsx`, `.filter(s => !s.archived_at)`). NO se filtra en `/api/all-songs` (el catálogo de los músicos; su lista de columnas ni incluye `archived_at`), en `/api/portal/cancion` (la ficha) ni en los selectores de setlist (`app/admin/page.tsx` carga `select('*')` y los pasa tal cual). Una canción archivada sigue viéndose para los músicos y se puede poner en un setlist. Es lo que dice el código; no se midió con datos. Queda para decidir aparte (el filtro de borradores, `publicada`, es independiente y ya está).
- **El alta de un bloque de setlist no comprueba `publicada` en el servidor:** `app/api/service-blocks` valida que la canción sea de la organización, no que esté publicada. Hoy el único camino son los selectores (que ya no ofrecen borradores). Si algún día hay otra entrada, habría que comprobarlo ahí.
- **El enlace de YouTube de «Más datos» no se comprueba al crear** (el formulario de edición sí lo comprueba al guardar). Se revisa cuando se edite la canción.

## Ficha del admin en teléfono: ideas futuras del tablero «Canción · Móvil · Detalle» (12 nov 2026, rama `admin-movil-diseno`)

El tablero trae tres cosas que **no son funciones que existan hoy**; la ficha se rediseñó SIN ellas (decisión de Claudia, 12 nov 2026). Quedan como ideas, cada una con su propio diseño y OK:
- **«Agregar a servicio»** (botón principal de la ficha): hoy una canción se agrega a un servicio desde el Orden del servicio (hoja de canción), no desde la ficha.
- **«Transponer»:** hoy el tono de una canción en un servicio se elige en el servicio (`service_blocks.tono`) y el músico previsualiza tonalidades en su lectura («Previsualizar tonalidad»); la ficha del admin no transpone.
- **«Usada N veces · Última vez: …»:** hoy solo existe la fecha de la última vez que se tocó (lista de canciones, «Tocada el …»). El conteo de usos necesitaría una consulta nueva sobre `service_blocks`.

## Estructura de «Nueva canción»: plegar las repeticiones en la lectura del músico (12 nov 2026, rama `estructura-cancion`)
La lectura del músico (C3) repite la letra COMPLETA en cada aparición de una sección (V1, V2, C, V1, V2, C, Bd, V3, C = 9 bloques; el coro sale tres veces). Idea para después: **plegar las repeticiones** (la primera aparición completa y las siguientes como una línea «Coro (repite)» que se despliega al tocarla), para que la pantalla no se alargue. Decisión de Claudia (12 nov): por ahora la lectura repite la letra completa. Tocaría `lib/portal/acordesCancion.ts` (marcar el paso como repetición) y `HojaAcordes.tsx`.

## Estructura de «Nueva canción»: lo que falta después de S6 (14 nov 2026, rama `estructura-ui`)
S0 a S6 están hechos (lectura, lógica, servidor, tira, hoja «Agregar a la estructura», menú del círculo, «Eliminar sección» y «Renombrar»). Falta:
- **RESUELTO (etapa 6 de canciones en el teléfono, rama `canciones-movil`, dic 2026) — S7 · estructura editable en canciones con arreglo propio.** Hoy, con un arreglo propio guardado, la tira se muestra de solo lectura y el menú y la hoja salen apagados con aviso (el servidor no pisa un arreglo existente). Hace falta una operación del servidor que reemplace el arreglo de forma segura (comparando el valor leído, como el resto del guardado) y decidir con Claudia qué pasa con las entradas que ya no encajan. Solo con su OK.
- **F · editar datos y tira en canciones ya guardadas.** El editor de canciones existentes (no `nueva`) no tiene tira de estructura ni ventana de datos; es el paso F del flujo «Nueva canción».
- **G · escritorio.** Nada de esto existe en escritorio (el escritorio no cambió en ningún paso).
- **Retiro de `lib/arregloCancion.ts`.** Sin uso en la app desde S5 (`conRepeticion`, `repeticionesDeLasPartes`, `arregloParaGuardar`, `Repeticiones`); solo lo ejercitan las pruebas del paso D y el servidor sigue aceptando el campo `arreglo` y usando `REPETICION_MAX`/`claveDeParte`. Al retirarlo: mover `claveDeParte`, `repeticionEntre` y `REPETICION_*` a `lib/estructuraCancion.ts`, quitar el campo `arreglo` del servidor (con su prueba) y las pruebas del paso D que solo cubren lo retirado.
- **Eliminar y renombrar desde el modo Acordes.** El menú de la sección (tocar su nombre en el modo Acordes) también borra y cambia de tipo, pero no pide confirmar ni remapea la estructura: con dos partes de igual nombre las referencias pueden correrse. Conviene que ese menú use las mismas funciones (`eliminarSeccion`, y la de renombrar de S6-B) o se retire en el flujo de canción nueva.
- **RESUELTO (etapa 6: subir o bajar pasa de largo hasta la primera distinta) — Mover entre iguales.** «Mover» ‹ › se apaga si la vecina es la misma parte; para mover un coro entre dos coros hay que mover el otro.

## ANTES DE MEZCLAR dev A main: sacar el panel de diagnóstico del viewport (21 nov 2026, rama `dev`)

**Qué es:** un panel de depuración (`components/DiagnosticoViewport.tsx`, `lib/diagnosticoViewport.ts`) que se enciende con `?debug=viewport` o con 5 toques seguidos sobre el título de «Perfil», y muestra en vivo `innerHeight`, `visualViewport`, el menú inferior, `.statusFade`, `--safe-top`, si la app está instalada y las hojas abiertas. Sirve para ubicar el fallo de las hojas y del menú inferior en el iPhone instalado.

**Regla:** el panel debe **sacarse o quedar totalmente inerte antes de mezclar `dev` a `main`**. Hoy, en `main`, ya no se dibuja (el código decide por la rama con `NEXT_PUBLIC_ANC_RAMA`, que sale de `VERCEL_GIT_COMMIT_REF` en `next.config.js`), pero el código sigue dentro del paquete y el título de Perfil sigue contando toques. Lo correcto es quitarlo del todo.

**Cómo sacarlo (un solo commit, con tag previo y `verificar.sh` en 0):**
1. Borrar `components/DiagnosticoViewport.tsx` y `lib/diagnosticoViewport.ts`.
2. En `app/layout.tsx` quitar el `import` y la línea `<DiagnosticoViewport />`.
3. En `app/portal/_components/perfil/Perfil.tsx` quitar el `import { toqueEnTitulo }` y los dos `onClick={() => { toqueEnTitulo() }}` de los `<h1>`.
4. En `next.config.js` quitar la clave `env: { NEXT_PUBLIC_ANC_RAMA … }` y su comentario.
5. Borrar `tests/portal/diagnostico-viewport.test.js` y `tests/e2e-menus/diagnostico-viewport.js`, y quitar `node tests/portal/diagnostico-viewport.test.js` de `test:portal` en `package.json`.
6. Quitar de `localStorage` la clave `anc-debug-viewport` no hace falta (solo existe en teléfonos donde se encendió) y no se lee más.
7. Esta nota se borra con ese commit.

**Si el arreglo del viewport ya salió de lo que muestre el panel,** va en su propio commit antes de sacar el panel, con sus pruebas.

## Panel de diagnóstico del viewport: se queda en la mezcla a main (decidido el 29 nov 2026)

**Decisión:** `dev` se mezcla a `main` CON el panel dentro (inerte en `main`: `decidirDiagnostico` lo apaga si `NEXT_PUBLIC_ANC_RAMA` es `main`, cubierto por `tests/portal/diagnostico-viewport.test.js`). No se retira hasta tener las capturas del iPhone.

**Condición de retiro:** cuando Claudia entregue las capturas del iPhone instalado (hojas, franja superior y menú inferior) y el fallo del viewport quede resuelto o descartado. Entonces: un commit (con tag previo y `verificar.sh` en 0) que siga los pasos de la nota «ANTES DE MEZCLAR dev A main» de más arriba, más las dos menciones sueltas en `tests/portal/personas-tarjetas.test.js` y `tests/e2e-menus/inventario-botones.js`; y borrar esta nota y aquella. Si el arreglo del viewport sale de lo que muestre el panel, va en su propio commit antes del retiro.

**Qué muestra (revisado el 29 nov 2026; solo lee, no escribe nada en la página):** medidas de pantalla en píxeles (`innerHeight`, `visualViewport` alto/desplazamientos/escala, desfase), `bottom` del menú inferior, alto de `.statusFade`, `--safe-top` y `env(safe-area-inset-top)`, si la app está instalada (`standalone`), número de hojas abiertas y `top`/alto/opacidad/`bottom`/`maxHeight` de la primera, `scrollY` y alto de la página, la ETIQUETA HTML del elemento con foco (p. ej. `input`, nunca su contenido), el nombre del último evento del viewport y la rama (`main`/`dev`/`local`).
**Qué NO muestra ni toca:** ni tokens ni llaves, ni correos, ni ids de usuario o de servicio, ni textos de la app, ni URL ni parámetros de la página, ni cookies. No hace peticiones de red. Lo único que guarda es la clave `anc-debug-viewport` = `1` en `localStorage` del propio teléfono. «Copiar» solo pone en el portapapeles esas mismas filas de números (y la posición del panel). Lo encienden `?debug=viewport` o 5 toques seguidos en el título de Perfil; el mismo enlace sin la rama `main` es lo único que lo activa.

## Chats por sala: en pausa (25 nov 2026)

Chats por sala: en pausa. Hoy messages sigue abierta al rol público (lectura y escritura): cerrarla antes de abrir la app a usuarios reales.

El plan (`docs/plan-chats-por-sala.md`) y sus SQL (`docs/plan-chats-por-sala/`, a propósito fuera de `migrations/`) quedan versionados con la marca «EN PAUSA desde 2026-11-25: no ejecutar». Nada de eso está corrido y el código de los chats no cambió; la única obra de chats en curso es el ajuste visual de la lista y de la conversación (solo teléfono).



## Recorte de herramientas por entorno: en el administrador de escritorio y en `/home` es solo de interfaz (2 dic 2026, rama `dev`)
**Pendiente de seguridad, junto al recorte de datos por rol en servidor.** En producción (`main`) solo están encendidas Setlist y Checklist (`lib/portal/herramientas.ts`; variable `NEXT_PUBLIC_TOOLS_ENABLED`, que Claudia pone en Vercel al final). Dónde manda el servidor y dónde no:
- **Con candado en servidor (404 antes de leer o escribir):** `/api/lider/horario`, `/api/lider/notas`, `/api/lider/herramientas` (rechaza tipos apagados), `/api/admin/checklist`, `/api/portal/checklist` y `/marcar`. `armarPortal` y `/api/lider/servicio` no mandan las herramientas apagadas ni el cronograma.
- **Solo de interfaz (SIN candado en servidor):** el administrador de escritorio (`/admin`) y `/home` escriben directo a Supabase con el cliente del navegador y RLS (`ChecklistTool`, `ScheduleTool`, `FreeTextTool`, `OrdenDelServicio`, `team_tools`). Ahí lo apagado solo se esconde (se filtra `teamTools` al cargar y se bloquean «Añadir» y las plantillas por defecto). Quien conozca la API de Supabase y tenga sesión de administrador podría escribir en las tablas de lo apagado.
- **Cerrarlo de verdad** exige pasar esas escrituras por rutas `/api` (o RLS por entorno), junto con el recorte de datos por rol en servidor que ya está pendiente. No se hizo: sin migraciones y sin escrituras nuevas en esta etapa.
- **Sin candado a propósito:** `/api/service-blocks` y `/api/setlist-notify` (Setlist; `service-blocks` también lo usa la biblioteca de Canciones para el tono por servicio, que queda siempre disponible).
- Los datos de las herramientas apagadas no se tocan: siguen en la base y reaparecen al encenderlas.


## Rendimiento: tanda 1 hecha; lo demás va DESPUÉS del merge (2 dic 2026, rama `dev`)
Diagnóstico: `docs/diagnostico-rendimiento-2026-12-02.md`. **Tanda 1 hecha** (tag previo `pre-tanda1-rendimiento-2026-12-02`): cliente de Supabase bajo demanda, fondo de `/login` en WebP y sin la dependencia `motion`. **`dev` queda CONGELADO** hasta la prueba en iPhone y el merge, salvo correcciones de errores.
- **Corrección al diagnóstico (B1):** además de `Perfil` y `PortalLogin`, el layout raíz (`AuthGateProvider` y `findMemberByEmail`) importaba el cliente de Supabase de forma estática y lo metía en TODAS las rutas. Se arregló también: sin eso el ahorro era cero. Un test (`tests/portal/supabase-bajo-demanda.test.js`) vigila el recorrido del layout y `app/portal`.
- **Antes/después (Slow 4G, CPU ×4, simuladores):** `/portal` contenido visible 5,3 s → 2,6 s, JS 270 → 202 KB, bloqueo del hilo (TBT) 2 220 → 291 ms; `/login` carga 4,0 → 2,2 s, imágenes 504 → 162 KB; `/admin` sin cambio de JS (354 KB).
- **NO hacer antes del merge (servidor/red/datos):** tanda 0 (medir con `Server-Timing`, correr la consulta de tamaños e índices del informe), B2 (Inicio del portal sin esperar 4 etapas), B3 (`armarPortal`: rondas en serie, ventana de fechas), B4 (middleware con `auth.getUser()` en cada petición), B5 (sondeo del chat), B6/B7 (dividir el código del portal y el admin), B12/B13 (índices y ventanas de fechas). B8 (CSS por ruta) y B10 (importaciones dinámicas de herramientas) no se recomiendan.
- **Sin hacer a propósito (red):** caché larga (`immutable`) para `bg-ancora-1280.webp` y `bg-ancora-1920.webp` (hoy `max-age=0`, igual que el JPG anterior); va con la tanda de red.


## Prioridad antes de usuarios reales (2 dic 2026, acordado con Claudia al aprobar el plan de merge)
**Estas dos cosas son prioridad ANTES de abrir la app a usuarios reales** (el merge `dev` → `main` no las cambia):
1. **Vulnerabilidad conocida de Next.js** (aviso de diciembre de 2025; `main` y `dev` en `next@14.2.3`): actualizar es una tarea aparte, con su propio riesgo y pruebas.
2. **Cierre de la tabla `messages`** (hoy abierta al rol público, lectura y escritura; ver «chats por sala», en pausa): migración con `organization_id` y RLS por sala/organización antes de cargar usuarios reales.
Plan de merge: `docs/plan-merge-main-2026-12-02.md` (§8 lo repite).

## Equipos en tarjetas (teléfono) — pendientes que dejó (2 dic 2026)
1. **PRIORIDAD antes de usuarios reales — `is_any_team_leader` no mira `archived_at`.** Quien lidera SOLO equipos archivados conserva el acceso a /home. Archivar un equipo (soft delete, `teams.archived_at`) no le quita el acceso a su líder. Es una función de la base: tarea aparte, con migración y prueba (no se tocó aquí).
2. **No hay pantalla para restaurar equipos archivados.** «Archivar equipo» solo oculta; volver a mostrarlo hoy exige SQL (`update teams set archived_at = null`). Pantalla de «Archivados» pendiente de diseño.
3. **Código viejo del teléfono sin borrar.** En `components/TeamsAdminPanel.tsx` la lista de equipos del teléfono de antes (campo suelto «Agregar equipo», flechas ↑↓ por fila, `moveTeam`, `newName` en teléfono) quedó en su sitio, sin uso en teléfono (la rama `if (telefonoYa)` devuelve `EquiposTelefono` antes). Limpiar en otra tanda, con el escritorio comparado píxel a píxel.
4. **«Líderes (opcional)» ya no está al crear un equipo en teléfono** (decisión de Claudia, Paso 0): los líderes se asignan dentro del equipo. Escritorio conserva el campo.
5. **«Editar equipo»** (menú ···) abre el detalle del equipo, donde ya están el nombre y el color; no hay una hoja de edición propia.
6. **Duplicados de `sort_order`:** `planOrden` (lib/admin/ordenEquipos.ts) los renumera en memoria al ordenar; no se corrigió ningún dato de producción.

## Hoja «Agregar integrante» (teléfono) — notas (2 dic 2026)
- La hoja solo existe en teléfono; el desplegable «Buscar o crear persona…» de escritorio sigue igual. Otros selectores (AssignPicker, AdminServiceView:432, AdminsPanel) NO se tocaron: pendiente de decidir con Claudia (inventario en el informe del Paso 0).
- En teléfono la lista va en orden alfabético y ya no marca «Sin equipo» ni pone primero a quien no tiene equipo (el escritorio sí lo hace). Si se echa de menos, es una línea en `components/TeamsAdminPanel.tsx` (orden de `personas`).
- «Crear persona nueva» cierra la hoja y abre el alta de siempre; al terminar, la persona queda agregada al equipo (como antes), sin volver a abrir la hoja.
- `agregarVarias` agrega de una en una (cada una con `addToTeam`) y refresca una vez al final; no es transaccional: si falla a la mitad, las anteriores quedan agregadas y el aviso lo dice.

## Detalle de equipo (teléfono) — notas y pendientes (4 dic 2026)
- **Código viejo sin borrar.** En `components/TeamsAdminPanel.tsx` el detalle de antes (migas, tarjeta de Ajustes, tabla de integrantes) sigue en la rama `: (<>…</>)` de `{telefonoYa ? <DetalleEquipoTelefono/> : …}`; ahora solo lo usa el escritorio. Limpiar los restos `telefonoYa` de esa rama después.
- **Escritorio sigue como estaba:** `removeRow` (sacar del equipo) y `toggleLeader` no piden confirmación ni revisan si la escritura tocó filas; el teléfono sí (`quitarDelEquipoTelefono`, `cambiarLiderTelefono`). Si se quiere lo mismo en escritorio, es un cambio aparte.
- **Quitar del equipo no toca los servicios:** borra la fila de `team_members` (y en cascada sus posiciones), pero la persona sigue en las listas de servicios próximos (`banda_assignments`, invitaciones) hasta que alguien la cambie allí. El texto de la confirmación lo dice.
- **Confirmación sobre una hoja:** `HojaBase` y `VentanaCentrada` usan `history.pushState`/`popstate`; al descartar una confirmación abierta SOBRE una hoja, la hoja de abajo también se cierra. En el detalle se evita cerrando la hoja antes de preguntar (quitar del equipo, archivar posición). Arreglo de fondo (aparte): que `HojaBase` ignore el `popstate` si `history.state` todavía lleva su marca.
- **Filas de 56 px:** `.opcion`, `.agFila` y `.ordenFila` pasaron de `3.5rem` a `max(56px, 3.5rem)` (a 390 px medían 47,6 px porque el rem escala): también cambian el menú «···» de Equipos y la hoja «Agregar integrante».
- **Líder** es `team_members.is_leader` por equipo (no `team_admins`). Con la ficha «Líderes» elegida, «+ Agregar integrante» agrega al equipo (no hay «agregar líder» directo).
- **Botón redondo flotante** de las vistas previas: es la Vercel Toolbar, no es de la app; solo se dejó el margen inferior.
- **Sin verificar:** teclado real de iPhone (en el simulador solo se enfoca el campo), Safari real, y escrituras contra la base real (las pruebas usan el simulador).

## Editor de canciones de escritorio — pendientes y notas del paso 1 (7 dic 2026, rama `dev`)
- **Encabezado general a 820 px (ya estaba así, NO es del editor):** entre 769 y ~900 px el encabezado de la app (`Áncora ▾ · MODO ADMIN · Home Servicio Canciones … · Modo Usuario · Salir`) se solapa: «MODO ADMIN» se monta sobre «Home» y «Modo Usuario» sobre «Personas». Se ve en las capturas `*__820__*` de `docs/galeria-editor-canciones-2026-12-07/` (también sin el editor, en cualquier pantalla de administración). No se tocó. Arreglo probable: ocultar o pasar a ícono la etiqueta «MODO ADMIN» y el texto «Modo Usuario» bajo ~900 px.
- **Franja del menú inferior del teléfono (ruido de verificación):** al comparar capturas del teléfono, la «lente» de la pestaña activa cambia unos píxeles entre corridas, incluso tag contra tag (7 de 74 contra el tag; 3 de 74 tag contra tag; todo dentro de y 1558–1654 a 2x). Excluida esa franja, tag y estado actual son idénticos (74 de 74). Para comparar sin ruido hay que ignorar esa franja o fotografiar con la lente quieta.
- **Pestaña «2 · Acordes» del editor:** en el paso 1 solo muestra un aviso («llega en la próxima entrega»). Se llena en el paso 2.
- **Borrador (corregido en el editor de escritorio):** el servidor publicaba un borrador (`songs.publicada` de `false` a `true`) en el primer guardado con letra, en el mismo `update` de `songs`. El editor de escritorio ahora manda `conservarBorrador: true` y guardar NUNCA publica; se publica solo con «Publicar» en la ficha (que solo cambia `publicada`).
- **Teléfono, por decidir aparte (comportamiento ya en `main`):** una canción nueva creada desde el teléfono («Nueva canción» → editor de acordes) se publica sola al primer guardado con letra, porque el teléfono no manda `conservarBorrador`. No se tocó. Decidir si el teléfono también debe esperar un «Publicar» explícito; sería mandar `conservarBorrador: true` desde `EditorCancionMovil` (más sus textos y pruebas).
- **Sin verificar:** Chrome real con teclado de dispositivo y composición de texto (IME, tecla muerta), y escrituras contra la base real (las capturas usan un servidor simulado en el navegador; `scripts/verificacion/ida-y-vuelta-canciones.js` solo lee).
- **Códigos de sección repetidos:** el aviso ahora sale en las DOS secciones que piden el mismo código (antes el guardado las dejaba en el código automático sin avisar). Al guardar, si quedan con error, esas secciones usan su código automático.
- **RESUELTO (etapa 1 de canciones en el teléfono, rama `canciones-movil`, 23 dic 2026):** junto a letra, «(instrumental)» se guarda como una línea más, así que la sección vuelve igual en teléfono y escritorio. El código anterior no sabe leer esa línea: hasta que esto esté en main, una canción guardada así desde la rama se vería allí con el aviso de «acordes antiguos». **«(instrumental)» al final de una sección con letra no vuelve de lo guardado (hallado en el paso 2, 7 dic 2026; modelo compartido con el teléfono, NO se tocó).** `desdeSecciones` (lib/editorAcordes.ts) exige consumir todas las líneas de la sección; `aSecciones` no escribe una línea para «(instrumental)» cuando la sección también tiene letra, así que al reabrir `encaja` es falso y el editor muestra «acordes antiguos» sin cargarlos. Reproducir: letra `CORO:\nCuán grande es Él\n(instrumental)` → `seccionesParaGuardar(doc)` → `documentoDeCarga({letra, secciones})` → `encaja: false` (la sección SOLO instrumental sí funciona). Lectura de la base el 7 dic 2026 (`scripts/verificacion/buscar-instrumental-al-final.js`, solo lee): 22 canciones, 63 variantes guardadas, **0 afectadas**. Decidir aparte si se corrige en el modelo (afecta al teléfono).
- **Paso 2 del editor de escritorio (acordes):** «?» existe solo mientras se escribe (el modelo guarda únicamente acordes legibles; guardar «?» literales exigiría cambiar el modelo compartido). Los interludios (compases) se conservan intactos al guardar pero no se editan en escritorio.

## Editor de canciones de escritorio — paso 3 y pendientes (7 dic 2026, rama `dev`)
- **Paso 3 hecho:** pestaña «3 · Revisar y publicar» (solo si se pasa `onPublicar`, hoy solo `CancionesPanel`), vista previa con `HojaAcordes` real y checklist. Publicar = confirmación + un único `update songs set publicada = true`. No hay «despublicar».
- **(1) «Volver a borrador» (despublicar) desde el escritorio — INVESTIGADO EN SOLO LECTURA, NO IMPLEMENTADO.** Qué existe hoy y qué pasaría:
  - **Qué existe:** «Archivar» solo escribe `songs.archived_at` y «Eliminar» borra la fila. No existe «ocultar» ni «despublicar».
  - **Archivar es solo del panel:** `archived_at` se filtra únicamente en `CancionesPanel.tsx:224` (lista del administrador). Ninguna ruta lo mira (`/api/all-songs`, `/api/portal/cancion`, `armarPortal`, `app/admin/page.tsx`): una canción archivada SIGUE en el catálogo de los músicos y en los selectores de setlist. Hoy «archivar» no la quita de la vista del músico.
  - **Qué hace `publicada = false` (migración 056, columna `not null default true`):** `/api/all-songs` filtra `publicada = true` (sale del catálogo); `/api/portal/cancion` filtra `publicada = true` (la hoja de acordes/letra responde «no encontrada»); `app/admin/page.tsx:797` usa `soloPublicadas(songs)` (los selectores de setlist no la ofrecen).
  - **Si ya está en un servicio:** `service_blocks.song_id` es una referencia (`*, song:songs(*)` en `app/admin/page.tsx:400`, `app/home/page.tsx:262`, `app/api/service-blocks/route.ts:58`; `song:songs(…)` en `lib/portal/armarPortal.ts:124`, recordatorios y correos) y NINGUNA de esas lecturas filtra `publicada`. Un bloque con una canción vuelta a borrador seguiría mostrando su nombre/tono en el servicio, en Home, en recordatorios y en correos, pero el músico no podría abrir la letra ni los acordes (la hoja diría «no encontrada»). Es decir: despublicar una canción en uso la deja a medias, no la quita.
  - **Lista de músicos (setlist de portal):** mismo caso que el servicio, `armarPortal` trae la canción sin filtrar `publicada` y el detalle (`/api/portal/cancion`) la niega.
  - **Decisiones por tomar antes de implementar:** (a) ¿se permite despublicar si la canción está en algún servicio futuro? Opciones: bloquear con aviso y lista de servicios, avisar y permitir, o quitarla de esos servicios (destructivo, no recomendado); (b) si se permite, ¿los servicios la muestran con la etiqueta «Borrador» y el músico ve letra/acordes o no? (cambiaría `/api/portal/cancion`); (c) ¿«archivar» debe ocultarla también al músico? Hoy no. Probablemente es el verdadero «ocultar» que falta.
  - **Consulta de solo lectura a hacer antes de decidir:** cuántas filas de `service_blocks` (servicios de hoy en adelante) apuntan a cada canción; sirve para saber qué canciones no se podrían despublicar. No se corrió contra la base real (hay que armarla y mostrarla primero).
- **(2) Decisión pendiente: publicación automática en el teléfono.** El teléfono («Nueva canción» → editor de acordes) publica la canción sola en el primer guardado con letra (no manda `conservarBorrador`; comportamiento ya en `main`). El escritorio ya no lo hace. Decidir si el teléfono también espera un «Publicar» explícito: sería mandar `conservarBorrador: true` desde `EditorCancionMovil` más su botón/pantalla de publicar, textos y pruebas. No se tocó.
- **Sin verificar en el paso 3:** Chrome real con teclado de dispositivo e IME; escrituras contra la base real (todo con servidor simulado en el navegador; el e2e confirma exactamente un PATCH `songs {"publicada":true}` y ninguna otra escritura).
- **Notas del paso 3:** la vista previa usa lo que hay en pantalla (aviso si hay cambios sin guardar) mientras que publicar exige todo guardado; «acordes» en el checklist solo avisa (una canción solo con letra se puede publicar); ABC/123 de la vista previa es local (no escribe preferencias).

## Barra superior del portal (teléfono) — notas y deuda (8 dic 2026, rama `dev`)
- **Deuda para varias organizaciones:** la app no tiene una fuente del nombre de la organización (AppShell, `/admin`, `/home` y `PantallaAdmin` escriben «Iglesia Áncora» a mano). La barra del portal usa la constante compartida `lib/organizacion.ts → NOMBRE_ORG`. Cuando el nombre salga de la base (`organizations.name`) hay que reemplazar esa constante y los literales de `app/admin/page.tsx`, `app/home/**/page.tsx` y `components/home/HomeAdminMovil` por ese dato. Los literales existentes NO se tocaron en este cambio.
- **Marca vs. organización (8 dic 2026):** `lib/organizacion.ts` tiene ahora dos constantes: `NOMBRE_MARCA = 'Ancora Teams'` (barra superior del portal en teléfono y subtítulo del Home de administración en teléfono) y `NOMBRE_ORG = 'Iglesia Áncora'` (el nombre de la organización; hoy solo lo siguen escribiendo a mano AppShell, `/admin`, `/home` y `PantallaAdmin`). Quedan sin tocar otros textos de marca («Áncora», «Ancora Setlist», «Áncora - Services», «Mi espacio Áncora», correos, título de la página, nombre del reproductor): ver la lista en el informe del 8 dic.
- **`.statusFade` se queda:** la barra lo reemplaza como margen superior (el contenido empieza bajo ella) pero la franja sólida de `PortalStatusFade` sigue montada: con la barra oculta (canción o chat abiertos) es la que tapa la zona de la hora y la batería, y en pantallas >768 px sigue igual.
- **La barra se oculta con la canción abierta (`openSong`), no solo al desplazar:** el menú inferior se esconde solo al bajar la letra (`navHideSong`); la barra se quita desde que la canción está abierta, porque la tira fija de secciones (`lectura-partes.module.css`, `top: var(--safe-top)`, capa 18) quedaría tapada por la barra al subir.
- **Perfil «token»:** abrir el portal con un enlace de token no tiene rol (`administracion = null`), así que lleva la barra con solo el nombre, el mismo camino de código que el usuario sin Modo. El simulador del navegador no sirve rutas `/portal/<token>` (queda en el indicador de carga), por eso esa captura no se tomó.

## Flujo de fecha «Seleccionar equipo» / «Bloquear fecha» (teléfono) — decisiones y pendientes (8 dic 2026, rama `dev`)
- **Estado (8 dic 2026, tag previo `pre-bloquear-fecha-guardado-2026-12-08`):** Paso 1 (UI) + Pasos 2 y 3 (guardado real) en `dev`, sin bandera desde el 8 dic 2026 (Claudia lo probó; el flujo nuevo es el único). Solo Home de usuario y solo teléfono. Guarda por `/api/portal/bloqueos` → `set_date_blocks_v2`; los líderes leen por `team_blocks_in_range_v2` («Sirve en X»). El estado de la tarjeta sale de las filas del portal. Reglas del motivo en UNA fuente: `lib/portal/fechaFlujo.ts` (`motivoValido`, `MOTIVO_MAX`, `puedeGuardarMotivo`), usada por la ventana y por la ruta.
- **Orden obligatorio (la base es una sola y producción ya corre):** (a) SQL aditivo `migrations/057-sirve-en-otro-equipo-aditiva.sql` (columna `serving_team_ids`, `set_date_blocks_v2`, `team_blocks_in_range_v2`; las funciones viejas no se tocan); (b) código nuevo con validación del motivo en la ruta, desplegado a main; (c) solo después `migrations/058-motivo-obligatorio-restriccion-ESTRICTA.sql` (restricción NOT VALID). Hoy el Home de producción permite bloquear sin motivo: la restricción no puede ir antes. `set_date_blocks_v2` ya exige el motivo desde el primer día (solo la llama el código nuevo). Respaldo antes de cualquier SQL: `node scripts/respaldo-date-blocks.js` (sale a `~/ancora-respaldos/`, fuera del repo).
- **Degradación mientras conviven versiones:** el main viejo lee las filas «sirve en otro equipo» como bloqueos sin motivo (la tabla guarda una fila por equipo bloqueado). Es temporal y no rompe nada.
- **Avisos a líderes (pendiente):** si la persona ya está asignada ese día y marca otro equipo, el flujo solo avisa («Ya estás en Alabanza ese día») y deja pasar; nunca quita la asignación. Falta una alerta al líder por ese conflicto (decisión: sin notificaciones por ahora).
- **Equipo archivado:** si un equipo donde «sirve» se archiva, el texto pasa a «Sirve en otro equipo» y los otros bloqueos se mantienen. Equipo nuevo: no pasa nada.
- **Elegir todos los equipos:** «Confirmar» queda apagado con todos marcados, con la línea «Marcaste todos tus equipos: no hace falta confirmar nada.» (decidido).
- **Ruta (cliente viejo):** un bloqueo sin motivo es 400 «Escribe el motivo», nunca 500 (cubierto por `tests/portal/fecha-flujo-guardado.test.js`, que ejecuta la ruta contra una base falsa). «Sirve en» no pide motivo. `teamIds: []` sigue siendo «borrar». DELETE por equipo con una fila antigua sin motivo: 400 salvo que el cliente mande `reason`.
- **Bandera quitada (8 dic 2026, tag previo `pre-quitar-bandera-2026-12-08`):** ya no existen `flujoFechaActivo`, `CLAVE_FLUJO_FECHA`, `marcaPorEnlace`, el estado `flujo`, la lectura de `?flujoFecha` ni `components/home/HojaBloqueo.tsx`. Con 2 o más equipos el botón dice «Seleccionar equipo o bloquear»; con 1, «Bloquear esta fecha». Código muerto que queda (sin uso en la app): `bloqueoDeLaFecha`, `MOTIVOS_RAPIDOS`, `motivoFinal` y los textos `hojaBloqueo*` de `lib/home/tira.ts` / `lib/textos/tiraDias.ts` (limpiar cuando convenga). Disponibilidad (`Disponibilidad.tsx`) sigue guardando por la misma ruta; cambiar los equipos de un bloqueo ANTIGUO sin motivo devuelve 400 «Escribe el motivo» (hoy hay pocas filas así).
- **058 (restricción de motivo):** ejecutar a mano tras prueba en producción (confirmada el 2026-12-09); VALIDATE pendiente por la fila legacy e46a1c76-a5b2-4b06-9730-866c03503b9f. SQL corregido (`reason is not null`, el CHECK original dejaba pasar NULL). Condición de «ninguna llamada a la función vieja» verificada por prueba (`set_date_blocks` sin `_v2` no aparece en app/lib/components). **Actualizado el 10 dic 2026:** el repositorio no registra si la 058 se ejecutó ni con cuál versión del SQL (el archivo trae la corregida); confirmarlo con Claudia antes del VALIDATE. La fila legacy ya no es una trampa en el teléfono: Disponibilidad la muestra como «Fecha bloqueada · Sin motivo» con «Editar motivo» (que lo pide) y Quitar; en escritorio sigue con interruptores que mandan el motivo guardado (vacío) y terminan en el 400 «Escribe el motivo». La 058 no se tocó.
- **Texto del contador del panel «Por equipo» (pendiente de aplicar):** hoy dice «n de N bloquearon» (`components/DayBlocksPanel.tsx`, línea ~118; el «bloqueó/bloquearon» de «Sin equipo» en la ~140 y el del calendario en `TeamBlocksCalendar.tsx`). Como ahora también cuentan quienes «sirven en» otro equipo (no están disponibles para ese equipo, pero no «bloquearon»), el texto pasa a «n de N no disponibles». Cambio solo de texto; revisar de paso la leyenda de `AvailabilityPanel.tsx` («las personas que bloquearon para él») y las pruebas que fijen la frase. Decidido el 8 dic 2026; aún no hecho.
- **Archivo suelto `test-schema/enable-notification-triggers.sql` (sin commit, NO es de este trabajo):** existe sin seguimiento en git (fecha 10 nov 2026, 5,5 KB). Claude no lo creó ni lo tocó. Activa los 4 triggers de notificación (pg_net) y trae un marcador `REEMPLAZA_CON_TU_INTERNAL_API_SECRET` (4 veces). Ya lo mencionan `README.md` (~402), `CLAUDE.md` (~79) y esta misma lista (~1918: «NO ejecutar tal cual: apunta a la app vieja»). **Qué hacer:** dejarlo sin commit y sin ejecutar; identificar su origen (quién lo creó y para qué base) antes de tocarlo, borrarlo, versionarlo o correrlo. Nunca commitearlo con el secreto real.
- **Disponibilidad (`Disponibilidad.tsx`, compartida teléfono/escritorio):** HECHO en teléfono el 10 dic 2026 (`a2d1a57`, tag previo `pre-disponibilidad-hoja-2026-12-10`); ver la sección «Disponibilidad en teléfono: pendientes tras a2d1a57» más abajo. «Bloquear un rango» exige siempre un motivo (`saveRange` no guarda sin él), verificado.

## Disponibilidad en teléfono: pendientes tras a2d1a57 (10 dic 2026, rama `dev`)
Hecho: en teléfono (≤ 768 px) el día de Disponibilidad y de «Mis bloqueos» abre el flujo del Inicio (`app/portal/_components/disponibilidad/FechaTelefono.tsx`, con `HojaFecha`, `VentanaMotivo` y `TarjetaFecha`); entiende «sirve en» y la fila antigua sin motivo; escritorio y rango, idénticos a `main` al píxel. Queda pendiente:
- **(a) Escritorio con filas «sirve en» o sin motivo puede terminar en el 400 «Escribe el motivo».** Los interruptores de `Disponibilidad.tsx` reenvían el motivo guardado (vacío en esas filas) y el servidor lo rechaza. Escritorio queda sin tocar por decisión de Claudia; retomar si quiere unificarlo (la salida natural es llevar allí el mismo flujo de `FechaTelefono`).
- **(b) Falta el aviso «Ya estás en X ese día» en Disponibilidad.** `FechaTelefono` recibe `asignados={[]}` porque Disponibilidad no recibe las convocatorias de la persona; hay que pasarlas desde `PortalApp` (las mismas `entradas` que usa el Inicio).
- **(c) El calendario en teléfono marca un día «sirve en» como «algunos equipos»** (esquina marcada), porque `blockFromRows` lo lee como bloqueo parcial. Cosmético; la lista «Mis bloqueos» y la hoja ya dicen «Sirves en …».
- **(d) Lógica de guardado duplicada** entre `PanelDiaUsuario.tsx` y `FechaTelefono.tsx` (guardar `servingTeamIds` / bloquear con motivo / quitar por fecha, `aplicar`). Extraer a `lib/portal/` (un hook) y que las dos la usen; hay que tocar `tira-dias.test.js` y `fecha-flujo-paso1.test.js`, que leen `PanelDiaUsuario`.
- **(e) «Bloquear un rango» en teléfono sigue con el selector antiguo** (Todos / Elegir, «Razón (obligatoria)»), por decisión.
- **(f) Texto nuevo «Este día ya pasó: no se puede bloquear.»** (día pasado y libre, `TEXTOS_FECHA.diaPasado`) y «Sin motivo. Escribe uno con «Editar motivo».» (`TEXTOS_FECHA.sinMotivo`, ahora también en el Inicio): validar por la voz del equipo.
- **Cambio de comportamiento a conocer:** en teléfono Disponibilidad ya no deja bloquear un día pasado (igual que el Inicio); antes sí.

## Respuesta táctil (teléfono) — decisiones y pendientes para la tanda 0 (9 dic 2026, rama `dev`)
- **Hecho en `dev` (tags previos `pre-modo-respuesta`, `pre-menu-ruta`, `pre-recarga-foco`, `pre-recarga-aviso`, todos `-2026-12-09`):** (1) botón de modo con efecto de presionado, anillo al tocar y precarga en tiempo ocioso (`b2fe349`); (2) el marcado del menú inferior no caduca a los 3 s si elegir el ítem cambia de ruta (`b7326aa`, tope 20 s); (3) la recarga al volver a la app no cambia la pestaña (`b39da75`); (4) si esa recarga falla con datos en pantalla, aviso discreto «No pudimos actualizar. Reintentar» en vez del bloque de error (la carga inicial con error no cambió).
- **PARA LA TANDA 0 — consulta de identidad extra por la precarga:** `BotonModo` hace `router.prefetch(href)` en tiempo ocioso. Cada visita a `/admin` o `/home` precarga `/portal` (y cada visita al portal con Modo Admin o Líder precarga `/admin` o `/home`). `/portal` es `force-dynamic` y su servidor ejecuta `resolvePortalIdentity()` (`lib/auth/portalIdentity.ts`): un `auth.getUser()` más, la consulta a `members` por correo y, con sesión de enlace, la de `member_portal_sessions`; el middleware suma otro `getUser()` en esa petición. Es decir, **cada visita a `/admin` o `/home` cuesta una consulta de identidad que antes no existía**, aunque la persona nunca toque el botón. Medir con `Server-Timing` en Preview cuánto pesa en producción y decidir entonces: dejarlo, precargar solo tras la primera interacción o quitar la precarga de `/portal` y conservar la de `/admin`.
- **Costo de datos de la precarga:** baja en segundo plano ~250–380 KB de JS del destino. Quitarla es una línea en `components/modo/BotonModo.tsx` (el `useEffect` con `esperaOciosa`); el anillo y el efecto de presionado no dependen de ella.
- **La precarga solo ayuda si hubo tiempo ocioso antes del toque:** en las mediciones con mocks, `/home` → Servicios pasó de 1480 a 542 ms con la ventana de espera; sin ella (otra corrida) fue de 1742 ms. La medición real en el teléfono de Claudia manda.
- **Aviso de recarga fallida:** se oculta con un chat o una lectura abierta (el menú está oculto) y reaparece al volver; sube sobre el reproductor flotante cuando hay audio. Una respuesta vieja de una recarga anterior no lo enciende ni lo apaga (contador de secuencia en `PortalApp`).
- **Ya existía y no se tocó:** una respuesta caída de `/api/all-services` en la CARGA INICIAL deja la lista de servicios abiertos vacía sin error visible (`{services:[]}`); solo la recarga con datos en pantalla ahora la conserva.

## Migraciones 060 y 061 — EJECUTADAS (registro del 10–11 dic 2026, rama `dev`)
- **060 (`team_tools.hidden_at`, `migrations/060-team-tools-hidden-at.sql`) y 061 (`members.created_by_member_id`, `migrations/061-members-created-by.sql`): ejecutadas por Claudia el 2026-12-10**, a mano en el editor SQL de Supabase, en la base real (dev y producción comparten base). Las dos verificaciones de solo lectura devolvieron 1 fila cada una; las columnas son nulas, sin default, aditivas.
- **Efecto:** «Quitar herramienta» ya oculta (`hidden_at`) en lugar de borrar, y «Crear persona nueva» del líder ya funciona (con el tope de 20 por líder cada 24 h y el de 100 por equipo). Corrige el aviso anterior de que seguían sin ejecutarse.
- **Sigue pendiente:** la 059 (`archived_at` en `is_team_leader` / `is_any_team_leader`) no está escrita; la 058 (VALIDATE) sigue como arriba. Rollback de cada una: `alter table … drop column if exists …` (ver el encabezado del archivo), solo si Claudia lo pide.

## Migración 059 — ESCRITA, SIN EJECUTAR (11 dic 2026, rama `dev`, tema «convocar desde el líder»)
- **`migrations/059-lideres-de-equipos-archivados.sql`:** `is_team_leader` e `is_any_team_leader` ignoran los equipos archivados (`teams.archived_at is null`). EJECUTADA por Claudia el 2026-12-12 (verificación 2a y 2b correctas; la comparación con la 023 y las policies de storage se revisaron antes). Trae la verificación de solo lectura y la vuelta atrás EXACTA (las definiciones de la 023, fijadas por una prueba que compara el texto).
- **Estado de la base (consultas del paso 0, 11 dic):** ningún líder pertenece a un equipo archivado, así que ejecutarla hoy no cambia el acceso de nadie. Los triggers `notify_*` están APAGADOS (`notify_nomina_removal` y `notify_rsvp_change` apuntan a un `.invalid`; `notify_chat_message` y `notify_setlist_change` al dominio antiguo `ancora-setlist.vercel.app`).
- **El código no espera a la 059:** `requireTeamAccess` y `requireLiderDeLaSesion` (`lib/auth/authorize.ts`) ya dejan fuera a los equipos archivados, y `equipoDeLaPersona` ya los exigía activos. Antes y después de ejecutarla el comportamiento del servidor es el mismo; la 059 cierra además la entrada a `/home` y las políticas RLS/storage de la base.
- **(Antes de la 062)** Qué cambia en storage (solo para equipos archivados): las tres políticas de escritura de `song-attachments` (insert, update, delete) piden «administrador O líder de algún equipo» (`is_any_team_leader`), sin límite por equipo ni por canción. Hoy un líder NO administrador puede subir, reemplazar y borrar adjuntos de cualquier canción; tras la 059 deja de poder solo si lidera únicamente equipos archivados. No se cambió.

## `send-invites` con autorización de líder (11 dic 2026, rama `dev`, tema «convocar desde el líder»)
- **Quién convoca:** el administrador de la organización del servicio (sin cambios: con o sin `teamId`, con o sin `force`) o el LÍDER del equipo `teamId` (`requireTeamAccess`; también quien administra ese equipo). Un no-administrador necesita `teamId` (uuid) de un equipo de la organización del servicio y NO archivado; sin `teamId`, con `force` o con `reintentarCorreoDe` recibe el 403 genérico. Un líder solo convoca a quienes tienen posición de SU equipo en ESE servicio. Para el administrador no se agregó ninguna comprobación nueva (un `teamId` archivado o ajeno sigue dando «no hay músicos asignados», como antes).
- **Reclamo atómico (solo sin `force`):** cada (persona, equipo) se publica con un `insert … on conflict do nothing` y, si la invitación ya existía sin publicar, con un `update … where sent_at is null`. Manda correo y push solo quien gana el reclamo; quien llega segundo la ve ya publicada y sale como «omitida» («Ya la notificó otra persona hace un momento») sin tocar el estado del correo de la ganadora. Dos líderes, o administrador y líder a la vez, no notifican dos veces. `force` («Reenviar a todos», solo administrador) vuelve a publicar a propósito y NO es idempotente: administrador con `force` más otra llamada a la vez puede repetir un aviso.
- **Reasignar después de convocar (documentado, no se cambió):** la fila de invitación es por (servicio, persona, equipo). Si alguien reemplaza a una persona ya convocada: la nueva no tiene invitación, así que aparece como «nueva» y entra en la siguiente «Notificar»; la persona reemplazada conserva su invitación publicada (nadie le avisa que salió: `notify_nomina_removal` está APAGADO). Si la persona reasignada ya había confirmado y cambian sus posiciones en ese equipo, el trigger `flag_reassignment_if_changed` solo MARCA `needs_reassignment_confirm`; reinvitar (`/api/reassignment-notify`) sigue siendo solo del administrador, el líder no puede.
- **Otras rutas que envían correo o push y siguen solo de administrador:** `send-ensayo-invites`, `reassignment-notify` y el cron `reminder`.

## «Notificar a N nuevos» para el líder (12 dic 2026, rama `dev`, tema «convocar desde el líder», commit 3)
- **Pantalla:** `components/lider-movil/EquipoPropio.tsx` muestra, en la misma posición que el administrador (después de las posiciones, antes de las herramientas, en el pie fijo), «Notificar a N nuevos» solo en SU equipo (si lidera dos, uno por equipo). Pregunta antes en `HojaConfirmarNotificar` (la misma hoja del administrador) y llama a `/api/send-invites` con `{serviceId, teamId}`; el servidor decide. Cada persona sin convocatoria publicada dice «Por notificar» (antes «Sin responder»). Sin nadie por notificar no hay botón y se dice «Todas las personas asignadas ya recibieron su convocatoria.»; con la convocatoria cerrada no hay botón (queda el aviso de siempre). Errores en palabras: 403 «No tienes permiso para convocar a este equipo.», 409 «La convocatoria de este servicio ya cerró: ya no se puede enviar.», otro «No se pudo enviar la convocatoria…».
- **Servidor:** `/api/lider/servicio` ahora lee `invitations.sent_at` y arma, solo para SU equipo, `nuevos` (personas distintas asignadas sin convocatoria publicada, que es lo que enviaría el botón) y `notificada` por persona; los equipos ajenos no traen ninguno. `send-invites` responde 409 al líder si el servicio ya pasó (el administrador no tiene ese tope, como antes).
- **Textos:** `TE.convoca` (pie de SU equipo) ahora dice «Tú avisas a tu equipo desde aquí; quien administra también puede enviar la convocatoria.»; el de la ficha del servicio (varios equipos) es `TE.convocaServicio`: «Entra a tu equipo para avisar a sus personas. Quien administra también puede enviar la convocatoria.» Se ajustaron las pruebas que fijaban el texto viejo y las que prohibían «Notificar» en `EquipoPropio`.
- **Sin cubrir:** el líder no puede reintentar el correo de una persona, reinvitar a quien cambió de posición ni reenviar a todos (siguen siendo del administrador); tampoco ve por qué falló un correo (el administrador sí). El conteo «N nuevos» del líder cuenta a todas las personas asignadas en SU equipo, incluso en cupos por encima de lo pedido, porque es lo que envía el servidor; la del administrador ignora esos cupos de más.

## Adjuntos de canciones solo para Alabanza y administración (migración 062, diciembre 2026)

- **`migrations/062-adjuntos-de-canciones-solo-alabanza.sql` (EJECUTADA por Claudia el 2026-12-12; verificación A con 3 filas en true y B con `puede_gestionar` solo para administradores y el líder de Alabanza):** las tres políticas de escritura de storage del bucket `song-attachments` pasan de `is_org_admin OR is_any_team_leader` (023, PASO 9) a `can_manage_library_files` (036): administrador, o líder de un equipo ACTIVO con `teams.library_access = true` (hoy solo Alabanza, 2 líderes). Lectura sin cambios. Vuelta atrás exacta = PASO 9 de la 023, fijada por `tests/auth/migracion-062.test.js`.
- **Era necesaria pero NO suficiente:** las tablas `songs`, `song_attachments` y `song_sections` estaban abiertas a `anon` (política `true`, rol `public`; confirmado con `has_table_privilege`). Eso lo cerró la 063 (ver abajo).
- **Criterio de «Alabanza»:** `teams.library_access` (034), no el nombre ni la herramienta `setlist` (Producción también la tiene). Mismo campo para «leer la biblioteca» y «sus líderes escriben»: marcar otro equipo le da escritura a sus líderes.
- **Brecha de producto:** el líder de Alabanza no tiene hoy pantalla ni ruta para editar canciones o setlist (`/admin` y `/api/service-blocks` son solo de administrador).

## Cerrar la escritura de canciones (migración 063, diciembre 2026)

- **`migrations/063-cerrar-escritura-canciones.sql` (EJECUTADA por Claudia el 2026-12-12; verificación A sin filas, C en true, D en false y E con RLS activada en las tres tablas):** `songs`, `song_attachments` y `song_sections` tenían una política abierta (`for all`, rol `public`, `true`) y `anon` con insert/update/delete (confirmado el 2026-12-12). La 063 deja la LECTURA pública y limita insert/update/delete a `is_org_admin` con sesión (`authenticated`). No toca `song_favorites`, `song_section_variants`, `service_blocks` ni storage. Trae verificación de solo lectura (A–E), las pruebas manuales de la administradora (con una canción de PRUEBA) y la señal para revertir.
- **Escritores auditados (2026-12-12):** navegador con SESIÓN de administrador, solo desde `/admin`: `CancionesPanel.tsx`, `NuevaCancionMovil.tsx`, `EditorCancionEscritorio.tsx`, `lib/subirAdjunto.ts`. Servidor con llave de servicio (no pasa por RLS): `lib/admin/guardarAcordes.ts` (ruta de administrador). Ninguno escribe sin sesión de administrador: ni portal, ni `/api/lider`, ni el cron, ni triggers. `scripts/seed-test-db.js` escribe con anon, pero en la base de PRUEBA (otro proyecto). `tests/auth/migracion-063.test.js` falla si aparece un escritor nuevo.
- **No resuelto por la 063:** un líder de Alabanza sigue sin pantalla ni ruta para editar canciones o el setlist; si se quiere, llevar esas escrituras a rutas de servidor con `can_manage_library_files` (equivalente) y abrir una política para ese rol.

## Pendientes abiertos tras ejecutar la 062 y la 063 (12 de diciembre de 2026)

Estado de la base después de las dos: los adjuntos de canciones (storage) los gestionan solo administradores y líderes de equipos con `library_access` (hoy solo Alabanza, 2 líderes); `songs`, `song_attachments` y `song_sections` tienen lectura pública y escritura solo de administrador con sesión. Lo que NO cierran:

1. **Brecha de producto: el líder de Alabanza no puede editar canciones ni el setlist.** La regla de Claudia dice «administrador o líder de Alabanza», pero `/admin` (donde están Canciones y la pestaña Servicio) exige `is_org_admin`, `/api/service-blocks` y `/api/admin/canciones/acordes` usan `requireOrgAdmin`, y tras la 063 las tablas de canciones solo aceptan administrador. Hoy esa regla solo se cumple en storage (adjuntos y audio). Para cumplirla entera: rutas de servidor con el equivalente en código de `can_manage_library_files` (`lib/auth/libraryAccess.ts`), pantallas para el líder, y políticas (o rutas con llave de servicio) para ese rol. Es trabajo aparte; no se empezó.
2. **Columna separada para el permiso de escritura (decisión de Claudia pendiente).** `teams.library_access` hace dos cosas a la vez: «sus miembros leen la biblioteca» (`has_library_access`) y «sus LÍDERES escriben audio y adjuntos» (`can_manage_library_files`, 036 y 062). Marcar un segundo equipo solo para que lea canciones le daría escritura de archivos a sus líderes. Opción: una columna `teams.manage_library` (booleano, por defecto false) y que `can_manage_library_files` use esa. Mientras tanto, la regla es: NO marcar `library_access` en un equipo sin decidir también que sus líderes pueden subir y borrar archivos. Verificar con `select name, library_access from teams`.
3. **`song_favorites` sigue abierta (riesgo bajo).** Política `true` para el rol público: cualquiera con la llave pública puede leer, insertar o borrar las canciones favoritas de cualquier persona. Solo son favoritas (no hay datos sensibles ni afecta a las canciones). Escriben: `components/canciones/CancionesPanel.tsx` (lee en la línea 202 y borra en la 262, desde el navegador con la sesión) y `/api/portal/favoritos` (llave de servicio, con la identidad del portal). No se tocó en la 063 por indicación de Claudia. Para cerrarla: pasar las favoritas de `CancionesPanel` a la ruta del portal (o una política por persona) y luego quitar la política abierta.
4. **Dominio antiguo `ancora-setlist.vercel.app` en los triggers de chat y de setlist.** Según las consultas de Claudia (11 dic), `notify_chat_message` y `notify_setlist_change` apuntan a la app VIEJA (`ancora-setlist.vercel.app`, donde están los usuarios reales) y `notify_nomina_removal` y `notify_rsvp_change` a una URL `.invalid`; todas mandan el encabezado secreto. Los cuatro triggers están APAGADOS (`notify_chat_message`, `notify_rsvp_change`, `notify_setlist_change`, `notify_nomina_removal`), así que hoy no se envía nada. **No volver a encenderlos sin antes:** (a) reescribir las cuatro funciones desde el repo con el dominio de la app nueva (hoy `pg_net` 0.20.4 está instalada), (b) rotar `INTERNAL_API_SECRET` (los tres pasos de «Punto 50»), y (c) decidir qué avisos siguen existiendo, porque el código del servidor (send-invites, cron) ya cubre los suyos. Reglas generales: sección «Notificaciones por trigger» de este archivo.

## Encargado por ítem: el escritorio asigna sin validar (anotado 14 dic 2026)

El escritorio (`components/ChecklistTool.tsx`, `assignItem`) escribe `assigned_member_id` directo con el cliente de Supabase, sin pasar por el servidor, y ofrece a TODA la banda del equipo ese domingo (no solo a la posición del ítem, ni solo confirmados). El teléfono sí valida en el servidor (`asignar-item` / `asignar-items` en `lib/admin/checklistLider.ts`): solo confirmados o pendientes de la posición del ítem en ese servicio, nunca de otro equipo. Consecuencias: el escritorio puede dejar un encargado que el teléfono no considera elegible (el teléfono lo muestra «Sin asignar» sin borrar el dato) y esa vía de escritura sigue abierta (las políticas de `service_checklist_items` siguen siendo `using (true)`). Decisión de Claudia: por ahora no se toca el escritorio. Si algún día se quiere cerrar: mover `assignItem` a `/api/admin/checklist` o validar con una política/trigger (SQL para que Claudia lo ejecute, con vuelta atrás).

## Movimiento y esperas en teléfono — Tanda 1 y decisiones (22 dic 2026, rama `dev`)

- **Punto 10, tarjeta que se expande: DESCARTADO por ahora** (decisión de Claudia). La tarjeta del servicio no crece hasta ser su pantalla. Si se retoma, primero hay que ver cómo convive con el gesto de volver de iOS en la app instalada: con doble animación, no se hace.
- **Punto 5, último Inicio guardado:** solo propuesta escrita, sin implementar (`docs/propuesta-inicio-guardado-2026-12-22.md`). Espera OK.
- **Decidido para las tandas siguientes, sin hacer:** 8, animar solo al tocar «‹», no con el gesto de iOS. 9, primero: con cambios sin guardar, la «X», el fondo y el arrastre preguntan antes de descartar (sin cambios, cierran directo); después, el gesto. 11, cuatro grupos: confirmados, por responder, sin notificar y no vienen, con los cupos vacíos aparte. 13, corregir también la etiqueta verde.
- **Al abrir la app desde cero, un líder igual provoca un pedido de `/api/admin/servicios-resumen`:** el rol todavía no se sabe. Su 403 se descarta sin mostrar error ni datos. Con el rol ya sabido no se pide.
- **Esqueleto que se funde (M8):** se desvanece el esqueleto; el contenido no se anima. Lo que queda más abajo del esqueleto aparece de una vez.

## Para la tanda de seguridad: lo que un líder todavía puede saber de otros equipos (anotado 22 dic 2026)

En teléfono, de un equipo que no lidera, un líder solo ve «Confirmado» o «Sin confirmar», y `/api/lider/servicio` y `/api/lider/inicio` solo entregan ese resultado (`lib/lider/recorteInicio.ts`, `lib/lider/servicioLider.ts`). Quedan dos huecos:

1. **Lectura directa de `invitations` en la base.** El recorte lo hace el servidor. `/api/lider/inicio` lee con la sesión de la persona y recibe filas de todos los equipos, así que la política de lectura las permite: un líder con conocimientos técnicos podría pedir con su sesión el estado, el motivo y la fecha de envío de otros equipos. Antes de cerrarla: ver las políticas reales de la tabla y qué la lee desde el navegador (`app/home/page.tsx`, historial de una persona, entre otros), y pasar `/api/lider/inicio` a leer lo ajeno sin depender de esa política, porque los totales del escritorio salen de ahí. Requiere SQL de Claudia.
2. **Escritorio del líder a menos de 24 horas del servicio.** «Necesita atención» nombra a quienes no han respondido de TODOS los equipos. Los ids (`personas.pendientesIds`) viajan solo desde 25 horas antes, pero en ese lapso, por descarte, se puede deducir quién declinó. Viajan también al teléfono, aunque allí no se muestran. Los totales de convocados, confirmados y pendientes también son de todos los equipos. Decisión de Claudia: recortar ese aviso y esos totales a los equipos que lidera (cambia el escritorio).

## Tanda de seguridad: cómo hacer y leer un respaldo (22 dic 2026)

`node scripts/backup.js`, en la carpeta del proyecto. Solo lee la base. Sin llave de servicio se detiene sin crear nada. La carpeta nace como `backup/<fecha>-INCOMPLETO/` y pierde esa marca únicamente si todo salió bien: **completo = la última línea dice «✓ RESPALDO COMPLETO» y la carpeta no termina en `-INCOMPLETO`**. Compara su lista con las tablas reales (antes faltaban `service_checklist_groups` y `song_text_backups`). Contiene datos personales: no se comparte ni se sube. No incluye los archivos de Storage, las cuentas de Google ni las políticas de la base. Pruebas: `tests/auth/respaldo.test.js`, contra un servidor de mentira; no se ha corrido contra la base real.

## Tanda de seguridad: orden de vuelta atrás de los SQL 064 a 068 (23 dic 2026)

**Primero los SQL, después el código. Nunca al revés.**

1. Correr el bloque ROLLBACK de cada SQL aplicado, en orden inverso y de a uno: 068 → 067 → 066 → 065 → 064. Si solo se aplicaron algunos, empezar por el último aplicado.
2. Correr `migrations/diagnostico-064-068.sql`: todas las filas tienen que volver a decir `true`.
3. Recién entonces volver al código anterior en producción.

Por qué: el código nuevo funciona con la base abierta o cerrada, así que durante los rollbacks la app sigue andando. El código anterior necesita la base abierta. Si vuelve primero: los avisos dejan de salir sin mostrar error (067), Admin › Chats queda vacío (068), el servicio y el ensayo de /admin fallan al leer convocatorias (064) y el Inicio del líder pierde nombres y convocatorias (065 y 066).
Si un SQL se CANCELA con un mensaje, no hay nada que deshacer: no cambió nada.
El rollback de la 064 no devuelve los permisos de escribir que tenía una sesión; no servían, porque ninguna política los dejaba usar.

## Tanda de seguridad: lo que queda después de los SQL 064 a 068 (anotado 23 dic 2026)

- **HECHO (23 dic 2026): «No convocado» en el teléfono para quien sí está convocado a un ensayo.** `filasDeServicios` acepta convocatorias sin equipo solo si es un ensayo.
- **HECHO (23 dic 2026): el chat cierra a la hora de término en America/Santiago** (`servicioTerminado`). Sin hora de término, 14:00; si el término no es posterior al inicio, al día siguiente.
- **Otros errores de hora encontrados en la app (23 dic 2026), SIN corregir:**
  - `app/api/reminder`: el recordatorio de respuesta pendiente compara solo la fecha. El cron corre a las 18:00 UTC (15:00 en verano, 14:00 en invierno), así que el mismo día del servicio le pregunta «¿puedes?» a quien no respondió aunque el servicio ya haya terminado. «Mañana» y «hoy» salen de la fecha UTC: a esa hora coincide con la de Chile, pero fallaría si el cron pasara a correr de noche.
  - `/home` en escritorio: el calendario marca como «hoy» el día siguiente desde las 21:00 (20:00 en invierno), porque usa `toISOString()`.
  - `/home`: la ventana de 3 meses (respuestas por equipo y carga de voluntarios; `ventanaRespuestas` y `app/home/page.tsx`) incluye los servicios de mañana desde esa misma hora.
  - `/home`, `/admin`, `AdminServiceView` y `AvailabilityPanel` calculan el fin con `fecha + hora_fin`: un servicio que cruza la medianoche figura como terminado durante todo su día. Además usan la hora del aparato: bien en Chile, corrido fuera.
  - El portal: un servicio que cruza la medianoche sale de la agenda a las 00:00 (cierre de la convocatoria), aunque siga en curso; y nunca se detecta como cruce de equipos (`seCruzan` y la función de la base).
  - `lib/admin/guardarAcordes.ts`: el nombre del respaldo lleva la fecha UTC (de noche, la de mañana). Solo es una etiqueta.
- **Quitar la compatibilidad con pestañas antiguas** (`MARCA_VERSION`, `v=2`, `lib/portal/versionPortal.ts`): cuando el código lleve unas semanas en main.
- **Con la 065, un líder todavía puede leer todas las columnas de su propia gente** (dirección, estado civil): la política filtra personas, no columnas.
- Siguen en pie: topes de fotos, tablas de lectura pública, funciones de rol, listado público de archivos y rutas por organización (entre ellas, el portal lista servicios de otra organización).

## Canciones en el teléfono — etapa 2 «Ver» (23 dic 2026, rama `canciones-movil`)

- **Hecho:** un solo «Editar» (flotante, letra y acordes), cápsula Adjuntos · Aa · ⋯, una línea de datos que abre la hoja «Datos» (sin letra) y «⋯» con Archivar y Eliminar. El formulario de siempre ya no se abre en el teléfono; en escritorio nada cambió.
- **La hoja «Datos» guarda por `/api/admin/canciones/datos`:** solo lo que cambió, avisa si otra persona guardó antes y, si cambia el tono de una canción con acordes, pregunta: *transportar* (solo cambia el tono; los acordes son grados) o *solo corregir el tono escrito* (cada grado se vuelve a medir contra el tono nuevo, `lib/regrado.ts`, para que suene igual).
- **Propuesta, sin construir — guardar «todo o nada»:** hoy, si un guardado de acordes se corta a la mitad, el servidor deshace lo escrito; si se corta la conexión con la base justo entonces, puede quedar a medias (la app lo dice y hay respaldo). Que sea imposible exige una función en la base que haga todos los pasos en una transacción.
- **Etapa 7 (PDF):** el tamaño de letra no distingue un título de parte de un crédito (en un PDF real los títulos van MÁS CHICOS que la letra): primero se reconoce el título, después el crédito. Los créditos se repiten en cada página: se cuentan una vez.

## Canciones en el teléfono — etapa 3 «Acordes» (rama `canciones-movil`, diciembre 2026)

- **La barra** (`BarraAcordes.tsx`, `LetrasGrandes.tsx`, `barra-acordes.module.css`) reemplaza al panel de acordes del teléfono. Siempre está en el modo Acordes y mide 132 px más la zona segura. Las reglas viven en `lib/editorAcordesMovil.ts`, aparte de `lib/editorAcordes.ts`, que comparte escritorio y no cambió.
- **Selección = lugar + acorde que se cambia.** El lugar es donde va el próximo acorde; variantes, bajo, mover y quitar actúan sobre el último puesto (o el que se tocó), que es el que nombra el rótulo.
- **Deshacer con el avance:** cada paso anota la selección junto al documento que produjo (`Rastro`, un `WeakMap`). El historial no cambió de forma. Al pasar a Texto y volver, Deshacer sigue revirtiendo el acorde, pero ya no hay lugar elegido.
- **Acorde antes de la línea:** los acordes se anclan a un carácter, así que la línea empieza con dos espacios (`SANGRIA`). Viajan en la letra; se van al quitar o mover ese acorde.
- **Líneas de solo acordes:** usan la misma barra. Un acorde detrás de otro se agregan seguidos; tocar una pieza la cambia.
- **Pendiente (ya existía):** en tonos con sostenidos las notas de fuera se escriben con sostenido (en G se ve A♯, no B♭): lo decide `lib/acordes.ts` para toda la app.
- **Objetivos de toque:** todos los botones de la barra miden 44 px o más. Las palabras muy cortas («y», «a») son más angostas que 44 px porque son texto; un toque entre dos elige la más cercana.

## Canciones en el teléfono — etapa 4 «Letra» (rama `canciones-movil`, diciembre 2026)

- **Una línea a la vez** (`ModoLetra.tsx`, `useEdicionLetra.ts`); las reglas están en `lib/editorLetraMovil.ts`. Mientras se escribe, los acordes se calculan siempre desde la línea como estaba al abrirla, así que borrar letra a letra y escribir otra palabra da lo mismo que cambiarla de golpe.
- **«Por revisar»:** un acorde sin lugar claro queda en el más probable, con la marca. Se guarda como `revisar: true` en su segmento, dentro del jsonb `lines` que ya existe: **sin migración**. La aceptan `lineaValida` y `desdeSecciones` de esta rama.
- **Orden de publicación:** el servidor de antes de esta etapa rechaza un guardado con marcas (llave desconocida). Pantalla y servidor van en el mismo despliegue; una pestaña vieja no manda marcas. Si algún día se vuelve a una versión anterior, las canciones con marcas se abren igual, y la marca se pierde al volver a guardar esa parte.
- **Escritorio:** abre y guarda conservando la marca, pero no la muestra ni permite confirmarla.
- **Espacios que sostienen un acorde antes de la línea:** no se muestran en Letra ni se borran al corregir.
- **Pendiente de probar en un iPhone real:** autocorrección, dictado, teclado y VoiceOver (aquí se simularon en Chrome).
- **Escritura A♯ / B♭: tabla hecha (`docs/escritura-acordes.html`), sin aplicar.** La revisa una persona de Alabanza; la regla no se toca hasta que Claudia confirme. Quedan cuatro preguntas abiertas en la tabla (sobre todo el segundo grado bajado mayor).

## Canciones en el teléfono — etapa 7A «Importar un PDF» (rama `canciones-movil`, diciembre 2026)
- «+ Agregar canción» y «Agregar letra» (solo teléfono) abren un inicio con «Elegir PDF» y «Escribir». «Pegar» llegó en la 7B (abajo).
- El PDF se lee en el teléfono (`lib/importar/`, pdf.js se descarga solo al elegir un archivo). Solo canciones nuevas o sin letra: el servidor responde 409 (`campo: 'importar'`) si ya tiene letra o partes.
- Las indicaciones viajan como `{ texto, nota: true }` dentro de una línea de compases. Se ven donde se ven los acordes. **El código anterior muestra la nota, pero su servidor no deja guardar esa canción:** hasta que esto esté en main, una canción importada con nota desde la rama no se puede volver a guardar desde producción.
- El portal en escritorio muestra solo la letra, igual que antes: ahí no hay acordes ni notas.
- La pregunta «Publicar» / «Guardar borrador» sale para toda canción en borrador del editor del teléfono, también la escrita a mano.
- Si se cierra a mitad y se recupera, el archivo ya no está en memoria y al final no se ofrece guardarlo como adjunto (se puede subir desde «Adjuntos»).
- El guardado sigue siendo en varios pasos: si se corta, se reintenta y termina igual (probado cortando en cada escritura). «Todo o nada» llega con la etapa 5.
- Pruebas: `tests/portal/importar-cancion.test.js`, `tests/e2e-menus/importar-cancion.js`, mutaciones `canciones-movil-e7a.json`. Los PDF reales solo con `scripts/canciones/contar-pdf.js <carpeta>` (imprime conteos, nunca letra).

## Canciones en el teléfono — etapa 7B «Pegar» (rama `canciones-movil`, diciembre 2026)
- «Pegar» se suma a «Elegir PDF» y «Escribir», solo en teléfono y solo para canciones nuevas o sin letra. Usa la misma revisión por partes, el mismo borrador y el mismo guardado de la 7A.
- `lib/importar/htmlPegado.ts` pasa el portapapeles a líneas: el texto simple manda y el HTML solo ayuda a ubicar acordes. Se lee como texto; nunca se convierte en página, no se ejecuta y no se guarda. `lib/importar/pegado.ts` decide qué es cada línea y la pasa a los renglones que ya entendía el importador de PDF.
- Un acorde solo se da por seguro cuando se sabe dónde iba. Con espacios perdidos quedan juntos al final de su línea, por revisar. Si ninguna línea de acordes empieza con espacios, se supone que se perdieron y todo queda por revisar.
- Entre corchetes (o marcado en la página de donde se copió) el lugar es exacto, también dentro de una palabra: no queda por revisar. «Dentro de una palabra, siempre por revisar» vale solo para PDF y acordes escritos encima. Excepciones: dos acordes en el mismo punto de una palabra (hay que separarlos) y uno entre paréntesis.
- «La», «Si», «Sol», «Mi», «A» y «E» solos se preguntan en «¿Letra o acorde?». Lo que parece menú, publicidad o enlace se muestra aparte y se puede agregar.
- No se probó con el portapapeles real del iPhone: el recorrido simula el aviso de pegar y escribe el texto. Es lo primero que hay que mirar en el teléfono.
- Medición (letra inventada): `CONTAR=1 node tests/portal/pegar-cancion.test.js`. Recorrido: `tests/e2e-menus/pegar-cancion.js`. Mutaciones: `tests/mutaciones/canciones-movil-e7b.json`.

## Canciones — etapa 5 «Servidor»: las partes se reconocen por su identidad (rama `canciones-movil`, diciembre 2026)
- **Antes:** el guardado emparejaba por lugar (la sección 2 del texto pisaba la fila 2). Quitar, insertar o mover una en medio cruzaba letra y acordes, y el arreglo mostraba otra parte. Es lo que dañó «All Hail King Jesus».
- **Ahora:** el editor (teléfono y escritorio) sabe qué fila es cada parte (`Documento.partes`, sigue al texto en cada edición) y al guardar manda el `id` de cada una más `quitadas`. El servidor (`emparejar`, `lib/admin/guardarAcordes.ts`) comprueba que sean secciones activas de ESA canción y que no falte ninguna; si algo no cuadra, 409 y no escribe nada. Nada se borra: una parte quitada queda desactivada, con su respaldo.
- **Sin identidad (pestaña con código anterior):** se busca por contenido y nombre, nunca por lugar. Si no hay una sola candidata clara, es una parte nueva y la anterior queda en respaldo. Si la letra guardada no corresponde a las secciones guardadas (así estaba la canción dañada), 409: hay que recargar.
- **Dos guardados en el mismo instante:** el servidor vuelve a leer justo antes de escribir; queda un margen de una fracción de segundo que solo cierra el SQL 069.
- **SQL 069 (`migrations/069-guardar-cancion-todo-o-nada.sql`): PROPUESTA, NO EJECUTADA.** Crea la función `guardar_cancion` (todo o nada y candado por canción). El código la usa si existe y si no, guarda paso a paso. No es obligatoria para emparejar por identidad. Probada en la base de descarte, que atiende una conexión a la vez: la espera real entre dos conexiones no se probó.
- **Qué más apunta a una parte:** `songs.default_arrangement` (orden y repeticiones, por `sectionId`): ya no cambia de parte. `song_section_variants` (acordes y respaldos, por `section_id`): los respaldos quedan con su parte. `service_song_arrangements` (variantes por servicio): ninguna pantalla lo lee, solo `scripts/backup.js`.
- **Resuelto en la etapa 6 para el teléfono; sigue así en el escritorio:** en una canción con arreglo propio, una parte nueva se agrega AL FINAL del arreglo (regla D2) y mover una parte en la letra no cambia su lugar en el arreglo. Las entradas de una parte quitada siguen guardadas y el lector las salta.
- Pruebas: `tests/auth/partes-ruta.test.js` (con `SOLO_DANO=1`, solo el daño: 10 de 10 casos fallan con el código anterior), `tests/portal/identidad-partes.test.js`, mutaciones `canciones-movil-e5.json`, y la ida y vuelta del respaldo comprueba además la identidad.

## Canciones en el teléfono — etapa 6 «Partes» (rama `canciones-movil`, diciembre 2026)
- **Regla:** el editor muestra las partes en el orden que ve el músico (`songs.default_arrangement`; sin él, el del texto). Una aparición = un lugar = un círculo. En el respaldo del 23-dic-2026, 1 de 22 canciones tiene orden propio y ninguna se vería distinta.
- El orden vive en el documento (`Documento.orden`), así que Deshacer revierte cada acción entera. Operaciones puras en `lib/ordenPartes.ts`. Al mover, el texto se acomoda al orden de primera aparición (es lo que muestran las pantallas que solo enseñan la letra).
- **Servidor:** el teléfono manda `estructura` + `baseOrden` (la huella del orden que mostró). Con ella el orden MANDA, también sobre uno propio; si otra persona lo cambió, 409. Sin ella (escritorio, pestañas de antes) todo sigue igual. **Sin migración**; funciona con y sin el SQL 069.
- **El orden anterior no queda en respaldo** al cambiarlo desde el editor (la letra, el tono y los acordes sí).
- Una parte guardada que no está en el orden se muestra al final con «El músico no ve esta parte» y un botón para agregarla.
- Un título agregado y sin nada escrito debajo no se guarda.
- Un borrador anterior a esta etapa recibe el orden de la canción, nunca el de siempre.
- La marca del círculo activo llega hasta la última parte, en el editor y en la lectura del músico (`lib/parteActiva.ts`). La parte tocada manda hasta que la persona se desplaza, también si vuelve arriba con la barra de estado del iPhone.
- Con el teléfono girado, el editor oculta la tira para dejar sitio a la letra.
- «Transición» (Tr, morado) e «Intro» están en las listas del teléfono. El escritorio no cambia sus botones.
- **Arrastrar no se hizo:** Subir y Bajar cubren todo.
- Pruebas: `tests/portal/orden-partes.test.js`, `tests/portal/partes-pantalla.test.js`, mutaciones `orden-partes.json`. Se retiraron las de la estructura anterior (S3 a S6b), que describían un menú que ya no existe.

## Canciones en el teléfono — «Reemplazar letra» (rama `canciones-movil`, diciembre 2026)
- En ⋯ de la ficha, solo teléfono y solo si la canción ya tiene letra o partes. Desde PDF o Pegar, con la misma revisión por partes.
- Todas las partes son nuevas (`reemplazar: true` en la ruta de acordes): no se empareja nada, así que sirve aunque la letra y las partes guardadas no se correspondan. Las de antes quedan desactivadas, con sus acordes en «Respaldo · …».
- **Qué queda en respaldo:** la letra y el tono en `song_text_backups`; en su `motivo` (`reemplazar-letra {…}`), qué partes estaban activas, en qué orden y la marca de sus respaldos. Sin migración.
- **Volver a la versión anterior:** todo está guardado, pero no hay botón; hoy se hace con SQL. Falta decidir «Volver a la versión anterior».
- Título, tono, tempo y los demás datos solo cambian si se eligen; aquí lo vacío tampoco se completa solo. El tono viaja con los acordes nuevos.
- Se guarda contra lo que la persona vio al empezar: si alguien cambió la canción, avisa y no escribe; confirmar otra vez la reemplaza.
- Si se deja el tono de la canción y el archivo está en otro, los acordes suenan como en el archivo (misma regla de la etapa 7A).
- Pruebas: `tests/auth/reemplazar-letra.test.js`, mutaciones `reemplazar-letra.json`.

## Canciones — doce tonos con un solo nombre (rama `canciones-movil`, diciembre 2026)
- **Lista única** (`TONOS`, `lib/tonos.ts`), en este orden: A, Bb, B, C, Db, D, Eb, E, F, Gb, G, Ab. La usan todos los selectores, en teléfono y en **escritorio** (excepción aprobada): ficha y datos, canción nueva, importar, editor, Orden del servicio y portal.
- Un tono guardado como A#, C#, D#, F# o G# se muestra con su equivalente (`tonoVisto`) en pantallas y correos. **La base no se cambia:** el nombre nuevo se escribe solo si la persona guarda la letra, los acordes, el bloque o el formulario. Guardar otro dato desde la hoja «Datos» no toca el tono. La huella no cambia: abrir no es editar.
- **Menores:** cada selector muestra dos grupos, «Mayores» y «Menores» (`components/OpcionesTono.tsx`), de doce tonos cada uno: Am, Bbm, Bm, Cm, C#m, Dm, Ebm, Em, Fm, F#m, Gm y G#m. A#m, Dbm, D#m, Gbm y Abm se ven con su nombre de la lista, sin tocar la base.
- **Grados en menor (no cambió):** el 1 es la tónica del relativo MAYOR; la tónica menor es el 6. En Am, C es 1 y Am es 6m.
- **De menor a menor** se transporta como entre mayores. **De mayor a menor, o al revés, NO:** los acordes siguen sonando igual (se vuelven a medir contra el tono nuevo) y la pantalla lo explica antes de guardar. El servidor rechaza «transportar» en ese caso (`planificarDatos`, motivo `modo`).
- **Tono de un servicio:** el grupo del otro modo sale apagado, porque el músico leería la canción en su tono original (regla de `tonoDeLectura`, no cambió).
- **Importar:** «Bbm», «Ebm», «F# minor» y «E - 74 bpm» se leían mal (B, E, Gb y Em); ya no. Si el archivo no dice el tono, se sugiere siempre un tono mayor: la persona lo confirma o elige el menor.
- En la hoja «Previsualizar tonalidad» del músico van los doce de su modo en una cuadrícula.
- El cuarto grado de Gb se escribe B, como hoy (en teoría, C♭). Está en la tabla `docs/escritura-acordes.html` para que lo decida el músico. La regla de los acordes de fuera del tono sigue sin aplicarse.
- Respaldo del 23-dic-2026: 0 de 22 canciones cambian de nombre de tono y ninguna está en menor.
- Pruebas: `tests/portal/tonos.test.js`, `tests/portal/lectura-c3d.test.js`, mutaciones `doce-tonos.json`.

## Canciones en el teléfono — «Volver a la versión anterior» (rama `canciones-movil`, diciembre 2026)
- **Dónde:** menú ⋯ de la ficha en teléfono, solo si hay una versión completa guardada. Muestra cuándo se cambió, quién la cambió (o «No sabemos quién la cambió»), qué tiene de distinto y la letra tal como estaba. «Ver otra versión» da la lista.
- **Qué vuelve:** letra, tono, acordes, partes y orden, juntos. Lo que hay en ese momento queda como otra versión: volver también se puede deshacer. No toca título, tempo, adjuntos ni setlists.
- **Cómo se guarda, sin migración:** cada guardado que cambia algo (letra, acordes, partes, tono, **o solo el orden**) deja una fila en `song_text_backups`; en `motivo` (texto libre) va la foto: partes, variante de cada una, orden e id de quien guardó (`fotoDe`, lib/admin/guardarAcordes.ts). Vale para el teléfono y para el escritorio, que comparten la ruta.
- **Cuántas se conservan:** todas, no se borra ninguna. La pantalla muestra las 20 más nuevas (`VERSIONES_VISIBLES`).
- **Límite:** los respaldos de antes de este cambio solo tienen letra y tono; siguen en la base, pero no se ofrecen porque no se podrían devolver completos. La excepción son los de «Reemplazar letra», que sí traían partes y orden (sin quién).
- **Si otra persona guardó después** de abrir la hoja: 409, no se escribe nada y se ofrece ver las versiones de ahora.
- **Con o sin SQL 069** funciona igual para la persona. Sin él, un corte a mitad se deshace desde el servidor (`deshacer`); con él, nunca queda a medias. No necesita cambios en el 069.
- Ruta: `/api/admin/canciones/versiones` (GET y POST, `autorizarCancion`). Pruebas: `tests/auth/versiones-cancion.test.js`, mutaciones `version-anterior.json`.

## Canciones — etapa 8, el líder edita canciones (rama `canciones-movil`, diciembre 2026)
- **Quién:** administrador, o líder de un equipo ACTIVO con biblioteca (`teams.library_access`), en su organización. La misma regla que `can_manage_library_files` (036); no mira el nombre del equipo. `requireLibraryEditor` (lib/auth/authorize.ts), en todas las rutas de canciones. Si no se puede comprobar, 503.
- **Qué puede:** crear, editar letra, acordes y datos, importar, reemplazar, volver a una versión y publicar. **No** puede archivar ni eliminar: no hay ruta para eso y la 063 solo se lo permite al administrador.
- **Rutas nuevas:** `GET/POST /api/admin/canciones` (lista con borradores; crear), `/publicar` y `/caratula`. La organización sale de la sesión o de la canción. En el teléfono, crear, importar, datos, publicar y carátula ya no escriben desde el navegador, tampoco para el administrador. El escritorio sigue como estaba.
- **Pantalla:** `/home/canciones`, solo teléfono, la misma de Canciones con `lider`. Se entra desde el Inicio del líder si `/api/lider/inicio` trae `editaCanciones`. En escritorio lleva a `/home`.
- **Adjuntos del líder, solo lectura (sin decidir más):** el almacenamiento ya deja al líder subir, reemplazar y borrar archivos (036 y 062), pero la tabla `song_attachments` es solo del administrador (063). Subir desde el navegador dejaría un archivo suelto y quitar dejaría un adjunto roto, así que en su pantalla solo los abre. El permiso del almacenamiento sigue siendo más ancho que la tabla: conviene igualarlos cuando se decida.
- **Setlist:** el líder no puede cambiarlo (`/api/service-blocks` es solo del administrador).
- **Bucket `song-covers`:** la ruta nueva no necesita su política abierta de subida, pero el escritorio sí; cerrarla va con los pendientes de Storage.
- Sin SQL. Pruebas: `tests/auth/lider-canciones.test.js`, mutaciones `lider-canciones.json`.

## Canciones en el teléfono — adjuntos por el servidor, también para el líder (rama `canciones-movil`, diciembre 2026)
- **Quién:** administrador y líder de un equipo activo con biblioteca pueden ver, abrir, subir, agregar enlaces y quitar (`/api/admin/canciones/adjuntos`, `autorizarCancion`). En **escritorio** el administrador sigue igual: desde el navegador, con su sesión.
- **Límites, los mismos:** PDF e imágenes hasta 25 MB; MP3, M4A y AAC hasta 20 MB. El servidor los comprueba con el archivo ya guardado (tamaño, tipo y primeros bytes).
- **La fila y el archivo, juntos** (`lib/admin/adjuntosCancion.ts`): se usa una carpeta intermedia, `pendiente/`, que ninguna pantalla lee. Si un paso falla, se deshace o se puede reintentar sin duplicar. Si el servidor se corta a la mitad, abrir el adjunto lo recupera; lo demás lo arregla el repaso, tres horas después, la próxima vez que alguien abra los adjuntos de esa canción. El repaso solo toca `pendiente/`.
- **Quitar** pide confirmar, en teléfono. Al terminar de importar, el líder también puede adjuntar el PDF.
- **Permiso sobrante del almacenamiento:** `migrations/070-PROPUESTA-almacenamiento-solo-administrador.sql`, sin ejecutar. Va después de que este código esté en main. No afecta al administrador en escritorio.
- Pruebas: `tests/auth/adjuntos-lider.test.js` (siete personas y un corte en cada paso), `tests/portal/adjuntos-cliente.test.js`, mutaciones `adjuntos-lider.json`.

## Orden de subida de `canciones-movil` (corregido por Claudia, diciembre 2026)
1. `canciones-movil` **no** se une a `dev` antes del despliegue de seguridad.
2. Primero va `dev`, tal como está congelado, a `main`, con sus SQL 064 a 068.
3. Cuando esté estable, `canciones-movil` se actualiza con `main`, se vuelve a probar y sube aparte.
4. El SQL 069 y la propuesta 070 van después, cada uno con su OK.


## Setlist del líder de Alabanza y ordenar en el teléfono (23 dic 2026, rama canciones-movil)
- **Quién:** administrador, o líder de un equipo activo con biblioteca (`requireLibraryEditor`). En el respaldo del 23-dic solo Alabanza tiene biblioteca. Si algún día otro equipo la tiene, sus líderes también podrán cambiar el setlist.
- **Qué puede:** agregar, cambiar (canción, tono, quién dirige, observación), quitar y mover canciones, en servicios que no han pasado. Los demás bloques no se tocan. Todo por `/api/lider/setlist`, sin avisos.
- **Quién dirige:** el líder elige entre las personas de Alabanza asignadas a ese servicio que no declinaron. El administrador, como antes, entre las asignadas en una sección «voces». Quien ya estaba se conserva aunque no esté en la lista.
- **Dos personas a la vez:** el líder nunca pisa un cambio ajeno (409 y se vuelve a leer). Las ediciones del administrador siguen por `/api/service-blocks`, sin esa comprobación: gana la última.
- **«—» en tono y «Sin asignar» (administrador):** corregido en el teléfono y en el escritorio (viajan como nulo; OK de Claudia, 24 dic). Queda igual: en la fila del escritorio, elegir «— Seleccionar canción —» no vacía la canción guardada.
- **Bloque «Canciones» de las plantillas (decisión de Claudia, 24 dic):** la primera canción lo reemplaza y ocupa su lugar, en el escritorio y en el teléfono, para el administrador y el líder; las siguientes van al final. Es el único bloque que el líder puede reemplazar. El bloque convertido conserva su id, duración y nota.
- **Arrastre con el dedo del checklist, error anterior corregido aquí:** en Chrome (emulando teléfono) la fila se levantaba y volvía a su sitio: al salir del árbol, sus `touchmove` no llegaban al freno del scroll y el navegador cancelaba el gesto. Está igual en `dev`; el arreglo va solo en esta rama. En un iPhone real no se ha probado.
- **Al reencender los avisos:** `trg_notify_setlist_change` (apagado) avisa por CUALQUIER cambio en `service_blocks`, así que los cambios del líder también avisarían. Decidirlo en esa fase.

## Primera apertura: adelantar los datos (26 dic 2026) — pendiente, no programar
- En un iPhone la primera apertura puede esperar entre 0,3 y 0,5 s con el logo quieto, porque los datos se piden después de cargar la app. Se podrían pedir desde el guion del HTML. Claudia decidió no programarlo por ahora.
