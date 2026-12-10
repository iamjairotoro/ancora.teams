// Botón de modo: respuesta al toque (solo teléfono) y precarga del destino. Correr: `node tests/portal/boton-modo-respuesta.test.js`
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const path = require('path'), fs = require('fs')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const sinComentarios = f => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1')

correr(async () => {
  await prueba('el botón sigue siendo un enlace normal al mismo destino (navegación completa, sin cambiar a dónde ni cómo lleva)', async () => {
    const s = sinComentarios('components/modo/BotonModo.tsx')
    assert.ok(/<a href=\{modo\.href\}/.test(s), 'sigue siendo <a href>'); assert.ok(!/next\/link/.test(s) && !/router\.push/.test(s) && !/preventDefault\(\)/.test(s), 'no sustituye la navegación') })
  await prueba('al tocar se enciende el indicador (data-yendo + aria-busy) salvo en clic con modificador o cancelado, y se apaga solo si la navegación no ocurre', async () => {
    const s = sinComentarios('components/modo/BotonModo.tsx')
    assert.ok(/data-yendo=\{yendo \? '' : undefined\}/.test(s) && /aria-busy=\{yendo \|\| undefined\}/.test(s))
    assert.ok(/e\.defaultPrevented \|\| e\.button !== 0 \|\| e\.metaKey \|\| e\.ctrlKey \|\| e\.shiftKey \|\| e\.altKey/.test(s), 'sin indicador si no va a navegar aquí')
    assert.ok(/INDICADOR_MAX_MS = 12000/.test(s) && /setTimeout\(\(\) => \{ setYendo\(false\); setCapa\(false\) \}, INDICADOR_MAX_MS\)/.test(s), 'tope de espera'); assert.ok(/'pageshow'/.test(s) && /e\.persisted/.test(s), 'al volver desde la caché del navegador no queda encendido') })
  await prueba('precarga el destino en tiempo ocioso, y solo si el botón existe (sin rol no hay botón y no se precarga nada)', async () => {
    const s = sinComentarios('components/modo/BotonModo.tsx')
    assert.ok(/if \(!href\) return/.test(s) && /esperaOciosa\(\(\) => \{ try \{ router\.prefetch\(href\) \}/.test(s)); assert.ok(/if \(!modo\) return null/.test(s))
    const o = sinComentarios('lib/esperaOciosa.ts'); assert.ok(/requestIdleCallback/.test(o) && /setTimeout\(tarea, respaldoMs\)/.test(o), 'con respaldo de setTimeout') })
  await prueba('el estilo nuevo vive SOLO dentro de consultas de teléfono (≤768 px): el escritorio no cambia', async () => {
    const css = sinComentarios('components/modo/modo.module.css'), i = css.indexOf('@media (max-width:768px)')
    assert.ok(i > 0, 'hay consulta de teléfono'); const antes = css.slice(0, i)
    assert.ok(!/data-yendo|:active|modo-gira/.test(antes), 'nada del botón nuevo fuera de la consulta de teléfono')
    const despues = css.slice(i); assert.ok(/\.boton:active\{ scale:\.97; \}/.test(despues) && /prefers-reduced-motion:no-preference/.test(despues), 'presionado con scale, solo sin «reducir movimiento»')
    assert.ok(/data-yendo\]::before/.test(despues) && /modo-gira/.test(despues)) })
  terminar()
})
