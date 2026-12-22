/*
 * Ouvido para instrumentos de corda: transforma o som do microfone em notas, golpes e acordes.
 * Funções puras (sem navegador), para testar com som sintético. O áudio não sai do aparelho.
 */

/** Junta cada `fator` amostras numa só: acelera a busca de notas graves. */
export function reduzir(buf: Float32Array, fator: number): Float32Array {
  const saida = new Float32Array(Math.floor(buf.length / fator));
  for (let i = 0; i < saida.length; i++) {
    let soma = 0;
    for (let j = 0; j < fator; j++) soma += buf[i * fator + j]!;
    saida[i] = soma / fator;
  }
  return saida;
}

/** Volume médio (RMS) do trecho. */
export function volume(buf: Float32Array): number {
  let soma = 0;
  for (const v of buf) soma += v * v;
  return Math.sqrt(soma / buf.length);
}

/**
 * Força dos agudos (RMS da diferença entre amostras). Na corda, o agudo morre logo depois do ataque;
 * por isso ele mostra uma nova palhetada mesmo com a corda ainda soando.
 */
export function brilho(buf: Float32Array): number {
  let soma = 0;
  for (let i = 1; i < buf.length; i++) soma += (buf[i]! - buf[i - 1]!) ** 2;
  return Math.sqrt(soma / buf.length);
}

const VOLUME_MINIMO = 0.01;

/** Percebe o ataque (a palhetada, o dedo na corda): os agudos sobem de repente. */
export class OuvinteAtaques {
  private recentes: { t: number; b: number }[] = [];
  private ultimo = -Infinity;

  quadro(t: number, v: number, b: number): boolean {
    this.recentes = this.recentes.filter((r) => t - r.t <= 80);
    const piso = this.recentes.length ? Math.min(...this.recentes.map((r) => r.b)) : 0;
    this.recentes.push({ t, b });
    if (v < VOLUME_MINIMO * 1.5 || b < piso * 1.5 || t - this.ultimo < 110) return false;
    this.ultimo = t;
    return true;
  }
}

/**
 * Uma nota por vez: só fala quando a altura fica parada por alguns quadros.
 * A mesma nota só conta de novo depois de outro ataque.
 */
export class OuvinteNotas {
  private ataques = new OuvinteAtaques();
  private candidata: number | null = null;
  private quadros = 0;
  private ultima: number | null = null;
  private atacou = false;
  private desde = -Infinity;

  /** `janelaMs`: duração do trecho usado para achar a altura; até ela passar, ainda há som da nota anterior. */
  constructor(private readonly janelaMs = 85) {}

  quadro(t: number, frequencia: number | null, v: number, b: number): number | null {
    if (this.ataques.quadro(t, v, b)) { this.atacou = true; this.quadros = 0; this.candidata = null; this.desde = t; }
    if (frequencia === null) { this.quadros = 0; this.candidata = null; return null; }
    const nota = Math.round(69 + 12 * Math.log2(frequencia / 440));
    if (nota === this.candidata) this.quadros++;
    else { this.candidata = nota; this.quadros = 1; }
    if (t - this.desde < this.janelaMs + 15) return null;
    if (this.quadros < (this.atacou ? 4 : 8)) return null;
    if (nota === this.ultima && !this.atacou) return null;
    // Sem novo ataque, pular uma oitava é a corda morrendo, não outra nota.
    if (!this.atacou && this.ultima !== null && (nota - this.ultima) % 12 === 0) return null;
    this.ultima = nota;
    this.atacou = false;
    return nota;
  }
}

// ---------- Acordes ----------

const GRAVE = 40;
const AGUDA = 76;

/** Força de cada uma das 12 notas no trecho (Goertzel por semitom, do Mi grave do violão ao Mi agudo). */
export function cromaDe(buf: Float32Array, taxa: number): number[] {
  const n = buf.length;
  const janela = buf.map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))));
  const croma = Array.from({ length: 12 }, () => 0);
  for (let midi = GRAVE; midi <= AGUDA; midi++) {
    const c = 2 * Math.cos((2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / taxa);
    let s1 = 0, s2 = 0;
    for (let i = 0; i < n; i++) { const s0 = janela[i]! + c * s1 - s2; s2 = s1; s1 = s0; }
    const amplitude = Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / n;
    croma[midi % 12]! += Math.sqrt(amplitude);
  }
  return croma;
}

const NOMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const TIPOS = [{ sufixo: '', graus: [0, 4, 7] }, { sufixo: 'm', graus: [0, 3, 7] }, { sufixo: '5', graus: [0, 7] }];
/** Semitons dos primeiros harmônicos de uma corda e o peso de cada um. */
const HARMONICOS: [number, number][] = [[0, 1], [7, 0.3], [4, 0.12]];

function semelhanca(croma: number[], raiz: number, graus: number[]): number {
  const molde = Array.from({ length: 12 }, () => 0);
  for (const g of graus) for (const [h, peso] of HARMONICOS) molde[(raiz + g + h) % 12]! += peso;
  const norma = (v: number[]) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  // Tira o fundo: ruído e vazamento aparecem em todas as notas.
  const piso = [...croma].sort((a, b) => a - b)[2]!;
  const limpo = croma.map((x) => Math.max(0, x - piso));
  return limpo.reduce((s, x, i) => s + x * molde[i]!, 0) / (norma(limpo) * norma(molde) || 1);
}

const completas = (croma: number[], notas: number[]) => notas.every((n) => croma[n]! > Math.max(...croma) * 0.3);

export interface AcordeOuvido { certo: boolean; nome: string; clareza: number }

/**
 * Compara o som com todos os acordes da mesma família do pedido (maiores e menores, ou power chords)
 * e diz qual parece mais. Acorde fora dessas famílias (Em7, Cadd9, Dsus4) entra na disputa com as próprias notas. Só está certo se o pedido for o mais parecido e todas as notas dele soarem.
 */
export function reconhecerAcorde(croma: number[], notasPedidas: number[], nomePedido = ''): AcordeOuvido {
  const pedidas = [...new Set(notasPedidas.map((n) => n % 12))];
  const tipos = TIPOS.filter((t) => (pedidas.length === 2 ? t.sufixo === '5' : t.sufixo !== '5'));
  const familia = tipos.flatMap((t) => NOMES.map((nome, raiz) => ({
    nome: nome + t.sufixo, notas: t.graus.map((g) => (raiz + g) % 12), valor: semelhanca(croma, raiz, t.graus),
  })));
  const ehOPedido = (notas: number[]) => notas.length === pedidas.length && notas.every((n) => pedidas.includes(n));
  const deFora = familia.some((a) => ehOPedido(a.notas)) ? [] : [{ nome: nomePedido, notas: pedidas, valor: semelhanca(croma, 0, pedidas) }];
  // Em está inteiro dentro de Em7. Se a nota a mais também soa, o acorde de três notas sai da disputa.
  const soamTodas = completas(croma, pedidas);
  const disputam = familia.filter((a) => !(deFora.length && soamTodas && a.notas.every((n) => pedidas.includes(n))));
  const placar = [...disputam, ...deFora].sort((a, b) => b.valor - a.valor);
  const melhor = placar[0]!;
  return { certo: ehOPedido(melhor.notas) && soamTodas && melhor.valor > 0.7, nome: melhor.nome, clareza: melhor.valor - placar[1]!.valor };
}
