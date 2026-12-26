// PDF de prueba con letra INVENTADA, impresos con Chrome (mismo motor Skia/PDF que Google Docs). Los acordes se calzan con espacios en letra proporcional, como a mano.
const fs = require('fs'), { execFileSync } = require('child_process'), D = __dirname
// {X} = acorde en ese lugar; ~ = sílaba partida « - »
const T1 = [
  ['T', 'VERSO 1'], ['L', '{E}Baja la lu{A}na al jardín'], ['L', 'y todo que{C#m}da en silen{B}cio'], ['L', '{E}Una semi~{A}lla despierta'], ['L', 'debajo del {F#m}barro {B}'],
  ['T', 'CORO'], ['L', '{A}   Crece, {E}crece hacia el día'], ['L', 'que ya se {B}mueve la ra~{C#m}ma'], ['L', '{A}Crece, no {E/G#}tengas prisa'], ['L', 'la lluvia {Bsus}sabe tu nom{B}bre'],
  ['T', 'TRANSICIÓN 1'], ['B', 'E / / / | Esus / / / | E / / /'], ['N', 'A     B     (Mantener hasta el coro)'],
  ['T', 'VERSO 2'], ['L', '{E}Vino el vien{A}to del norte'], ['L', 'con su cami~{C#m}sa de fri{B}o'], ['L', '{E}y la mon~ta{A}ña callada'], ['L', 'guardó tu {F#m}raíz {B}'],
  ['T', 'CORO'],
  ['T', 'TRANSICIÓN 1'], ['B', 'C#m / / / | A / / / | B / / /'],
  ['T', 'PUENTE'], ['L', '{C#m}Hoja por {B/D#}hoja'], ['L', '{E}rama por {A}rama'], ['L', 'se le{C#m}vanta la {B}tarde'], ['L', '{A} sobre {F#m}el tejado {Bsus} {B}'],
  ['T', 'CORO (Alternar Acordes)'], ['L', '{F#m}Crece, {E/G#}crece hacia el día'], ['L', 'que ya se {A}mueve la ra~{B}ma'], ['L', '{F#m}Crece, no {E}tengas prisa'], ['L', 'la lluvia {A}sabe tu nom{B}bre'],
  ['T', 'FINAL'], ['B', 'E / / / | A / / / | E'],
]
const T2 = [['VERSO 1', 'Traigo la mesa a la calle', 'para quien vuelva temprano', 'pan y una lámpara verde', 'y un asiento a mi lado'], ['CORO', 'Hay lugar, hay lugar', 'para el que viene de lejos', 'Hay lugar, hay lugar', 'nadie se queda en la puerta'], ['VERSO 2', 'Suena la olla en el fuego', 'como un tambor de domingo', 'puente de humo y canela', 'final de todo camino'], ['PUENTE', 'Abran, abran', 'que ya se escuchan los pasos', 'Abran, abran', 'que trae flores el barrio']]
const partir = s => { const ac = []; let t = '', v = ''; for (const p of s.split(/(\{[^}]+\}|~)/)) { if (/^\{/.test(p)) ac.push({ a: p.slice(1, -1), vis: v.length, at: t.length }); else if (p === '~') v += ' - '; else { t += p; v += p } } return { ac, t, v } }
const desv = Number(process.argv[2] || 0)      // desvío de mano: ± espacios
const html1 = `<meta charset=utf-8><style>@page{size:letter;margin:.7in}body{font:11pt Arial;margin:0;white-space:pre}h1{font:bold 20pt Arial;margin:0}.c{white-space:pre;columns:2;column-gap:.4in;column-fill:auto;height:7.4in;margin-top:12pt}b{display:block;margin-top:9pt;break-after:avoid}.l{line-height:13pt;break-inside:avoid}.p{font-size:8pt;margin-top:8pt}</style><body><h1>La semilla del jardín</h1><div>Autora Inventada, Autor de Prueba</div><div>Tono: E | BPM: 74 | Compas: 4/4</div><div class=c id=c></div><div class=p>CCLI Canción # 0000000 | © 2026 Editorial Inventada | Adaptación: Equipo de Prueba</div><script>
const X=document.createElement('canvas').getContext('2d');X.font='${11 * 4 / 3}px Arial';const w=t=>X.measureText(t).width,sp=w(' ');let sem=7;const az=()=>{sem=(sem*16807)%2147483647;return (sem%3)-1};
const D=${JSON.stringify(T1.map(([k, s]) => (k === 'L' ? [k, partir(s)] : [k, s])))};const c=document.getElementById('c');
for(const [k,s] of D){if(k==='T'){const b=document.createElement('b');b.textContent=s;c.append(b);continue}const d=document.createElement('div');d.className='l';
if(k==='L'&&s.ac.length){let o='';s.ac.forEach((a,i)=>{const fin=a.vis>=s.v.length&&s.v.trim();const x=w(s.v.slice(0,a.vis))+(fin?sp*3:0);let n=Math.round((x-w(o))/sp)+(${desv}?az()*${desv}:0);if(i===0&&a.vis===0)n=0;n=Math.max(i?1:0,n);o+=' '.repeat(n)+a.a});d.textContent=o+'\\n'+s.v}else d.textContent=k==='L'?s.v:s;c.append(d)}</script>`
const cr = '<div style="font-size:8pt;margin-bottom:14pt">© 2026 Editorial Inventada. Todos los derechos reservados.\nCCLI Canción # 0000000. Uso limitado a la licencia.</div>'
const html2 = `<meta charset=utf-8><style>@page{size:letter;margin:.8in}body{font:13pt Arial;margin:0;white-space:pre-line}h1{font:bold 22pt Arial;margin:0}.pg{break-after:page}</style>` + [T2.slice(0, 2), T2.slice(2)].map((g, i) => `<div class=pg>${cr}${i ? '' : '<h1>Hay lugar en la mesa</h1><div>(Room at the Table)</div><div>Autora Inventada y Autor de Prueba</div><div>Traducción: Persona Inventada</div>\n'}${g.map(p => p.join('\n')).join('\n\n')}</div>`).join('')
const pdf = (n, h, ex = []) => { fs.writeFileSync(`${D}/${n}.html`, h); execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${D}/perfil`, '--no-pdf-header-footer', `--print-to-pdf=${D}/${n}.pdf`, ...ex, `file://${D}/${n}.html`], { stdio: 'ignore', timeout: 60000 }) }
if (desv) pdf('tipo1-mano', html1); else {
  pdf('tipo1', html1); pdf('tipo2', html2)
  pdf('escaneado', `<body style="margin:0"><canvas id=k width=900 height=1100></canvas><script>const g=k.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,900,1100);g.fillStyle='#000';g.font='28px Arial';g.fillText('Baja la luna al jardin',80,120)</script>`)
  
}
fs.writeFileSync(`${D}/verdad.json`, JSON.stringify({ T1: T1.map(([k, s]) => (k === 'L' ? [k, partir(s)] : [k, s])), T2 }))
for (const f of fs.readdirSync(D).filter(x => x.endsWith('.pdf'))) console.log(f, fs.statSync(`${D}/${f}`).size)
