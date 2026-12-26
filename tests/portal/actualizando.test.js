// Con lo guardado en el teléfono en pantalla: lo que guarda o borra no se ve activo, «Confirmo»/«No puedo» dicen «Actualizando…», y si lo nuevo no llega se avisa con «Reintentar».
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const leer = r => fs.readFileSync(path.join(__dirname, '..', '..', r), 'utf8')
const P = 'app/portal/_components/'

let n = 0
function prueba(nombre, fn) { fn(); n++; console.log('  ok ' + nombre) }

prueba('las respuestas a la convocatoria se desactivan y dicen «Actualizando…» (detalle e Inicio)', () => {
  const acciones = leer(P + 'convocatorias/AccionesConvocatoria.tsx'), inicio = leer(P + 'inicio/Inicio.tsx')
  assert.equal((acciones.match(/data-guarda disabled=\{ocupado\}/g) || []).length, 5, 'los cinco botones')
  assert.equal((acciones.match(/\{actualizando \? ACTUALIZANDO : telefono/g) || []).length, 3, 'Confirmo (dos estados) y No puedo')
  assert.equal((inicio.match(/\{actualizando \? ACTUALIZANDO : '(Acepto|No puedo)'\}/g) || []).length, 2)
})
prueba('lo demás que guarda o borra va marcado, y la marca se atenúa solo en solo lectura', () => {
  for (const f of ['canciones/Canciones.tsx', 'servicio/ChecklistServicio.tsx', 'servicio/MenuConvocatoria.tsx', 'servicio/ConvocatoriasDoble.tsx', 'chats/VistaChat.tsx',
    'disponibilidad/Disponibilidad.tsx', 'perfil/Perfil.tsx', 'perfil/FotoPerfil.tsx']) assert.ok(leer(P + f).includes('data-guarda'), f)
  assert.ok(/\[data-solo-lectura\] \[data-guarda\] \{ opacity: \.45/.test(leer('app/globals.css')))
})
prueba('si lo nuevo no llega (error o 10 s sin respuesta) se avisa sin tapar lo guardado, y «Reintentar» vuelve a «Actualizando…»', () => {
  const s = leer(P + 'PortalApp.tsx')
  assert.ok(/<SoloLectura activo=\{deGuardado&&telefonoYa\} fallo=\{avisoRecarga\}>/.test(s))
  assert.ok(/if\(!deGuardado\|\|avisoRecarga\) return\s+const t=setTimeout\(\(\)=>setAvisoRecarga\(true\),10000\)/.test(s))
  assert.ok(/setAvisoRecarga\(false\); void recargarAlVolver\(\)/.test(s))
})
console.log(`\n${n} comprobaciones OK`)
