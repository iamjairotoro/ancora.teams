// El apodo en cumpleaños: quien lo tiene aparece solo con él; sin el SQL, con su nombre. Datos inventados.
// Correr: `npm run test:auth`.
const { assert, prueba, terminar, correr, RAIZ } = require('../portal/_banco')
const path = require('path')
const C = require(path.join(RAIZ, 'lib/portal/companeros.ts'))
const D = require(path.join(RAIZ, 'lib/comunidad/disponible.ts'))

let sql
const M = [{ id: 'yo', nombre: 'Ana', apellido: 'Uno', organization_id: 'o', fecha_nacimiento: '1990-12-28' }, { id: 'b', nombre: 'Josefa', apellido: 'Soto', apodo: 'Pepa', organization_id: 'o', fecha_nacimiento: '1991-12-29' }, { id: 'c', nombre: 'Luis', apellido: 'Rey', organization_id: 'o', fecha_nacimiento: '1992-12-30' }]
const T = { members: M, teams: [{ id: 't' }], team_members: M.map(m => ({ member_id: m.id, team_id: 't' })) }
const admin = { from: t => { let cols = '', uno = false; const f = []; const q = { select: c => { cols = c; return q }, eq: (c, v) => { if (c === 'id' || c === 'member_id') f.push(r => r[c] === v); return q }, in: (c, v) => { f.push(r => v.includes(r[c])); return q }, is: () => q, not: (c) => { f.push(r => r[c] != null); return q }, limit: () => q, maybeSingle: () => { uno = true; return q },
  then: (ok, mal) => Promise.resolve().then(() => { if (!sql && /apodo/.test(cols)) return { data: null, error: { code: '42703' } }; const filas = T[t].filter(r => f.every(x => x(r))); return { data: uno ? filas[0] || null : filas, error: null } }).then(ok, mal) }; return q } }

correr(async () => {
  await prueba('cumpleaños con apodo; sin él, el nombre; sin el SQL, como antes', async () => {
    const hoy = new Date('2026-12-26T15:00:00Z')
    sql = true; D.olvidarDisponibilidad(); assert.deepEqual((await C.cumpleanosDeEquipos(admin, 'yo', hoy)).map(c => [c.nombre, c.apellido]), [['Pepa', null], ['Luis', 'Rey']])
    sql = false; D.olvidarDisponibilidad(); assert.deepEqual((await C.cumpleanosDeEquipos(admin, 'yo', hoy)).map(c => [c.nombre, c.apellido]), [['Josefa', 'Soto'], ['Luis', 'Rey']]) })
  terminar()
})
