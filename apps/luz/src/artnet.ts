import { createSocket, type Socket } from 'node:dgram';
import type { PontoPalco } from '@mgb/contratos';
import type { Aparelho, Mira, Miras, Quadro } from './motor.js';

/**
 * Refletores DMX por Art-Net, o padrão aberto que os conversores de rede para DMX entendem.
 * O DMX não sabe fazer transição: quem calcula cada passo é este arquivo.
 */

export const PORTA_ARTNET = 6454;
const PASSO_MS = 40;
/** Parado, repete o último quadro: o Art-Net é UDP e um pacote perdido não pode deixar o palco na luz errada. */
const REPETIR_MS = 800;

/** Um canal do refletor por letra, na ordem do manual. */
export const LETRAS = {
  d: 'dimmer (brilho geral)', r: 'vermelho', g: 'verde', b: 'azul', w: 'branco', a: 'âmbar', u: 'ultravioleta',
  c: 'ciano (filtro)', m: 'magenta (filtro)', y: 'amarelo (filtro)', C: 'disco de cores',
  p: 'giro do moving (pan)', P: 'ajuste fino do giro', t: 'inclinação do moving (tilt)', T: 'ajuste fino da inclinação',
  '[255]': 'canal com valor fixo, de 0 a 255 (obturador aberto, lâmpada ligada, cor pronta)',
  '-': 'outro canal (estrobo, programa), sempre em zero',
} as const;

/** Para que serve um canal de valor fixo: uma letra depois do número, como em [255o]. */
export const FIXOS = {
  o: 'obturador aberto', g: 'desenho (gobo) aberto', f: 'foco', z: 'abertura do facho', i: 'íris aberta', x: 'prisma e filtro', v: 'velocidade', e: 'programa', c: 'cor pronta', n: 'manutenção',
} as const;

/** O desenho que aparece na tela de cadastro. */
export const TIPOS = ['par', 'barra', 'moving', 'scanner', 'dimmer', 'fita'] as const;
export type Tipo = (typeof TIPOS)[number];

/** Uma cor do disco e o valor de DMX que a põe na frente da lâmpada. */
export interface CorDoDisco { cor: string; valor: number }

export interface Refletor {
  ip: string; universo: number; canal: number; canais: string;
  /** Quantas vezes os canais se repetem: uma fita do controlador nosso tem vários trechos seguidos. */
  trechos?: number | undefined;
  nome?: string | undefined;
  /** Endereço do controlador nosso que descreveu esta luz. */
  controlador?: string | undefined;
  tipo?: Tipo | undefined;
  /** O que a pessoa escolheu na tela de cadastro. Os canais ficam copiados aqui: a lista de modelos pode mudar. */
  modelo?: { id: string; modo: string } | undefined;
  disco?: CorDoDisco[] | undefined;
}

export interface Canal {
  /** Uma letra de LETRAS, ou 'fixo'. */
  letra: string;
  /** Valores do canal no mínimo e no máximo: há dimmer que só vai de 8 a 134, porque o resto do canal é estrobo. */
  de: number; ate: number;
  uso?: string | undefined;
}
const ITEM = String.raw`(?:\[\d{1,3}[a-z]?\]|[a-zA-Z](?:\(\d{1,3}-\d{1,3}\))?|-)`;
const lidos = new Map<string, Canal[]>();
/** Separa "pPt[255o]d(8-134)" em um item por canal. */
export function lerCanais(canais: string): Canal[] {
  const pronto = lidos.get(canais);
  if (pronto) return pronto;
  const lista = (canais.match(new RegExp(ITEM, 'g')) ?? []).map((t): Canal => {
    const [n = 0, m = 255] = (t.match(/\d+/g) ?? []).map(Number);
    if (t.startsWith('[')) return { letra: 'fixo', de: n, ate: n, uso: /[a-z]/.exec(t)?.[0] };
    return t === '-' ? { letra: '-', de: 0, ate: 0 } : { letra: t[0]!, de: n, ate: m };
  });
  lidos.set(canais, lista);
  return lista;
}
export const temCanal = (canais: string, letra: string) => lerCanais(canais).some((c) => c.letra === letra);
export const ehMoving = (r: Pick<Refletor, 'canais'>) => temCanal(r.canais, 'p') && temCanal(r.canais, 't');
export const tamanhoDe = (r: Pick<Refletor, 'canais' | 'trechos'>) => lerCanais(r.canais).length * trechosDe(r);
const trechosDe = (r: Pick<Refletor, 'trechos'>) => r.trechos ?? 1;
const fimDe = (r: Refletor) => r.canal + tamanhoDe(r);
/** Dois cadastros que mexeriam no mesmo canal do mesmo conversor. */
export const seBatem = (a: Refletor, b: Refletor) => a.ip === b.ip && a.universo === b.universo && a.canal < fimDe(b) && b.canal < fimDe(a);

/** Diz o que está errado no cadastro ou null se está certo. */
export function erroNoRefletor(r: Refletor): string | null {
  const { universo, canal, canais } = r;
  if (!Number.isInteger(universo) || universo < 0 || universo > 32_767) return 'O universo vai de 0 a 32767.';
  if (!new RegExp(`^${ITEM}+$`).test(canais)) return 'Descreva os canais só com as letras da lista, um valor fixo como [255] e o sinal - para os outros.';
  const lista = lerCanais(canais);
  if (lista.some((c) => c.letra !== 'fixo' && !(c.letra in LETRAS))) return `Letra de canal desconhecida. Use só ${Object.keys(LETRAS).join(', ')}.`;
  if (lista.some((c) => c.de > 255 || c.ate > 255)) return 'Os valores de um canal vão de 0 a 255.';
  const tem = (...letras: string[]) => letras.every((l) => temCanal(canais, l));
  if ((tem('p') || tem('t') || tem('P') || tem('T')) && !ehMoving(r)) return 'O moving precisa do giro (p) e da inclinação (t).';
  if (ehMoving(r) && trechosDe(r) > 1) return 'Cadastre cada moving separado.';
  if (!tem('r', 'g', 'b') && (tem('r') || tem('g') || tem('b'))) return 'O refletor colorido precisa ter as três cores: vermelho, verde e azul (r, g e b).';
  if (tem('C') && !r.disco?.length) return 'O disco de cores precisa da lista de cores: escolha o modelo na tela de cadastro.';
  // Filtro e disco não apagam a lâmpada: sem dimmer, a luz nunca apagaria.
  if (!tem('r', 'g', 'b') && !tem('d') && !tem('w')) return 'O refletor precisa ter vermelho, verde e azul (r, g e b), branco (w) ou dimmer (d).';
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

/** Tom (ângulo) e força da cor, sem o brilho: um verde claro fica perto de um verde escuro, e não do ciano. */
function tomEForca([r, g, b]: Cor) {
  const forte = Math.max(r, g, b) || 1;
  const [x, y] = [(r - (g + b) / 2) / forte, ((g - b) * Math.sqrt(3)) / 2 / forte];
  return { tom: Math.atan2(y, x), forca: Math.hypot(x, y) };
}
/** O valor da cor do disco mais parecida com a pedida. Errar o tom pesa mais que errar a força: branco quente vira âmbar claro, e não rosa. */
export function corNoDisco(disco: CorDoDisco[], cor: Cor): number {
  const quer = tomEForca(cor);
  const longe = (c: CorDoDisco) => {
    const tem = tomEForca(rgb(c.cor));
    // Cor forte só vira branco, ou quase, se o disco não tiver nada por perto.
    const apagada = quer.forca > 0.5 && tem.forca < quer.forca / 2 ? 0.25 : 0;
    // Entre duas iguais no tom, a mais clara.
    const escura = 0.05 * (1 - Math.max(...rgb(c.cor)) / 255);
    return apagada + escura + Math.hypot(tem.forca - quer.forca, 3 * Math.sqrt(tem.forca * quer.forca) * Math.sin((tem.tom - quer.tom) / 2));
  };
  return disco.reduce((melhor, c) => (longe(c) < longe(melhor) ? c : melhor)).valor;
}

/**
 * Escreve um trecho do refletor no quadro. Sem canal de dimmer, o brilho entra na própria cor.
 * `destino` é a cor em que a transição vai chegar: o disco vai direto para ela, sem passear pelas do caminho.
 */
export function escrever(dmx: Uint8Array, r: Refletor, cor: Cor, porcento: number, trecho = 0, mira: Mira = MEIO, destino: Cor = cor) {
  const fator = Math.min(100, Math.max(0, porcento)) / 100;
  const canais = lerCanais(r.canais);
  const tem = (l: string) => temCanal(r.canais, l);
  const forte = Math.max(...cor);
  // Sem vermelho, verde e azul, cor preta só apaga pelo dimmer.
  const aceso = tem('r') ? 1 : forte / 255;
  const passo = (v: number, fino: string) => (tem(fino) ? [Math.round(v * 65_535) >> 8, Math.round(v * 65_535) & 255] : [v * 255, 0]) as [number, number];
  const [p, P] = passo(mira.pan, 'P');
  const [t, T] = passo(mira.tilt, 'T');
  const [vm, vd, az] = cor;
  const brilho = tem('d') ? 1 : fator;
  // Âmbar e ultravioleta só reforçam a cor pedida: entram em laranja e em roxo, nunca em vermelho ou azul puros.
  const cores: Record<string, number> = {
    r: vm, g: vd, b: az, w: tem('r') || tem('c') ? Math.min(...cor) : forte,
    a: Math.max(0, Math.min(vm, (vd * 255) / 191) - az), u: Math.max(0, Math.min(az, vm * 2) - vd * 2),
  };
  const filtro = (v: number) => (forte ? 255 - (v * 255) / forte : 0);
  const outros: Record<string, number> = { d: 255 * fator * aceso, c: filtro(vm), m: filtro(vd), y: filtro(az), p, P, t, T };
  canais.forEach(({ letra, de, ate }, i) => {
    const v = letra === 'fixo' || letra === '-' ? null : outros[letra] ?? (cores[letra] ?? 0) * brilho;
    let saida = v === null ? de : de + ((ate - de) * v) / 255;
    if (letra === 'C') saida = r.disco?.length ? corNoDisco(r.disco, Math.max(...destino) ? destino : [255, 255, 255]) : 0;
    dmx[r.canal - 1 + trecho * canais.length + i] = Math.round(saida);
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
  get destino() { return this.para; }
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

  /** O conversor segura o último quadro que recebeu: luz tirada do cadastro precisa ser apagada antes. */
  apagarEFechar() {
    if (this.relogio) clearTimeout(this.relogio);
    this.relogio = null;
    this.sequencia = (this.sequencia % 255) + 1;
    this.socket.send(pacote(this.universo, this.sequencia, new Uint8Array(512)), this.porta, this.ip, () => this.socket.close());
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
      for (let t = 0; t < trechosDe(r); t += 1, i += 1) escrever(this.dmx, r, this.cores[i]!.em(agora) as Cor, this.brilhos[i]!.em(agora)[0]!, t, ehMoving(r) ? this.cabecas[i]!.em(agora) : MEIO, this.cores[i]!.destino as Cor);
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
