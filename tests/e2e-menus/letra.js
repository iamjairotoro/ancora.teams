// Ayudas para los recorridos que escriben en el modo Letra del teléfono: cada línea es un campo (`textarea[data-campo]`), así que «el texto» se arma con los nombres de las partes y sus líneas, como se guarda.
//   texto(raiz)            expresión: la letra completa («VERSO 1:\nlínea…\n\nCORO:\n…»), o null si no está el modo Letra
//   cursor(raiz, frag, d)  expresión: enfoca la línea que contiene `frag` y pone el cursor `d` letras después de donde empieza (sin `d`, al principio); devuelve el número de línea
//   alFinal(raiz)          expresión: enfoca el último campo con el cursor al final
const secciones = raiz => `[...${raiz}.querySelectorAll('section[class*="_sec__"]')]`
const texto = raiz => `(()=>{const ss=${secciones(raiz)};if(!${raiz}.querySelector('[class*="_barraTexto__"]'))return null;return ss.map(s=>{const n=s.querySelector('button[class*="_secNombre__"]');const ls=[...s.querySelectorAll('[data-linea],[data-linea-nueva]')].map(l=>{const a=l.querySelector('textarea');return a?a.value:'(instrumental)'});return (n?n.textContent.replace('▾','').trim()+':\\n':'')+ls.join('\\n')}).join('\\n\\n')})()`
const cursor = (raiz, frag, d = 0) => `(()=>{const a=[...${raiz}.querySelectorAll('textarea[data-campo]')].find(x=>x.value.includes(${JSON.stringify(frag)}));a.focus();const i=a.value.indexOf(${JSON.stringify(frag)})+${d};a.setSelectionRange(i,i);return Number(a.dataset.campo)})()`
const alFinal = raiz => `(()=>{const a=[...${raiz}.querySelectorAll('textarea[data-campo]')].pop();a.focus();a.setSelectionRange(a.value.length,a.value.length)})()`
module.exports = { texto, cursor, alFinal }
