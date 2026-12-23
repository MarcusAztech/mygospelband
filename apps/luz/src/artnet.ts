import { createSocket, type Socket } from 'node:dgram';
import type { PontoPalco } from '@mgb/contratos';
import type { Aparelho, Quadro } from './motor.js';

/**
 * Refletores DMX por Art-Net, o padrão aberto que os conversores de rede para DMX entendem.
 * O DMX não sabe fazer transição: quem calcula cada passo é este arquivo.
 */

const PORTA_ARTNET = 6454;
const PASSO_MS = 40;
/** Parado, repete o último quadro: o Art-Net é UDP e um pacote perdido não pode deixar o palco na luz errada. */
const REPETIR_MS = 800;

/** Um canal do refletor por letra, na ordem do manual. */
export const LETRAS = {
  d: 'dimmer (brilho geral)', r: 'vermelho', g: 'verde', b: 'azul', w: 'branco',
  '-': 'outro canal (estrobo, programa, cor pronta), sempre em zero',
} as const;

export interface Refletor {
  ip: string; universo: number; canal: number; canais: string;
  /** Quantas vezes os canais se repetem: uma fita do controlador nosso tem vários trechos seguidos. */
  trechos?: number | undefined;
  nome?: string | undefined;
  /** Endereço do controlador nosso que descreveu esta luz. */
  controlador?: string | undefined;
}

const trechosDe = (r: Refletor) => r.trechos ?? 1;
const fimDe = (r: Refletor) => r.canal + r.canais.length * trechosDe(r);
/** Dois cadastros que mexeriam no mesmo canal do mesmo conversor. */
export const seBatem = (a: Refletor, b: Refletor) => a.ip === b.ip && a.universo === b.universo && a.canal < fimDe(b) && b.canal < fimDe(a);

/** Diz o que está errado no cadastro ou null se está certo. */
export function erroNoRefletor(r: Refletor): string | null {
  const { universo, canal, canais } = r;
  if (!Number.isInteger(universo) || universo < 0 || universo > 32_767) return 'O universo vai de 0 a 32767.';
  if (!/^[drgbw-]{1,32}$/.test(canais)) return 'Descreva os canais só com as letras d, r, g, b, w e o sinal - para os outros.';
  if (!['r', 'g', 'b'].every((c) => canais.includes(c))) return 'O refletor precisa ter vermelho, verde e azul (r, g e b).';
  if (!Number.isInteger(canal) || canal < 1 || fimDe(r) - 1 > 512) return 'O canal inicial vai de 1 a 512, e o refletor precisa caber até o 512.';
  return null;
}

type Cor = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Cor;

/** Pacote ArtDmx com os 512 canais. */
export function pacote(universo: number, sequencia: number, dmx: Uint8Array): Buffer {
  const p = Buffer.alloc(18 + 512);
  p.write('Art-Net\0', 0, 'latin1');
  p.writeUInt16LE(0x5000, 8);
  p.writeUInt16BE(14, 10);
  p[12] = sequencia;
  p.writeUInt16LE(universo, 14);
  p.writeUInt16BE(512, 16);
  p.set(dmx, 18);
  return p;
}

/** Escreve um trecho do refletor no quadro. Sem canal de dimmer, o brilho entra na própria cor. */
export function escrever(dmx: Uint8Array, r: Refletor, cor: Cor, porcento: number, trecho = 0) {
  const fator = Math.min(100, Math.max(0, porcento)) / 100;
  const temDimmer = r.canais.includes('d');
  const valor = { r: cor[0], g: cor[1], b: cor[2], w: Math.min(...cor) };
  [...r.canais].forEach((letra, i) => {
    dmx[r.canal - 1 + trecho * r.canais.length + i] = letra === '-' ? 0
      : Math.round(letra === 'd' ? 255 * fator : valor[letra as keyof typeof valor] * (temDimmer ? 1 : fator));
  });
}

/** Vai de um valor a outro no tempo pedido. */
class Rampa {
  private inicio = 0;
  private dura = 0;
  constructor(private de: number[], private para = de) {}
  ir(para: number[], ms: number, agora: number) {
    this.de = this.em(agora);
    Object.assign(this, { para, dura: ms, inicio: agora });
  }
  andando(agora: number) { return agora < this.inicio + this.dura; }
  em(agora: number): number[] {
    const t = this.andando(agora) ? (agora - this.inicio) / this.dura : 1;
    return this.para.map((v, i) => this.de[i]! + (v - this.de[i]!) * t);
  }
}

/** Um universo DMX num conversor: até 512 canais no mesmo pacote. */
export class Universo implements Aparelho {
  private readonly dmx = new Uint8Array(512);
  pontos: (PontoPalco | null)[];
  private readonly cores: Rampa[];
  private readonly brilhos: Rampa[];
  private aneis: number[] = [];
  private readonly socket: Socket = createSocket('udp4');
  private relogio: NodeJS.Timeout | null = null;
  private sequencia = 0;
  /** Só diz que o computador conseguiu enviar: o Art-Net não confirma a chegada. */
  enviando = false;

  constructor(readonly ip: string, readonly universo: number, readonly refletores: Refletor[], private readonly porta = PORTA_ARTNET) {
    this.pontos = refletores.flatMap((r) => Array.from({ length: trechosDe(r) }, () => null));
    this.cores = this.pontos.map(() => new Rampa([0, 0, 0]));
    this.brilhos = this.pontos.map(() => new Rampa([0]));
    this.socket.on('error', () => { this.enviando = false; });
  }

  aplicar(quadro: Quadro, ms: number) {
    const agora = Date.now();
    this.cores.forEach((c, i) => c.ir(rgb(quadro.cores[i]!), ms, agora));
    this.aneis = quadro.aneis;
    this.brilhar(quadro.intensidade, ms);
  }

  brilhar(porcento: number, ms: number, anel?: number) {
    const agora = Date.now();
    this.brilhos.forEach((b, i) => { if (anel === undefined || this.aneis[i] === anel) b.ir([porcento], ms, agora); });
    this.quadro();
  }

  fechar() {
    if (this.relogio) clearTimeout(this.relogio);
    this.relogio = null;
    this.socket.close();
  }

  private quadro() {
    if (this.relogio) clearTimeout(this.relogio);
    const agora = Date.now();
    let i = 0;
    for (const r of this.refletores) {
      for (let t = 0; t < trechosDe(r); t += 1, i += 1) escrever(this.dmx, r, this.cores[i]!.em(agora) as Cor, this.brilhos[i]!.em(agora)[0]!, t);
    }
    // A sequência vai de 1 a 255; zero desligaria a conferência de ordem no conversor.
    this.sequencia = (this.sequencia % 255) + 1;
    this.socket.send(pacote(this.universo, this.sequencia, this.dmx), this.porta, this.ip, (e) => { this.enviando = !e; });
    const andando = [...this.brilhos, ...this.cores].some((x) => x.andando(agora));
    this.relogio = setTimeout(() => this.quadro(), andando ? PASSO_MS : REPETIR_MS);
  }
}

/** Junta os refletores por conversor e universo: dois pacotes diferentes para o mesmo universo se apagariam. */
export function universos(refletores: Refletor[], porta?: number): Universo[] {
  const grupos = Map.groupBy(refletores, (r) => `${r.ip}/${r.universo}`);
  return [...grupos.values()].map((g) => new Universo(g[0]!.ip, g[0]!.universo, g, porta));
}
