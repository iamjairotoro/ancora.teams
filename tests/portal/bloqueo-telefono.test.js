// Hoja «Bloquear fecha» en TELÉFONO (opción B «Todos o elegir»): estructura en columna (cabecera fija, cuerpo que se desplaza, pie fijo), selector con el componente Segmentado, fichas de 36 px, línea de ayuda y botón de etiqueta fija con candado,
// botón apagado legible. La rama de escritorio (la hoja de siempre) queda intacta. La medición en un navegador real está en tests/e2e-menus/escenarios/bloqueo-telefono.json.
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs')
const R = path.resolve(__dirname, '..', '..'), leer = f => fs.readFileSync(path.join(R, f), 'utf8'), sinCom = t => t.replace(/\/\*[\s\S]*?\*\//g, ''), plano = t => sinCom(t).replace(/\s+/g, ' ')
let n = 0; const t = (m, f) => { f(); n++; console.log('  ok', m) }
console.log('hoja «Bloquear fecha» · teléfono')
const D = 'app/portal/_components/disponibilidad/Disponibilidad.tsx', C = 'app/portal/_components/disponibilidad/bloqueo-telefono.module.css', S = 'app/portal/_components/selector-equipos/SelectorEquipos.tsx', SC = 'app/portal/_components/selector-equipos/selector-equipos.module.css'

t('la hoja del día pasa a columna SOLO en teléfono y con «Bloquear fecha» (no con «Quitar bloqueo»); el CSS vive dentro de @media (max-width:768px)', () => {
  const x = plano(leer(D)), c = plano(leer(C))
  assert.ok(x.includes("style={telefono && !isSelectedBlocked ? {background:NAV_BG, ...COLUMNA_BLOQUEO} : {background:NAV_BG}}"), 'solo teléfono y solo con «Bloquear fecha»')
  assert.ok(x.includes("const COLUMNA_BLOQUEO:React.CSSProperties = {display:'flex',flexDirection:'column',overflow:'hidden'}"))
  assert.ok(x.includes('className={hoja.hoja} {...atributosHoja(presDia)}'), 'la hoja conserva su className y su presencia')
  assert.ok(/^@media \(max-width:768px\) \{/.test(c.trim()))
  assert.ok(/\.cuerpo\{ flex:1 1 auto; min-height:0; overflow-y:auto;/.test(c), 'el cuerpo se desplaza y nada se encoge')
  assert.ok(/\.pie\{ flex:none;/.test(c)) })
t('selector «Todos / Elegir»: ahora es el componente compartido SelectorEquipos (motivo: lo usan también la hoja del Inicio y el rango); con el Segmentado, dos opciones con ícono; con un solo equipo no hay selector: su equipo y «tu equipo»', () => {
  const x = plano(leer(D)), c = plano(leer(S))
  assert.ok(c.includes("import Segmentado from '../segmentado/Segmentado'"))
  assert.ok(c.includes("opciones={[{ valor: 'todos', texto: 'Todos', icono: Users }, { valor: 'elegir', texto: 'Elegir', icono: SlidersHorizontal }]}"))
  assert.ok(/if \(!hayQueElegir\(equipos\.length\)\) \{[\s\S]*?<em>tu equipo<\/em>/.test(c))
  assert.ok(c.includes("if (m === 'todos') setMarcados(todos)"), '«Todos» marca todos los equipos y la hoja siempre abre en «Todos»')
  assert.ok(/<button key=\{t\.id\} type="button" className=\{ui\.ficha\} aria-pressed=\{marcados\.includes\(t\.id\)\}/.test(c), 'las fichas son botones con aria-pressed')
  assert.ok(x.includes('<SelectorEquipos equipos={teams} modo={modoEq} onModo={m=>{ setModoEq(m); if(m===\'todos\') setSelTeams(allTeamIds) }} marcados={selTeams} onAlternar={toggleSel} idEtiqueta="disp-equipos-etiqueta"/>'), 'la hoja del día lo usa')
  assert.ok(x.includes('idEtiqueta="disp-rango-equipos-etiqueta"') && /\{telefono \? \(<> <p className=\{bq\.etiqueta\} id="disp-rango-equipos-etiqueta">/.test(x), 'el rango lo usa en teléfono')
  assert.ok(x.includes("setSelTeams(allTeamIds);setModoEq('todos');setRangeForm("), 'el rango abre en «Todos»') })
t('pie: línea de ayuda con los cuatro textos y botón anc-bt primario con candado de etiqueta FIJA («Bloquear fecha»); el conteo va solo en la ayuda', () => {
  const x = plano(leer(D))
  assert.ok(x.includes("'Escribe el motivo para continuar.'") && x.includes('ayudaEquipos(teams.length, selTeams.length)'), 'ayuda del motivo en la hoja; la de equipos sale de lib/portal/selectorEquipos.ts (motivo: compartida con el Inicio)')
  const lib = plano(leer('lib/portal/selectorEquipos.ts')); for (const s of ["'Elige al menos un equipo.'", "'Se bloqueará en todos tus equipos.'", '`Se bloqueará en ${marcados} ${marcados === 1 ? \'equipo\' : \'equipos\'}.`']) assert.ok(lib.includes(s), s)
  assert.ok(x.includes('<Lock className="anc-bt__ico" aria-hidden="true"/><span className="anc-bt__txt">Bloquear fecha</span>'))
  assert.ok(x.includes('className={`anc-bt anc-bt--p ${bq.boton}`}') && x.includes('disabled={!puedeBloquear}') && x.includes('aria-live="polite">{ayudaBloqueo}'))
  assert.ok(x.includes("{savingBlock?'Guardando...':'Bloquear fecha'}"), 'el botón de escritorio no cambia') })
t('escritorio intacto: el botón de siempre (estilos en línea con ACCENT / C.sunk), los interruptores de equipo (TeamSwitches) y la razón con su etiqueta original', () => {
  const x = plano(leer(D))
  assert.ok(x.includes("background:reasonInput.trim()?ACCENT:C.sunk,color:C.onAccent,border:'none',borderRadius:'0.5625rem'"))
  assert.ok(x.includes('<TeamSwitches teams={teams} selected={selTeams} onToggle={toggleSel}'))
  assert.ok(x.includes('{!(telefono && !isSelectedBlocked) && tarjetaDia}'), 'en escritorio la tarjeta del servicio sigue donde estaba') })
t('medidas: filas de 44 px, fichas de 36 px, esquinas de --anc-btn-esq, zona táctil de las fichas de 44; botón apagado legible (opacity 1, --anc-sunk con texto --anc-ink-2) y sin colores escritos a mano', () => {
  const c = plano(leer(C)), sc = plano(leer(SC))
  assert.ok(/^@media \(max-width:768px\) \{/.test(sc.trim()), 'el selector compartido solo existe en teléfono')
  assert.ok(/\.solo, \.resumen\{[^}]*min-height:max\(44px, 2\.75rem\)[^}]*border-radius:var\(--anc-btn-esq\)/.test(sc))
  assert.ok(/\.ficha\{[^}]*height:2\.25rem;/.test(sc) && /\.ficha::after\{[^}]*top:-0\.25rem; bottom:-0\.25rem;/.test(sc))
  assert.ok(/\.ficha\[aria-pressed="true"\]\{ border-color:var\(--anc-ink\); background:var\(--anc-ink\); color:var\(--anc-panel-solid\);/.test(sc), 'la ficha elegida va en negro con texto claro')
  assert.ok(/\.ficha\{[^}]*border:1px solid var\(--anc-borde-control\)/.test(sc), 'las fichas llevan el borde de control (≥ 3:1)')
  /* motivo (contraste, tanda 1): el selector ya no cuelga de .pie para servir también a «Guardar bloqueo» del rango */ assert.ok(/(^|[^.\w-])\.boton:global\(\.anc-bt\):disabled\{ opacity:1; background:var\(--anc-sunk\); color:var\(--anc-ink-2\);/.test(c))
  assert.ok(/\.campo\{[^}]*font-size:var\(--fs-16px\);/.test(c), 'el campo mantiene 16 px (sin zoom en iOS)')
  assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(c) && !/#[0-9a-fA-F]{3,6}\b/.test(sc), 'sin colores escritos') })
console.log(`${n} comprobaciones OK`)
