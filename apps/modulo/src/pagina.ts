/** Página única, sem arquivos de fora. O estado entra como texto, nunca como HTML. */
export const PAGINA = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Módulo simulado</title><style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#1B1838;color:#F2F0FA;font:16px/1.4 system-ui,sans-serif;padding:16px}
main{max-width:760px;margin:auto}
h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:24px 0 8px}
p{margin:4px 0;color:#CFCBE6}
.linha{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
button{font:inherit;font-weight:700;color:#F2F0FA;background:#332C5C;border:2px solid transparent;border-radius:14px;padding:10px 14px;min-height:46px;cursor:pointer;touch-action:none;user-select:none}
button:focus-visible,input:focus-visible{outline:3px solid #FFD45C;outline-offset:2px}
button[aria-pressed=true]{border-color:#FFD45C;background:#4B3FA8}
label{font-size:14px;color:#CFCBE6}
input{display:block;font:inherit;width:110px;min-height:46px;padding:8px;border-radius:14px;border:2px solid #4A4270;background:#141129;color:#fff}
.luzes{display:flex;gap:3px}
.led{flex:1;min-width:0;height:34px;border-radius:6px;background:#141129;border:1px solid #4A4270;font-size:12px;text-align:center;line-height:32px;overflow:hidden}
ol{margin:0;padding:10px;background:#141129;border-radius:14px;list-style:none;font:13px/1.6 ui-monospace,monospace;height:210px;overflow:auto}
</style></head><body><main>
<h1>Módulo simulado</h1><p id="porta"></p><p id="app" aria-live="polite"></p>
<h2>Tocar sozinho</h2><div class="linha">
<label>BPM<input id="bpm" type="number" value="90" min="20" max="300"></label>
<label>Erro (ms)<input id="erro" type="number" value="0" min="0" max="500"></label>
<button data-quem="bateria">Bateria</button><button data-quem="cordas">Cordas</button><button data-quem="teclado">Teclado</button><button id="parar">Parar</button></div>
<h2>Tocar com a mão</h2>
<div class="linha" id="bateria"></div><p></p><div class="linha" id="cordas"></div><p></p><div class="linha" id="teclas"></div>
<h2>Luzes que o app acendeu</h2><p>Fita do teclado, do dó 3 ao dó 5</p><div class="luzes" id="fita"></div><p>Caixinhas da bateria</p><div class="luzes" id="caixinhas"></div>
<h2>Mensagens</h2><ol id="registro"></ol>
</main><script>
const $=(i)=>document.getElementById(i);
const NOTAS=['dó','dó#','ré','ré#','mi','fá','fá#','sol','sol#','lá','lá#','si'];
const PECAS=[[36,'Bumbo'],[38,'Caixa'],[42,'Chimbal'],[49,'Prato']];
const CORDAS=[[6,40,'6ª mi'],[5,45,'5ª lá'],[4,50,'4ª ré'],[3,55,'3ª sol'],[2,59,'2ª si'],[1,64,'1ª mi']];
async function pedir(corpo){
  try{
    const r=await fetch(corpo?'/acao':'/estado',corpo?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(corpo)}:{});
    const d=await r.json();
    if(r.ok)mostrar(d);else $('app').textContent=d.mensagem;
  }catch{$('app').textContent='O módulo simulado parou. Ligue de novo no terminal.'}
}
function tecla(onde,nome,corpo){
  const b=document.createElement('button');b.textContent=nome;
  let baixa=false;
  const ir=(ligada)=>{if(baixa===ligada)return;baixa=ligada;b.setAttribute('aria-pressed',ligada);pedir({acao:'nota',...corpo,ligada})};
  b.onpointerdown=(e)=>{b.setPointerCapture(e.pointerId);ir(true)};b.onpointerup=b.onpointercancel=b.onblur=()=>ir(false);
  b.onkeydown=(e)=>{if(!e.repeat&&(e.key===' '||e.key==='Enter')){e.preventDefault();ir(true)}};b.onkeyup=()=>ir(false);
  onde.append(b);
}
PECAS.forEach(([nota,nome])=>tecla($('bateria'),nome,{instrumento:'bateria',nota}));
CORDAS.forEach(([corda,nota,nome])=>tecla($('cordas'),nome,{instrumento:'corda',corda,nota}));
for(let nota=60;nota<=72;nota++)tecla($('teclas'),NOTAS[nota%12],{instrumento:'teclado',nota});
const led=(onde,texto)=>{const e=document.createElement('div');e.className='led';e.textContent=texto;$(onde).append(e);return e};
const fita=Array.from({length:25},(_,i)=>led('fita',i%12===0?'dó':''));
const caixas=PECAS.map(([,nome])=>led('caixinhas',nome));
const pintar=(e,cor,luz)=>{e.style.background=luz?cor:'';e.style.opacity=luz?0.4+0.6*luz.forca/127:1;e.style.color=luz?'#1B1838':''};
document.querySelectorAll('[data-quem]').forEach((b)=>{b.onclick=()=>pedir({acao:'tocar',quem:b.dataset.quem,bpm:+$('bpm').value,erroMs:+$('erro').value})});
$('parar').onclick=()=>pedir({acao:'parar'});
let ultima=0;
function mostrar(d){
  $('porta').textContent=d.porta;
  $('app').textContent=(d.comApp?'App conectado. ':'Sem sinal do app. ')+(d.andamento.tocar?'Relógio a '+d.andamento.bpm+' BPM.':'Relógio parado.');
  document.querySelectorAll('[data-quem]').forEach((b)=>b.setAttribute('aria-pressed',b.dataset.quem===d.tocando));
  const luz=(alvo,nota)=>d.luzes.find((l)=>l.alvo===alvo&&l.nota===nota);
  fita.forEach((e,i)=>{const dir=luz('mao-direita',48+i);pintar(e,dir?'#7CC4FF':'#FFC46B',dir||luz('mao-esquerda',48+i))});
  caixas.forEach((e,i)=>pintar(e,'#FF8A8A',luz('caixinha',PECAS[i][0])));
  for(const r of d.registro)if(r.n>ultima){ultima=r.n;const li=document.createElement('li');li.textContent=r.texto;$('registro').prepend(li)}
  while($('registro').childElementCount>100)$('registro').lastChild.remove();
}
pedir();setInterval(pedir,100);
</script></body></html>`;
