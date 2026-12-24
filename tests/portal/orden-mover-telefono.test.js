// Ordenar en TELÉFONO (administrador): un solo pedido con el orden que se veía, sin tocar el escritorio. Correr: `node tests/portal/orden-mover-telefono.test.js`
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs'), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), real = n => require(resolver(path.join(RAIZ, n)))
correr(async () => {
  const C = real('lib/lider/setlistCliente')
  await prueba('enOrden: deja los elementos en el orden pedido y conserva los que no conoce', async () => { const x = ['a', 'b', 'c', 'd'].map(id => ({ id })); assert.deepEqual(C.enOrden(x, ['c', 'a', 'b']).map(y => y.id), ['c', 'a', 'b', 'd']); assert.deepEqual(C.enOrden(x, []).map(y => y.id), ['a', 'b', 'c', 'd']); assert.equal(x[0].id, 'a') })
  await prueba('el cliente manda un solo pedido y distingue «alguien lo cambió» de «no se pudo guardar»', async () => {
    const ped = []; let resp; global.fetch = async (u, o) => { ped.push([u, JSON.parse(o.body)]); if (!resp) throw Error('sin red'); return resp }; const R = (st, b) => ({ ok: st === 200, status: st, json: async () => b })
    resp = R(200, { ok: true }); assert.deepEqual(await C.ordenarSetlist('s1', ['a', 'b'], ['b', 'a']), { ok: true }); assert.deepEqual(ped, [['/api/lider/setlist', { servicio: 's1', accion: 'ordenar', base: ['a', 'b'], ids: ['b', 'a'] }]])
    resp = R(409, { error: 'Otra persona', conflicto: true }); assert.deepEqual(await C.ordenarSetlist('s1', [], []), { ok: false, error: 'Otra persona', actual: true }); resp = R(500, { error: 'No' }); assert.equal((await C.ordenarSetlist('s1', [], [])).actual, false); resp = null; const r = await C.ordenarSetlist('s1', [], []); assert.ok(!r.ok && r.error && !r.actual)
  })
  await prueba('solo el teléfono ordena así; el arrastre del escritorio queda como estaba; si falla vuelve al orden anterior', async () => {
    const o = leer('components/OrdenDelServicio.tsx'); assert.equal((o.match(/ordenarSetlist\(/g) || []).length, 2, 'mover, y poner la canción nueva en su lugar'); assert.ok(/const r = await ordenarSetlist\(service\.id, base, ids\)\s*if \(!r\.ok\) \{ poner\(base\); await avisar\(r\.error\); if \(r\.actual\) onBlocksChange\(\) \}/.test(o)); assert.ok(/if \(!service \|\| moviendo\) return/.test(o))
    const tel = o.slice(o.indexOf('{telefono ? ('), o.indexOf('className={`${styles.panel} am-h`}')); assert.ok(/onMover=\{ids=>\{ void moverBloques\(ids\) \}\}/.test(tel)); assert.ok(/withOrden\.forEach\(b=>\s*fetch\('\/api\/service-blocks',\{method:'PATCH'/.test(o))
  })
  await prueba('la lista: el mismo arrastre del checklist, con teclado y anuncio; el líder solo abre y mueve canciones', async () => {
    const t = leer('components/orden/OrdenTelefono.tsx'); for (const x of ['useArrastreChecklist({', 'data-item={block.id}', 'data-pos="orden"', 'data-hueco', 'aria-live="polite"', 'const suyo = esCancion || !soloCanciones, abre = suyo && !!onEditar, mueve = suyo && !!onMover', "{...(mueve ? arrastre.propsItem('orden'", "onKeyDown={mueve ? arrastre.tecladoItem('orden'"]) assert.ok(t.includes(x), x)
    const h = leer('components/orden/HojaBloqueOrden.tsx'); assert.ok(/disabled=\{guardando \|\| lugar\.ocupado \|\| lugar\.i <= 0\} onClick=\{\(\) => onMover\(-1\)\}/.test(h) && /lugar\.i >= lugar\.total - 1\} onClick=\{\(\) => onMover\(1\)\}/.test(h)); assert.ok(/\.mover\{[^}]*min-height:max\(44px/.test(leer('components/orden/hoja-bloque-orden.module.css')))
  })
  await prueba('dónde entra una canción nueva, y el administrador en el teléfono: el bloque «Canciones» se queda; el escritorio sigue convirtiéndolo', async () => {
    const L = real('lib/orden/lugarCancion'), b = (...t) => t.map(x => (x === 'c' ? { tipo: 'cancion', titulo: 'x' } : { tipo: 'bloque', titulo: x })); for (const [xs, n] of [[b(), 0], [b('c', 'MC'), 2], [b('Canciones'), 1], [b('MC', 'Canciones', 'Prédica'), 2], [b('Canciones', 'c', 'c', 'MC', 'c'), 3], [b('Canciones', 'MC', 'Canciones', 'c'), 1], [[{ tipo: 'cancion', titulo: 'Canciones' }, ...b('MC')], 2]]) assert.equal(L.lugarDeCancionNueva(xs), n)
    const o = leer('components/OrdenDelServicio.tsx'), f = o.slice(o.indexOf('async function agregarTrasCanciones'), o.indexOf('async function deleteBlock'))
    assert.ok(/if \(marcador && telefono\) return agregarTrasCanciones\(\)\s*if \(marcador\) \{\s*setShowPresets\(false\)\s*await updateBlock\(marcador\.id, \{ tipo:'cancion', titulo:'Nueva canción', song_id:undefined \}/.test(o), 'escritorio: igual que siempre')
    assert.ok(/lugarDeCancionNueva\(blocks\)/.test(f) && /ordenarSetlist\(service\.id, \[\.\.\.base,block\.id\], ids\)/.test(f) && /if \(!r\.ok\) \{ await avisar\(TSL\.agregadaAlFinal\); onBlocksChange\(\) \}/.test(f) && /if \(!service \|\| moviendo\) return/.test(f))
    assert.ok(/if \(telefono && previo\?\.tipo==='bloque' && esBloqueCanciones\(previo\)\) continue/.test(o), 'guardar como plantilla en el teléfono no duplica el bloque; el escritorio, igual')
  })
  terminar()
})
