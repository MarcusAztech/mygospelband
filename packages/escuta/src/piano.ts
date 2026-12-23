import { Fft, hann } from './fft.js';
import type { Nota } from './notas.js';

/**
 * Notas de piano com o Transkun 2 (MIT), que ouve muito melhor que o modelo geral de notas.ts quando a gravação é só de
 * piano ou teclado. A conta segue `transkun/ModelTransformer.py` e `transkun/CRF/NeuralSemiCRFInterval.py`: o modelo dá
 * um valor para cada nota possível, de um quadro a outro, e fica a sequência que soma mais.
 */
export interface ModeloDePiano {
  /** Retrato de um pedaço (QUADROS × 229 × 6) para 88 teclas × QUADROS × 256. */
  contexto: (retrato: Float32Array, dimensoes: number[]) => Promise<Float32Array>;
  /** `pares`: teclas × fim × começo. `ajuste`: quatro números por nota. */
  notas: (contexto: Float32Array, dContexto: number[], pontas: Float32Array, dPontas: number[]) => Promise<{ pares: Float32Array; sozinhas: Float32Array; ajuste: Float32Array }>;
}

const HERTZ = 44_100;
const SALTO = 1024;
const JANELA = 4096;
const PEDACO = 16 * HERTZ;
const QUADROS = Math.ceil(PEDACO / SALTO) + 1;
/** Cada pedaço cobre 4 segundos do anterior. O original cobre 8: nas nove músicas de teste o acerto foi o mesmo, com metade a mais de conta. */
const PASSO = Math.ceil((12 * HERTZ) / SALTO);
const ANTES = 4 * HERTZ;
const FAIXAS = 229;
const TAMANHO = 256;
const TECLAS = 88;
const LA_0 = 21;
/** As janelas que o modelo aprendeu, além da de Hann: largura e centro. Saem de ferramentas/converter-piano.py. */
const APRENDIDAS: [largura: number, centro: number][] = [
  [0.23673050105571747, 0.3427625298500061], [0.30765897035598755, 0.4463801681995392], [0.6513311266899109, 0.49210235476493835],
  [0.336031436920166, 0.5828545093536377], [0.22925055027008057, 0.720033586025238],
];
const JANELAS = APRENDIDAS.length + 1;

const janelas = () => [hann(JANELA), ...APRENDIDAS.map(([l, c]) => Float64Array.from({ length: JANELA }, (_, i) => Math.exp(-0.5 * ((i - JANELA * c) / ((l * JANELA) / 2)) ** 2)))];

/** Os triângulos da escala mel, cada um só com as frequências que pega. */
function filtros(): { de: number; pesos: Float64Array }[] {
  const mel = (f: number) => 2595 * Math.log10(1 + f / 700);
  const [ini, fim] = [mel(30), mel(8000)];
  const p = Array.from({ length: FAIXAS + 2 }, (_, i) => 700 * (10 ** ((ini + ((fim - ini) * i) / (FAIXAS + 1)) / 2595) - 1));
  const hz = HERTZ / JANELA;
  return Array.from({ length: FAIXAS }, (_, i) => {
    const [a, b, c] = [p[i]!, p[i + 1]!, p[i + 2]!];
    const de = Math.ceil(a / hz);
    return { de, pesos: Float64Array.from({ length: Math.max(0, Math.floor(c / hz) - de + 1) }, (_, j) => Math.max(0, Math.min(((de + j) * hz - a) / (b - a), (c - (de + j) * hz) / (c - b)))) };
  });
}

/** O que o modelo vê do pedaço que começa em `ini`: a força de cada faixa, com seis janelas diferentes. */
function criarRetrato() {
  const js = janelas();
  const mel = filtros();
  const fft = new Fft(JANELA);
  const [re, im, forca] = [new Float64Array(JANELA), new Float64Array(JANELA), new Float64Array(JANELA / 2 + 1)];
  const EPS = 1e-5;
  return (canais: Float32Array[], ini: number): Float32Array => {
    const saida = new Float32Array(QUADROS * FAIXAS * JANELAS);
    const doPedaco = (som: Float32Array, i: number) => (i >= 0 && i < PEDACO ? som[ini + i] ?? 0 : 0);
    let [soma, quadrados] = [0, 0];
    for (const som of canais) for (let q = 0; q < QUADROS; q += 1) for (let i = 0; i < JANELA; i += 1) { const v = doPedaco(som, q * SALTO - JANELA / 2 + i); soma += v; quadrados += v * v; }
    const n = canais.length * QUADROS * JANELA;
    const media = soma / n;
    const desvio = Math.sqrt(Math.max(0, quadrados - n * media * media) / (n - 1)) + 1e-8;
    // Dois canais reais cabem numa transformada só.
    const [esq, dir] = [canais[0]!, canais[1] ?? null];
    const escala = 1 / JANELA / canais.length;
    for (let q = 0; q < QUADROS; q += 1) {
      for (let w = 0; w < JANELAS; w += 1) {
        const janela = js[w]!;
        for (let i = 0; i < JANELA; i += 1) {
          const p = q * SALTO - JANELA / 2 + i;
          re[i] = ((doPedaco(esq, p) - media) / desvio) * janela[i]!;
          im[i] = dir ? ((doPedaco(dir, p) - media) / desvio) * janela[i]! : 0;
        }
        fft.transformar(re, im);
        // A soma das forças dos dois canais.
        for (let k = 0; k <= JANELA / 2; k += 1) {
          const m = (JANELA - k) % JANELA;
          forca[k] = ((re[k]! ** 2 + im[k]! ** 2 + re[m]! ** 2 + im[m]! ** 2) / 2) * escala;
        }
        for (let f = 0; f < FAIXAS; f += 1) {
          const { de, pesos } = mel[f]!;
          let s = 0;
          for (let j = 0; j < pesos.length; j += 1) s += forca[de + j]! * pesos[j]!;
          saida[(q * FAIXAS + f) * JANELAS + w] = 1 - Math.log(s + EPS) / Math.log(EPS);
        }
      }
    }
    return saida;
  };
}

/** As notas de uma tecla que juntas somam mais, a partir do quadro `inicio`. */
export function melhorCaminho(pares: Float32Array, sozinhas: Float32Array, tecla: number, inicio: number, quadros = QUADROS): [de: number, ate: number][] {
  const base = tecla * quadros * quadros;
  const so = (i: number) => sozinhas[tecla * quadros + i]!;
  const vale = new Float64Array(quadros);
  const vai = new Int32Array(quadros).fill(-1);
  vale[quadros - 1] = Math.max(0, so(quadros - 1));
  for (let b = quadros - 2; b >= 0; b -= 1) {
    let melhor = vale[b + 1]!;
    for (let e = b + 1; e < quadros; e += 1) {
      const v = vale[e]! + pares[base + e * quadros + b]! * (e - b);
      if (v > melhor) { melhor = v; vai[b] = e; }
    }
    vale[b] = melhor + Math.max(0, so(b));
  }
  const notas: [number, number][] = [];
  let j = inicio;
  while (j < quadros - 1) {
    if (so(j) > 0) notas.push([j, j]);
    if (vai[j]! < 0) { j += 1; continue; }
    notas.push([j, vai[j]!]);
    j = vai[j]!;
  }
  if (so(quadros - 1) > 0) notas.push([quadros - 1, quadros - 1]);
  return notas;
}

/** A média da distribuição que o modelo usa para dizer em que ponto do quadro a nota começa ou acaba, de -0,5 a 0,5. */
function dentroDoQuadro(l: number): number {
  const p = 1 / (1 + Math.exp(-l));
  const media = Math.abs(l) < 1e-3 ? 0.5 + l / 12 : p / (2 * p - 1) - 1 / l;
  return Math.max(-0.5, Math.min(0.5, (media - 0.5) / 0.99));
}

interface Achada { em: number; ate: number; comecou: boolean; acabou: boolean }
const POR_VEZ = 8;

/** `canais` em 44.100 Hz, um ou dois. A nota dura enquanto a corda soa, também pelo pedal. */
export async function notasDoPiano(canais: Float32Array[], modelo: ModeloDePiano, andou: (feito: number) => void = () => undefined): Promise<Nota[]> {
  const retrato = criarRetrato();
  const total = canais[0]!.length;
  const achadas: Achada[][] = Array.from({ length: TECLAS }, () => []);
  let inicio = new Array<number>(TECLAS).fill(Math.floor(ANTES / SALTO));
  const passos = Math.ceil((total + 2 * ANTES) / (PASSO * SALTO));
  for (let passo = 0; passo < passos; passo += 1) {
    const ini = passo * PASSO * SALTO - ANTES;
    if (ini >= total) break;
    const contexto = await modelo.contexto(retrato(canais, ini), [1, QUADROS, FAIXAS, JANELAS]);
    const proximo = new Array<number>(TECLAS).fill(0);
    for (let t = 0; t < TECLAS; t += POR_VEZ) {
      const quantas = Math.min(POR_VEZ, TECLAS - t);
      const parte = contexto.subarray(t * QUADROS * TAMANHO, (t + quantas) * QUADROS * TAMANHO);
      const { pares, sozinhas } = await modelo.notas(parte, [quantas, QUADROS, TAMANHO], new Float32Array(3 * TAMANHO), [1, 3 * TAMANHO]);
      const daqui = Array.from({ length: quantas }, (_, k) => melhorCaminho(pares, sozinhas, k, inicio[t + k]!));
      const lista = daqui.flatMap((ns, k) => ns.map(([de, ate]) => ({ k, de, ate })));
      if (!lista.length) continue;
      const pontas = new Float32Array(lista.length * 3 * TAMANHO);
      lista.forEach(({ k, de, ate }, i) => {
        for (let d = 0; d < TAMANHO; d += 1) {
          const a = parte[(k * QUADROS + de) * TAMANHO + d]!;
          const b = parte[(k * QUADROS + ate) * TAMANHO + d]!;
          pontas[(i * 3) * TAMANHO + d] = a;
          pontas[(i * 3 + 1) * TAMANHO + d] = b;
          pontas[(i * 3 + 2) * TAMANHO + d] = a * b;
        }
      });
      const { ajuste } = await modelo.notas(parte.subarray(0, QUADROS * TAMANHO), [1, QUADROS, TAMANHO], pontas, [lista.length, 3 * TAMANHO]);
      const ultimo = new Array<number>(quantas).fill(0);
      lista.forEach(({ k, de, ate }, i) => {
        const [x, y, temComeco, temFim] = ajuste.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
        const comecou = de > 0 || temComeco > 0;
        const acabou = ate < QUADROS - 2 || temFim > 0;
        const tempo = (q: number) => Math.max(0, (q * SALTO + ini) / HERTZ);
        const em = Math.max(tempo(de + dentroDoQuadro(x)), ultimo[k]!);
        const n: Achada = { em, ate: Math.max(tempo(ate + dentroDoQuadro(y)), em), comecou, acabou };
        ultimo[k] = n.ate;
        if (acabou) proximo[t + k] = Math.max(0, ate - PASSO);
        // A que ficou aberta no pedaço de antes continua aqui.
        const daTecla = achadas[t + k]!;
        const antes = daTecla.at(-1);
        if (antes && n.em < antes.ate) {
          if (comecou) daTecla[daTecla.length - 1] = n;
          else { antes.acabou = acabou; antes.ate = Math.max(antes.ate, n.ate); }
        } else if (comecou) daTecla.push(n);
      });
    }
    inicio = proximo;
    andou(Math.min(1, (passo + 1) / passos));
  }
  return achadas.flatMap((ns, k) => ns.filter((n, i) => n.acabou || i === ns.length - 1)
    .map((n, i, l) => ({ nota: k + LA_0, em: n.em, dura: Math.max(0.01, Math.min(n.ate, l[i + 1]?.em ?? Infinity) - n.em), certeza: 1 })))
    .sort((a, b) => a.em - b.em || b.nota - a.nota);
}
