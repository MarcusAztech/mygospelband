import { createSocket } from 'node:dgram';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { lerCanais } from './artnet.js';
import { ehPergunta, resposta } from './rede.js';
import type { Descricao } from './controlador.js';

/**
 * Controlador de mentira: conta que luzes tem e recebe Art-Net, como o de verdade vai fazer,
 * e mostra o palco aceso numa página. Só atende este computador.
 */

type Lugar = [x: number, y: number];
interface Item { nome: string; trechos: number; canais: string; de: Lugar; ate?: Lugar }
const RGB = 'drgb';
const MOVING = 'pPtT[255]drgb';
/** Dois postes com 2 refletores, 4 em cima e 2 movings no meio. Fora de ordem de propósito: num palco de verdade o cadastro também não segue a posição. */
const PALCO: Item[] = ([
  ['Refletor 1', [62, 14]], ['Refletor 2', [8, 30]], ['Refletor 3', [78, 14]], ['Refletor 4', [22, 14]],
  ['Refletor 5', [92, 46]], ['Refletor 6', [38, 14]], ['Refletor 7', [8, 46]], ['Refletor 8', [92, 30]],
] as [string, Lugar][]).map(([nome, de]): Item => ({ nome, trechos: 1, canais: RGB, de })).concat([
  { nome: 'Moving 1', trechos: 1, canais: MOVING, de: [44, 72] }, { nome: 'Moving 2', trechos: 1, canais: MOVING, de: [56, 72] },
]);
const FITA: Item = { nome: 'Fita do palco', trechos: 12, canais: RGB, de: [16, 88], ate: [84, 88] };

/** O palco com o canal inicial de cada luz. */
function enderecar(itens: Item[]) {
  let canal = 1;
  return itens.map((i) => {
    const luz = { ...i, canal };
    canal += lerCanais(i.canais).length * i.trechos;
    return luz;
  });
}

export const descricaoSimulada = (comFita = true): Descricao => ({
  tipo: 'mygospelband-luz', versao: 1, nome: 'Controlador simulado',
  luzes: enderecar(comFita ? [...PALCO, FITA] : PALCO).map(({ nome, canal, canais, trechos }) => ({ nome, universo: 0, canal, canais, trechos })),
});

/** Cada ponto com o lugar no desenho e onde ficam os canais dele. */
const pontosDe = (comFita: boolean) => enderecar(comFita ? [...PALCO, FITA] : PALCO).flatMap(({ canal, canais, trechos, de, ate = de }) => {
  const lidos = lerCanais(canais);
  return Array.from({ length: trechos }, (_, t) => ({
    lugar: de.map((v, k) => v + ((ate[k]! - v) * t) / Math.max(1, trechos - 1)) as Lugar,
    ler: (dmx: Uint8Array, letra: string) => {
      const onde = lidos.findIndex((c) => c.letra === letra);
      return onde < 0 ? 0 : dmx[canal - 1 + t * lidos.length + onde]!;
    },
    moving: canais === MOVING,
  }));
});

const pagina = (pontos: ReturnType<typeof pontosDe>) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Palco simulado</title><style>
body{margin:0;background:#0b0914;color:#CFCBE6;font:16px system-ui,sans-serif;text-align:center}svg{display:block;width:100%;max-height:88vh}</style></head><body>
<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#17132b"/><path d="M12 62H148L160 84H0Z" fill="#2a2347"/><g fill="#4A4270"><rect x="28" y="12" width="104" height="1.4"/><rect x="12" y="22" width="1.4" height="46"/><rect x="146.6" y="22" width="1.4" height="46"/></g>
<g fill="#0f0c1f"><circle cx="80" cy="42" r="4"/><path d="M73 48h14l2 16H71Z"/><circle cx="46" cy="44" r="3.4"/><path d="M40 49h12l2 16H38Z"/><rect x="104" y="50" width="26" height="14" rx="2"/></g><g id="luzes"></g></svg>
<p>Palco simulado: as luzes acendem aqui como acenderiam na igreja.</p><script>
const P=${JSON.stringify(pontos.map((p) => [...p.lugar, p.moving]))},g=document.getElementById('luzes'),n='http://www.w3.org/2000/svg';
const c=P.map(([a,b,movel])=>{const x=a*1.6,y=b*.9,e=document.createElementNS(n,'g'),chao=b>80;
e.innerHTML=(chao?'<ellipse cx="'+x+'" cy="'+y+'" rx="8" ry="4" opacity=".3"/>':'<path d="M'+(x-1)+' '+y+'h2l'+(movel?'5 60h-12':'10 42h-22')+'Z" opacity=".35"/>')+'<circle cx="'+x+'" cy="'+y+'" r="2"/>';
if(!chao&&!movel&&(a<15||a>85))e.firstChild.setAttribute('transform','rotate('+(a<15?-60:60)+' '+x+' '+y+')');g.append(e);return e});
async function ver(){try{const d=await(await fetch('/estado')).json();d.forEach(({cor:[r,v,b],mira},i)=>{const m=Math.max(r,v,b);c[i].setAttribute('fill',m?'rgb('+[r,v,b].map((k)=>Math.round(k*255/m))+')':'#3a3358');c[i].setAttribute('opacity',m?0.15+0.85*m/255:0.35);
if(mira)c[i].firstChild.setAttribute('transform','rotate('+(180+(mira.pan-.5)*200)+' '+P[i][0]*1.6+' '+P[i][1]*.9+') translate(0 '+P[i][1]*.9*(1-(.4+mira.tilt*.8))+') scale(1 '+(.4+mira.tilt*.8)+')')})}catch{}setTimeout(ver,60)}ver();
</script></body></html>`;

export async function abrirSimulado(portaPagina = 4720, portaArtnet = 6454, comFita = true) {
  const pontos = pontosDe(comFita);
  let dmx: Uint8Array = new Uint8Array(512);
  const udp = createSocket('udp4');
  udp.on('message', (m, de) => {
    if (ehPergunta(m)) { udp.send(resposta({ ip: '127.0.0.1', nome: 'Palco simulado', universos: [0] }), de.port, de.address); return; }
    if (m.length === 530 && m.toString('latin1', 0, 7) === 'Art-Net' && m.readUInt16LE(14) === 0) dmx = m.subarray(18);
  });
  await new Promise<void>((ok, erro) => { udp.once('error', erro); udp.bind(portaArtnet, '127.0.0.1', ok); });
  /** Vermelho, verde e azul de cada ponto, já com o brilho. */
  const estado = () => pontos.map(({ ler }) => ['r', 'g', 'b'].map((k) => Math.round((ler(dmx, 'd') * ler(dmx, k)) / 255)));
  const miras = () => pontos.map(({ ler, moving }) => (moving ? { pan: (ler(dmx, 'p') * 256 + ler(dmx, 'P')) / 65_535, tilt: (ler(dmx, 't') * 256 + ler(dmx, 'T')) / 65_535 } : null));
  const http = createServer((req, res) => {
    const corpo = req.url === '/mgb/luz' ? descricaoSimulada(comFita) : req.url === '/estado' ? estado().map((cor, i) => ({ cor, mira: miras()[i] })) : null;
    res.writeHead(200, { 'content-type': corpo ? 'application/json' : 'text/html; charset=utf-8' }).end(corpo ? JSON.stringify(corpo) : pagina(pontos));
  });
  await new Promise<void>((ok, erro) => { http.once('error', erro); http.listen(portaPagina, '127.0.0.1', ok); });
  return {
    estado, miras, endereco: `127.0.0.1:${(http.address() as AddressInfo).port}`, portaArtnet: udp.address().port,
    fechar: () => { http.close(); udp.close(); },
  };
}

export async function simular(comFita = false) {
  const { endereco } = await abrirSimulado(4720, 6454, comFita).catch(() => { throw new Error('O palco simulado já está aberto, ou outro programa de luz está usando a porta do Art-Net.'); });
  console.log(`Palco simulado em http://${endereco}\nDeixe esta janela aberta. Em outra, rode:\n  controlador ${endereco}\n  iniciar`);
}
