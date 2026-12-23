import { createSocket } from 'node:dgram';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Descricao } from './controlador.js';

/**
 * Controlador de mentira: conta que luzes tem e recebe Art-Net, como o de verdade vai fazer,
 * e mostra o palco aceso numa página. Só atende este computador.
 */

type Lugar = [x: number, y: number];
/** Fora de ordem de propósito: num palco de verdade o cadastro também não segue a posição. */
const PALCO: { nome: string; trechos: number; de: Lugar; ate?: Lugar }[] = [
  { nome: 'Refletor 1', trechos: 1, de: [62, 14] }, { nome: 'Refletor 2', trechos: 1, de: [14, 14] },
  { nome: 'Refletor 3', trechos: 1, de: [86, 14] }, { nome: 'Refletor 4', trechos: 1, de: [38, 14] },
  { nome: 'Chão esquerdo', trechos: 1, de: [8, 74] }, { nome: 'Chão direito', trechos: 1, de: [92, 74] },
  { nome: 'Fita do palco', trechos: 12, de: [16, 86], ate: [84, 86] },
];
const CANAIS = 'drgb';

export function descricaoSimulada(): Descricao {
  let canal = 1;
  return {
    tipo: 'mygospelband-luz', versao: 1, nome: 'Controlador simulado',
    luzes: PALCO.map(({ nome, trechos }) => {
      const luz = { nome, universo: 0, canal, canais: CANAIS, trechos };
      canal += CANAIS.length * trechos;
      return luz;
    }),
  };
}

const PONTOS = PALCO.flatMap(({ trechos, de, ate = de }) =>
  Array.from({ length: trechos }, (_, i) => de.map((v, k) => v + ((ate[k]! - v) * i) / Math.max(1, trechos - 1)) as Lugar));

const PAGINA = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Palco simulado</title><style>
body{margin:0;background:#0b0914;color:#CFCBE6;font:16px system-ui,sans-serif;text-align:center}svg{display:block;width:100%;max-height:88vh}</style></head><body>
<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#17132b"/><path d="M12 62H148L160 82H0Z" fill="#2a2347"/><rect y="12" width="160" height="1.4" fill="#4A4270"/>
<g fill="#0f0c1f"><circle cx="80" cy="42" r="4"/><path d="M73 48h14l2 22H71Z"/><circle cx="46" cy="44" r="3.4"/><path d="M40 49h12l2 18H38Z"/><rect x="104" y="52" width="26" height="14" rx="2"/></g><g id="luzes"></g></svg>
<p>Palco simulado: as luzes acendem aqui como acenderiam na igreja.</p><script>
const P=${JSON.stringify(PONTOS)},g=document.getElementById('luzes'),n='http://www.w3.org/2000/svg';
const c=P.map(([x,y])=>{const cima=y<50,e=document.createElementNS(n,'g');e.innerHTML=(cima?'<path d="M'+(x*1.6-1)+' '+y*.9+'h2l12 50h-26Z" opacity=".35"/>':'<ellipse cx="'+x*1.6+'" cy="'+y*.9+'" rx="8" ry="5" opacity=".3"/>')+'<circle cx="'+x*1.6+'" cy="'+y*.9+'" r="2"/>';g.append(e);return e});
async function ver(){try{const d=await(await fetch('/estado')).json();d.forEach(([r,v,b],i)=>{const m=Math.max(r,v,b);c[i].setAttribute('fill',m?'rgb('+[r,v,b].map((k)=>Math.round(k*255/m))+')':'#3a3358');c[i].setAttribute('opacity',m?0.15+0.85*m/255:0.35)})}catch{}setTimeout(ver,60)}ver();
</script></body></html>`;

export async function abrirSimulado(portaPagina = 4720, portaArtnet = 6454) {
  let dmx: Uint8Array = new Uint8Array(512);
  const udp = createSocket('udp4');
  udp.on('message', (m) => { if (m.length === 530 && m.toString('latin1', 0, 7) === 'Art-Net' && m.readUInt16LE(14) === 0) dmx = m.subarray(18); });
  await new Promise<void>((ok, erro) => { udp.once('error', erro); udp.bind(portaArtnet, '127.0.0.1', ok); });
  /** Vermelho, verde e azul de cada ponto, já com o brilho. */
  const estado = () => PONTOS.map((_, i) => [1, 2, 3].map((k) => Math.round((dmx[i * CANAIS.length]! * dmx[i * CANAIS.length + k]!) / 255)));
  const http = createServer((req, res) => {
    const corpo = req.url === '/mgb/luz' ? descricaoSimulada() : req.url === '/estado' ? estado() : null;
    res.writeHead(200, { 'content-type': corpo ? 'application/json' : 'text/html; charset=utf-8' }).end(corpo ? JSON.stringify(corpo) : PAGINA);
  });
  await new Promise<void>((ok, erro) => { http.once('error', erro); http.listen(portaPagina, '127.0.0.1', ok); });
  return {
    estado, endereco: `127.0.0.1:${(http.address() as AddressInfo).port}`, portaArtnet: udp.address().port,
    fechar: () => { http.close(); udp.close(); },
  };
}

export async function simular() {
  const { endereco } = await abrirSimulado().catch(() => { throw new Error('O palco simulado já está aberto, ou outro programa de luz está usando a porta do Art-Net.'); });
  console.log(`Palco simulado em http://${endereco}\nDeixe esta janela aberta. Em outra, rode:\n  controlador ${endereco}\n  iniciar`);
}
