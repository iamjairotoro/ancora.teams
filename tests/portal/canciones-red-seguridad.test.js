// Etapa 1 del editor de canciones en el teléfono (red de seguridad): «(instrumental)» junto a letra vuelve de lo guardado, sin cambios no se envía nada y la ida y vuelta de un respaldo detecta las diferencias. Letra INVENTADA; sin red ni base. Correr: `node tests/portal/canciones-red-seguridad.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), G = require(path.join(RAIZ, 'lib/admin/guardarAcordes.ts')), X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), B = require(path.join(RAIZ, 'lib/borradorCancion.ts')), H = require(path.join(RAIZ, 'lib/admin/hojaFicha.ts'))
const { revisar } = require(path.join(RAIZ, 'scripts/verificacion/ida-y-vuelta-respaldo.js'))
const A = (g, cal = '') => ({ g, cal }), items = g => [{ acorde: A(g) }, { texto: '|' }], M = '(instrumental)'
const cuerpo = (letra, secciones) => ({ songId: '11111111-1111-4111-8111-111111111111', tono: 'G', letra, secciones, base: 'a'.repeat(32) })
/** Un documento con un acorde en la primera línea cantada y compases después de cada «(instrumental)». */
function doc(texto) {
  const interludios = []; let i = -1, n = 1; while ((i = texto.indexOf(M, i + 1)) >= 0) interludios.push({ at: i + M.length, items: items(n++) })
  return { texto, anclas: [{ at: texto.indexOf('una'), acorde: A(1) }], interludios }
}
const estadoDe = (texto, secs, song = {}) => ({ song: { id: 's1', organization_id: null, tono_original: 'G', letra: texto, default_arrangement: null, publicada: true, ...song },
  secciones: secs.map((s, i) => ({ id: 'sec' + i, code: s.codigo, name: s.nombre, sort_order: i, variantes: [{ id: 'v' + i, section_id: 'sec' + i, label: 'Original', lines: s.lineas, is_default: true, formato: 2 }] })) })

correr(async () => {
  const CASOS = { 'al final': `CORO:\nuna línea de prueba\notra línea\n${M}`, 'en medio': `CORO:\nuna línea de prueba\n${M}\notra línea`, 'al principio': `CORO:\n${M}\nuna línea de prueba`, 'dos veces': `CORO:\n${M}\nuna línea de prueba\n${M}` }
  await prueba('«(instrumental)» junto a letra (al final, en medio, al principio y dos veces): vuelve EXACTO, con sus compases en su lugar, en teléfono y en escritorio, y el servidor lo acepta', () => {
    for (const [n, t] of Object.entries(CASOS)) {
      const d = doc(t), s = E.aSecciones(d)
      assert.deepEqual(E.desdeSecciones(t, s.map(x => x.lineas)), d, 'teléfono, ' + n)
      const de = X.seccionesParaGuardar(d), v = X.documentoDeCarga({ letra: t, secciones: de.map(x => x.lineas) }); assert.equal(v.encaja, true, 'escritorio, ' + n); assert.deepEqual(v.doc, d, 'escritorio, ' + n)
      assert.ok(G.textosCoinciden(t, s), n); assert.ok(G.validarCuerpo(cuerpo(t, s)).ok, 'el servidor lo acepta, ' + n)
      assert.deepEqual(revisar(estadoDe(t, s)).problemas, [], 'ida y vuelta, ' + n); assert.equal(H.letraDistinta(estadoDe(t, s)), false, 'la ficha no avisa de una diferencia que no existe, ' + n)
    }
  })
  await prueba('una sección SOLO instrumental y una sección solo cantada se guardan igual que siempre', () => {
    const s = E.aSecciones(doc(`VERSO 1:\nuna línea de prueba\n\nINTERLUDIO:\n${M}`))
    assert.deepEqual(s[1].lineas, [{ kind: 'bars', items: items(1) }], 'solo compases, sin línea de texto'); assert.deepEqual(s[0].lineas, [{ kind: 'lyric', segments: [{ text: 'una línea de prueba', acorde: A(1) }] }])
  })
  await prueba('hayCambios compara el contenido: abrir, escribir y dejarlo igual no es un cambio; letra, acorde, compases, tono o estructura sí', () => {
    const t = `CORO:\nuna línea de prueba\n${M}`, base = { doc: doc(t), tono: 'G', propia: null }, copia = () => JSON.parse(JSON.stringify(base))
    assert.equal(B.hayCambios(base, base), false); assert.equal(B.hayCambios(base, copia()), false, 'otro objeto con lo mismo')
    const cambia = f => { const c = copia(); f(c); return B.hayCambios(base, c) }
    assert.ok(cambia(c => { c.doc.texto += '!' })); assert.ok(cambia(c => { c.doc.anclas[0].at++ })); assert.ok(cambia(c => { c.doc.anclas[0].acorde.cal = 'm' })); assert.ok(cambia(c => { c.doc.interludios = [] })); assert.ok(cambia(c => { c.tono = 'A' })); assert.ok(cambia(c => { c.propia = ['C'] }))
  })
  await prueba('el editor del teléfono: sin cambios, Guardar cierra ANTES de pedir el tono, el resumen o de enviar; un guardado anterior a medias sí se envía', () => {
    const f = fs.readFileSync(path.join(RAIZ, 'components/canciones/EditorCancionMovil.tsx'), 'utf8'), p = f.slice(f.indexOf('const pedirGuardar = () => {'), f.indexOf('resumenDeCambios({ ...carga.actual', f.indexOf('const pedirGuardar = () => {')))
    assert.ok(p.includes("if (!sucio && carga.origen !== 'pendiente') { cerrado.current = true; onCerrar(); return }")); assert.ok(p.indexOf('!sucio') < p.indexOf('T.faltaTono')); assert.ok(f.includes('hayCambios({ ...inicial, propia: null }'))
  })
  await prueba('la ida y vuelta de un respaldo encuentra las diferencias: letra distinta de las secciones, formato antiguo y letra sin secciones; una canción vacía no es un problema', () => {
    const t = CASOS['al final'], s = E.aSecciones(doc(t))
    assert.ok(revisar(estadoDe(t.replace('otra', 'distinta'), s)).problemas.length); assert.ok(revisar(estadoDe(t, [])).problemas.includes('letra sin secciones guardadas'))
    const otroNombre = estadoDe(t, s.map(x => ({ ...x, nombre: 'Otro nombre' }))); assert.ok(revisar(otroNombre).problemas.some(x => /el guardado escribiría/.test(x)), 'el texto coincide, pero guardar renombraría la sección')
    const viejo = estadoDe('CORO:\nuna línea', [{ codigo: 'C', nombre: 'CORO', lineas: [{ kind: 'lyric', segments: [{ text: 'una línea', chord: 'G' }] }] }]); viejo.secciones[0].variantes[0].formato = 1; assert.ok(revisar(viejo).problemas.length)
    assert.deepEqual(revisar(estadoDe('', [], { tono_original: null })), { vacia: true, problemas: [], acordes: 0, compases: 0, secciones: 0, conArreglo: false })
  })
  await prueba('la herramienta de ida y vuelta no se conecta a nada, abre solo los tres archivos y no imprime letra ni títulos', () => {
    const f = fs.readFileSync(path.join(RAIZ, 'scripts/verificacion/ida-y-vuelta-respaldo.js'), 'utf8')
    assert.ok(!/fetch\(|supabase|\.env/.test(f)); assert.deepEqual([...f.matchAll(/leer\('([a-z_]+)'\)/g)].map(m => m[1]), ['songs', 'song_sections', 'song_section_variants'])
    for (const l of f.split('\n').filter(x => x.includes('console.log'))) assert.ok(!/nombre\b|letra\}|song\./.test(l.replace(/\$\{t\.\w+\}/g, '')), l.trim().slice(0, 80))
  })
  terminar()
})
