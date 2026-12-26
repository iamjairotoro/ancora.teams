// Abrir «/» con sesión entra DIRECTO a la pantalla de cada quien (sin /auth/callback); sin sesión, /login. La regla del destino (lib/sesion/destinoDeEntrada.ts) es la misma que usa el inicio de sesión:
//  · administrador, dueño o líder → /home; persona del equipo (con o sin invitación pendiente, con o sin organización) → /portal; cuenta que no es de nadie (o ambigua) → /login?error=not-member;
//  · un error al consultar un rol no concede nada; la identidad sale de getUser (una sesión vencida o cerrada no tiene usuario → /login); nunca la llave de servicio.
// Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, stubs, RAIZ } = require('../portal/_banco')
const path = require('path'), fs = require('fs')

let w
const nuevo = () => ({ user: { id: 'u1', email: 'Ana@Ejemplo.test' }, admin: { data: false, error: null }, lider: { data: false, error: null }, miembros: [{ id: 'm1', email: 'ana@ejemplo.test' }], llamadas: [] })
const db = {
  auth: { getUser: async () => { w.llamadas.push('getUser'); return { data: { user: w.user } } } },
  rpc: async fn => { w.llamadas.push(fn); return fn === 'is_org_admin' ? w.admin : w.lider },
  from: () => { const q = { select: () => q, ilike: () => q, limit: async () => { w.llamadas.push('persona'); return { data: w.miembros, error: null } } }; return q },
}
class Redireccion extends Error { constructor(a) { super('redirect'); this.a = a } }
stubs['next/navigation'] = { redirect: a => { throw new Redireccion(a) } }
stubs['@/lib/supabase-server'] = { createServerSupabase: () => db }
stubs['@/lib/supabase/admin'] = { createAdminSupabase: () => { throw new Error('la entrada NO usa la llave de servicio') } }
require('module')._extensions['.tsx'] = require('module')._extensions['.ts']
const pagina = require(path.join(RAIZ, 'app/page.tsx'))
const entrar = async () => { try { await pagina.default() } catch (e) { if (e instanceof Redireccion) return e.a; throw e } return null }
const fuente = n => fs.readFileSync(path.join(RAIZ, n), 'utf8')

correr(async () => {
  await prueba('sin sesión, vencida o cerrada (sin usuario o sin correo) → /login, sin consultar la base', async () => {
    for (const u of [null, { id: 'u1' }, { id: 'u1', email: '' }]) { w = nuevo(); w.user = u; assert.equal(await entrar(), '/login'); assert.deepEqual(w.llamadas, ['getUser']) } })
  await prueba('administrador y líder → /home, sin buscar a la persona', async () => {
    for (const rol of ['admin', 'lider']) { w = nuevo(); w[rol] = { data: true, error: null }; assert.equal(await entrar(), '/home', rol); assert.ok(!w.llamadas.includes('persona')) } })
  await prueba('persona del equipo sin rol (también con invitación pendiente o sin organización) → /portal', async () => {
    w = nuevo(); assert.equal(await entrar(), '/portal') })
  await prueba('cuenta que no es de nadie, o dos personas con el mismo correo → /login?error=not-member', async () => {
    for (const m of [[], [{ id: 'a', email: 'ana@ejemplo.test' }, { id: 'b', email: 'ANA@ejemplo.test' }]]) { w = nuevo(); w.miembros = m; assert.equal(await entrar(), '/login?error=not-member') } })
  await prueba('un error al consultar el rol no concede /home', async () => {
    w = nuevo(); w.admin = { data: null, error: { message: 'x' } }; w.lider = { data: null, error: { message: 'x' } }; assert.equal(await entrar(), '/portal') })
  await prueba('«/» y /auth/callback comparten la regla, la página no se guarda y el inicio de sesión sigue igual', async () => {
    const p = fuente('app/page.tsx'), c = fuente('app/auth/callback/route.ts')
    assert.ok(p.includes("export const dynamic = 'force-dynamic'") && p.includes('destinoDeEntrada') && !p.includes('/auth/callback\''))
    assert.ok(c.includes('destinoDeEntrada(supabase, email)') && c.includes('exchangeCodeForSession(code)') && c.includes('if (next) return redirect(next)')) })
  terminar()
})
