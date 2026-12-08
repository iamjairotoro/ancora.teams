// SOLO LEE (únicamente select). Las consultas A y B del Paso 0 del flujo «Seleccionar equipo / Bloquear fecha», más las columnas reales de date_blocks. No imprime motivos, nombres ni ids de personas: solo conteos.
// La app no tiene una llave de solo lectura: usa la misma llave de servicio que los demás scripts de lectura (.env.local; no la imprime) y este archivo solo contiene select.
// Uso: node scripts/verificacion/consulta-bloqueos-lectura.js
const path = require('path'), fs = require('fs')
const RAIZ = path.resolve(__dirname, '../..')
try { for (const l of fs.readFileSync(path.join(RAIZ, '.env.local'), 'utf8').split('\n')) { const m = /^([A-Z0-9_]+)=(.*)$/.exec(l.trim()); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') } } catch {}
const { createClient } = require(path.join(RAIZ, 'node_modules/@supabase/supabase-js'))
const hoyChile = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' })
async function todo(admin, tabla, cols) { const out = []; for (let d = 0; ; d += 1000) { const { data, error } = await admin.from(tabla).select(cols).range(d, d + 999); if (error) throw new Error(tabla + ': ' + error.message); out.push(...data); if (data.length < 1000) break } return out }
;(async () => {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const filas = await todo(admin, 'date_blocks', '*'), hoy = hoyChile()
  console.log('== Columnas de date_blocks (de una fila real; el tipo es el de JavaScript del valor)')
  if (filas.length) for (const k of Object.keys(filas[0])) console.log('  ', k.padEnd(16), filas[0][k] === null ? 'null en la 1.ª fila' : (Array.isArray(filas[0][k]) ? 'array' : typeof filas[0][k]))
  else console.log('   (tabla vacía: no se pueden listar)')
  const clave = f => f.member_id + '|' + f.blocked_date, grupos = new Map()
  for (const f of filas) { if (!grupos.has(clave(f))) grupos.set(clave(f), []); grupos.get(clave(f)).push(f) }
  const sinMotivo = f => !f.reason || !String(f.reason).trim()
  const gs = [...grupos.values()], parciales = gs.filter(g => g.some(f => f.team_id)), futuros = gs.filter(g => g[0].blocked_date >= hoy), rangos = filas.filter(f => f.start_date && f.end_date && f.start_date !== f.end_date)
  console.log('\n== A. Bloqueos (hoy en Chile: ' + hoy + ')')
  console.log('  filas:', filas.length, '· bloqueos (persona+fecha):', gs.length)
  console.log('  filas sin motivo (vacío/espacios):', filas.filter(sinMotivo).length, '· bloqueos sin motivo:', gs.filter(g => g.every(sinMotivo)).length)
  console.log('  bloqueos parciales (algún equipo concreto):', parciales.length, '· de «todos los equipos» (team_id nulo):', gs.length - parciales.length)
  console.log('  futuros:', futuros.length, '· pasados:', gs.length - futuros.length, '· futuros sin motivo:', futuros.filter(g => g.every(sinMotivo)).length, '· futuros parciales:', futuros.filter(g => g.some(f => f.team_id)).length)
  console.log('  filas de rango (inicio ≠ fin):', rangos.length)
  console.log('  personas distintas con algún bloqueo:', new Set(filas.map(f => f.member_id)).size)
  const miembros = await todo(admin, 'members', 'id'), tm = await todo(admin, 'team_members', 'member_id, team_id'), equipos = await todo(admin, 'teams', 'id, archived_at')
  const activos = new Set(equipos.filter(t => !t.archived_at).map(t => t.id)), por = new Map(miembros.map(m => [m.id, new Set()]))
  for (const r of tm) if (activos.has(r.team_id) && por.has(r.member_id)) por.get(r.member_id).add(r.team_id)
  const dist = {}; for (const s of por.values()) dist[s.size] = (dist[s.size] || 0) + 1
  console.log('\n== B. Personas según cuántos equipos ACTIVOS tienen (equipos archivados: ' + equipos.filter(t => t.archived_at).length + ')')
  for (const k of Object.keys(dist).sort((a, b) => a - b)) console.log('  ', k, 'equipo(s):', dist[k], 'personas')
})().catch(e => { console.log('ERROR:', e.message); process.exit(2) })
