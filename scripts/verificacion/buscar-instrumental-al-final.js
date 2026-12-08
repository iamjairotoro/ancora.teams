// SOLO LEE (solo usa select). Busca canciones cuya letra tiene «(instrumental)» al final de una sección que también tiene letra: ese caso no vuelve de lo guardado (desdeSecciones devuelve null). Cuenta las variantes guardadas afectadas.
// Uso: node scripts/verificacion/buscar-instrumental-al-final.js
//   · y que el plan de escrituras de `planificar` sea el de «sin cambios» (ninguna variante nueva ni respaldo; a lo más, el tono/letra que ya son iguales).
// Uso: node scripts/verificacion/ida-y-vuelta-canciones.js   (lee .env.local; no imprime claves)
const path = require('path'), fs = require('fs'), Module = require('module')
const RAIZ = path.resolve(__dirname, '../..'), ts = require(path.join(RAIZ, 'node_modules/typescript'))
try { for (const l of fs.readFileSync(path.join(RAIZ, '.env.local'), 'utf8').split('\n')) { const m = /^([A-Z0-9_]+)=(.*)$/.exec(l.trim()); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') } } catch { /* sin .env.local */ }
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, file)
const previo = Module._resolveFilename
Module._resolveFilename = function (req, ...r) { if (req.startsWith('@/')) { const b = path.join(RAIZ, req.slice(2)); for (const c of [b + '.ts', b + '.tsx', path.join(b, 'index.ts')]) if (fs.existsSync(c)) return c } return previo.call(this, req, ...r) }
const { createClient } = require(path.join(RAIZ, 'node_modules/@supabase/supabase-js'))
const G = require(path.join(RAIZ, 'lib/admin/guardarAcordes.ts')), E = require(path.join(RAIZ, 'lib/editorAcordes.ts')), X = require(path.join(RAIZ, 'lib/editorEscritorio.ts')), V = require(path.join(RAIZ, 'lib/variantesAcordes.ts'))

;(async () => {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { data: canciones, error } = await admin.from('songs').select('id, nombre').order('nombre'); if (error) { console.log(error.message); process.exit(2) }
  let variantes = 0, afectadasVar = 0; const afectadas = []
  for (const c of canciones) {
    const estado = await G.leerEstado(admin, c.id); if (!estado) continue
    const carga = G.construirCarga(estado), act = G.activas(estado)
    variantes += estado.secciones.reduce((n, x) => n + x.variantes.length, 0)
    if (!carga.letra.trim()) continue
    const est = E.estructura(carga.letra.replace(/\r/g, ''))
    const malas = est.secciones.map((s, k) => ({ k, s })).filter(({ s }) => s.lineas.length > 1 && est.lineas[s.lineas[s.lineas.length - 1]].txt.trim() === '(instrumental)' && s.lineas.slice(0, -1).some(i => est.lineas[i].txt.trim() && est.lineas[i].txt.trim() !== '(instrumental)'))
    const { encaja } = X.documentoDeCarga({ letra: carga.letra, secciones: carga.secciones })
    if (malas.length || (carga.secciones && !encaja)) { const nv = malas.reduce((n, { k }) => n + (act[k] ? act[k].variantes.length : 0), 0); afectadasVar += nv; afectadas.push(`${c.nombre}: secciones con «(instrumental)» al final = ${malas.map(m => m.k + 1).join(',') || '—'}; encaja=${encaja}; variantes afectadas=${nv}`) }
  }
  console.log(`Canciones leídas: ${canciones.length}. Variantes guardadas (todas): ${variantes}.`); console.log(afectadas.length ? afectadas.join('\n') : 'Ninguna canción tiene «(instrumental)» al final de una sección con letra.'); console.log(`Variantes afectadas: ${afectadasVar}`)
})()
