import { CORES_LUZ } from '@mgb/contratos';

/** Página única, sem arquivos de fora: precisa abrir sem internet. Títulos entram como texto, nunca como HTML. */
export const PAGINA = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Luz do culto</title><style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#1B1838;color:#F2F0FA;font:16px/1.4 system-ui,sans-serif;padding:16px 16px 190px}
main{max-width:560px;margin:auto}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:17px;margin:20px 0 8px}
p{margin:4px 0;color:#CFCBE6}
#cor{height:56px;border-radius:16px;margin:12px 0;border:1px solid #4A4270}
.partes{display:flex;flex-wrap:wrap;gap:8px}
button{font:inherit;font-weight:700;color:#F2F0FA;background:#332C5C;border:2px solid transparent;border-radius:14px;padding:10px 14px;min-height:46px;cursor:pointer}
button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #FFD45C;outline-offset:2px}
.partes button[aria-current=true]{border-color:#FFD45C;background:#4B3FA8}
footer{position:fixed;inset:auto 0 0;background:#141129;padding:12px 16px;border-top:1px solid #4A4270}
footer div{max-width:560px;margin:auto;display:grid;grid-template-columns:1fr 2fr;gap:8px}
#proxima{background:#5A48E0;font-size:20px;min-height:72px}
#automatico[aria-pressed=true],#banda[aria-pressed=true]{border-color:#FFD45C;background:#4B3FA8}
#geral{grid-column:1/-1;background:#FFD9A0;color:#1B1838}
a{color:#FFD45C;font-weight:700;display:inline-block;padding:10px 0}
#aviso{color:#FFB3B3;font-weight:700}
select{font:inherit;width:100%;min-height:46px;padding:8px;border-radius:14px;border:2px solid #4A4270;background:#141129;color:#fff;margin:4px 0 12px}
input{font:inherit;font-size:24px;letter-spacing:.2em;width:100%;padding:12px;border-radius:14px;border:2px solid #4A4270;background:#141129;color:#fff;margin:12px 0}
[hidden]{display:none!important}
</style></head><body><main>
<h1>Luz do culto</h1><p id="aviso" role="alert"></p>
<form id="entrada" hidden><label for="senha">Senha que aparece no computador da luz</label>
<input id="senha" inputmode="numeric" autocomplete="off" maxlength="6"><button>Entrar</button></form>
<section id="painel" hidden><label for="culto">Culto</label><select id="culto"></select><p id="agora" aria-live="polite"></p><div id="cor"></div><button id="banda" aria-pressed="true">Seguir a banda</button><p id="guia" aria-live="polite"></p><button id="automatico" aria-pressed="false">Automático</button><p id="tempo"></p><p id="fitas"></p><p id="nota"></p><p><a href="/luzes">Cadastrar as luzes</a></p><p><a href="/palco">Montar as luzes pela foto do palco</a></p><div id="musicas"></div></section>
</main><footer id="controles" hidden><div><button id="anterior">Anterior</button><button id="proxima">Próxima parte</button><button id="geral">Luz geral</button></div></footer>
<script>
const CORES=${JSON.stringify(CORES_LUZ)};
const $=(i)=>document.getElementById(i);
let senha='';try{senha=localStorage.getItem('mgb.luz')||''}catch{}
let desenhado='',listados='';
function el(t,texto){const e=document.createElement(t);e.textContent=texto;return e}
function entrada(ligar){$('entrada').hidden=!ligar;$('painel').hidden=ligar;$('controles').hidden=ligar}
async function pedir(caminho,corpo){
  try{
    const r=await fetch(caminho,{method:corpo?'POST':'GET',headers:{'x-senha':senha,...(corpo&&{'content-type':'application/json'})},body:corpo&&JSON.stringify(corpo)});
    const d=await r.json();
    if(!r.ok){$('aviso').textContent=senha?d.mensagem:'';if(r.status===401||r.status===429)entrada(true);return}
    $('aviso').textContent='';entrada(false);mostrar(d);
  }catch{$('aviso').textContent='Sem contato com o computador da luz. A última luz continua acesa.'}
}
const ESPERA={toque:'Toque na parte bem no começo dela para a contagem começar.',sem_tempo:'Falta o BPM da música ou os compassos desta parte. Passe com o toque.',ultima:'Última parte. A próxima música começa com o seu toque.'};
function tempo(d){
  if(d.faltaMs===null)return ESPERA[d.espera]||'';
  return d.musicas[d.musica].partes[d.parte+1].nome+' em '+Math.ceil(d.faltaMs/1000)+' s. Se a banda mudar, toque na parte certa.';
}
let ligado=false,comBanda=true;
function guia(b){
  if(!b.ligada)return'A luz não segue a faixa guia do app.';
  if(!b.tocando)return'Quando alguém começar a música para a banda toda no app, a luz vai junto.';
  return b.naMao?'Você mudou a luz na mão. Ela volta a seguir na próxima música.':'Seguindo a banda em '+b.tocando+'. Se você tocar numa parte, a sua escolha vale até a próxima música.';
}
function mostrar(d){
  ligado=d.automatico;$('automatico').setAttribute('aria-pressed',String(ligado));$('automatico').textContent=ligado?'Automático ligado':'Automático desligado';
  const solta=d.banda.ligada&&!d.banda.naMao;comBanda=solta;$('banda').setAttribute('aria-pressed',String(solta));
  $('banda').textContent=solta?'Seguindo a banda':d.banda.ligada?'Voltar a seguir a banda':'Seguir a banda';$('guia').textContent=guia(d.banda);
  $('automatico').hidden=$('tempo').hidden=solta&&!!d.banda.tocando;
  $('tempo').textContent=tempo(d);
  const m=d.musicas[d.musica];
  $('agora').textContent=d.geral?'Luz geral':m.titulo+': '+m.partes[d.parte].nome;
  const c=d.cena.cores.map((x)=>CORES[x]);
  $('cor').style.background='linear-gradient(90deg,'+c[0]+','+(c[1]||c[0])+')';
  $('cor').style.opacity=0.2+0.8*d.cena.intensidade/100;
  $('nota').textContent=d.aviso;
  $('fitas').textContent=d.luzes.join(' · ');
  const lista=JSON.stringify(d.cultos);
  if(lista!==listados){listados=lista;$('culto').replaceChildren(...d.cultos.map((x)=>{const o=el('option',new Date(x.data).toLocaleString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+(x.local?', '+x.local:''));o.value=x.id;return o}))}
  if(d.culto&&document.activeElement!==$('culto'))$('culto').value=d.culto.id;
  const chave=JSON.stringify(d.musicas);
  if(chave!==desenhado){desenhado=chave;$('musicas').replaceChildren(...d.musicas.flatMap((x,i)=>{
    const caixa=el('div','');caixa.className='partes';
    x.partes.forEach((p,k)=>{const b=el('button',p.vezes>1?p.nome+' ×'+p.vezes:p.nome);b.dataset.onde=i+'-'+k;b.onclick=()=>pedir('/comando',{acao:'ir',musica:i,parte:k});caixa.append(b)});
    return[el('h2',(i+1)+'. '+x.titulo+(x.tom?' ('+x.tom+')':'')),caixa]}))}
  for(const b of document.querySelectorAll('[data-onde]'))b.setAttribute('aria-current',String(!d.geral&&b.dataset.onde===d.musica+'-'+d.parte));
}
$('entrada').onsubmit=(e)=>{e.preventDefault();senha=$('senha').value.trim();try{localStorage.setItem('mgb.luz',senha)}catch{}pedir('/estado')};
$('culto').onchange=()=>{const id=$('culto').value;$('culto').blur();pedir('/comando',{acao:'culto',id})};
$('banda').onclick=()=>pedir('/comando',{acao:'banda',ligar:!comBanda});
$('automatico').onclick=()=>pedir('/comando',{acao:'automatico',ligar:!ligado});
for(const a of['anterior','proxima','geral'])$(a).onclick=()=>pedir('/comando',{acao:a});
pedir('/estado');setInterval(()=>{if(!$('painel').hidden&&!document.hidden)pedir('/estado')},500);
</script></body></html>`;
