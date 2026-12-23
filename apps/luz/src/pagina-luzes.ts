import { FIXOS, LETRAS } from './artnet.js';

/** Cadastro das luzes: escolher o modelo, dizer onde está ligado e testar. Sem arquivos de fora; nomes entram como texto, nunca como HTML. */

/** Canais que dá para escolher na mão. O disco de cores fica de fora: ele precisa das cores do modelo. */
const NA_MAO = Object.entries(LETRAS).filter(([l]) => l !== 'C' && l !== '[255]');

export const PAGINA_LUZES = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cadastro das luzes</title><style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#1B1838;color:#F2F0FA;font:16px/1.4 system-ui,sans-serif;padding:16px 16px 60px}
main{max-width:860px;margin:auto}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:18px;margin:28px 0 8px}
h3{font-size:16px;margin:0}
p{margin:6px 0;color:#CFCBE6}
a{color:#FFD45C;font-weight:700;display:inline-block;padding:10px 0}
#aviso{color:#FFB3B3;font-weight:700}
.fila{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
button{font:inherit;font-weight:700;color:#F2F0FA;background:#332C5C;border:2px solid transparent;border-radius:14px;padding:10px 14px;min-height:46px;cursor:pointer}
button:disabled{opacity:.5}
button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #FFD45C;outline-offset:2px}
button[aria-pressed=true]{border-color:#FFD45C;background:#4B3FA8}
.principal{background:#5A48E0}
label{display:block;font-weight:700;margin-top:8px}
select,input{font:inherit;width:100%;min-height:46px;padding:8px 12px;border-radius:14px;border:2px solid #4A4270;background:#141129;color:#fff;margin:4px 0 8px}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:12px;list-style:none;padding:0;margin:8px 0}
.cartao{background:#241F48;border-radius:18px;padding:12px;display:grid;grid-template-columns:92px 1fr;gap:4px 12px;align-items:center;text-align:left;font-weight:400;width:100%}
.cartao .fila{grid-column:1/-1;margin:4px 0 0}
.cartao p{font-size:14px;margin:2px 0;overflow-wrap:anywhere}
.cartao .marca{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:6px}
button.cartao:hover{background:#2D2758}
.tipos{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.tipos button{padding:8px 4px;font-size:14px}
svg.luz{display:block;width:100%;height:auto;border-radius:12px;background:#0F0C1F}
#escolhido{display:grid;gap:12px 20px}
@media(min-width:640px){#escolhido{grid-template-columns:260px 1fr}.dois{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}}
#canais{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:8px 0}
#canais li{background:#141129;border-radius:10px;padding:4px 10px;font-size:14px}
#canais b{color:#FFD45C}
.endereco{display:flex;flex-wrap:wrap;gap:12px;align-items:center;background:#141129;border-radius:16px;padding:12px;margin:8px 0}
.visor{font:700 30px/1 ui-monospace,monospace;color:#FF8A5C;background:#050409;border-radius:8px;padding:10px 14px;letter-spacing:.12em}
.endereco p{flex:1 1 180px;margin:0}
#mapas svg{display:block;width:100%;height:auto;border-radius:12px;background:#0F0C1F;margin:6px 0 16px}
#teste{position:sticky;top:8px;z-index:2;background:#4B3FA8;border-radius:18px;padding:12px;margin:12px 0}
#teste p{color:#fff;margin:0 0 4px}
.manual{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:0 12px}
.manual div{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:6px}
.manual input{width:84px}
small{color:#CFCBE6}
[hidden]{display:none!important}
</style></head><body><main>
<a href="/">Voltar para a luz do culto</a>
<h1>Cadastro das luzes</h1><p id="aviso" role="alert"></p>
<form id="entrada" hidden><label for="senha">Senha que aparece no computador da luz</label>
<input id="senha" inputmode="numeric" autocomplete="off" maxlength="6"><button>Entrar</button></form>
<section id="tudo" hidden>
<div id="teste" hidden><p id="teste-nome" aria-live="polite"></p><div class="fila" id="teste-cores"></div>
<div class="fila"><button id="teste-pronto" class="principal">Está certo</button><button id="teste-mudar">A cor saiu trocada</button></div></div>

<div id="lista"><p id="vazio">Nenhuma luz cadastrada. Comece escolhendo o modelo do primeiro aparelho.</p>
<ul class="grade" id="luzes"></ul>
<div class="fila"><button id="nova" class="principal">Acrescentar luz</button><button id="ligar-outros" aria-expanded="false">Fita WLED ou controlador</button></div>
<form id="outros" hidden><label for="outro-ip">Endereço do aparelho na rede</label><input id="outro-ip" inputmode="decimal" placeholder="192.168.0.50" autocomplete="off">
<div class="fila"><button type="button" data-outro="fita">É uma fita com WLED</button><button type="button" data-outro="controlador">É um controlador MyGospelBand</button></div></form>
<section id="mapa"><h2>Mapa dos canais DMX</h2><p>Cada quadrinho é um dos 512 canais. O que está escuro está livre.</p><div id="mapas"></div></section></div>

<section id="busca" hidden><h2>Que aparelho é?</h2>
<div class="tipos" id="tipos"></div>
<label for="texto">Marca ou modelo</label><input id="texto" type="search" autocomplete="off" placeholder="Exemplo: beam 230">
<p id="achei" aria-live="polite"></p><ul class="grade" id="modelos"></ul>
<div class="fila"><button id="na-mao">Montar os canais pelo manual</button><button id="desistir">Voltar</button></div>
<p><small id="origem"></small></p><details><summary>Licença da lista de modelos</summary><p><small id="licenca" style="white-space:pre-line"></small></p></details></section>

<form id="ficha" hidden><h2 id="ficha-titulo"></h2><div id="escolhido"><div><div id="retrato"></div><p id="ficha-tamanho"></p></div><div>
<div id="com-modelo"><label for="modo">Modo, como está no visor do aparelho</label><select id="modo"></select><p id="dica" hidden>Escolha outro modo e teste de novo. Se nenhum acertar as cores, monte os canais pelo manual.</p><button type="button" id="para-manual">Montar os canais pelo manual</button></div>
<div id="sem-modelo"><div class="dois"><div><label for="tipo">Tipo</label><select id="tipo"></select></div><div><label for="quantos-canais">Quantos canais ele usa</label><input id="quantos-canais" type="number" min="1" max="64"></div></div>
<p>Escolha o que cada canal faz, na ordem do manual.</p><div class="manual" id="manual"></div></div>
<ol id="canais" aria-label="O que cada canal faz"></ol>
<label for="nome">Nome</label><input id="nome" maxlength="50" autocomplete="off">
<div class="dois"><div id="campo-quantos"><label for="quantos">Quantas iguais a esta</label><input id="quantos" type="number" min="1" max="64" value="1"></div>
<div><label for="ip">IP do conversor Art-Net</label><input id="ip" list="ips" inputmode="decimal" autocomplete="off" placeholder="192.168.0.60"><datalist id="ips"></datalist></div>
<div><label for="universo">Universo</label><input id="universo" type="number" min="0" max="32767" value="0"></div>
<div><label for="canal">Primeiro canal</label><input id="canal" type="number" min="1" max="512"></div></div>
<div class="fila"><button type="button" id="procurar">Procurar conversores na rede</button></div><div id="achados" class="fila" aria-live="polite"></div>
<h3>Endereço para colocar em cada aparelho</h3><div id="enderecos"></div>
<div class="fila"><button class="principal" id="salvar">Salvar e testar</button><button type="button" id="cancelar">Cancelar</button></div></div></div></form>
</section></main>
<script>
const LETRAS=${JSON.stringify(NA_MAO)},FIXOS=${JSON.stringify(FIXOS)};
const TIPOS={par:'Refletor PAR',barra:'Barra de LED',moving:'Moving head',scanner:'Scanner',dimmer:'Luz branca',fita:'Fita de LED'};
const TINTAS=['#FF6B6B','#4DABF7','#FFD43B','#69DB7C','#DA77F2','#FFA94D','#38D9A9','#F783AC','#9775FA','#A9E34B'];
const TESTES=[['Branco','#FFFFFF'],['Vermelho','#FF0000'],['Verde','#00FF00'],['Azul','#0000FF']];
const $=(i)=>document.getElementById(i);
const el=(t,texto,classe)=>{const e=document.createElement(t);if(texto)e.textContent=texto;if(classe)e.className=classe;return e};
let senha='';try{senha=localStorage.getItem('mgb.luz')||''}catch{}
let d=null,ocupado=false,tipoBusca='',testando=null,corTeste='#FFFFFF';
/** A ficha aberta: modelo (ou null, na mão), a luz que está mudando e as letras montadas na mão. */
let ficha=null;

/** Desenho do aparelho com o facho na cor dada. Só textos fixos daqui entram neste HTML. */
let quantosDesenhos=0;
function desenho(tipo,cor){
  const id='f'+(++quantosDesenhos),facho=(p,o)=>'<path d="'+p+'" fill="url(#'+id+')" opacity="'+(o||1)+'"/>';
  const lente=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+cor+'"/><circle cx="'+(x-r*.3)+'" cy="'+(y-r*.3)+'" r="'+r*.35+'" fill="#fff" opacity=".8"/>';
  const corpo='fill="#4A4568" stroke="#7D76A8" stroke-width="1.5"',cano='<rect y="5" width="120" height="5" fill="#39345a"/>';
  let vertical=true,s='';
  if(tipo==='par')s=cano+facho('M45 50 18 100H102L75 50Z')+'<path d="M38 44V20H82V44" fill="none" stroke="#7D76A8" stroke-width="4"/><rect x="55" y="7" width="10" height="13" rx="2" '+corpo+'/><path d="M42 26H78L82 52H38Z" '+corpo+'/><ellipse cx="60" cy="52" rx="22" ry="7" fill="#1a1630"/>'+[46,53,60,67,74].map((x)=>lente(x,52,3)).join('');
  else if(tipo==='barra')s=cano+[18,32,46,60,74,88,102].map((x)=>facho('M'+(x-4)+' 42 '+(x-12)+' 100H'+(x+12)+'L'+(x+4)+' 42Z',.7)).join('')+'<rect x="28" y="8" width="6" height="18" '+corpo+'/><rect x="86" y="8" width="6" height="18" '+corpo+'/><rect x="8" y="24" width="104" height="18" rx="4" '+corpo+'/>'+[18,32,46,60,74,88,102].map((x)=>lente(x,40,4.5)).join('');
  else if(tipo==='moving'){vertical=false;s=facho('M50 34 4 0H72L68 28Z')+'<path d="M34 78V44a4 4 0 0 1 8 0V70H78V44a4 4 0 0 1 8 0V78Z" '+corpo+'/><rect x="28" y="78" width="64" height="16" rx="4" '+corpo+'/><rect x="50" y="83" width="20" height="6" rx="1.5" fill="#0c0a18"/><g transform="rotate(-20 60 48)"><rect x="46" y="28" width="28" height="38" rx="9" '+corpo+'/><ellipse cx="60" cy="29" rx="12" ry="5" fill="#1a1630"/></g>'+lente(53.5,30,6)}
  else if(tipo==='scanner'){vertical=false;s=facho('M88 44 30 0H112L98 40Z')+'<rect x="10" y="46" width="70" height="28" rx="4" '+corpo+'/><path d="M20 80H70" stroke="#7D76A8" stroke-width="4"/><path d="M80 52H92V68H80" '+corpo+'/><path d="M84 40 102 50" stroke="'+cor+'" stroke-width="4" stroke-linecap="round"/>'}
  else if(tipo==='dimmer')s=cano+facho('M46 58 16 100H104L74 58Z')+'<path d="M40 40V18H80V40" fill="none" stroke="#7D76A8" stroke-width="4"/><rect x="55" y="7" width="10" height="11" rx="2" '+corpo+'/><rect x="44" y="24" width="32" height="30" rx="8" '+corpo+'/><path d="M44 54 34 66M76 54 86 66" stroke="#7D76A8" stroke-width="4"/>'+lente(60,55,9);
  else s='<path d="M-6 74C24 20 44 100 70 50S112 26 128 40" fill="none" stroke="'+cor+'" stroke-width="22" opacity=".25"/><path d="M-6 74C24 20 44 100 70 50S112 26 128 40" fill="none" stroke="#4A4568" stroke-width="9"/><path d="M-6 74C24 20 44 100 70 50S112 26 128 40" fill="none" stroke="'+cor+'" stroke-width="5" stroke-dasharray="5 6"/>';
  const caixa=document.createElement('div');
  caixa.innerHTML='<svg class="luz" viewBox="0 0 120 100" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" x2="0" y1="'+(vertical?0:1)+'" y2="'+(vertical?1:0)+'"><stop offset="0" stop-color="'+cor+'" stop-opacity=".75"/><stop offset="1" stop-color="'+cor+'" stop-opacity="0"/></linearGradient></defs>'+s+'</svg>';
  return caixa.firstChild;
}
/** As chavinhas dos aparelhos sem visor: cada uma vale o dobro da anterior. */
function chaves(canal){
  const on=[...Array(9).keys()].filter((i)=>canal>>i&1);
  const caixa=document.createElement('div');
  caixa.innerHTML='<svg width="170" height="44" viewBox="0 0 170 44" aria-hidden="true"><rect width="170" height="44" rx="6" fill="#B3363B"/>'+[...Array(10).keys()].map((i)=>'<rect x="'+(6+i*16)+'" y="6" width="12" height="22" rx="2" fill="#5d1518"/><rect x="'+(7+i*16)+'" y="'+(on.includes(i)?7:17)+'" width="10" height="10" rx="2" fill="#fff"/><text x="'+(12+i*16)+'" y="40" font-size="10" text-anchor="middle" fill="#fff">'+(i+1)+'</text>').join('')+'</svg>';
  return{imagem:caixa.firstChild,ligadas:on.map((i)=>i+1)};
}

function entrada(ligar){$('entrada').hidden=!ligar;$('tudo').hidden=ligar}
async function pedir(caminho,corpo){
  let r;
  try{r=await fetch(caminho,{method:corpo?'POST':'GET',headers:{'x-senha':senha,...(corpo&&{'content-type':'application/json'})},body:corpo&&JSON.stringify(corpo)})}
  catch{$('aviso').textContent='Sem contato com o computador da luz.';return null}
  const j=await r.json().catch(()=>({}));
  if(r.ok){$('aviso').textContent='';entrada(false);return j}
  $('aviso').textContent=r.status===401&&!senha?'':j.mensagem||'Algo deu errado.';
  if(r.status===401||r.status===429)entrada(true);else $('aviso').scrollIntoView({block:'center'});
  return null;
}
async function mandar(c){
  if(ocupado)return false;
  ocupado=true;
  const r=await pedir('/luzes/comando',c);
  ocupado=false;
  if(r){d=r;mostrar()}
  return !!r;
}
const tinta=(i)=>TINTAS[i%TINTAS.length];
const faixa=(l)=>l.tamanho>1?'canais '+l.canal+' a '+(l.canal+l.tamanho-1):'canal '+l.canal;
function tela(qual){
  for(const i of['lista','busca','ficha'])$(i).hidden=i!==qual;
  scrollTo(0,0);
}

function mostrar(){
  $('vazio').hidden=!!(d.luzes.length+d.fitas.length);
  $('nova').textContent=d.luzes.length?'Acrescentar luz':'Escolher o modelo';
  $('luzes').replaceChildren(...d.luzes.map((l,i)=>{
    const li=el('li','','cartao'),t=el('div'),n=el('h3',l.nome),m=el('span','','marca'),f=el('div','','fila');
    m.style.background=tinta(i);n.prepend(m);
    t.append(n,el('p',l.modelo?l.modelo.nome:TIPOS[l.tipo]),el('p',l.ip+(l.universo?', universo '+l.universo:'')+', '+faixa(l)));
    const b=(texto,faz)=>{const x=el('button',texto);x.setAttribute('aria-label',texto+': '+l.nome);x.onclick=faz;f.append(x)};
    b('Testar',()=>testar(l.id));
    if(!l.controlador)b('Mudar',()=>mudar(l));
    b('Tirar',()=>{const x=f.lastChild;if(x.dataset.certeza)mandar({acao:'tirar',id:l.id});else{x.dataset.certeza='1';x.textContent=l.controlador?'Tirar o controlador inteiro?':'Tirar mesmo?'}});
    li.append(desenho(l.tipo,l.id===testando?corTeste:tinta(i)),t,f);return li;
  }),...d.fitas.map((x)=>{
    const li=el('li','','cartao'),t=el('div'),f=el('div','','fila'),b=el('button','Tirar');
    t.append(el('h3',x.nome),el('p',x.ligada?'Fita WLED ligada':'Fita WLED sem resposta'));
    b.setAttribute('aria-label','Tirar: '+x.nome);b.onclick=()=>mandar({acao:'tirar',id:x.id});f.append(b);li.append(desenho('fita','#69DB7C'),t,f);return li;
  }));
  const l=d.luzes.find((x)=>x.id===testando);
  $('teste').hidden=!l;
  if(l){
    $('teste-nome').textContent=l.nome+': só ela deve estar acesa. A cor que você toca é a cor que aparece?';
    $('teste-mudar').hidden=!!l.controlador;
    $('teste-cores').replaceChildren(...TESTES.map(([nome,cor])=>{const b=el('button',nome);b.setAttribute('aria-pressed',String(cor===corTeste));b.onclick=()=>testar(l.id,cor);return b}));
  }
  mapas();
  if(d.achados){
    $('achados').replaceChildren(...(d.achados.length?d.achados.map((c)=>{const b=el('button',c.nome+' ('+c.ip+')');b.type='button';b.onclick=()=>{$('ip').value=c.ip;$('universo').value=c.universos[0]||0;sugerir()};return b}):[el('p','Nenhum conversor respondeu. Confira se ele está ligado na mesma rede, ou escreva o IP que aparece no visor dele.')]));
  }
  $('ips').replaceChildren(...[...new Set([...d.luzes.map((x)=>x.ip),...(d.achados||[]).map((x)=>x.ip)])].map((ip)=>{const o=el('option');o.value=ip;return o}));
}

function mapas(){
  $('mapa').hidden=!d.luzes.length;
  const grupos=new Map();
  d.luzes.forEach((l,i)=>{const k=l.ip+', universo '+l.universo;grupos.set(k,[...(grupos.get(k)||[]),{l,i}])});
  $('mapas').replaceChildren(...[...grupos].flatMap(([k,itens])=>{
    const usados=itens.reduce((n,{l})=>n+l.tamanho,0),caixa=document.createElement('div'),dono=[];
    for(const {l,i} of itens)for(let c=0;c<l.tamanho;c++)dono[l.canal+c]=i;
    let s='';
    for(let c=1;c<=512;c++){const x=(c-1)%32,y=Math.floor((c-1)/32);s+='<rect x="'+(x*10+1)+'" y="'+(y*10+1)+'" width="8.4" height="8.4" rx="1.6" fill="'+(dono[c]===undefined?'#2A2347':tinta(dono[c]))+'"/>'}
    for(const {l} of itens){const c=l.canal-1;s+='<text x="'+(c%32*10+5.2)+'" y="'+(Math.floor(c/32)*10+7.6)+'" font-size="'+(l.canal>99?4.4:6)+'" font-weight="700" text-anchor="middle" fill="#141129">'+l.canal+'</text>'}
    caixa.innerHTML='<svg viewBox="0 0 320 160" role="img">'+s+'</svg>';
    caixa.firstChild.setAttribute('aria-label',k+': '+itens.map(({l})=>l.nome+', '+faixa(l)).join('; '));
    return[el('h3',k),el('p',usados+' canais usados, '+(512-usados)+' livres'),caixa.firstChild];
  }));
}

async function testar(id,cor){
  testando=id;corTeste=cor||'#FFFFFF';
  if(!await mandar({acao:'testar',id,cor:corTeste}))testando=null;
}
$('teste-pronto').onclick=()=>{testando=null;mandar({acao:'terminar'})};
$('teste-mudar').onclick=async()=>{const l=d.luzes.find((x)=>x.id===testando);testando=null;if(await mandar({acao:'terminar'}))mudar(l,true)};

let pedido=0;
async function buscar(){
  const eu=++pedido;
  const r=await pedir('/luzes/modelos?'+new URLSearchParams({busca:$('texto').value,...(tipoBusca&&{tipo:tipoBusca})}));
  if(!r||eu!==pedido)return;
  $('achei').textContent=r.total===0?'Nenhum modelo com esse nome. Tente só a marca, escolha um genérico ou monte pelo manual.':r.total>r.modelos.length?r.total+' modelos. Mostrando os primeiros '+r.modelos.length+'.':!$('texto').value&&!tipoBusca?'Genéricos. Para os de marca, escreva o nome ou toque num tipo.':r.total+(r.total===1?' modelo':' modelos');
  $('modelos').replaceChildren(...r.modelos.map((m)=>{
    const li=el('li'),b=el('button','','cartao'),t=el('div');
    t.append(el('h3',m.nome),el('p',m.marca+', '+m.modos+(m.modos===1?' modo':' modos')));
    b.type='button';b.append(desenho(m.tipo,m.tipo==='dimmer'?'#FFD9A0':'#8A7BFF'),t);b.onclick=()=>escolher(m.id);li.append(b);return li;
  }));
  $('origem').textContent='Modelos de marca: '+r.origem.nome+'.';$('licenca').textContent=r.origem.licenca;
}
function abrirBusca(){
  $('tipos').replaceChildren(...Object.entries(TIPOS).map(([t,nome])=>{const b=el('button',nome);b.setAttribute('aria-pressed',String(t===tipoBusca));b.prepend(desenho(t,t==='dimmer'?'#FFD9A0':'#8A7BFF'));b.onclick=()=>{tipoBusca=tipoBusca===t?'':t;abrirBusca()};return b}));
  tela('busca');buscar();
}
let espera;$('texto').oninput=()=>{clearTimeout(espera);espera=setTimeout(buscar,200)};
$('nova').onclick=()=>{ficha=null;$('dica').hidden=true;tipoBusca='';$('texto').value='';abrirBusca()};
$('desistir').onclick=()=>tela('lista');

async function escolher(id,modo){
  const m=await pedir('/luzes/modelo?'+new URLSearchParams({id}));
  if(!m)return false;
  ficha={luz:ficha?.luz||null,modelo:m,itens:null,trechos:1};
  $('modo').replaceChildren(...m.modos.map((x)=>{const o=el('option',x.nome);o.value=x.nome;return o}));
  $('modo').value=m.modos.some((x)=>x.nome===modo)?modo:m.modos[0].nome;
  abrirFicha();return true;
}
const itensDe=(canais)=>canais.match(/\\[\\d+[a-z]?\\]|[a-zA-Z](?:\\(\\d+-\\d+\\))?|-/g)||[];
function montarNaMao(canais,tipo,trechos){
  ficha={luz:ficha?.luz||null,modelo:null,itens:itensDe(canais),trechos:trechos||1};
  $('tipo').value=tipo;abrirFicha();
}
// O disco de cores só funciona com as cores do modelo: montado na mão, ele fica na posição zero, quase sempre branca.
$('para-manual').onclick=()=>{const m=modoDaFicha();montarNaMao(m.canais.replace(/C/g,'-'),ficha.modelo.tipo,m.trechos)};
$('na-mao').onclick=()=>{const m=tipoBusca||'par';montarNaMao(m==='moving'||m==='scanner'?'pPtTd-':m==='dimmer'?'d':'drgb---',m)};

async function mudar(l,trocada){
  ficha={luz:l};$('dica').hidden=!trocada;
  if(!l.modelo||!await escolher(l.modelo.id,l.modelo.modo))montarNaMao(l.canais.replace(/C/g,'-'),l.tipo,l.trechos);
}

const tipoDaFicha=()=>ficha.modelo?ficha.modelo.tipo:$('tipo').value;
const modoDaFicha=()=>ficha.modelo.modos.find((m)=>m.nome===$('modo').value);
const tamanhoDaFicha=()=>ficha.modelo?itensDe(modoDaFicha().canais).length*modoDaFicha().trechos:ficha.itens.length*ficha.trechos;
/** O primeiro lugar em que cabem todas as iguais, uma atrás da outra. */
function livre(tamanho){
  const outras=d.luzes.filter((l)=>l!==ficha.luz&&l.id!==ficha.luz?.id&&l.ip===$('ip').value.trim()&&l.universo===Number($('universo').value)).sort((a,b)=>a.canal-b.canal);
  let c=1;
  for(const l of outras){if(l.canal-c>=tamanho)break;c=Math.max(c,l.canal+l.tamanho)}
  return c+tamanho-1<=512?c:null;
}
const quantos=()=>ficha.luz?1:Math.max(1,Math.min(64,Number($('quantos').value)||1));
function sugerir(){
  if(!ficha.luz)$('canal').value=livre(tamanhoDaFicha()*quantos())||'';
  resumo();
}
function abrirFicha(){
  const l=ficha.luz,m=ficha.modelo;
  $('ficha-titulo').textContent=(l?l.nome+': ':'')+(m?m.marca+' '+m.nome:'Canais pelo manual');
  $('com-modelo').hidden=!m;$('sem-modelo').hidden=!!m;$('canais').hidden=!m;$('campo-quantos').hidden=!!l;
  $('nome').value=l?l.nome:{par:'Refletor',barra:'Barra',moving:'Moving',scanner:'Scanner',dimmer:'Luz branca',fita:'Fita'}[tipoDaFicha()];
  if(l){$('ip').value=l.ip;$('universo').value=l.universo;$('canal').value=l.canal}
  else{const u=d.luzes.at(-1);$('quantos').value=1;if(u&&!$('ip').value){$('ip').value=u.ip;$('universo').value=u.universo}}
  $('salvar').textContent=l?'Salvar e testar':'Cadastrar e testar';
  if(!m)manual();
  tela('ficha');sugerir();
}
function manual(){
  $('quantos-canais').value=ficha.itens.length;
  $('manual').replaceChildren(...ficha.itens.map((item,i)=>{
    const linha=el('div'),s=el('select'),fixo=/^\\[(\\d+)\\]$/.exec(item),n=el('input');
    const op=(v,t)=>{const o=el('option',t);o.value=v;s.append(o)};
    LETRAS.forEach(([v,t])=>op(v,t));op('fixo','valor fixo');
    const comum=fixo||LETRAS.some(([v])=>v===item);
    if(!comum){const uso=/^\\[(\\d+)([a-z])\\]$/.exec(item);op(item,uso?FIXOS[uso[2]]+' ('+uso[1]+')':(LETRAS.find(([v])=>v===item[0])||['',''])[1]+' '+item.slice(1))}
    s.value=fixo?'fixo':item;s.setAttribute('aria-label','Canal '+(i+1));
    n.type='number';n.min=0;n.max=255;n.value=fixo?fixo[1]:255;n.hidden=!fixo;n.setAttribute('aria-label','Valor do canal '+(i+1));
    s.onchange=()=>{n.hidden=s.value!=='fixo';ficha.itens[i]=s.value==='fixo'?'['+(n.value||0)+']':s.value;resumo()};
    n.oninput=()=>{ficha.itens[i]='['+(Number(n.value)||0)+']';resumo()};
    linha.append(el('b',String(i+1)),s,n);return linha;
  }));
}
function resumo(){
  const tamanho=tamanhoDaFicha(),canal=Number($('canal').value),q=quantos();
  $('retrato').replaceChildren(desenho(tipoDaFicha(),tipoDaFicha()==='dimmer'?'#FFD9A0':'#8A7BFF'));
  $('ficha-tamanho').textContent='Usa '+tamanho+(tamanho===1?' canal':' canais')+(ficha.modelo&&modoDaFicha().trechos>1?', em '+modoDaFicha().trechos+' partes iguais.':'.');
  if(ficha.modelo)$('canais').replaceChildren(...modoDaFicha().explicado.map((t,i)=>{const li=el('li');li.append(el('b',(canal?canal+i:i+1)+' '),t);return li}));
  const todos=Array.from({length:q},(_,i)=>canal+i*tamanho).filter((c)=>c>=1&&c+tamanho-1<=512);
  $('enderecos').replaceChildren(...(todos.length<q||!canal?[el('p',canal?'Não cabe a partir desse canal. Escolha outro canal ou outro universo.':'Não há lugar neste universo. Use outro universo.')]:todos.slice(0,16).map((c,i)=>{
    const linha=el('div','','endereco'),k=chaves(c);
    linha.append(el('span',String(c).padStart(3,'0'),'visor'),k.imagem,el('p',(q>1?$('nome').value+' '+(i+1)+'. ':'')+'Sem visor, ligue '+(k.ligadas.length===1?'só a chave ':'as chaves ')+k.ligadas.join(', ').replace(/, (\\d+)$/,' e $1')+'.'));return linha;
  })));
  if(todos.length>16)$('enderecos').append(el('p','E assim por diante, de '+tamanho+' em '+tamanho+'.'));
}
for(const i of['modo','quantos','ip','universo'])$(i).addEventListener('input',sugerir);
for(const i of['canal','nome','tipo'])$(i).addEventListener('input',resumo);
$('quantos-canais').onchange=()=>{const n=Math.max(1,Math.min(64,Number($('quantos-canais').value)||1));ficha.itens=Array.from({length:n},(_,i)=>ficha.itens[i]||'-');manual();sugerir()};
$('tipo').replaceChildren(...Object.entries(TIPOS).map(([v,t])=>{const o=el('option',t);o.value=v;return o}));
$('cancelar').onclick=()=>{tela('lista')};
$('procurar').onclick=async()=>{$('procurar').disabled=true;$('procurar').textContent='Procurando...';await mandar({acao:'procurar'});$('procurar').disabled=false;$('procurar').textContent='Procurar conversores na rede'};
$('ficha').onsubmit=async(e)=>{
  e.preventDefault();
  const luz={nome:$('nome').value,ip:$('ip').value,universo:Number($('universo').value),canal:Number($('canal').value),
    aparelho:ficha.modelo?{modelo:ficha.modelo.id,modo:$('modo').value}:{canais:ficha.itens.join(''),tipo:$('tipo').value,trechos:ficha.trechos}};
  const antes=new Set(d.luzes.map((l)=>l.id)),era=ficha.luz;
  if(!await mandar(era?{acao:'mudar',id:era.id,luz}:{acao:'acrescentar',luz,quantos:quantos()}))return;
  tela('lista');
  const nova=d.luzes.find((l)=>!antes.has(l.id))||d.luzes.find((l)=>l.id===era?.id);
  if(nova)testar(nova.id);
};
$('ligar-outros').onclick=()=>{const abrir=$('outros').hidden;$('outros').hidden=!abrir;$('ligar-outros').setAttribute('aria-expanded',String(abrir))};
$('outros').onsubmit=(e)=>e.preventDefault();
for(const b of document.querySelectorAll('[data-outro]'))b.onclick=async()=>{if(await mandar({acao:b.dataset.outro,endereco:$('outro-ip').value.trim()})){$('outro-ip').value='';$('ligar-outros').click()}};
async function abrir(){const r=await pedir('/luzes/estado');if(r){d=r;mostrar()}}
$('entrada').onsubmit=(e)=>{e.preventDefault();senha=$('senha').value.trim();try{localStorage.setItem('mgb.luz',senha)}catch{}abrir()};
abrir();
</script></body></html>`;
