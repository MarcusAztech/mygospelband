import { createSocket, type Socket } from 'node:dgram';
import type { PontoPalco } from '@mgb/contratos';
import type { Aparelho, Mira, Miras, Quadro } from './motor.js';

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
  p: 'giro do moving (pan)', P: 'ajuste fino do giro', t: 'inclinação do moving (tilt)', T: 'ajuste fino da inclinação',
  '[255]': 'canal com valor fixo, de 0 a 255 (obturador aberto, lâmpada ligada, cor pronta)',
  '-': 'outro canal (estrobo, programa), sempre em zero',
} as const;

export interface Refletor {
  ip: string; universo: number; canal: number; canais: string;
  /** Quantas vezes os canais se repetem: uma fita do controlador nosso tem vários trechos seguidos. */
  trechos?: number | undefined;
  nome?: string | undefined;
  /** Endereço do controlador nosso que descreveu esta luz. */
  controlador?: string | undefined;
}

/** Separa "pPt[255]d" em um item por canal; o valor fixo já sai como número. */
export const lerCanais = (canais: string): (string | number)[] => (canais.match(/\[\d+\]|./g) ?? []).map((c) => (c.length > 1 ? Number(c.slice(1, -1)) : c));
export const ehMoving = (r: Pick<Refletor, 'canais'>) => r.canais.includes('p') && r.canais.includes('t');
export const tamanhoDe = (r: Refletor) => lerCanais(r.canais).length * trechosDe(r);
const trechosDe = (r: Refletor) => r.trechos ?? 1;
const fimDe = (r: Refletor) => r.canal + tamanhoDe(r);
/** Dois cadastros que mexeriam no mesmo canal do mesmo conversor. */
export const seBatem = (a: Refletor, b: Refletor) => a.ip === b.ip && a.universo === b.universo && a.canal < fimDe(b) && b.canal < fimDe(a);

/** Diz o que está errado no cadastro ou null se está certo. */
export function erroNoRefletor(r: Refletor): string | null {
  const { universo, canal, canais } = r;
  if (!Number.isInteger(universo) || universo < 0 || universo > 32_767) return 'O universo vai de 0 a 32767.';
  if (!/^(?:[drgbwpPtT-]|\[\d{1,3}\])+$/.test(canais)) return 'Descreva os canais só com d, r, g, b, w, p, P, t, T, um valor fixo como [255] e o sinal - para os outros.';
  const lidos = lerCanais(canais);
  if (lidos.length > 64 || lidos.some((c) => typeof c === 'number' && c > 255)) return 'O refletor tem até 64 canais, e o valor fixo vai de 0 a 255.';
  if (/p|t/i.test(canais) && !ehMoving(r)) return 'O moving precisa do giro (p) e da inclinação (t).';
  if (ehMoving(r) && trechosDe(r) > 1) return 'Cadastre cada moving separado.';
  const temCor = ['r', 'g', 'b'].every((c) => canais.includes(c));
  // Muitos movings têm só lâmpada branca com um disco de cores.
  if (!temCor && !(ehMoving(r) && canais.includes('d'))) return 'O refletor precisa ter vermelho, verde e azul (r, g e b).';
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

/** Parado no meio do curso: é onde o moving fica até alguém guardar os pontos dele. */
const MEIO: Mira = { pan: 0.5, tilt: 0.5 };

/** Escreve um trecho do refletor no quadro. Sem canal de dimmer, o brilho entra na própria cor. */
export function escrever(dmx: Uint8Array, r: Refletor, cor: Cor, porcento: number, trecho = 0, mira: Mira = MEIO) {
  const fator = Math.min(100, Math.max(0, porcento)) / 100;
  const canais = lerCanais(r.canais);
  const temDimmer = canais.includes('d');
  // Sem vermelho, verde e azul, cor preta só apaga pelo dimmer.
  const aceso = canais.includes('r') ? 1 : Math.max(...cor) / 255;
  const fino = (v: number, canal: string) => (canais.includes(canal) ? [Math.round(v * 65_535) >> 8, Math.round(v * 65_535) & 255] : [Math.round(v * 255), 0]) as [number, number];
  const [p, P] = fino(mira.pan, 'P');
  const [t, T] = fino(mira.tilt, 'T');
  const valor = { r: cor[0], g: cor[1], b: cor[2], w: Math.min(...cor) };
  const giro: Record<string, number> = { '-': 0, p, P, t, T };
  canais.forEach((letra, i) => {
    dmx[r.canal - 1 + trecho * canais.length + i] = typeof letra === 'number' ? letra : giro[letra]
      ?? Math.round(letra === 'd' ? 255 * fator * aceso : valor[letra as keyof typeof valor] * (temDimmer ? 1 : fator));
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

/** O moving anda no máximo esta fração do curso por segundo, para não chicotear o facho nas pessoas. */
const GIRO_MAXIMO = 0.4;

/** Posição de um moving: persegue o alvo sem passar da velocidade máxima. */
class Cabeca {
  miras: Miras = {};
  private onde: Mira | null = null;
  private visto = 0;
  private desde = 0;
  private varrer: number | undefined;
  private naMao: Mira | null = null;

  cena(varrer: number | undefined, agora: number) { Object.assign(this, { varrer, desde: agora, naMao: null }); }
  apontar(mira: Mira) { this.naMao = mira; }

  private alvo(agora: number): Mira {
    const { palco, alto } = this.miras;
    if (this.naMao) return this.naMao;
    if (!palco || !alto || !this.varrer) return palco ?? alto ?? MEIO;
    const k = (1 - Math.cos((Math.PI * (agora - this.desde)) / this.varrer)) / 2;
    return { pan: palco.pan + (alto.pan - palco.pan) * k, tilt: palco.tilt + (alto.tilt - palco.tilt) * k };
  }

  em(agora: number): Mira {
    const alvo = this.alvo(agora);
    // Entre quadros parados passa mais tempo: o passo conta no máximo um intervalo normal.
    const passo = (GIRO_MAXIMO * Math.min(PASSO_MS * 2, agora - this.visto)) / 1000;
    this.visto = agora;
    const de = this.onde ?? alvo;
    const ir = (a: number, b: number) => a + Math.max(-passo, Math.min(passo, b - a));
    return (this.onde = { pan: ir(de.pan, alvo.pan), tilt: ir(de.tilt, alvo.tilt) });
  }

  andando(agora: number) {
    const a = this.alvo(agora);
    return (!!this.varrer && !this.naMao && !!this.miras.palco && !!this.miras.alto) || a.pan !== this.onde?.pan || a.tilt !== this.onde.tilt;
  }
}

/** Um universo DMX num conversor: até 512 canais no mesmo pacote. */
export class Universo implements Aparelho {
  private readonly dmx = new Uint8Array(512);
  pontos: (PontoPalco | null)[];
  private readonly cores: Rampa[];
  private readonly brilhos: Rampa[];
  private aneis: number[] = [];
  /** Uma por ponto; só a dos movings é usada. */
  private readonly cabecas: Cabeca[];
  private readonly moveis: Set<number>;
  private readonly socket: Socket = createSocket('udp4');
  private relogio: NodeJS.Timeout | null = null;
  private sequencia = 0;
  /** Só diz que o computador conseguiu enviar: o Art-Net não confirma a chegada. */
  enviando = false;

  constructor(readonly ip: string, readonly universo: number, readonly refletores: Refletor[], private readonly porta = PORTA_ARTNET) {
    this.pontos = refletores.flatMap((r) => Array.from({ length: trechosDe(r) }, () => null));
    this.cores = this.pontos.map(() => new Rampa([0, 0, 0]));
    this.brilhos = this.pontos.map(() => new Rampa([0]));
    this.cabecas = this.pontos.map(() => new Cabeca());
    this.moveis = new Set(refletores.flatMap((r) => Array.from({ length: trechosDe(r) }, () => ehMoving(r))).flatMap((m, i) => (m ? [i] : [])));
    this.socket.on('error', () => { this.enviando = false; });
  }

  aplicar(quadro: Quadro, ms: number) {
    const agora = Date.now();
    this.cores.forEach((c, i) => c.ir(rgb(quadro.cores[i]!), ms, agora));
    this.aneis = quadro.aneis;
    this.cabecas.forEach((c) => c.cena(quadro.varrer, agora));
    this.brilhar(quadro.intensidade, ms);
  }

  brilhar(porcento: number, ms: number, anel?: number) {
    const agora = Date.now();
    this.brilhos.forEach((b, i) => { if (anel === undefined || this.aneis[i] === anel) b.ir([porcento], ms, agora); });
    this.quadro();
  }

  get miras() { return this.cabecas.map((c) => c.miras); }
  set miras(m: Miras[]) { this.cabecas.forEach((c, i) => { c.miras = m[i] ?? {}; }); }

  mirar(ponto: number, mira: Mira) { this.cabecas[ponto]?.apontar(mira); this.quadro(); }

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
      for (let t = 0; t < trechosDe(r); t += 1, i += 1) escrever(this.dmx, r, this.cores[i]!.em(agora) as Cor, this.brilhos[i]!.em(agora)[0]!, t, ehMoving(r) ? this.cabecas[i]!.em(agora) : MEIO);
    }
    // A sequência vai de 1 a 255; zero desligaria a conferência de ordem no conversor.
    this.sequencia = (this.sequencia % 255) + 1;
    this.socket.send(pacote(this.universo, this.sequencia, this.dmx), this.porta, this.ip, (e) => { this.enviando = !e; });
    const movings = this.cabecas.filter((_, k) => this.moveis.has(k));
    const andando = [...this.brilhos, ...this.cores, ...movings].some((x) => x.andando(agora));
    this.relogio = setTimeout(() => this.quadro(), andando ? PASSO_MS : REPETIR_MS);
  }
}

/** Junta os refletores por conversor e universo: dois pacotes diferentes para o mesmo universo se apagariam. */
export function universos(refletores: Refletor[], porta?: number): Universo[] {
  const grupos = Map.groupBy(refletores, (r) => `${r.ip}/${r.universo}`);
  return [...grupos.values()].map((g) => new Universo(g[0]!.ip, g[0]!.universo, g, porta));
}
