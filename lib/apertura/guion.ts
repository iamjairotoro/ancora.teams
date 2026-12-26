// La apertura «Suave» del teléfono: va DENTRO del HTML (se ejecuta antes de que cargue la app) para que el dibujo empiece en el primer pintado y los datos se pidan mientras corre.
// Solo al abrir desde cero: navegación normal (no recarga ni volver atrás), primera de la pestaña, a lo más 768 px y en una pantalla de entrada. Nunca al volver desde segundo plano (la página no se vuelve a cargar).
// Tiempos: dibujo 560 ms (escala .86 → 1 y un giro leve que se asienta), pausa 110, entrada 620 (el logo sube 22 px y se disuelve en la primera mitad mientras el fondo se desvanece) y, a la vez, los bloques de
// [data-bloques] suben 34 px con fundido (520 ms, 38 ms entre uno y otro). Sin datos todavía, el logo espera completo con una línea debajo. Un toque la salta. Con «reducir movimiento», solo fundido.
// Si algo falla se quita la capa; el CSS la esconde igual a los 12 s. La pantalla avisa que ya tiene sus datos con lib/apertura/useAperturaLista.ts.
// Los trazos solo DESCUBREN el logo de la app (lib/apertura/logo.ts), en una cuadrícula de 100 × 100: [camino, largo, grosor, empieza ms, dura ms].
export const TRAZOS: readonly [string, number, number, number, number][] = [
  ['M59.5 -4L28 94', 103, 15, 0, 300], ['M59.5 -4L95 101', 111, 15, 60, 300], ['M29 92Q9 88 3 62', 42, 17, 240, 240],
  ['M29 92Q48 101 68 84', 46, 17, 240, 240], ['M44 44L24 37', 23, 9, 360, 170], ['M44 44L66 52', 25, 9, 360, 170],
]

export const CSS_APERTURA = `
#apertura{display:none}
html[data-apertura] #apertura{display:block;position:fixed;inset:0;z-index:2147483000;background:#1b1b1b;touch-action:none;-webkit-tap-highlight-color:transparent;animation:ancAperturaFin 0s linear 12s forwards}
#apertura canvas{display:block;width:100%;height:100%}
html[data-abrio] [data-arranque]{display:none!important}
@keyframes ancAperturaFin{to{visibility:hidden;pointer-events:none}}
`

export const guionApertura = (logo: string) => `(function(){
var d=document,h=d.documentElement,el=d.getElementById('apertura'),m=window.__apertura={},fin=false;
function quitar(){if(fin)return;fin=true;m.fuera=performance.now();h.removeAttribute('data-apertura');soltar();if(el&&el.parentNode)el.parentNode.removeChild(el)}
// La pantalla de arranque de siempre sigue oculta hasta que ella misma se retire: si no, asomaría justo al terminar.
function soltar(){if(d.querySelector('[data-arranque]'))setTimeout(soltar,200);else h.removeAttribute('data-abrio')}
try{
 if(!el||!matchMedia('(max-width:768px)').matches)return quitar();
 var nav=performance.getEntriesByType('navigation')[0],ya=sessionStorage.getItem('anc-abierta');sessionStorage.setItem('anc-abierta','1');
 if(ya||(nav&&nav.type!=='navigate')||d.visibilityState==='hidden'||!/^\\/(home|portal|admin|login)\\/?$/.test(location.pathname))return quitar();
 h.setAttribute('data-apertura','');h.setAttribute('data-abrio','');
 var red=matchMedia('(prefers-reduced-motion:reduce)').matches,cv=el.firstChild,c=cv.getContext('2d'),of=d.createElement('canvas'),o=of.getContext('2d');
 var r=el.getBoundingClientRect(),W=r.width,H=r.height,L=92,D=Math.min(3,window.devicePixelRatio||1),u=L/100,x0=(W-L)/2,y0=(H-L)/2;
 cv.width=W*D;cv.height=H*D;of.width=of.height=Math.ceil(L*1.3*D);
 var TR=${JSON.stringify(TRAZOS)}.map(function(t){return[new Path2D(t[0]),t[1],t[2],t[3],t[4]]});
 var INTRO=560,PAUSA=110,SALIDA=red?300:620,TOPE=8000,t0=0,v=0,salta=false,img=new Image();
 function cl(x){return x<0?0:x>1?1:x}function out(x){return 1-Math.pow(1-x,3)}
 function logo(t){
  o.setTransform(1,0,0,1,0,0);o.globalCompositeOperation='source-over';o.clearRect(0,0,of.width,of.height);
  o.setTransform(D*u,0,0,D*u,D*L*.15,D*L*.15);o.strokeStyle='#fff';
  if(!red&&t<INTRO){for(var i=0;i<TR.length;i++){var s=TR[i],k=out(cl((t-s[3])/s[4]));if(k<=0)continue;o.lineWidth=s[2];o.setLineDash([s[1]*k,999]);o.stroke(s[0])}o.globalCompositeOperation='source-in'}
  o.drawImage(img,0,0,100,100)}
 function pinta(t,sal){
  c.setTransform(D,0,0,D,0,0);c.globalAlpha=1;c.clearRect(0,0,W,H);
  var q=red?1:out(cl(t/INTRO)),e=.86+.14*q,g=red?0:-.10*(1-q),dy=0,al=1;
  // El ingreso tiene su propio logo: el nuestro se va ENTERO antes de que el fondo empiece a abrirse, para que nunca se vean dos.
  if(sal>0){var ing=d.querySelector('[data-ingreso]');c.globalAlpha=1-out(cl(ing?(sal-.34)/.66:red?sal:(sal-.12)/.7));c.fillStyle='#1b1b1b';c.fillRect(0,0,W,H);dy=red?0:-22*out(cl(sal/.55));al=ing?1-cl(sal/.34):red?c.globalAlpha:1-cl(sal/.5)}
  else{c.fillStyle='#1b1b1b';c.fillRect(0,0,W,H)}
  logo(t);c.save();c.globalAlpha=al;c.translate(W/2,H/2+dy);c.rotate(g);c.scale(e,e);c.drawImage(of,-L*.65,-L*.65,L*1.3,L*1.3);c.restore();
  var esp=t-INTRO-240;
  if(sal<=0&&esp>0&&!window.__ancLista){var a=cl(esp/300),y=y0+L+27,ph=(esp%1200)/1200,s=x0-L*.4+(L*1.4)*(ph<.5?2*ph*ph:1-2*(1-ph)*(1-ph)),i=Math.max(x0,s),j=Math.min(x0+L,s+L*.4);
   c.fillStyle='rgba(255,255,255,'+.2*a+')';c.fillRect(x0,y,L,2);c.fillStyle='rgba(255,255,255,'+a+')';if(j>i)c.fillRect(i,y,j-i,2)}}
 function bloques(){
  var els=[].slice.call(d.querySelectorAll('[data-bloques]>*, nav')).filter(function(x){var b=x.getBoundingClientRect();return b.height>2&&b.width>2&&b.top<innerHeight&&b.bottom>0});
  els.forEach(function(x,i){if(x.animate)x.animate([{opacity:0,translate:'0 34px'},{opacity:1,translate:'0 0'}],{duration:520,delay:90+i*38,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'})})}
 function cuadro(){try{
  if(fin)return;var ahora=performance.now(),t=ahora-t0;if(salta)t=Math.max(t,INTRO);
  if(!v&&(window.__ancLista&&t>=(red?200:INTRO+PAUSA)||t>TOPE)){if(salta)return quitar();v=t;m.entra=ahora;el.style.background='transparent';el.style.pointerEvents='none';if(!red)bloques()}
  var sal=v?Math.max(.001,(t-v)/SALIDA):0;if(sal>=1)return quitar();
  pinta(t,sal);if(!m.logo&&t>0)m.logo=ahora;requestAnimationFrame(cuadro)}catch(e){quitar()}}
 el.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(window.__ancLista)quitar();else salta=true});
 addEventListener('pagehide',quitar);d.addEventListener('visibilitychange',function(){if(d.visibilityState==='hidden')quitar()});
 img.onload=function(){t0=performance.now();requestAnimationFrame(cuadro)};img.onerror=quitar;img.src='${logo}';
}catch(e){quitar()}
})()`
