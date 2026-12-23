import { hann, quadros } from './fft.js';
import { HERTZ } from './cqt.js';

const SALTO_BATIDA = 256;
const POR_SEGUNDO = HERTZ / SALTO_BATIDA;

/** Quanto o som "ataca" a cada instante, no todo e só no grave (bumbo e baixo). */
export function ataques(som: Float32Array): { todo: Float32Array; grave: Float32Array } {
  const n = 1024;
  // Faixas que alargam com a frequência, como o ouvido.
  const bordas = Array.from({ length: 33 }, (_, i) => Math.round(((50 * (9000 / 50) ** (i / 32)) * n) / HERTZ));
  const faixas = bordas.slice(1).map((b, i) => [bordas[i]!, Math.max(b, bordas[i]! + 1)] as const);
  const linhas = 1 + Math.floor(som.length / SALTO_BATIDA);
  const todo = new Float32Array(linhas);
  const grave = new Float32Array(linhas);
  let antes = new Float64Array(faixas.length);
  let agora = new Float64Array(faixas.length);
  quadros(som, n, SALTO_BATIDA, hann(n), (q, re, im) => {
    faixas.forEach(([a, b], f) => {
      let v = 0;
      for (let k = a; k < b; k += 1) v += re[k]! ** 2 + im[k]! ** 2;
      agora[f] = Math.log10(1e-4 + v / (b - a));
      const subiu = Math.max(0, agora[f]! - antes[f]!);
      if (q > 0) { todo[q]! += subiu; if (a * HERTZ / n < 180) grave[q]! += subiu; }
    });
    [antes, agora] = [agora, antes];
  });
  for (const v of [todo, grave]) normalizar(v);
  return { todo, grave };
}

function normalizar(v: Float32Array): void {
  let media = 0;
  for (const x of v) media += x / v.length;
  let desvio = 0;
  for (const x of v) desvio += (x - media) ** 2 / v.length;
  desvio = Math.sqrt(desvio) || 1;
  for (let i = 0; i < v.length; i += 1) v[i] = (v[i]! - media) / desvio;
}

/** BPM mais provável, em centésimos. Com o BPM do cadastro, procura só perto dele. */
export function acharBpm(todo: Float32Array, esperado: number | null): number {
  const forca = (atraso: number) => {
    let s = 0;
    const i0 = Math.floor(atraso);
    const f = atraso - i0;
    for (let i = 0; i + i0 + 1 < todo.length; i += 1) s += todo[i]! * (todo[i + i0]! * (1 - f) + todo[i + i0 + 1]! * f);
    return s / todo.length;
  };
  let melhor = { bpm: esperado ?? 90, nota: -Infinity };
  const de = esperado ? esperado * 0.94 : 50;
  const ate = esperado ? esperado * 1.06 : 190;
  const dar = (bpm: number) => {
    const p = (60 * POR_SEGUNDO) / bpm;
    // O tempo certo repete também de dois em dois e de quatro em quatro.
    const r = forca(p) + 0.5 * forca(2 * p) + 0.5 * forca(4 * p);
    const nota = esperado ? r : r * Math.exp(-0.5 * (Math.log2(bpm / 95) / 0.7) ** 2);
    if (nota > melhor.nota) melhor = { bpm, nota };
  };
  for (let bpm = de; bpm <= ate; bpm *= 1.01) dar(bpm);
  const perto = melhor.bpm;
  for (let bpm = perto * 0.985; bpm <= perto * 1.015; bpm += perto * 0.001) dar(bpm);
  return Math.round(melhor.bpm * 100) / 100;
}

/** Onde cai cada tempo, em segundos (programação dinâmica de Ellis, 2007). */
export function acharTempos(todo: Float32Array, bpm: number): number[] {
  const p = (60 * POR_SEGUNDO) / bpm;
  const notas = new Float64Array(todo.length);
  const veio = new Int32Array(todo.length).fill(-1);
  const de = Math.round(p / 2);
  const ate = Math.round(2 * p);
  const custo = Float64Array.from({ length: ate + 1 }, (_, d) => (d >= de ? -100 * Math.log(d / p) ** 2 : -Infinity));
  for (let i = 0; i < todo.length; i += 1) {
    let melhor = 0;
    for (let d = de; d <= ate && d <= i; d += 1) {
      const v = notas[i - d]! + custo[d]!;
      if (v > melhor) { melhor = v; veio[i] = i - d; }
    }
    notas[i] = todo[i]! + melhor;
  }
  let fim = Math.max(0, todo.length - Math.round(p));
  for (let i = fim; i < todo.length; i += 1) if (notas[i]! > notas[fim]!) fim = i;
  const tempos: number[] = [];
  for (let i = fim; i >= 0; i = veio[i]!) tempos.push(i / POR_SEGUNDO);
  return tempos.reverse();
}

/** Em que tempo começa o compasso: onde os acordes trocam e o grave ataca. `compasso` nulo escolhe entre 4 e 3. */
export function acharCompasso(tempos: number[], trocas: number[], grave: Float32Array, compasso: number | null): { compasso: number; primeiro: number } {
  const passo = tempos.length > 1 ? (tempos.at(-1)! - tempos[0]!) / (tempos.length - 1) : 1;
  const peso = tempos.map((t) => {
    const troca = trocas.some((x) => Math.abs(x - t) < passo * 0.4) ? 1 : 0;
    const q = Math.round(t * POR_SEGUNDO);
    return troca + 0.1 * Math.min(3, Math.max(0, ...grave.subarray(Math.max(0, q - 2), q + 3)));
  });
  const media = peso.reduce((a, b) => a + b, 0) / (peso.length || 1);
  let melhor = { compasso: compasso ?? 4, primeiro: 0, nota: -Infinity };
  for (const c of compasso ? [compasso] : [4, 3]) {
    for (let primeiro = 0; primeiro < c; primeiro += 1) {
      const nos = peso.filter((_, i) => i % c === primeiro);
      // Compasso de 3 só quando ganha com folga: é o mais raro.
      const nota = (nos.reduce((a, b) => a + b, 0) / (nos.length || 1) - media) * (c === 3 ? 0.85 : 1);
      if (nota > melhor.nota) melhor = { compasso: c, primeiro, nota };
    }
  }
  return { compasso: melhor.compasso, primeiro: melhor.primeiro };
}
