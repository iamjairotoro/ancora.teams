// Ayudas de las pruebas en navegador para el flujo de la etapa 7A: el inicio («Elegir PDF» / «Escribir») y la salida de un borrador («Publicar» / «Guardar borrador»).
const sleep = ms => new Promise(r => setTimeout(r, ms))
/** Si aparece la pantalla de inicio, elige «Escribir». En una canción que ya tiene letra no aparece y no se hace nada. */
exports.escribir = async ev => {
  for (let k = 0; k < 15; k++) {
    const e = await ev(`(()=>{const d=document.querySelector('[data-importar=inicio]');if(d){[...d.querySelectorAll('button')].find(b=>b.querySelector('b')&&b.querySelector('b').textContent==='Escribir').click();return 'si'}return document.querySelector('[role=dialog][aria-modal=true]')?'otro':''})()`)
    if (e) { await sleep(150); return e === 'si' } await sleep(100)
  }
  return false
}
/** Si al guardar se pregunta cómo queda el borrador, toca «Publicar». */
exports.publicar = async (ev, boton = 'Publicar') => {
  for (let k = 0; k < 8; k++) { if (await ev(`(()=>{const b=[...document.querySelectorAll('[role=alertdialog] button')].find(x=>x.textContent.trim()===${JSON.stringify(boton)});if(!b)return false;b.click();return true})()`)) return true; await sleep(75) }
  return false
}
