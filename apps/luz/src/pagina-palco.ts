/** Marcação das luzes na foto e prévia da música em cima dela. Sem arquivos de fora; nomes entram como texto, nunca como HTML. */
export const PAGINA_PALCO = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Luzes pela foto</title><style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#1B1838;color:#F2F0FA;font:16px/1.4 system-ui,sans-serif;padding:16px 16px 40px}
main{max-width:720px;margin:auto}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:17px;margin:24px 0 8px}
p{margin:6px 0;color:#CFCBE6}
a{color:#FFD45C;font-weight:700;display:inline-block;padding:10px 0}
#aviso{color:#FFB3B3;font-weight:700}
.fila{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
button,.arquivo{font:inherit;font-weight:700;color:#F2F0FA;background:#332C5C;border:2px solid transparent;border-radius:14px;padding:10px 14px;min-height:46px;cursor:pointer}
button:disabled{opacity:.5}
button:focus-visible,select:focus-visible,#palco:focus-visible,.arquivo:focus-within{outline:3px solid #FFD45C;outline-offset:2px}
button[aria-pressed=true]{border-color:#FFD45C;background:#4B3FA8}
.principal{background:#5A48E0}
.arquivo input{position:absolute;width:1px;height:1px;opacity:0}
#palco{position:relative;margin:12px 0;border-radius:16px;overflow:hidden;background:linear-gradient(#141129 62%,#2a2347 62%);touch-action:manipulation}
#palco img{display:block;width:100%}
#palco.sem-foto{aspect-ratio:16/9}
#palco canvas{position:absolute;inset:0;width:100%;height:100%}
#palco.marcando{cursor:crosshair;box-shadow:0 0 0 3px #FFD45C}
#pergunta{font-size:18px;font-weight:700;color:#F2F0FA}
ul{list-style:none;padding:0;margin:0}
li{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #332C5C}
li span{flex:1}
select,#senha{font:inherit;width:100%;min-height:46px;padding:8px;border-radius:14px;border:2px solid #4A4270;background:#141129;color:#fff;margin:4px 0 8px}
input[type=range]{width:100%;height:46px;accent-color:#FFD45C}
[hidden]{display:none!important}
</style></head><body><main>
<a href="/">Voltar para a luz do culto</a>
<h1>Luzes pela foto do palco</h1><p id="aviso" role="alert"></p>
<form id="entrada" hidden><label for="senha">Senha que aparece no computador da luz</label>
<input id="senha" inputmode="numeric" autocomplete="off" maxlength="6"><button>Entrar</button></form>
<section id="tudo" hidden>
<div id="palco"><img id="foto" alt="Foto do palco" hidden><canvas id="desenho" aria-hidden="true"></canvas></div>
<div id="passo" hidden><p id="pergunta" aria-live="polite"></p>
<div class="fila"><button id="pular">Não aparece na foto</button><button id="parar">Parar</button></div></div>
<div id="mira" hidden><p id="mira-nome" aria-live="polite"></p><p>Ande com as barras até o facho chegar onde você quer e guarde os dois pontos. Não aponte para os olhos de ninguém.</p>
<label for="pan">Giro</label><input id="pan" type="range" min="0" max="1000"><label for="tilt">Inclinação</label><input id="tilt" type="range" min="0" max="1000">
<div class="fila"><button data-guardar="palco">Guardar: no palco</button><button data-guardar="alto">Guardar: no alto</button><button id="mira-pronta" class="principal">Pronto</button></div><p id="mira-estado"></p></div>
<div id="normal">
<div class="fila" id="acoes"><button id="comecar" class="principal"></button><button id="trocar" aria-expanded="false">Trocar a foto</button></div>
<div id="fotos"><p id="sobre-foto"></p><div class="fila">
<label class="arquivo">Tirar foto<input type="file" accept="image/*" capture="environment"></label>
<label class="arquivo">Escolher da galeria<input type="file" accept="image/*"></label>
<button id="apagar">Apagar a foto</button></div></div>
<p id="cuidado">Ao marcar, as outras luzes se apagam. Faça isso fora do culto.</p>
<section id="previa"><h2>Prévia da música</h2><label for="musica">Música</label><select id="musica"></select>
<div class="fila" id="partes"></div>
<div class="fila"><button id="acender" class="principal">Acender no palco</button></div></section>
<h2>Luzes</h2><ul id="luzes"></ul></div>
</section></main>
<script>
const $=(i)=>document.getElementById(i);
const el=(t,texto)=>{const e=document.createElement(t);e.textContent=texto;return e};
let senha='';try{senha=localStorage.getItem('mgb.luz')||''}catch{}
let d=null,versaoFoto=null,musica=0,parte=0,fila=[],marcas=[],ocupado=false,cenaDesde=0,mirando=null,mirarDepois=false;
const ctx=$('desenho').getContext('2d');
const quieto=matchMedia('(prefers-reduced-motion: reduce)');

function entrada(ligar){$('entrada').hidden=!ligar;$('tudo').hidden=ligar}
async function pedir(caminho,metodo,corpo){
  let r;
  try{r=await fetch(caminho,{method:metodo||'GET',headers:{'x-senha':senha,...(corpo&&!(corpo instanceof Blob)&&{'content-type':'application/json'})},body:corpo instanceof Blob?corpo:corpo&&JSON.stringify(corpo)})}
  catch{$('aviso').textContent='Sem contato com o computador da luz.';return null}
  if(r.ok){$('aviso').textContent='';return r}
  const e=await r.json().catch(()=>({}));
  $('aviso').textContent=r.status===401&&!senha?'':e.mensagem||'Algo deu errado.';
  if(r.status===401||r.status===429)entrada(true);
  return null;
}
async function atualizar(caminho,metodo,corpo){
  if(ocupado)return false;
  ocupado=true;
  const r=await pedir(caminho,metodo,corpo);
  if(r){d=await r.json();entrada(false);await verFoto();mostrar()}
  ocupado=false;
  return !!r;
}
const mandar=(c)=>atualizar('/palco/comando','POST',c);

async function verFoto(){
  if(d.foto===versaoFoto)return;
  const antiga=$('foto').src;
  if(d.foto===null){$('foto').hidden=true;$('foto').removeAttribute('src')}
  else{const r=await pedir('/palco/foto');if(!r)return;$('foto').src=URL.createObjectURL(await r.blob());$('foto').hidden=false;await $('foto').decode().catch(()=>{})}
  if(antiga)URL.revokeObjectURL(antiga);
  versaoFoto=d.foto;
}

/** Reduz e regrava no celular: a foto fica leve e perde o lugar e a hora que o aparelho anota nela. */
async function reduzir(arquivo){
  const img=await createImageBitmap(arquivo,{imageOrientation:'from-image'});
  const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');
  c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return new Promise((ok,erro)=>c.toBlob((b)=>b?ok(b):erro(new Error()),'image/jpeg',.82));
}

async function mirar(guardar){
  if(!mirando)return;
  // Arrastando a barra, vale a última posição.
  if(ocupado&&!guardar){mirarDepois=true;return}
  while(ocupado)await new Promise((r)=>setTimeout(r,30));
  mirarDepois=false;
  await mandar({acao:'mirar',luz:mirando,pan:$('pan').value/1000,tilt:$('tilt').value/1000,...(guardar&&{guardar})});
  if(mirarDepois)mirar();
}
function abrirMira(l){
  if(ocupado)return;
  const p=l.miras.palco||l.miras.alto||{pan:.5,tilt:.5};
  $('pan').value=p.pan*1000;$('tilt').value=p.tilt*1000;mirando=l.id;mirar();$('mira').scrollIntoView({block:'center'});
}
const daVez=()=>d.luzes.find((l)=>l.id===fila[0]);
function perguntar(){
  const l=daVez();
  marcas=[];
  if(!l){terminar();return}
  mandar({acao:'identificar',luz:l.id,ponta:0});
}
function terminar(){fila=[];marcas=[];mandar({acao:'terminar'})}
async function tocar(x,y){
  const l=daVez();
  if(!l||ocupado)return;
  const novas=[...marcas,{x,y}];
  if(novas.length<l.pontas){
    marcas=novas;
    if(!await mandar({acao:'identificar',luz:l.id,ponta:1})){marcas=[];mostrar()}
    return;
  }
  if(await mandar({acao:'marcar',luz:l.id,marcas:novas})){fila.shift();perguntar()}
}

function mostrar(){
  const l=mirando?null:daVez(),faltam=d.luzes.filter((x)=>!x.marcas.length),total=d.luzes.length;
  $('palco').className=(d.foto===null?'sem-foto':'')+(l?' marcando':'');
  const mv=d.luzes.find((x)=>x.id===mirando);
  $('passo').hidden=!l;$('mira').hidden=!mv;$('normal').hidden=!!l||!!mv;
  if(mv){
    $('mira-nome').textContent=mv.nome;
    const tem=[mv.miras.palco&&'no palco',mv.miras.alto&&'no alto'].filter(Boolean);
    $('mira-estado').textContent=tem.length===2?'Os dois pontos estão guardados. Nas partes com movimento, ele anda devagar entre eles.':tem.length?'Guardado: '+tem[0]+'. Falta o outro ponto para ele andar com a música.':'Nenhum ponto guardado: ele fica parado no meio.';
  }
  if(l)$('pergunta').textContent=l.nome+': '+(l.pontas===1?'toque na luz que está acesa.':marcas.length?'agora toque na outra ponta, que acendeu.':'toque na ponta que está acesa.')+(fila.length>1?' Depois '+(fila.length===2?'falta 1.':'faltam '+(fila.length-1)+'.'):'');
  $('comecar').hidden=!faltam.length;
  $('comecar').textContent=faltam.length===total?'Marcar as luzes':'Marcar as que faltam ('+faltam.length+')';
  const semFoto=d.foto===null;
  $('trocar').hidden=semFoto;$('apagar').hidden=semFoto;
  $('fotos').hidden=!semFoto&&$('trocar').getAttribute('aria-expanded')!=='true';
  // Sem foto, ela é o primeiro passo.
  if(semFoto)$('normal').prepend($('fotos'));else $('acoes').after($('fotos'));
  $('sobre-foto').textContent=semFoto?'Tire a foto de frente, com o palco inteiro. Ela fica só no computador da igreja. Dá para marcar sem foto também.':'Trocar ou apagar a foto apaga as marcas das luzes.';
  $('cuidado').hidden=!total;
  $('luzes').replaceChildren(...(total?d.luzes.map((x)=>{
    const li=el('li','');li.append(el('span',x.nome+(x.marcas.length?'':' (sem lugar)')));
    const b=el('button',x.marcas.length?'Remarcar':'Marcar');b.setAttribute('aria-label',b.textContent+': '+x.nome);
    b.onclick=()=>{if(ocupado)return;fila=[x.id];perguntar();$('palco').scrollIntoView({block:'center'})};li.append(b);
    if(x.miras){const t=el('button','Mirar'+(x.miras.palco&&x.miras.alto?'':' (falta)'));t.setAttribute('aria-label','Mirar: '+x.nome);t.onclick=()=>abrirMira(x);li.append(t)}
    if(x.marcas.length){const t=el('button','Tirar');t.setAttribute('aria-label','Tirar a marca: '+x.nome);t.onclick=()=>mandar({acao:'desmarcar',luz:x.id});li.append(t)}
    return li;
  }):[el('li','Nenhuma luz cadastrada no computador ainda.')]));
  $('previa').hidden=!d.musicas.length||faltam.length===total;
  if(!d.musicas[musica])musica=0;
  if(!d.musicas[musica]?.partes[parte])parte=0;
  $('musica').replaceChildren(...d.musicas.map((m,i)=>{const o=el('option',(i+1)+'. '+m.titulo);o.value=i;return o}));
  $('musica').value=musica;
  $('partes').replaceChildren(...(d.musicas[musica]?.partes||[]).map((p,i)=>{
    const b=el('button',p.nome);b.setAttribute('aria-pressed',String(i===parte));
    b.onclick=()=>{parte=i;cenaDesde=performance.now();mostrar();$('partes').children[i].focus()};return b;
  }));
}

/** O mesmo movimento que o programa manda para as luzes. */
function forca(p,pulso,anel,agora){
  if(p.movimento==='parado'||quieto.matches)return 1;
  const pulsar=p.movimento==='pulsar',meio=pulsar?pulso*.8:pulso*2,volta=pulsar?pulso:pulso*4,fundo=pulsar?.45:.55;
  const t=agora-cenaDesde-(pulsar?0:anel*pulso*2/3);
  if(t<0)return 1;
  const f=t%volta;
  return f<meio?1-(1-fundo)*f/meio:fundo+(1-fundo)*(f-meio)/(volta-meio);
}
function brilho(x,y,raio,cor,a){
  const g=ctx.createRadialGradient(x,y,0,x,y,raio),h=(n)=>cor+Math.round(255*n).toString(16).padStart(2,'0');
  g.addColorStop(0,h(a));g.addColorStop(.25,h(a*.55));g.addColorStop(1,h(0));
  ctx.fillStyle=g;ctx.fillRect(x-raio,y-raio,raio*2,raio*2);
}
/** O moving da prévia: não mostra o ângulo de verdade, só se ele está parado ou andando. */
function facho(x,y,L,p,pulso,agora,anel,cor,miras){
  const anda=p.movimento!=='parado'&&p.intensidade&&!quieto.matches&&miras.palco&&miras.alto;
  const k=anda?(1-Math.cos(Math.PI*(agora-cenaDesde)/Math.max(4000,pulso*8)))/2:0,lado=x<L/2?-1:1;
  const g=ctx.createLinearGradient(0,0,0,-L*.4);
  g.addColorStop(0,cor+Math.round(150*p.intensidade/100*forca(p,pulso,anel,agora)).toString(16).padStart(2,'0'));g.addColorStop(1,cor+'00');
  ctx.save();ctx.translate(x,y);ctx.rotate(lado*(.1+k*.6));ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(-L*.008,0);ctx.lineTo(L*.008,0);ctx.lineTo(L*.05,-L*.4);ctx.lineTo(-L*.05,-L*.4);ctx.fill();ctx.restore();
}
function desenhar(agora){
  requestAnimationFrame(desenhar);
  const caixa=$('palco').getBoundingClientRect(),k=devicePixelRatio||1,L=Math.round(caixa.width*k),A=Math.round(caixa.height*k);
  if(!d||!L||!A)return;
  if(ctx.canvas.width!==L||ctx.canvas.height!==A){ctx.canvas.width=L;ctx.canvas.height=A}
  ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,L,A);
  const m=d.musicas[musica],p=m?.partes[parte];
  if(!fila.length&&!mirando&&p&&d.pontos.some(Boolean)){
    ctx.fillStyle='rgba(8,6,20,.62)';ctx.fillRect(0,0,L,A);
    ctx.globalCompositeOperation='lighter';
    let i=0;
    for(const l of d.luzes){
      for(let t=0;t<l.trechos;t++,i++){
        const q=d.pontos[i];
        if(q&&l.miras)facho(q.x*L,q.y*A,L,p,m.pulso,agora,d.aneis[i],p.cores[i],l.miras);
        if(q)brilho(q.x*L,q.y*A,L*(l.trechos>1?.09:.2),p.cores[i],p.intensidade/100*forca(p,m.pulso,d.aneis[i],agora));
      }
    }
    return;
  }
  ctx.lineWidth=3*k;
  const alvo=daVez();
  for(const l of d.luzes){
    const ms=l===alvo?marcas:l.marcas;
    ctx.strokeStyle=l===alvo?'#FFD45C':'#fff';ctx.fillStyle='#5A48E0';
    if(ms.length>1){ctx.beginPath();ctx.moveTo(ms[0].x*L,ms[0].y*A);ctx.lineTo(ms[1].x*L,ms[1].y*A);ctx.stroke()}
    for(const q of ms){ctx.beginPath();ctx.arc(q.x*L,q.y*A,9*k,0,7);ctx.fill();ctx.stroke()}
  }
}

$('palco').onclick=(e)=>{
  if(!fila.length)return;
  const c=$('palco').getBoundingClientRect(),n=(v)=>Math.min(1,Math.max(0,v));
  tocar(n((e.clientX-c.left)/c.width),n((e.clientY-c.top)/c.height));
};
for(const i of['pan','tilt'])$(i).oninput=()=>mirar();
for(const b of document.querySelectorAll('[data-guardar]'))b.onclick=()=>mirar(b.dataset.guardar);
$('mira-pronta').onclick=async()=>{while(ocupado)await new Promise((r)=>setTimeout(r,30));mirando=null;mandar({acao:'terminar'})};
$('comecar').onclick=()=>{if(ocupado)return;fila=d.luzes.filter((l)=>!l.marcas.length).map((l)=>l.id);perguntar();$('palco').scrollIntoView({block:'center'})};
$('pular').onclick=()=>{if(ocupado)return;fila.shift();perguntar()};
$('parar').onclick=()=>{if(!ocupado)terminar()};
$('trocar').onclick=()=>{$('trocar').setAttribute('aria-expanded',String($('trocar').getAttribute('aria-expanded')!=='true'));mostrar()};
$('apagar').onclick=async()=>{if(await atualizar('/palco/foto','DELETE'))$('trocar').setAttribute('aria-expanded','false')};
for(const i of document.querySelectorAll('input[type=file]'))i.onchange=async()=>{
  const a=i.files[0];i.value='';
  if(!a)return;
  let b;try{b=await reduzir(a)}catch{$('aviso').textContent='Não consegui abrir essa foto. Tente outra.';return}
  $('trocar').setAttribute('aria-expanded','false');
  await atualizar('/palco/foto','PUT',b);
};
$('musica').onchange=()=>{musica=Number($('musica').value);parte=0;cenaDesde=performance.now();mostrar()};
$('acender').onclick=()=>pedir('/comando','POST',{acao:'ir',musica,parte});
$('entrada').onsubmit=(e)=>{e.preventDefault();senha=$('senha').value.trim();try{localStorage.setItem('mgb.luz',senha)}catch{}atualizar('/palco/estado')};
atualizar('/palco/estado').then(()=>{if(d){musica=d.musica;parte=d.parte;mostrar()}});
requestAnimationFrame(desenhar);
</script></body></html>`;
