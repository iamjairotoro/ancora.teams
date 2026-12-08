// Respaldo LOCAL de date_blocks (solo lee). Escribe un JSON y un CSV en ~/ancora-respaldos/ (FUERA del repositorio: tiene motivos personales de las personas) con permisos 600.
// Uso: node scripts/respaldo-date-blocks.js          (lee .env.local; la llave de servicio nunca se imprime ni se guarda)
// Verifica el respaldo: relee el archivo y compara el número de filas contra las leídas de la base. No sube nada a ninguna parte.
const fs = require('fs'), path = require('path'), os = require('os')
const envPath = path.join(__dirname, '..', '.env.local')
if (fs.existsSync(envPath)) for (const l of fs.readFileSync(envPath, 'utf8').split('\n')) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
const { createClient } = require('@supabase/supabase-js')
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) { console.log('Falta SUPABASE_SERVICE_ROLE_KEY en .env.local: con la llave pública la tabla devuelve 0 filas sin error y el respaldo saldría vacío.'); process.exit(2) }
const csv = v => (v === null || v === undefined ? '' : '"' + (Array.isArray(v) ? v.join(' ') : String(v)).replace(/"/g, '""') + '"')
;(async () => {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const filas = []
  for (let d = 0; ; d += 1000) {
    const { data, error } = await admin.from('date_blocks').select('*').order('created_at').range(d, d + 999)
    if (error) { console.log('ERROR al leer:', error.message); process.exit(2) }
    filas.push(...data); if (data.length < 1000) break
  }
  const dir = path.join(os.homedir(), 'ancora-respaldos'); fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const sello = new Date().toISOString().replace(/[:.]/g, '-'), base = path.join(dir, 'date_blocks-' + sello)
  fs.writeFileSync(base + '.json', JSON.stringify(filas, null, 1), { mode: 0o600 })
  const cols = [...new Set(filas.flatMap(f => Object.keys(f)))]
  fs.writeFileSync(base + '.csv', [cols.join(','), ...filas.map(f => cols.map(c => csv(f[c])).join(','))].join('\n') + '\n', { mode: 0o600 })
  const releidas = JSON.parse(fs.readFileSync(base + '.json', 'utf8')).length
  console.log('Filas leídas: ' + filas.length + ' · releídas del archivo: ' + releidas + ' · ' + (filas.length === releidas ? 'OK' : 'NO COINCIDEN'))
  console.log('Archivos (fuera del repositorio, permisos 600):'); console.log('  ' + base + '.json'); console.log('  ' + base + '.csv')
})().catch(e => { console.log('ERROR:', e.message); process.exit(2) })
