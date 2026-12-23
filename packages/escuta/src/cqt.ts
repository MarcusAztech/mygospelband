import { Fft, hann, quadros } from './fft.js';

/*
 * O "retrato" do som que o modelo de acordes entende: 288 notas (três por semitom, a partir de Fá#0) a cada 512 amostras,
 * em 22.050 Hz. Precisa dar os mesmos números de `librosa.hybrid_cqt`, com que o modelo foi treinado; o teste confere.
 */
export const HERTZ = 22_050;
export const SALTO = 512;
export const FAIXAS = 288;
export const POR_OITAVA = 36;
const FA_SUSTENIDO_0 = 440 * 2 ** ((18 - 1 - 69 + 1) / 12);

/** Matriz por linhas: quadro × coluna. */
export interface Matriz { dados: Float32Array; linhas: number; colunas: number }

interface Filtro { de: number; re: Float64Array; im: Float64Array }

const razao = 2 ** (2 / POR_OITAVA);
/** Quantos ciclos cada filtro ouve. */
const Q = (razao + 1) / (razao - 1);

/** Filtros no domínio da frequência, só com as posições que importam (99% do peso, como no librosa). */
function filtros(freqs: number[], hertz: number, minimo: number): { n: number; lista: Filtro[]; tamanhos: number[] } {
  const tamanhos = freqs.map((f) => (Q * hertz) / f);
  const n = Math.max(minimo, 2 ** Math.ceil(Math.log2(Math.max(...tamanhos))));
  const fft = new Fft(n);
  const lista = freqs.map((f, j) => {
    const tam = tamanhos[j]!;
    const ini = Math.floor(-tam / 2);
    const amostras: number[] = [];
    for (let v = ini; v < Math.floor(tam / 2); v += 1) amostras.push(v);
    const conta = amostras.length;
    // Janela de Hann do tamanho inteiro, somando 1.
    const janela = amostras.map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / conta));
    const soma = janela.reduce((a, b) => a + b, 0);
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    const onde = Math.floor((n - conta) / 2);
    const peso = tam / n / soma;
    amostras.forEach((v, i) => {
      const fase = (2 * Math.PI * f * v) / hertz;
      re[onde + i] = Math.cos(fase) * janela[i]! * peso;
      im[onde + i] = Math.sin(fase) * janela[i]! * peso;
    });
    fft.transformar(re, im);
    const forca = Array.from({ length: n / 2 + 1 }, (_, k) => Math.hypot(re[k]!, im[k]!));
    const total = forca.reduce((a, b) => a + b, 0);
    let corte = 0;
    let acumulado = 0;
    for (const v of [...forca].sort((a, b) => a - b)) { acumulado += v; if (acumulado >= 0.01 * total) { corte = v; break; } }
    let de = 0;
    let ate = n / 2;
    while (forca[de]! < corte) de += 1;
    while (forca[ate]! < corte) ate -= 1;
    return { de, re: re.slice(de, ate + 1), im: im.slice(de, ate + 1) };
  });
  return { n, lista, tamanhos };
}

/** Metade das amostras, tirando antes o agudo que não cabe. */
export function pelaMetade(som: Float32Array): Float32Array {
  const lado = 64;
  const nucleo = Float64Array.from({ length: 2 * lado + 1 }, (_, i) => {
    const x = i - lado;
    const seno = x === 0 ? 0.47 : Math.sin(Math.PI * 0.47 * x) / (Math.PI * x);
    return seno * (0.42 + 0.5 * Math.cos((Math.PI * x) / lado) + 0.08 * Math.cos((2 * Math.PI * x) / lado));
  });
  const soma = nucleo.reduce((a, b) => a + b, 0);
  const saida = new Float32Array(Math.ceil(som.length / 2));
  for (let i = 0; i < saida.length; i += 1) {
    let v = 0;
    const de = Math.max(0, 2 * i - lado);
    const ate = Math.min(som.length - 1, 2 * i + lado);
    for (let j = de; j <= ate; j += 1) v += som[j]! * nucleo[j - 2 * i + lado]!;
    saida[i] = v / soma;
  }
  return saida;
}

/** Quanto a gravação está fora do Lá 440, em pedaços de um terço de semitom (-0,5 a 0,5). */
export function desafinacao(som: Float32Array): number {
  const n = 2048;
  const janela = hann(n);
  const picos: { hz: number; forca: number }[] = [];
  const mag = new Float64Array(n / 2 + 1);
  quadros(som, n, SALTO, janela, (_, re, im) => {
    let maior = 0;
    for (let k = 0; k < mag.length; k += 1) { mag[k] = Math.hypot(re[k]!, im[k]!); if (mag[k]! > maior) maior = mag[k]!; }
    const de = Math.ceil((150 * n) / HERTZ);
    const ate = Math.floor((4000 * n) / HERTZ);
    for (let k = de; k < ate; k += 1) {
      const [a, b, c] = [mag[k - 1]!, mag[k]!, mag[k + 1]!];
      if (b > a && b >= c && b > 0.1 * maior) {
        const desvio = (c - a) / 2 / (2 * b - a - c || 1);
        picos.push({ hz: ((k + desvio) * HERTZ) / n, forca: b + (0.25 * (c - a)) * desvio });
      }
    }
  });
  if (picos.length === 0) return 0;
  const forcas = picos.map((p) => p.forca).sort((x, y) => x - y);
  const meio = forcas[Math.floor(forcas.length / 2)]!;
  const conta = new Int32Array(100);
  for (const p of picos) {
    if (p.forca < meio) continue;
    const pos = POR_OITAVA * Math.log2(p.hz / 27.5);
    let resto = pos - Math.floor(pos);
    if (resto >= 0.5) resto -= 1;
    conta[Math.min(99, Math.floor((resto + 0.5) * 100))]! += 1;
  }
  return conta.indexOf(Math.max(...conta)) / 100 - 0.5;
}

/** Som em mono, 22.050 Hz. */
export function retrato(som: Float32Array): Matriz {
  const base = FA_SUSTENIDO_0 * 2 ** (desafinacao(som) / POR_OITAVA);
  const freqs = Array.from({ length: FAIXAS }, (_, i) => base * 2 ** (i / POR_OITAVA));
  const linhas = 1 + Math.floor(som.length / SALTO);
  const dados = new Float32Array(linhas * FAIXAS);
  // Os agudos, com filtros curtos, usam só a força do espectro.
  const curtos = freqs.findIndex((f) => 2 ** Math.ceil(Math.log2((Q * HERTZ) / f)) < 2 * SALTO);
  {
    const { n, lista } = filtros(freqs.slice(curtos), HERTZ, 2 * SALTO);
    const pesos = lista.map((f) => Float64Array.from(f.re, (v, i) => Math.hypot(v, f.im[i]!)));
    const mag = new Float64Array(n / 2 + 1);
    quadros(som, n, SALTO, hann(n), (q, re, im) => {
      for (let k = 0; k < mag.length; k += 1) mag[k] = Math.hypot(re[k]!, im[k]!);
      lista.forEach((f, j) => {
        let v = 0;
        for (let i = 0; i < pesos[j]!.length; i += 1) v += pesos[j]![i]! * mag[f.de + i]!;
        dados[q * FAIXAS + curtos + j] = v / Math.sqrt(n);
      });
    });
  }
  // Os graves vão de oitava em oitava, com metade das amostras a cada uma.
  let hertz = HERTZ;
  let salto = SALTO;
  let atual = som;
  for (let fim = curtos; fim > 0; fim -= POR_OITAVA) {
    const ini = Math.max(0, fim - POR_OITAVA);
    while (freqs[fim - 1]! <= hertz / 5 && salto % 2 === 0) { atual = pelaMetade(atual); hertz /= 2; salto /= 2; }
    const { n, lista } = filtros(freqs.slice(ini, fim), hertz, 2);
    quadros(atual, n, salto, null, (q, re, im) => {
      if (q >= linhas) return;
      lista.forEach((f, j) => {
        let a = 0;
        let b = 0;
        for (let i = 0; i < f.re.length; i += 1) {
          const k = f.de + i;
          a += f.re[i]! * re[k]! - f.im[i]! * im[k]!;
          b += f.re[i]! * im[k]! + f.im[i]! * re[k]!;
        }
        // Acerta a força como se nada tivesse sido reduzido.
        dados[q * FAIXAS + ini + j] = Math.hypot(a, b) * Math.sqrt(HERTZ / hertz) / Math.sqrt((Q * hertz) / freqs[ini + j]!);
      });
    });
  }
  return { dados, linhas, colunas: FAIXAS };
}
