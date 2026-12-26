// Arrastrar ítems y bloques del checklist del líder: adónde cae, un paso con el teclado y la pulsación larga (lógica pura). Correr: `node tests/portal/checklist-arrastre.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), sinCom = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')
const F = require(resolver(path.join(RAIZ, 'lib/checklist/filas'))), A = require(resolver(path.join(RAIZ, 'lib/checklist/arrastre'))), P = require(resolver(path.join(RAIZ, 'lib/checklist/pulsacionLarga')))

correr(async () => {
  await prueba('indiceHermano: el hueco solo pasa a un vecino al cruzar su CENTRO (sin parpadeo entre dos lugares) y puede cruzar varios de una vez', async () => {
    const c = [30, 90, 150]
    assert.equal(A.indiceHermano(89, 1, c), 1); assert.equal(A.indiceHermano(91, 1, c), 2, 'cruzó el centro del 2.º'); assert.equal(A.indiceHermano(29, 1, c), 0)
    assert.equal(A.indiceHermano(1000, 0, c), 3); assert.equal(A.indiceHermano(-1000, 3, c), 0); assert.equal(A.indiceHermano(60, 9, c), 1, 'índice fuera de rango se corrige'); assert.equal(A.indiceHermano(5, 0, []), 0)
    // estable: aplicar dos veces con el mismo puntero no cambia nada
    for (const y of [10, 30, 60, 90, 120, 150, 200]) for (let k = 0; k <= 3; k++) { const a = A.indiceHermano(y, k, c); assert.equal(A.indiceHermano(y, a, c), a, `y=${y} k=${k}`) } })
  await prueba('destinoItem: dentro del mismo bloque reordena; al entrar a OTRO bloque de la posición cae donde está el puntero; fuera de todo bloque no cambia; un bloque vacío recibe el ítem', async () => {
    const bl = [{ grupoId: 'g1', top: 0, bottom: 200, centros: [30, 90, 150] }, { grupoId: 'g2', top: 230, bottom: 400, centros: [260, 320] }, { grupoId: null, top: 430, bottom: 500, centros: [] }]
    assert.deepEqual(A.destinoItem(100, { grupoId: 'g1', indice: 0 }, bl), { grupoId: 'g1', indice: 2 })
    assert.deepEqual(A.destinoItem(300, { grupoId: 'g1', indice: 0 }, bl), { grupoId: 'g2', indice: 1 }, 'entra a g2 después de su primer ítem')
    assert.deepEqual(A.destinoItem(235, { grupoId: 'g1', indice: 2 }, bl), { grupoId: 'g2', indice: 0 })
    assert.deepEqual(A.destinoItem(215, { grupoId: 'g1', indice: 1 }, bl), { grupoId: 'g1', indice: 1 }, 'entre bloques: se queda')
    assert.deepEqual(A.destinoItem(450, { grupoId: 'g1', indice: 1 }, bl), { grupoId: null, indice: 0 }, 'bloque suelto vacío')
    assert.deepEqual(A.destinoItem(900, { grupoId: 'g2', indice: 1 }, bl), { grupoId: 'g2', indice: 1 }, 'fuera de todo: igual') })
  await prueba('colocar: saca el ítem de donde estaba y lo pone en el destino; nunca pierde ni repite ids; un destino que no existe o un id desconocido dejan todo igual', async () => {
    const g = [{ grupoId: 'a', ids: ['1', '2', '3'] }, { grupoId: 'b', ids: ['4', '5'] }, { grupoId: null, ids: [] }]
    assert.deepEqual(A.colocar(g, '2', { grupoId: 'a', indice: 2 }).map(x => x.ids), [['1', '3', '2'], ['4', '5'], []])
    assert.deepEqual(A.colocar(g, '2', { grupoId: 'b', indice: 1 }).map(x => x.ids), [['1', '3'], ['4', '2', '5'], []]); assert.deepEqual(A.colocar(g, '5', { grupoId: null, indice: 0 }).map(x => x.ids), [['1', '2', '3'], ['4'], ['5']])
    assert.deepEqual(A.colocar(g, '2', { grupoId: 'zz', indice: 0 }), g); assert.deepEqual(A.colocar(g, 'x', { grupoId: 'a', indice: 0 }), g); assert.deepEqual(A.colocar(g, '1', { grupoId: 'a', indice: 99 }).map(x => x.ids)[0], ['2', '3', '1'], 'índice grande: al final')
    for (const id of ['1', '2', '3', '4', '5']) for (const d of [{ grupoId: 'a', indice: 0 }, { grupoId: 'b', indice: 1 }, { grupoId: null, indice: 0 }]) { const r = A.colocar(g, id, d); assert.deepEqual(r.flatMap(x => x.ids).sort(), ['1', '2', '3', '4', '5']); assert.deepEqual(A.lugarDe(r, id), { grupoId: d.grupoId, indice: Math.min(d.indice, r.find(x => x.grupoId === d.grupoId).ids.length - 1) }) }
    assert.equal(A.lugarDe(g, 'x'), null); assert.deepEqual(A.lugarDe(g, '4'), { grupoId: 'b', indice: 0 }) })
  await prueba('pasoTeclado: ↑/↓ mueve un lugar dentro del bloque y, en el borde, pasa al bloque vecino (al final del de arriba, al principio del de abajo); en el primer y último lugar de todos devuelve null', async () => {
    const g = [{ grupoId: 'a', ids: ['1', '2'] }, { grupoId: 'b', ids: ['3', '4'] }]
    assert.deepEqual(A.pasoTeclado(g, '2', { grupoId: 'a', indice: 1 }, -1), { grupoId: 'a', indice: 0 }); assert.deepEqual(A.pasoTeclado(g, '1', { grupoId: 'a', indice: 0 }, 1), { grupoId: 'a', indice: 1 })
    assert.deepEqual(A.pasoTeclado(g, '2', { grupoId: 'a', indice: 1 }, 1), { grupoId: 'b', indice: 0 }, 'baja al bloque siguiente'); assert.deepEqual(A.pasoTeclado(g, '3', { grupoId: 'b', indice: 0 }, -1), { grupoId: 'a', indice: 2 }, 'sube al final del anterior')
    assert.equal(A.pasoTeclado(g, '1', { grupoId: 'a', indice: 0 }, -1), null); assert.equal(A.pasoTeclado(g, '4', { grupoId: 'b', indice: 1 }, 1), null); assert.equal(A.pasoTeclado(g, '1', { grupoId: 'zz', indice: 0 }, 1), null)
    // recorrerlo todo con ↓ pasa por TODOS los lugares sin saltarse ninguno y termina
    let d = { grupoId: 'a', indice: 0 }, vistos = ['a0']; for (let n = 0; n < 20; n++) { const s = A.pasoTeclado(g, '1', d, 1); if (!s) break; d = s; vistos.push(s.grupoId + s.indice) } assert.deepEqual(vistos, ['a0', 'a1', 'b0', 'b1', 'b2']) })
  await prueba('pulsación larga: se activa a los 300 ms quieta; se cancela si el dedo se va más de 8 px antes (es scroll); soltar antes es un toque; solo avisa una vez', async () => {
    const reloj = { t: 0, tareas: [], poner(f, ms) { const h = { f, en: this.t + ms, vivo: true }; this.tareas.push(h); return h }, quitar(h) { h.vivo = false }, avanza(ms) { this.t += ms; for (const h of this.tareas) if (h.vivo && h.en <= this.t) { h.vivo = false; h.f() } } }
    const lista = []; const p = P.crearPulsacionLarga((x, y) => lista.push([x, y]), { temporizador: reloj })
    p.abajo(10, 20); reloj.avanza(299); assert.equal(lista.length, 0); reloj.avanza(2); assert.deepEqual(lista, [[10, 20]]); assert.equal(p.activa(), true); assert.equal(p.mueve(500, 500), false, 'ya activa: mover no la cancela'); assert.equal(p.suelta(), true); assert.equal(p.activa(), false)
    p.abajo(0, 0); assert.equal(p.mueve(3, 4), false, '5 px: dentro de la tolerancia'); assert.equal(p.mueve(20, 0), true, 'se fue: scroll'); reloj.avanza(1000); assert.equal(lista.length, 1, 'no se activó'); assert.equal(p.suelta(), false)
    p.abajo(0, 0); reloj.avanza(100); assert.equal(p.suelta(), false, 'toque corto'); reloj.avanza(1000); assert.equal(lista.length, 1)
    p.abajo(0, 0); p.cancela(); reloj.avanza(1000); assert.equal(lista.length, 1); p.abajo(5, 5); reloj.avanza(300); assert.equal(lista.length, 2); p.suelta() })
  await prueba('filas: al arrastrar, el ítem sale de su lugar y queda un hueco en el destino (o la fila levantada con teclado); sin destino (otra posición) el hueco queda en el origen apagado; nunca pierde ni repite filas', async () => {
    const it = id => ({ id }), g = { a: [it('1'), it('2'), it('3')], b: [it('4')] }, dr = it('2')
    const ids = fs => fs.map(f => (f.hueco ? '·' : f.item.id)).join('')
    assert.equal(ids(F.filasDeGrupo(g.a, 'a', null, null)), '123')
    const a1 = { id: '2', origen: { grupoId: 'a', indice: 1 }, dest: { grupoId: 'a', indice: 2 }, modo: 'puntero' }
    assert.equal(ids(F.filasDeGrupo(g.a, 'a', a1, dr)), '13·'); assert.equal(ids(F.filasDeGrupo(g.b, 'b', a1, dr)), '4', 'el otro bloque no cambia')
    const a2 = { ...a1, dest: { grupoId: 'b', indice: 0 } }; assert.equal(ids(F.filasDeGrupo(g.a, 'a', a2, dr)), '13'); assert.equal(ids(F.filasDeGrupo(g.b, 'b', a2, dr)), '·4')
    const a3 = { ...a1, dest: null }; const f3 = F.filasDeGrupo(g.a, 'a', a3, dr); assert.equal(ids(f3), '1·3'); assert.equal(f3[1].fuera, true, 'apagado')
    const a4 = { ...a1, modo: 'teclado' }; const f4 = F.filasDeGrupo(g.a, 'a', a4, dr); assert.equal(ids(f4), '13' + '2'); assert.equal(f4[2].levantado, true)
    for (const d of [{ grupoId: 'a', indice: 0 }, { grupoId: 'a', indice: 9 }, { grupoId: 'b', indice: 1 }, null]) for (const modo of ['puntero', 'teclado']) { const a = { ...a1, dest: d, modo }; const todo = [...F.filasDeGrupo(g.a, 'a', a, dr), ...F.filasDeGrupo(g.b, 'b', a, dr)]; const vistos = [...todo.filter(f => !f.hueco).map(f => f.item.id), ...todo.filter(f => f.hueco).map(() => '2')].sort().join(''); assert.equal(vistos, '1234', 'ninguno se pierde ni se repite'); assert.equal(todo.filter(f => f.hueco || f.levantado).length, 1, 'un solo lugar para lo arrastrado') } })
  await prueba('bloques: el suelto va siempre primero; el arrastrado sale y su hueco (o el bloque levantado) queda en el índice de destino entre los de nombre', async () => {
    const bl = [{ id: null }, { id: 'x' }, { id: 'y' }, { id: 'z' }], ids = es => es.map(e => (e.hueco ? '·' : (e.g.id ?? '_'))).join('')
    assert.equal(ids(F.bloquesConArrastre(bl, null)), '_xyz'); assert.equal(ids(F.bloquesConArrastre(bl, { id: 'x', origen: 0, dest: 2, modo: 'puntero' })), '_yz·'); assert.equal(ids(F.bloquesConArrastre(bl, { id: 'z', origen: 2, dest: 0, modo: 'puntero' })), '_·xy')
    assert.equal(ids(F.bloquesConArrastre(bl, { id: 'y', origen: 1, dest: null, modo: 'puntero' })), '_x·z'); const t = F.bloquesConArrastre(bl, { id: 'y', origen: 1, dest: 0, modo: 'teclado' }); assert.equal(ids(t), '_yxz'); assert.equal(t[1].levantado, true)
    assert.equal(ids(F.bloquesConArrastre(bl, { id: 'x', origen: 0, dest: -5, modo: 'puntero' })), '_·yz'); assert.equal(ids(F.bloquesConArrastre(bl, { id: 'q', origen: 0, dest: 1, modo: 'puntero' })), '_xyz', 'id desconocido: igual') })
  await prueba('pantalla: mantener apretado en la fila y en el título del bloque; soltar guarda con las acciones de siempre (ordenar-items, mover-item y luego ordenar-items, ordenar-grupos); 409 y fallo avisan; nada de esto en la pantalla del voluntario ni en el escritorio', async () => {
    const c = sinCom(leer('components/servicio-movil/ChecklistLider.tsx')), h = sinCom(leer('components/servicio-movil/useArrastreChecklist.tsx')), css = leer('components/servicio-movil/checklist-lider.module.css')
    assert.ok(/arrastre\.propsItem\(clave, i\.id, i\.texto, i\.checked\)/.test(c) && /arrastre\.propsBloque\(clave, g\.id/.test(c), 'la fila y el título de bloque se levantan')
    assert.ok(/arrastre\.tecladoItem\(/.test(c) && /arrastre\.tecladoBloque\(/.test(c) && /aria-live="assertive"/.test(c) && /aria-describedby="ayuda-arrastre"/.test(c), 'teclado con aviso hablado')
    assert.ok(/data-sin-arrastre role="checkbox"/.test(c) && /className=\{ui\.ancla\} data-sin-arrastre/.test(c), 'la casilla y el ⋯ no levantan la fila')
    assert.ok(/accion: 'mover-item', itemId: id, grupoId: destino\.id[\s\S]*?accion: 'ordenar-items'[\s\S]*?grupoId: destino\.id, ids: ordenDestino/.test(c), 'otro bloque: mover-item y luego el orden del destino')
    assert.ok(/moverGrupoA\(p, g, k\)/.test(c) && /accion: 'ordenar-grupos'/.test(c), 'bloques: ordenar-grupos')
    assert.ok(/data-pos=\{clave\}/.test(c) && /data-item=\{i\.id\}/.test(c) && /data-bloque=\{g\.id \?\? '_'\}/.test(c), 'lo que el gesto mide')
    assert.ok(/await cargar\(\); setAviso\(T\.noSePudoGuardar\)/.test(c) && /\{ await fallo\(\); return \}/.test(c) && /\) await fallo\(\)\n/.test(c), 'si falla (y no es 409): vuelve a lo del servidor y avisa'); assert.ok(/setAviso\(T\.cambioElBloque\)/.test(c), '409: aviso «Otra persona cambió este bloque»')
    assert.ok(/habilitado: seleccion === null && !ocupado/.test(c), 'no arrastra con otra cosa en curso')
    assert.ok(/el\.addEventListener\('touchmove', sinScroll, \{ passive: false \}\)/.test(h) && /el\.removeEventListener\('touchmove', sinScroll\)/.test(h) && /if \(activo && ev\.cancelable\) ev\.preventDefault\(\)/.test(h), 'la fila levantada sale del árbol: el freno del scroll va en ella, no solo en window')
    assert.ok(/new RegExp|PointerEvent|pointerType/.test(h) || /onPointerDown/.test(h), 'gesto por punteros'); assert.ok(/navigator\.vibrate\?\./.test(h) && /passive: false/.test(h) && /addEventListener\('contextmenu', noMenu, true\)/.test(h) && /addEventListener\('selectstart', noMenu, true\)/.test(h) && /Escape/.test(h), 'vibración protegida, touchmove cancelable, sin menú ni selección, Escape cancela')
    assert.ok(/-webkit-touch-callout:none/.test(css) && /user-select:none/.test(css) && /prefers-reduced-motion:no-preference\)\{ \.hueco/.test(css), 'sin menú de copiar y con «reducir movimiento» respetado')
    for (const f of ['app/portal/_components/servicio/ChecklistServicio.tsx', 'components/ChecklistTool.tsx']) assert.ok(!/useArrastreChecklist|lib\/checklist\/arrastre|data-sin-arrastre/.test(leer(f)), `${f} no lo usa`)
    assert.ok(/pointerType === 'mouse' && e\.button !== 0/.test(h), 'solo el botón principal del mouse') })
  await prueba('pulido visual: sin selección ni lupa ni menú al mantener apretado (pero sí en los campos de texto); el fantasma es una COPIA de la misma fila con sombra suave; hueco discreto con línea de acento; vecinos se apartan en 180 ms con transform y «reducir movimiento» los deja quietos; aterriza al soltar', async () => {
    const h = sinCom(leer('components/servicio-movil/useArrastreChecklist.tsx')), css = leer('components/servicio-movil/checklist-lider.module.css'), hoja = leer('components/servicio-movil/hoja-item-checklist.module.css')
    assert.ok(/\.posicion\{[^}]*-webkit-touch-callout:none[^}]*-webkit-user-select:none[^}]*user-select:none/.test(css), 'sin selección ni menú en toda el área'); assert.ok(/\.posicion input, \.posicion textarea\{[^}]*user-select:text/.test(css) && /\.entrada\{ -webkit-user-select:text; user-select:text;/.test(hoja), 'los campos de texto sí se seleccionan')
    assert.ok(/sinSeleccion\(true\)/.test(h) && /removeAllRanges\(\)/.test(h) && /sinSeleccion\(false\)/.test(h), 'se limpia la selección durante el gesto')
    assert.ok(/cloneNode\(true\)/.test(h) && /scale\(1\.02\)/.test(h) && !/scale\(1\.0[3-9]|scale\(1\.[1-9]/.test(h), 'fantasma = copia de la fila, escala 1,02 como máximo')
    assert.ok(/\.fantasma, \.fantasmaBloque\{[^}]*box-shadow:var\(--anc-e1\), 0 12px 28px -6px color-mix\(in srgb, var\(--anc-ink\) 24%, transparent\)/.test(css) && !/\.fantasma[^{]*\{[^}]*border:\s*\d/.test(css), 'sombra suave y amplia con tokens, sin borde grueso')
    assert.ok(/\.hueco\{[^}]*color-mix\(in srgb, var\(--anc-ink\) 6%, var\(--anc-sunk\)\)[^}]*inset 0 2px 0 var\(--anc-accent\)/.test(css) && !/dashed/.test(css.slice(css.indexOf('arrastrar con el dedo'))), 'hueco discreto con línea de acento de 2 px, sin punteado')
    assert.ok(/MS_MOVER = 180/.test(h) && /el\.animate\(\[\{ transform: `translateY\(/.test(h) && /prefers-reduced-motion: reduce/.test(h) && /if \(!sinMovimiento\(\)\) ahora\.forEach/.test(h), 'vecinos con transform 180 ms y sin animación si se reduce el movimiento')
    assert.ok(/function aterrizar\(\)/.test(h) && /if \(a\.modo === 'puntero'\) aterrizar\(\)/.test(h) && /\[data-hueco\]/.test(h) && /f\.style\.boxShadow = 'none'/.test(h), 'aterriza sobre el hueco y pierde la sombra'); assert.ok(/\.grupoTitulo:focus:not\(:focus-visible\)\{ outline:none; \}/.test(css) && /\.grupoTitulo:focus-visible\{ outline:2px solid/.test(css), 'sin anillo con el dedo, con anillo con el teclado') })
  terminar()
})
