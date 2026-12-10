// Hoja «Bloquear fecha» en TELÉFONO (opción B «Todos o elegir»): estructura en columna (cabecera fija, cuerpo que se desplaza, pie fijo), selector con el componente Segmentado, fichas de 36 px, línea de ayuda y botón de etiqueta fija con candado,
// botón apagado legible. La rama de escritorio (la hoja de siempre) queda intacta. La medición en un navegador real está en tests/e2e-menus/escenarios/bloqueo-telefono.json.
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), leer = f => fs.readFileSync(path.join(R, f), 'utf8'), sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, ''), plano = t => sinCom(t).replace(/\s+/g, ' ')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('hoja «Bloquear fecha» · teléfono')
const D = 'app/portal/_components/disponibilidad/Disponibilidad.tsx', C = 'app/portal/_components/disponibilidad/bloqueo-telefono.module.css', S = 'app/portal/_components/selector-equipos/SelectorEquipos.tsx', SC = 'app/portal/_components/selector-equipos/selector-equipos.module.css'

t('el día en TELÉFONO abre el flujo del Inicio (FechaTelefono) y ya no la hoja de interruptores; el escritorio conserva SU hoja, sin la rama de teléfono', () => {
  const x = plano(leer(D))
  assert.ok(x.includes("const abrirDia = (d:string, el:HTMLElement) => { if(telefono){ setFechaTel(d); return } diaRef.current = el; setSelectedDay(d);"), 'en teléfono el día va a FechaTelefono')
  assert.ok(x.includes('{telefono && fechaTel && ( <FechaTelefono key={fechaTel} fecha={fechaTel}'), 'se monta solo en teléfono y con un día tocado')
  assert.ok(x.indexOf('useState<string|null>(null)') < x.indexOf("if(estado!=='ok') return("), 'el estado nuevo está antes del return temprano (orden de hooks)')
  assert.ok(x.includes("style={{background:NAV_BG}} onKeyDown={teclaHoja}"), 'la hoja de escritorio sin estilos de teléfono'); assert.ok(!x.includes('COLUMNA_BLOQUEO') && !x.includes('bq.cuerpo') && !x.includes('bq.pie') && !x.includes('bq.campo') && !x.includes('puedeBloquear'), 'sin la rama de teléfono del día')
  assert.ok(x.includes('className={hoja.hoja} {...atributosHoja(presDia)}'), 'la hoja conserva su className y su presencia')
  const c = plano(leer(C)); assert.ok(/^@media \(max-width:768px\) \{/.test(c.trim())); assert.ok(!/\.cuerpo\{|\.pie\{|\.campo\{/.test(c), 'el CSS del día en teléfono ya no existe') })
t('selector «Todos / Elegir»: ahora es el componente compartido SelectorEquipos (motivo: lo usan también la hoja del Inicio y el rango); con el Segmentado, dos opciones con ícono; con un solo equipo no hay selector: su equipo y «tu equipo»', () => {
  const x = plano(leer(D)), c = plano(leer(S))
  assert.ok(c.includes("import Segmentado from '../segmentado/Segmentado'"))
  assert.ok(c.includes("opciones={[{ valor: 'todos', texto: 'Todos', icono: Users }, { valor: 'elegir', texto: 'Elegir', icono: SlidersHorizontal }]}"))
  assert.ok(/if \(!hayQueElegir\(equipos\.length\)\) \{[\s\S]*?<em>tu equipo<\/em>/.test(c))
  assert.ok(c.includes("if (m === 'todos') setMarcados(todos)"), '«Todos» marca todos los equipos y la hoja siempre abre en «Todos»')
  assert.ok(/<button key=\{t\.id\} type="button" className=\{ui\.ficha\} aria-pressed=\{marcados\.includes\(t\.id\)\}/.test(c), 'las fichas son botones con aria-pressed')
  assert.ok(!x.includes('idEtiqueta="disp-equipos-etiqueta"'), 'la hoja del día ya no lo usa (abre el flujo del Inicio)')
  assert.ok(x.includes('idEtiqueta="disp-rango-equipos-etiqueta"') && /\{telefono \? \(<> <p className=\{bq\.etiqueta\} id="disp-rango-equipos-etiqueta">/.test(x), 'el rango lo usa en teléfono')
  assert.ok(x.includes("setSelTeams(allTeamIds);setModoEq('todos');setRangeForm("), 'el rango abre en «Todos»') })
t('«Bloquear un rango» en teléfono conserva su pie: la ayuda de equipos sale de lib/portal/selectorEquipos.ts y el botón apagado es legible; el botón de escritorio del día no cambia', () => {
  const x = plano(leer(D))
  const lib = plano(leer('lib/portal/selectorEquipos.ts')); for (const s of ["'Elige al menos un equipo.'", "'Se bloqueará en todos tus equipos.'", '`Se bloqueará en ${marcados} ${marcados === 1 ? \'equipo\' : \'equipos\'}.`']) assert.ok(lib.includes(s), s)
  assert.ok(x.includes('ayudaEquipos(') && x.includes('className={`anc-bt anc-bt--p ${bq.boton}`}'), 'el rango usa la ayuda y el botón del teléfono')
  assert.ok(x.includes("{savingBlock?'Guardando...':'Bloquear fecha'}"), 'el botón de escritorio no cambia') })
t('escritorio intacto: el botón de siempre (estilos en línea con ACCENT / C.sunk), los interruptores de equipo (TeamSwitches) y la razón con su etiqueta original', () => {
  const x = plano(leer(D))
  assert.ok(x.includes("background:reasonInput.trim()?ACCENT:C.sunk,color:C.onAccent,border:'none',borderRadius:'0.5625rem'"))
  assert.ok(x.includes('<TeamSwitches teams={teams} selected={selTeams} onToggle={toggleSel}'))
  assert.ok(x.includes('{tarjetaDia} {isSelectedBlocked ? ('), 'en escritorio la tarjeta del servicio sigue donde estaba (ahora sin condición de teléfono: la rama de teléfono ya no existe aquí)') })
t('medidas: filas de 44 px, fichas de 36 px, esquinas de --anc-btn-esq, zona táctil de las fichas de 44; botón apagado legible (opacity 1, --anc-sunk con texto --anc-ink-2) y sin colores escritos a mano', () => {
  const c = plano(leer(C)), sc = plano(leer(SC))
  assert.ok(/^@media \(max-width:768px\) \{/.test(sc.trim()), 'el selector compartido solo existe en teléfono')
  assert.ok(/\.solo, \.resumen\{[^}]*min-height:max\(44px, 2\.75rem\)[^}]*border-radius:var\(--anc-btn-esq\)/.test(sc))
  assert.ok(/\.ficha\{[^}]*height:2\.25rem;/.test(sc) && /\.ficha::after\{[^}]*top:-0\.25rem; bottom:-0\.25rem;/.test(sc))
  assert.ok(/\.ficha\[aria-pressed="true"\]\{ border-color:var\(--anc-ink\); background:var\(--anc-ink\); color:var\(--anc-panel-solid\);/.test(sc), 'la ficha elegida va en negro con texto claro')
  assert.ok(/\.ficha\{[^}]*border:1px solid var\(--anc-borde-control\)/.test(sc), 'las fichas llevan el borde de control (≥ 3:1)')
  assert.ok(/(^|[^.\w-])\.boton:global\(\.anc-bt\):disabled\{ opacity:1; background:var\(--anc-sunk\); color:var\(--anc-ink-2\);/.test(c), 'el botón apagado del rango sigue legible')
  assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(c) && !/#[0-9a-fA-F]{3,6}\b/.test(sc), 'sin colores escritos') })
console.log(`${n} comprobaciones OK`)
