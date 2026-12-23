/** Transformada rápida de Fourier, tamanho potência de 2. Escrita aqui para não trazer mais uma dependência. */
export class Fft {
  private readonly cos: Float64Array;
  private readonly sen: Float64Array;
  private readonly troca: Uint32Array;

  constructor(readonly n: number) {
    if (n < 2 || (n & (n - 1)) !== 0) throw new Error(`Tamanho ${n} não é potência de 2.`);
    this.cos = new Float64Array(n / 2);
    this.sen = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i += 1) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n);
      this.sen[i] = Math.sin((2 * Math.PI * i) / n);
    }
    this.troca = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i += 1) {
      let r = 0;
      for (let b = 0; b < bits; b += 1) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
      this.troca[i] = r;
    }
  }

  /** No lugar: `re` e `im` saem com o espectro. */
  transformar(re: Float64Array, im: Float64Array): void {
    const { n, cos, sen, troca } = this;
    for (let i = 0; i < n; i += 1) {
      const j = troca[i]!;
      if (j > i) {
        const a = re[i]!; re[i] = re[j]!; re[j] = a;
        const b = im[i]!; im[i] = im[j]!; im[j] = b;
      }
    }
    for (let tam = 2; tam <= n; tam *= 2) {
      const meio = tam / 2;
      const passo = n / tam;
      for (let ini = 0; ini < n; ini += tam) {
        for (let k = 0, w = 0; k < meio; k += 1, w += passo) {
          const a = ini + k;
          const b = a + meio;
          const c = cos[w]!;
          const s = sen[w]!;
          const xr = re[b]! * c + im[b]! * s;
          const xi = im[b]! * c - re[b]! * s;
          re[b] = re[a]! - xr; im[b] = im[a]! - xi;
          re[a] = re[a]! + xr; im[a] = im[a]! + xi;
        }
      }
    }
  }
}

/**
 * Espectros (frequências 0 a n/2) de quadros centrados em 0, salto, 2·salto…, com zeros fora do som.
 * Dois quadros reais cabem numa transformada só. `usar` recebe áreas reaproveitadas: copie o que for guardar.
 */
export function quadros(som: Float32Array, n: number, salto: number, janela: Float64Array | null, usar: (quadro: number, re: Float64Array, im: Float64Array) => void): number {
  const total = 1 + Math.floor(som.length / salto);
  const fft = new Fft(n);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const saiRe = new Float64Array(n / 2 + 1);
  const saiIm = new Float64Array(n / 2 + 1);
  const encher = (alvo: Float64Array, q: number) => {
    const ini = q * salto - n / 2;
    for (let i = 0; i < n; i += 1) {
      const p = ini + i;
      alvo[i] = q < total && p >= 0 && p < som.length ? som[p]! * (janela ? janela[i]! : 1) : 0;
    }
  };
  for (let q = 0; q < total; q += 2) {
    encher(re, q);
    encher(im, q + 1);
    fft.transformar(re, im);
    for (const par of [0, 1]) {
      if (q + par >= total) break;
      for (let k = 0; k <= n / 2; k += 1) {
        const m = (n - k) % n;
        if (par === 0) { saiRe[k] = (re[k]! + re[m]!) / 2; saiIm[k] = (im[k]! - im[m]!) / 2; }
        else { saiRe[k] = (im[k]! + im[m]!) / 2; saiIm[k] = (re[m]! - re[k]!) / 2; }
      }
      usar(q + par, saiRe, saiIm);
    }
  }
  return total;
}

/** Janela de Hann periódica. */
export const hann = (n: number) => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
