import { createSocket, type Socket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import { PORTA_ARTNET } from './artnet.js';

/** Procura conversores Art-Net na rede: o padrão manda perguntar com ArtPoll, e cada um responde com ArtPollReply. */

const POLL = 0x2000;
const RESPOSTA = 0x2100;
const MARCA = 'Art-Net\0';

export interface Conversor { ip: string; nome: string; universos: number[] }

export function pergunta(): Buffer {
  const p = Buffer.alloc(14);
  p.write(MARCA, 0, 'latin1');
  p.writeUInt16LE(POLL, 8);
  p.writeUInt16BE(14, 10);
  return p;
}
const eh = (m: Buffer, codigo: number) => m.length >= 10 && m.toString('latin1', 0, 8) === MARCA && m.readUInt16LE(8) === codigo;
export const ehPergunta = (m: Buffer) => eh(m, POLL);

/** O que um conversor responde. O simulador usa a mesma função que o nosso hardware vai precisar imitar. */
export function resposta({ ip, nome, universos }: Conversor): Buffer {
  const p = Buffer.alloc(239);
  const primeiro = universos[0] ?? 0;
  p.write(MARCA, 0, 'latin1');
  p.writeUInt16LE(RESPOSTA, 8);
  p.set(ip.split('.').map(Number), 10);
  p.writeUInt16LE(PORTA_ARTNET, 14);
  p[18] = primeiro >> 8;
  p[19] = (primeiro >> 4) & 15;
  p.write(nome.slice(0, 17), 26, 'latin1');
  p.write(nome.slice(0, 63), 44, 'latin1');
  const portas = universos.slice(0, 4);
  p.writeUInt16BE(portas.length, 172);
  portas.forEach((u, i) => { p[174 + i] = 0x80; p[182 + i] = 0x80; p[190 + i] = u & 15; });
  return p;
}

export function lerResposta(m: Buffer): Conversor | null {
  if (!eh(m, RESPOSTA) || m.length < 194) return null;
  const texto = (de: number, tamanho: number) => m.toString('latin1', de, de + tamanho).split('\0')[0]!.replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();
  const base = ((m[18]! & 127) << 8) | ((m[19]! & 15) << 4);
  // Só as portas que soltam DMX; as de entrada não acendem nada.
  const universos = [0, 1, 2, 3].slice(0, m.readUInt16BE(172)).filter((i) => m[174 + i]! & 0x80).map((i) => base | (m[190 + i]! & 15));
  return { ip: [...m.subarray(10, 14)].join('.'), nome: texto(44, 64) || texto(26, 18) || 'Conversor sem nome', universos: [...new Set(universos)] };
}

/** Endereço que chega a todos os aparelhos de cada rede do computador, e o próprio computador, para o palco simulado. */
function destinos(): string[] {
  const redes = Object.values(networkInterfaces()).flatMap((x) => x ?? []).filter((x) => x.family === 'IPv4' && !x.internal);
  return ['127.0.0.1', ...redes.map(({ address, netmask }) => {
    const mascara = netmask.split('.').map(Number);
    return address.split('.').map((v, i) => Number(v) | (~mascara[i]! & 255)).join('.');
  })];
}

const abrir = (porta: number) => new Promise<Socket | null>((ok) => {
  const s = createSocket({ type: 'udp4', reuseAddr: true });
  s.once('error', () => { s.close(); ok(null); });
  s.bind(porta, () => { s.removeAllListeners('error'); s.on('error', () => undefined); s.setBroadcast(true); ok(s); });
});

/** Uns respondem para a porta do Art-Net, outros para a porta de quem perguntou: escuta nas duas. */
export async function procurar(ms = 2500, para = destinos(), porta = PORTA_ARTNET): Promise<Conversor[]> {
  const sockets = (await Promise.all([abrir(PORTA_ARTNET), abrir(0)])).filter((s) => s !== null);
  const achados = new Map<string, Conversor>();
  for (const s of sockets) {
    s.on('message', (m, de) => {
      const c = lerResposta(m);
      if (!c) return;
      // Conversor sem IP próprio no pacote: vale o endereço de onde veio.
      const ip = c.ip === '0.0.0.0' ? de.address : c.ip;
      const antes = achados.get(ip);
      achados.set(ip, { ...c, ip, universos: [...new Set([...(antes?.universos ?? []), ...c.universos])].sort((a, b) => a - b) });
    });
    for (const d of para) s.send(pergunta(), porta, d, () => undefined);
  }
  await new Promise((r) => setTimeout(r, ms));
  sockets.forEach((s) => s.close());
  return [...achados.values()].sort((a, b) => a.ip.localeCompare(b.ip, 'en', { numeric: true }));
}
