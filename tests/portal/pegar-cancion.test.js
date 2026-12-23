// Pegar una canción (canciones, etapa 7B): del portapapeles a la misma revisión por partes del PDF. Letra INVENTADA; nada toca el servidor. Uso: node tests/portal/pegar-cancion.test.js   (CONTAR=1 muestra la tabla)
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'); require('./_banco')
const RAIZ = path.join(__dirname, '../..'), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const H = require('../../lib/importar/htmlPegado.ts'), P = require('../../lib/importar/pegado.ts'), C = require('../../lib/importar/cancionPdf.ts'), E = require('../../lib/editorAcordes.ts'), G = require('../../lib/admin/guardarAcordes.ts'), D = require('../../lib/importar/datosPdf.ts')
const F = require('./pegados/formatos.js'), M = require('./pegados/medir.js')
let n = 0; const prueba = (t, f) => { f(); n++; console.log('OK    ' + t) }
const de = (t, h, el) => P.interpretarPegado(H.lineasDelPortapapeles(t, h), el), partes = x => x.partes.map(p => p.nombre), letra = x => x.partes.flatMap(p => p.lineas).filter(l => l.texto !== null).map(l => l.texto), compases = x => x.partes.flatMap(p => p.lineas.flatMap(l => l.compases))
const ac = l => l.acordes.map(a => `${a.a}@${a.at}${a.dudoso ? '?' : ''}`).join(' '), lineas = x => x.partes.flatMap(p => p.lineas)
/** Lo leído se puede guardar: el servidor lo acepta, y la letra y los acordes coinciden. */
const guardable = x => { const d = C.aDocumento(x, x.datos.tono || x.tonoSugerido || 'C').doc, s = E.aSecciones(d); assert.ok(s.every(q => q.lineas.every(G.lineaValida))); assert.ok(G.textosCoinciden(d.texto, s)); assert.equal(s.length, x.partes.length); return s }
/** Ninguna palabra pegada desaparece. */
const nadaSePierde = (t, x) => { const junto = s => s.replace(/[\s\[\](){}:]/g, '').toLowerCase(), todo = junto([...Object.values(x.datos), ...x.sueltas, ...x.partes.flatMap(p => [p.nombre, ...(p.orig ? p.orig.filas.flat().map(f => f.t) : []), ...p.lineas.flatMap(l => [l.texto || '', ...l.orig.filas.flat().map(f => f.t)])])].join('')); for (const l of t.replace(/\[([^\[\]]+)\]/g, (_, a) => { assert.ok(todo.includes(junto(a)), `se perdió «${a}»`); return '' }).split(/\r?\n/)) for (const w of l.trim().split(/\s+/).filter(Boolean)) assert.ok(todo.includes(junto(w)), `se perdió «${w}»`) }

prueba('14 maneras de pegar la misma canción, y 60 canciones al azar en cada una: ningún acorde mal sin aviso, ninguno perdido, ninguna línea cambiada', () => {
  const tabla = {}
  for (const [k, f] of Object.entries(M.FORMATOS)) { const una = F.base(), o = M.medir(una, f(una)); tabla[k] = { ...o }; for (let i = 1; i <= 60; i++) { const c = F.azar(i, [0, 0.35, 0.7][i % 3]); M.sumar(o, M.medir(c, f(c))) } assert.deepEqual([o.mal, o.falta, o.letra], [0, 0, 0], `${k}: ${JSON.stringify(o)}`) }
  if (process.env.CONTAR) console.table(tabla)
  for (const k of ['acordes encima, letra de ancho fijo', 'lo mismo con Do, Re, Mi']) assert.ok(tabla[k].bien >= 27, `${k}: ${tabla[k].bien}`)
  for (const k of ['acordes entre corchetes', 'corchetes con Do, Re, Mi', 'página con cada acorde marcado']) assert.deepEqual([tabla[k].bien, tabla[k].revisar], [42, 0], k)
  for (const k of ['página con <pre>', 'documento en Arial']) assert.ok(tabla[k].bien >= 29, `${k}: ${tabla[k].bien}`)
  assert.equal(tabla['espacios perdidos'].bien, 0); assert.equal(tabla['sin los espacios del comienzo'].bien, 0)
})
prueba('si se perdieron los espacios, los acordes quedan juntos en su línea, por revisar, sin repartirlos', () => { const x = de('CORO\nG D Em C\nuna luz en la noche larga\nG D\nque nunca se apaga'); assert.equal(ac(x.partes[0].lineas[0]), 'G@29? D@33? Em@37? C@41?'); assert.equal(x.partes[0].lineas[0].texto.trim(), 'una luz en la noche larga') })
prueba('acordes entre corchetes: cada uno en su lugar y la persona nunca ve un corchete', () => {
  const t = '[Coro]\n[G]Cuán [D]gran[Em]de es [Todos] él [C]\n[Sol]dos [Rem7]tres\n[G] [D] [Em]\n[D/F#] luz', x = de(t), L = lineas(x)
  assert.equal(L[0].texto.trimEnd(), 'Cuán grande es (Todos) él'); assert.equal(ac(L[0]), 'G@0 D@5 Em@9 C@26'); assert.equal(ac(L[1]), 'G@0 Dm7@4'); assert.deepEqual(L[2].compases, ['G', 'D', 'Em']); assert.equal(ac(L[3]), 'D/F#@0')
  assert.ok(!/[\[\]]/.test(JSON.stringify(x.partes.map(p => [p.nombre, p.orig ? p.orig.filas.flat().map(f => f.t).join(' ') : '', ...p.lineas.map(l => [l.texto, l.orig.filas.flat().map(f => f.t).join(' ')].join(' '))].join(' '))).slice(1, -1)), 'ni en el resultado ni en lo que se muestra como pegado'); guardable(x)
})
prueba('entre corchetes, dentro de una palabra: lugar exacto, sin nada que revisar; encima o en un PDF, la misma palabra sí se revisa', () => {
  assert.equal(ac(lineas(de('[Coro]\nsan[G]to es tu nom[Re/Fa#]bre'))[0]), 'G@3 D/F#@15'); assert.equal(lineas(de('[Coro]\nsan[G]to es tu nom[Re/Fa#]bre'))[0].texto, 'santo es tu nombre')
  assert.ok(/G@\d+\?/.test(ac(lineas(de('CORO\n   G             D\nsanto es tu nombre hoy'))[0])), 'encima: por revisar')
  assert.ok(/\?/.test(ac(lineas(de('[Coro]\nsan[G][D]to'))[0])), 'dos en el mismo punto de una palabra: hay que separarlos, se revisa'); assert.equal(ac(lineas(de('[Coro]\n[(G)]santo'))[0]), 'G@0?')
})
prueba('nombres de parte: en español, en inglés, con número, entre corchetes y con dos puntos', () => {
  const pares = [['Verso', 'VERSO'], ['VERSO 1', 'VERSO 1'], ['[Verse 2]', 'VERSO 2'], ['Estrofa 3:', 'ESTROFA 3'], ['Pre coro', 'PRE CORO'], ['Pre-Chorus:', 'PRE CORO'], ['Coro', 'CORO'], ['[CHORUS]', 'CORO'], ['Estribillo', 'ESTRIBILLO'], ['Puente 1', 'PUENTE 1'], ['Bridge', 'PUENTE'], ['Transición', 'TRANSICIÓN'], ['Intro', 'INTRO'], ['Interlude', 'INTERLUDIO'], ['Interludio 2', 'INTERLUDIO 2'], ['Final', 'FINAL'], ['Outro', 'FINAL'], ['Ending', 'FINAL'], ['(Coro)', 'CORO'], ['— CORO —', 'CORO'], ['CORO 🎵', 'CORO'], ['1er Verso', 'VERSO 1'], ['Verse II', 'VERSO 2']]
  for (const [t, v] of pares) { const x = de(`${t}\nuna línea de letra cantada`); assert.deepEqual(partes(x), [v], t); assert.deepEqual(letra(x), ['una línea de letra cantada'], t); guardable(x) }
  assert.deepEqual(partes(de('Coro x2\nuna luz')), ['CORO (x2)']); const i = de('Intro: G D/F#\n\nCoro: Santo, santo'); assert.deepEqual(partes(i), ['INTRO', 'CORO']); assert.deepEqual(compases(i), ['G', 'D/F#']); assert.deepEqual(letra(i), ['Santo, santo'])
})
prueba('«puente…», «final…» o «solo…» dentro de una frase son letra', () => { const v = ['puente entre tu casa y yo', 'final de la espera', 'Puente de luz', 'Final feliz tendrá', 'coro de voces canta', 'Solo a', 'Solo', 'intro del alma mía', 'Verso a verso voy'], x = de('CORO\n' + v.join('\n')); assert.deepEqual(partes(x), ['CORO']); assert.deepEqual(letra(x), v) })
prueba('«La», «Si», «Sol», «A» y «E» solos se preguntan: nunca se deciden en silencio, y la respuesta manda', () => {
  for (const t of ['La', 'Si', 'Sol', 'A', 'E', 'LA', 'la', 'Mi']) { const p = `CORO\n${t}\nuna luz en la noche`, x = de(p); assert.deepEqual(x.dudas, [{ texto: t, veces: 1, como: 'letra' }], t); assert.deepEqual(letra(x), [t, 'una luz en la noche']); const y = de(p, '', { [t]: 'acorde' }); assert.equal(y.dudas[0].como, 'acorde'); assert.deepEqual(letra(y), ['una luz en la noche']); assert.ok(lineas(y)[0].acordes.length === 1 && lineas(y)[0].acordes[0].dudoso, `${t}: como acorde queda por revisar`) }
  const z = de('CORO\nSol      Re\ncanta mi voz al\nLa\ncasa del rey\nDo       Sol\nvoy a cantar hoy'); assert.deepEqual(z.dudas, [{ texto: 'La', veces: 1, como: 'acorde' }]); assert.equal(ac(lineas(z)[1]), 'A@0?')
  assert.equal(de('CORO\nla la la la\nMi amor\nLa casa').dudas, undefined); assert.deepEqual(letra(de('CORO\nla la la la\nMi amor\nLa casa')), ['la la la la', 'Mi amor', 'La casa'])
})
prueba('una letra angosta («fl», «li») no alcanza para saber si el acorde va al comienzo o en la segunda letra: queda por revisar; una tabulación llega hasta la columna que toca', () => {
  const c = [{ nombre: 'CORO', lineas: [{ t: 'nuevas más flores hacia nadie', ac: [{ a: 'C', at: 12 }, { a: 'Em', at: 21 }] }, { t: 'canta la casa nueva', ac: [{ a: 'G', at: 6 }, { a: 'D', at: 14 }] }] }], o = M.medir(c, M.FORMATOS['documento en Arial'](c)); assert.equal(o.mal, 0); assert.ok(o.bien >= 2)
  assert.deepEqual(H.lineasDeTexto('G\tD\nabcdefgh\tE').map(l => l.t), ['G       D', 'abcdefgh        E'])
})
prueba('Do, Re, Mi con todas sus formas', () => {
  for (const [t, v] of [['Do', 'C'], ['DoM', 'C'], ['Do7M', 'Cmaj7'], ['Rem', 'Dm'], ['LAm7', 'Am7'], ['Sib', 'Bb'], ['Fa#m7', 'F#m7'], ['Sol/Si', 'G/B'], ['Re4', 'D4'], ['Misus4', 'Esus4'], ['(Sol)', '(G)'], ['D/F#', 'D/F#']]) assert.equal(P.acordeDe(t)?.a, v, t)
  for (const t of ['Dios', 'Solo', 'Lago', 'Mira', 'Amen', 'Fama', 'Santo']) assert.equal(P.acordeDe(t), null, t)
})
prueba('menús, publicidad y enlaces: aparte y a la vista; ninguna línea desaparece', () => {
  const t = 'Inicio | Letras | Acordes | Artistas\nIniciar sesión\nMi Canción\nLetra y acordes de Mi Canción\n1.234 visitas\n\n[Verso 1]\nuna luz en la noche\nVer todas tus maravillas\nPublicidad\nwww.ejemplo.com/otra\nCargando mi cruz\nVolver\na casa\n\nMás canciones de Ana\nCompartir en Facebook\nPolítica de privacidad', x = de(t)
  assert.deepEqual(letra(x), ['una luz en la noche', 'Ver todas tus maravillas', 'Cargando mi cruz', 'Volver', 'a casa']); assert.deepEqual(x.sueltas, ['Inicio | Letras | Acordes | Artistas', 'Iniciar sesión', 'Letra y acordes de Mi Canción', '1.234 visitas', 'Publicidad', 'www.ejemplo.com/otra', 'Más canciones de Ana', 'Compartir en Facebook', 'Política de privacidad']); assert.equal(x.datos.nombre, 'Mi Canción'); nadaSePierde(t, x)
  const h = de('Lo más visto\nuna luz\nen la noche', '<nav><a href="#">Lo más visto</a></nav><p>una luz</p><p>en la noche</p>'); assert.deepEqual(h.sueltas, ['Lo más visto']); assert.deepEqual(letra(h), ['una luz', 'en la noche'])
  assert.equal(P.hayCancion(de('Inicio | Letras | Acordes\nIniciar sesión\nPublicidad')), false)
})
prueba('el HTML no se ejecuta ni se conserva: solo queda texto', () => {
  const x = de('hola\nmundo', '<style>p{}</style><script>alert(1)</script><p onclick="x()">hola</p><img src=x onerror=alert(2)><iframe src=x></iframe><p>mundo</p>'); assert.deepEqual(letra(x), ['hola', 'mundo']); assert.ok(!/script|onclick|onerror|iframe|alert|<p/.test(JSON.stringify(x)))
  assert.deepEqual(H.lineasDeHtml('<p>a &lt;b&gt; c</p><script>malo</script>').map(l => l.t).filter(Boolean), ['a <b> c']); const f = leer('lib/importar/htmlPegado.ts') + leer('lib/importar/pegado.ts') + leer('components/canciones/importar/ImportarCancion.tsx'); assert.ok(!/innerHTML|dangerouslySet|DOMParser|createElement|insertAdjacent|\beval\(/.test(f))
  assert.ok(!/htmls/.test(leer('lib/importar/borradorImportar.ts')), 'el HTML no se guarda en el teléfono')
})
prueba('el texto simple manda: un HTML que no coincide no agrega ni quita líneas', () => { assert.deepEqual(letra(de('una luz\nen la noche', '<p>otra cosa</p><p>distinta</p>')), ['una luz', 'en la noche']) })
prueba('título, artista, tono y lo que sobra de la cabecera; sin tono, se sugiere uno por confirmar', () => {
  const x = de('Mi Canción\nAna Ruiz\nTono: Sol  Capo: 2\nBPM: 74\n\nVERSO 1\nuna luz'); assert.deepEqual({ ...x.datos }, { nombre: 'Mi Canción', artista: 'Ana Ruiz', tono: 'G', bpm: '74' }); assert.deepEqual(x.sueltas, ['Capo: 2'])
  const y = de('CORO\nD   G   A   Bm\nuna luz en la noche\nD   G   A   D\notra luz en el día'); assert.equal(y.datos.tono, undefined); assert.equal(y.tonoSugerido, 'D'); assert.equal(D.datosDelPdf(y).tono, 'D')
  const z = de('{title: Luz}\n{artist: Ana}\n{key: D}\n{start_of_chorus}\n[D]Santo\n{comment: suave}\notra'); assert.deepEqual([z.datos.nombre, z.datos.artista, z.datos.tono], ['Luz', 'Ana', 'D']); assert.deepEqual(partes(z), ['CORO']); assert.deepEqual(letra(z), ['Santo', '(suave)', 'otra'])
})
prueba('vacío, solo letra, solo acordes, un acorde', () => {
  for (const t of ['', '  \n\t\r\n ', '\u200B\uFEFF']) assert.equal(P.hayCancion(de(t)), false); const s = de('una luz\nen la noche\n\notra luz\nen el día'); assert.deepEqual(partes(s), ['PARTE 1', 'PARTE 2']); assert.equal(C.contarLeida(s).acordes, 0); guardable(s)
  const a = de('G D Em C\nG D C\n\nAm F C G'); assert.deepEqual(compases(a), ['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'Am', 'F', 'C', 'G']); assert.equal(letra(a).length, 0); guardable(a); assert.deepEqual(compases(de('| G | D/F# |')), ['|', 'G', '|', 'D/F#', '|']); guardable(de('G'))
})
prueba('emojis, tabulaciones, espacios raros y saltos de Windows', () => {
  const t = 'CORO 🎵\r\nG     D\r\n🙌 canta 😀 hoy\r\n[G]🙌 san[D]to 👨‍👩‍👧 rey', x = de(t), L = lineas(x); assert.deepEqual(L.map(l => l.texto), ['🙌 canta 😀 hoy', '🙌 santo 👨‍👩‍👧 rey']); assert.ok(L[0].acordes.every(a => a.dudoso)); assert.ok(!L.some(l => l.acordes.some(a => /[\uDC00-\uDFFF]/.test(l.texto[a.at] || '')))); guardable(x)
  assert.deepEqual(letra(de('una luz\ren la noche\r\notra')), ['una luz', 'en la noche', 'otra'])
  assert.deepEqual(letra(de('una\u00A0luz\u2028en la\u200B noche')), ['una luz', 'en la noche']); assert.deepEqual(letra(de('a\uD83D luz \uDE00b')), ['a luz b']); const tb = lineas(de('CORO\nG\tD\nuna luz en la noche'))[0]; assert.ok(tb.acordes.every(a => a.dudoso))
})
prueba('texto largo: un párrafo sin saltos se parte entre palabras; lo que no cabe en una canción se dice al pegar', () => {
  const t = 'palabra suelta '.repeat(90), x = de(t); assert.ok(letra(x).every(l => l.length <= 300)); assert.equal(letra(x).join(' '), t.trim()); guardable(x); assert.ok(P.cabe(x)); assert.equal(P.cabe(de('una línea de letra cualquiera\n'.repeat(900))), false)
  assert.deepEqual(P.TOPES, { secciones: G.LIMITES.secciones, lineas: G.LIMITES.lineas, segmentos: G.LIMITES.segmentos, texto: G.LIMITES.texto, letra: G.LIMITES.letra }); const t0 = Date.now(); de('G    D   Em\nuna luz en la noche\n'.repeat(1250)); assert.ok(Date.now() - t0 < 3000)
})
prueba('todo formato se puede guardar tal como se leyó', () => { for (const [k, f] of Object.entries(M.FORMATOS)) { const c = F.base(), t = f(c), x = de(...t); guardable(x); nadaSePierde(k === 'página con cada acorde marcado' ? F.texto(c, l => F.conCorchetes(l)) : t[0], x) } })
prueba('la pantalla: tres opciones, sin adjunto al pegar, y el HTML solo se usa para leer', () => {
  const p = leer('components/canciones/importar/ImportarCancion.tsx'); assert.deepEqual(Array.from(p.matchAll(/<b>\{T\.(elegirPdf|pegar|escribir)\}<\/b>/g)).map(m => m[1]), ['elegirPdf', 'pegar', 'escribir']); assert.ok(/archivo\.current = null; setMalPegado\(null\); comenzar\(leida, \{ origen: 'texto'/.test(p)); assert.ok(/onPaste=\{e => \{ const h = e\.clipboardData\.getData\('text\/html'\)/.test(p)); assert.ok(/crudas: undefined, revision:/.test(p)); assert.ok(/pegado\.length > MAX_PEGADO/.test(p)); assert.ok(/if \(!cabe\(leida\)\) \{ mal\('largo'\)/.test(p))
  const T = require('../../lib/textos/importarCancion.ts'); assert.ok(!/PDF/.test(JSON.stringify(Object.values(T.TEXTOS_PEGAR).map(v => (typeof v === 'function' ? v('x', 2) : v))) + JSON.stringify(T.ERROR_PEGAR)))
})
console.log(`\n${n} comprobaciones OK`)
