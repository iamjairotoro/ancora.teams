// Una canción INVENTADA escrita de todas las maneras en que la gente la pega, con la verdad de dónde va cada acorde. Lo usan la prueba (tests/portal/pegar-cancion.test.js) y el recorrido en navegador.
const path = require('path'), fs = require('fs')
const LAT = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' }
const latino = a => a.split('/').map(x => x.replace(/^[A-G]/, n => LAT[n])).join('/')
/** [{ nombre, lineas: [{ t, ac: [{ a, at }] }] }] */
const base = () => { const v = JSON.parse(fs.readFileSync(path.join(__dirname, '../pdf-inventados/verdad.json'), 'utf8')), out = []
  for (const [k, s] of v.T1) { if (k === 'T') out.push({ nombre: s, lineas: [] }); else if (k === 'L') out[out.length - 1].lineas.push({ t: s.t.trim(), ac: s.ac.map(a => ({ a: a.a, at: Math.max(0, a.at - (s.t.length - s.t.trimStart().length)) })).map((a, i, xs) => ({ ...a, at: i && a.at <= xs[i - 1].at ? xs[i - 1].at + 3 : a.at })) }) }
  return out.filter(p => p.lineas.length) }
const PAL = 'la luz del monte cae sobre mi casa vieja y canta un pájaro azul mientras tanto el río lleva flores nuevas hacia otro puerto donde nadie espera más que pan caliente'.split(' ')
/** Una canción al azar (siempre la misma para la misma semilla). `dentro`: qué parte de los acordes cae dentro de una palabra. */
const azar = (semilla, dentro = 0.35) => { let s = semilla * 7919 + 13; const r = () => (s = (s * 48271) % 2147483647) / 2147483647, de = xs => xs[Math.floor(r() * xs.length)]
  return ['VERSO 1', 'CORO', 'VERSO 2'].map(nombre => ({ nombre, lineas: Array.from({ length: 4 }, () => { const ps = Array.from({ length: 4 + Math.floor(r() * 4) }, () => de(PAL)), t = ps.join(' '), ac = []; let at = 0
    ps.forEach((p, i) => { const d = p.length > 3 && r() < dentro ? 1 + Math.floor(r() * (p.length - 2)) : 0, u = ac[ac.length - 1]; if (r() < 0.45 && (!u || at + d - u.at >= 6)) ac.push({ a: de(['G', 'D', 'Em', 'C', 'Am', 'D/F#', 'Bm7']), at: at + d }); at += p.length + 1 })
    return { t, ac: ac.length ? ac : [{ a: 'G', at: 0 }] } }) })) }
/** Una línea de acordes con espacios: cada uno sobre su letra, según lo que mida cada carácter. Lo que no cabe se corre, y eso es la verdad (`corrido`). */
function encima(l, ancho, f) { let s = '', x = 0; const m = t => [...t].reduce((n, c) => n + ancho(c), 0); for (const a of l.ac) { const meta = m(l.t.slice(0, a.at)); if (s) { s += ' '; x += ancho(' ') } while (x + ancho(' ') / 2 < meta) { s += ' '; x += ancho(' ') } const t = f(a.a); s += t; x += m(t) } return s }
const mono = () => 1
const texto = (c, linea, titulo = n => n) => c.map(p => [titulo(p.nombre), ...p.lineas.map(linea)].join('\n')).join('\n\n')
const conCorchetes = (l, f = x => x) => { let s = '', q = 0; for (const a of l.ac) { s += l.t.slice(q, a.at) + `[${f(a.a)}]`; q = a.at } return s + l.t.slice(q) }
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
module.exports = { base, azar, latino, encima, texto, conCorchetes, mono, esc }
