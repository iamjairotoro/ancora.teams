// Server-Timing general (Fase 1 de rendimiento): medir() y conTiempos() solo MIDEN, nunca cambian el valor ni el error; se apaga con SERVER_TIMING=0 (o LIDER_SERVER_TIMING=0);
// los nombres de tramo son un conjunto fijo y genérico (nunca ids ni nombres); y las rutas del portal solo ponen la cabecera en la respuesta de quien YA pasó la identidad.
// Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, resolver, RAIZ } = require('../portal/_banco')
const path = require('path')
const fs = require('fs')
const T = require(resolver(path.join(RAIZ, 'lib/lider/timing')))
const fuente = n => fs.readFileSync(path.join(RAIZ, n), 'utf8')
const reloj = () => { let n = 0; return () => (n += 10) }
correr(async () => {
  await prueba('medir devuelve el mismo valor y suma el tramo', async () => {
    const t = T.crearTiempos(reloj())
    assert.strictEqual(await T.medir(t, 'auth', Promise.resolve(42)), 42)
    await T.medir(t, 'auth', Promise.resolve(1))
    const h = t.cabeceras()['Server-Timing']
    assert.match(h, /auth;dur=\d/); assert.match(h, /total;dur=\d/)
    assert.strictEqual((h.match(/auth;/g) || []).length, 1, 'un tramo medido dos veces se suma en una sola entrada')
  })
  await prueba('medir deja pasar el error igual y aun así cierra el tramo', async () => {
    const t = T.crearTiempos(reloj())
    await assert.rejects(T.medir(t, 'lectura', Promise.reject(new Error('x'))), /x/)
    assert.match(t.cabeceras()['Server-Timing'], /lectura;dur=/)
  })
  await prueba('conTiempos pone la cabecera en la respuesta y devuelve la misma', () => {
    const t = T.crearTiempos(reloj()); t.tramo('auth')()
    const r = { headers: new Headers() }
    assert.strictEqual(T.conTiempos(r, t), r)
    assert.match(r.headers.get('Server-Timing'), /auth;dur=/)
  })
  await prueba('sin tramos medidos no hay cabecera', () => {
    const r = { headers: new Headers() }
    T.conTiempos(r, T.crearTiempos(reloj()))
    assert.strictEqual(r.headers.get('Server-Timing'), null)
  })
  for (const v of ['SERVER_TIMING', 'LIDER_SERVER_TIMING']) await prueba(`${v}=0 lo apaga`, () => {
    process.env[v] = '0'
    try {
      const t = T.crearTiempos(reloj()); t.tramo('auth')()
      const r = { headers: new Headers() }; T.conTiempos(r, t)
      assert.strictEqual(r.headers.get('Server-Timing'), null); assert.deepStrictEqual(t.cabeceras(), {})
    } finally { delete process.env[v] }
  })
  await prueba('los nombres de tramo son los fijos y genéricos', () => {
    const src = fuente('lib/lider/timing.ts')
    const bloque = src.slice(src.indexOf('export type Tramo'), src.indexOf('export const timingActivo'))
    const nombres = [...bloque.matchAll(/'([a-z]+)'/g)].map(m => m[1]).sort()
    assert.deepStrictEqual(nombres, ['administracion', 'armado', 'auth', 'biblioteca', 'bloqueos', 'cumpleanos', 'equipos', 'escritura', 'favoritos', 'inicio', 'lectura', 'miembro', 'sesion', 'validacion'])
  })
  await prueba('las rutas del portal solo emiten la cabecera después de la identidad', () => {
    for (const [ruta, minimo] of [['app/api/portal/me/route.ts', 1], ['app/api/all-services/route.ts', 1], ['app/api/all-songs/route.ts', 1], ['app/api/portal/favoritos/route.ts', 1], ['app/api/portal/bloqueos/route.ts', 1]]) {
      const s = fuente(ruta)
      assert.ok((s.match(/conTiempos\(/g) || []).length >= minimo, `${ruta} usa conTiempos`)
      const get = s.slice(s.indexOf('export async function GET'))
      const iAuth = get.indexOf('if (!auth.ok) return auth.response'), iCon = get.indexOf('conTiempos(')
      assert.ok(iAuth > 0 && iCon > iAuth, `${ruta}: la cabecera va DESPUÉS del rechazo sin identidad`)
    }
  })
  terminar()
})
