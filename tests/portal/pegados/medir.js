// Mide el lector de «Pegar» con las canciones INVENTADAS de formatos.js: cada una escrita como la pega la gente, y cada acorde comparado con la verdad. Cuenta: en su lugar, por revisar y MAL SIN AVISO (tiene que ser 0).
const H = require('../../../lib/importar/htmlPegado.ts'), P = require('../../../lib/importar/pegado.ts'), F = require('./formatos.js')
const id = x => x, arial = c => H.anchoArial(c), otra = k => c => H.anchoArial(c) * (1 + ((c.charCodeAt(0) * k) % 17 - 8) / 40)
const deDocs = c => '<meta charset="utf-8"><b style="font-weight:normal">' + c.map(p => [p.nombre, ...p.lineas.flatMap(l => [F.encima(l, arial, id), l.t])].map(t => `<p dir="ltr" style="line-height:1.38"><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:400;white-space:pre-wrap;">${F.esc(t)}</span></p>`).join('')).join('<br />') + '</b>'
const deWeb = c => c.map(p => `<h3>${p.nombre}</h3>` + p.lineas.map(l => { let s = '', q = 0; for (const a of l.ac) { s += F.esc(l.t.slice(q, a.at)) + `<span class="chord">${a.a}</span>`; q = a.at } return `<div>${s + F.esc(l.t.slice(q))}</div>` }).join('')).join('')
const enMono = (c, f = id) => F.texto(c, l => F.encima(l, F.mono, f) + '\n' + l.t), en = (c, ancho) => F.texto(c, l => F.encima(l, ancho, id) + '\n' + l.t)
/** Cada formato: canción → [texto simple, HTML del portapapeles]. */
const FORMATOS = {
  'acordes encima, letra de ancho fijo': c => [enMono(c)], 'lo mismo con Do, Re, Mi': c => [enMono(c, F.latino)], 'saltos de Windows': c => [enMono(c).replace(/\n/g, '\r\n')],
  'acordes entre corchetes': c => [F.texto(c, l => F.conCorchetes(l), n => `[${n}]`)], 'corchetes con Do, Re, Mi': c => [F.texto(c, l => F.conCorchetes(l, F.latino))],
  'página con <pre>': c => [enMono(c), `<pre>${F.esc(enMono(c))}</pre>`], 'página con cada acorde marcado': c => [F.texto(c, l => F.conCorchetes(l).replace(/[\[\]]/g, '')), deWeb(c)],
  'documento en Arial': c => [en(c, arial), deDocs(c)], 'documento en Arial, solo el texto': c => [en(c, arial)], 'otra letra (1), solo el texto': c => [en(c, otra(7))], 'otra letra (2), solo el texto': c => [en(c, otra(3))],
  'con tabulaciones': c => [F.texto(c, l => F.encima(l, F.mono, id).replace(/ {8}/g, '\t') + '\n' + l.t)], 'espacios perdidos': c => [F.texto(c, l => F.encima(l, F.mono, id).trim().replace(/\s+/g, ' ') + '\n' + l.t)], 'sin los espacios del comienzo': c => [F.texto(c, l => F.encima(l, F.mono, id).trim() + '\n' + l.t)],
}
/** `bien` / `revisar` / `mal` (mal sin aviso) / `falta` (acorde perdido o distinto) / `letra` (líneas que cambiaron). */
function medir(c, [texto, html]) {
  const x = P.interpretarPegado(H.lineasDelPortapapeles(texto, html)), L = x.partes.flatMap(p => p.lineas).filter(l => l.texto !== null), V = c.flatMap(p => p.lineas), o = { bien: 0, revisar: 0, mal: 0, falta: 0, letra: Math.abs(L.length - V.length) }, n = s => s.replace(/\s/g, '').length
  V.forEach((v, i) => { const l = L[i]; if (!l) { o.falta += v.ac.length; return } if (l.texto.trim().replace(/\s+/g, ' ') !== v.t) o.letra++
    v.ac.forEach((a, k) => { const b = l.acordes[k]; if (!b || b.a !== a.a) o.falta++; else if (b.dudoso) o.revisar++; else if (n(l.texto.slice(0, b.at)) === n(v.t.slice(0, a.at))) o.bien++; else o.mal++ }); if (l.acordes.length !== v.ac.length) o.falta++ })
  return o
}
const sumar = (a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a }
module.exports = { FORMATOS, medir, sumar, deWeb, deDocs }
