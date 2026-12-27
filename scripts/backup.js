// Respaldo manual de las tablas de la app vía @supabase/supabase-js (no requiere Docker ni la contraseña de Postgres). SOLO LEE la base. Uso: node scripts/backup.js
//
// REGLAS (las prueba tests/auth/respaldo.test.js contra un servidor de mentira):
//   · Sin SUPABASE_SERVICE_ROLE_KEY, o con la llave pública puesta en su lugar, se detiene ANTES de crear nada: con la pública, una tabla cerrada devuelve 0 filas sin error.
//   · La carpeta nace como backup/<fecha>-INCOMPLETO y solo pierde esa marca si TODO salió bien. Si algo falla o se corta a la mitad, la marca queda y el código de salida es 1.
//   · Compara su lista (TABLES) con las tablas que la base dice tener. Una que está en la base y no en la lista también se copia; una que falta en la base es un error.
//   · Cada tabla se compara con el conteo de la base, sin filas repetidas, y el archivo se vuelve a leer del disco.
// La llave NUNCA se imprime ni se guarda. El respaldo tiene datos personales: la carpeta está en .gitignore y solo la puede abrir el usuario de este computador.
const fs = require('fs')
const path = require('path')
const { createClient } = require('@supabase/supabase-js')

const TABLES = [
  'admin_emails', 'availability', 'banda_assignments', 'chat_presence', 'checklist_template_items',
  'checklist_templates', 'date_blocks', 'invitations', 'member_access_links', 'member_portal_sessions', 'members',
  'messages', 'organization_members', 'organizations', 'push_subscriptions', 'service_applied_templates',
  'service_blocks', 'service_checklist_groups', 'service_checklist_items', 'service_checklists', 'service_notes', 'service_position_slots',
  'service_schedule_items', 'service_song_arrangements', 'services', 'setlist_items', 'song_attachments',
  'song_favorites', 'song_section_variants', 'song_sections', 'songs', 'team_admins', 'team_member_positions',
  'team_members', 'team_positions', 'team_sections', 'team_tools', 'teams', 'tool_templates',
]
const OPCIONALES = ['song_text_backups', 'cumple_saludos'] // se copian si existen; que falten no es un error (cumple_saludos: hasta correr el SQL 072)
const PAGE_SIZE = 1000
const INTENTOS = 3 // si alguien guarda algo justo mientras se lee la tabla, el conteo no cuadra: se vuelve a leer entera
const ESPERA_MS = 60000

// Este script corre fuera de Next.js, que es quien normalmente carga .env.local, así que se lee a mano.
function cargarEntorno() {
  const envPath = path.join(__dirname, '..', '.env.local')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].trim().replace(/^(["'])(.*)\1$/, '$2')
  }
}

/** Por qué esta llave NO sirve para respaldar, o null si sirve. Nunca devuelve la llave. */
function problemaDeLlave(key) {
  if (!key) return 'Falta SUPABASE_SERVICE_ROLE_KEY en .env.local.'
  if (key.startsWith('sb_secret_')) return null
  if (key.startsWith('sb_publishable_')) return 'SUPABASE_SERVICE_ROLE_KEY tiene la llave PÚBLICA, no la de servicio.'
  let rol = null
  try { rol = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role } catch {}
  if (rol === 'service_role') return null
  return rol ? 'SUPABASE_SERVICE_ROLE_KEY tiene otra llave, no la de servicio.' : 'SUPABASE_SERVICE_ROLE_KEY no tiene la forma de una llave de servicio.'
}

const conLimite = (url, o = {}) => fetch(url, { ...o, signal: o.signal || AbortSignal.timeout(ESPERA_MS) })

/** Las tablas que la base dice tener, con su clave primaria: Map(nombre → [columnas]). Sale de la descripción de la API, que Supabase solo entrega a la llave de servicio. */
async function tablasReales(url, key) {
  const headers = { apikey: key, Accept: 'application/openapi+json' }
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`
  const r = await conLimite(`${url.replace(/\/+$/, '')}/rest/v1/`, { headers })
  if (!r.ok) throw new Error(`la base respondió ${r.status}`)
  const definiciones = (await r.json()).definitions
  if (!definiciones || !Object.keys(definiciones).length) throw new Error('la base no entregó ninguna tabla')
  return new Map(Object.entries(definiciones).map(([tabla, d]) => [tabla,
    Object.entries(d.properties || {}).filter(([, c]) => String(c.description || '').includes('<pk/>')).map(([n]) => n)]))
}

/** Una lectura completa de la tabla, en orden de su clave primaria (sin orden fijo, dos páginas pueden repetir una fila y saltarse otra). */
async function leerTabla(supabase, tabla, clave) {
  const filas = []
  let total
  do {
    let q = supabase.from(tabla).select('*', { count: 'exact' })
    for (const c of clave) q = q.order(c)
    const { data, error, count } = await q.range(filas.length, filas.length + PAGE_SIZE - 1)
    if (error) throw new Error(error.message || 'error de lectura sin detalle')
    if (typeof count !== 'number') throw new Error('la base no devolvió el conteo')
    total = count
    if (!data.length) break
    filas.push(...data)
  } while (filas.length < total)
  if (filas.length > PAGE_SIZE && !clave.length) throw new Error('tiene más de una página y no se conoce su clave primaria: no se puede asegurar que esté completa')
  // Un segundo conteo al terminar: detecta lo que cambió mientras se leía.
  const { count, error } = await supabase.from(tabla).select('*', { count: 'exact', head: true })
  if (error || typeof count !== 'number') throw new Error('no se pudo comprobar el conteo')
  const distintas = clave.length ? new Set(filas.map(f => JSON.stringify(clave.map(c => f[c])))).size : filas.length
  return { filas, ok: filas.length === count && distintas === count, count, distintas }
}

async function main() {
  cargarEntorno()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const problema = !url ? 'Falta NEXT_PUBLIC_SUPABASE_URL en .env.local.' : problemaDeLlave(key)
  if (problema) {
    console.error(`✗ RESPALDO NO HECHO. ${problema}\n  No se creó ninguna carpeta.`)
    process.exitCode = 1
    return
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: conLimite } })

  process.umask(0o077) // carpeta y archivos: solo para el usuario de este computador
  const nombre = new Date().toISOString().replace(/[:.]/g, '-')
  const base = path.join(__dirname, '..', 'backup')
  const enCurso = path.join(base, `${nombre}-INCOMPLETO`), final = path.join(base, nombre)
  fs.mkdirSync(enCurso, { recursive: true })
  console.log(`Respaldando en backup/${nombre}-INCOMPLETO/ (la marca se quita sola si todo sale bien)\n`)

  const errores = []
  const falla = texto => { errores.push(texto); console.log(`✗ ${texto}`) }

  let reales = null
  try { reales = await tablasReales(url, key) } catch (e) { falla(`No se pudo comprobar qué tablas tiene la base: ${e.message}. Se copia la lista conocida, pero el respaldo queda como incompleto.`) }

  let tablas = [...TABLES]
  if (reales) {
    for (const t of TABLES) if (!reales.has(t)) falla(`${t}: está en la lista del respaldo y la base no la muestra`)
    const nuevas = Array.from(reales.keys()).filter(t => !TABLES.includes(t) && !OPCIONALES.includes(t)).sort()
    if (nuevas.length) console.log(`Aviso: tablas que no estaban en la lista (se copian igual; hay que agregarlas a scripts/backup.js): ${nuevas.join(', ')}`)
    tablas = [...TABLES.filter(t => reales.has(t)), ...OPCIONALES.filter(t => reales.has(t)), ...nuevas]
  }

  const filasPorTabla = {}
  for (const tabla of tablas) {
    try {
      const clave = (reales && reales.get(tabla)) || []
      let r
      for (let i = 0; i < INTENTOS; i++) { r = await leerTabla(supabase, tabla, clave); if (r.ok) break }
      if (!r.ok) throw new Error(`la base dice ${r.count} fila(s) y se leyeron ${r.filas.length} (${r.distintas} distintas)`)
      const archivo = path.join(enCurso, `${tabla}.json`)
      fs.writeFileSync(archivo, JSON.stringify(r.filas, null, 2))
      if (JSON.parse(fs.readFileSync(archivo, 'utf8')).length !== r.count) throw new Error('el archivo guardado no tiene todas las filas')
      filasPorTabla[tabla] = r.count
      console.log(`✓ ${tabla}: ${r.count} fila(s)`)
    } catch (e) { falla(`${tabla}: ${e.message}`) }
  }

  const total = Object.values(filasPorTabla).reduce((a, b) => a + b, 0)
  const completo = errores.length === 0
  fs.writeFileSync(path.join(enCurso, '_resumen.json'), JSON.stringify({ hecho: new Date().toISOString(), completo, tablas: Object.keys(filasPorTabla).length, filas: total, filasPorTabla, errores }, null, 2))
  if (!completo) {
    console.log(`\n✗ RESPALDO INCOMPLETO: ${errores.length} error(es). No lo uses. Quedó en backup/${nombre}-INCOMPLETO/`)
    process.exitCode = 1
    return
  }
  fs.renameSync(enCurso, final)
  console.log(`\n✓ RESPALDO COMPLETO: ${Object.keys(filasPorTabla).length} tablas y ${total} filas en backup/${nombre}/`)
}

main().catch(e => {
  console.error(`\n✗ RESPALDO INCOMPLETO: ${e && e.message || 'error inesperado'}. Si quedó una carpeta terminada en -INCOMPLETO, no la uses.`)
  process.exitCode = 1
})

// NO incluye: las cuentas de Google (esquema auth), los ARCHIVOS de Storage (audios, PDF, fotos) ni las políticas y funciones de la base: eso lo cubre la copia de seguridad de Supabase.
