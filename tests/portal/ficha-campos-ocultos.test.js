// La ficha ya no pide dirección, género, estado civil ni aniversario, y tampoco los ENVÍA: lo que hay guardado se conserva (nunca se borra al editar).
// Correr: `npm run test:portal`.
const { assert, prueba, terminar, correr, RAIZ } = require('./_banco')
const fs = require('fs'), path = require('path')
const fuente = n => fs.readFileSync(path.join(RAIZ, n), 'utf8')
correr(async () => {
  await prueba('los dos formularios de persona no los muestran ni los mandan', async () => {
    for (const f of ['components/AddPersonDialog.tsx', 'components/TeamsAdminPanel.tsx']) {
      const c = fuente(f).replace(/^\s*\/\/.*$/gm, '')
      assert.ok(!/\b(direccion|genero|estado_civil|fecha_aniversario)\b/.test(c), f); assert.ok(c.includes('fecha_nacimiento'), f) } })
  terminar()
})
