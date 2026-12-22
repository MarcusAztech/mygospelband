/** Os últimos `tamanho` pontos de som, em ordem. No celular o microfone chega em pedaços pequenos. */
export class JanelaDeSom {
  readonly buf: Float32Array;
  constructor(tamanho: number) { this.buf = new Float32Array(tamanho); }

  juntar(pedaco: Float32Array) {
    const n = this.buf.length;
    if (pedaco.length >= n) { this.buf.set(pedaco.subarray(pedaco.length - n)); return; }
    this.buf.copyWithin(0, pedaco.length);
    this.buf.set(pedaco, n - pedaco.length);
  }
}

/** Atraso que já não vale a pena analisar: o som mais novo está esperando. */
const VELHO_MS = 150;

/** Por quanto tempo uma medida vale, em ms. */
const MEDIDA_VALE_MS = 1000;

/**
 * Passa a hora do microfone para a de performance.now(). O microfone só conta os pontos que entregou, então um pedaço
 * pode esperar na fila, mas nunca chega antes da hora: a menor espera recente é a que vale. Recente porque uma pausa
 * ou um pedaço perdido desloca a conta para sempre.
 */
export class RelogioDoMicrofone {
  private antes = Infinity;
  private agora = Infinity;
  private desde = -Infinity;

  /** `fim`: segundos, no relógio do microfone, em que o pedaço terminou. */
  hora(fim: number, chegou: number): { t: number; velho: boolean } {
    if (chegou - this.desde > MEDIDA_VALE_MS) {
      this.antes = this.agora;
      this.agora = Infinity;
      this.desde = chegou;
    }
    this.agora = Math.min(this.agora, chegou - fim * 1000);
    const t = Math.min(this.antes, this.agora) + fim * 1000;
    return { t, velho: chegou - t > VELHO_MS };
  }
}
