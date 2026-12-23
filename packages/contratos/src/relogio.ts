/**
 * Relógio do servidor visto deste aparelho. Cada pergunta mede quanto a resposta demorou; a mais rápida é a que
 * menos erra, porque o erro nunca passa da metade da demora. Sem React nem rede, para poder testar.
 */
export interface Amostra { diferenca: number; demora: number; em: number }

/** Relógio de celular anda até uns 0,05 ms por segundo diferente do servidor: medida velha deixa de valer. */
const VALE_MS = 2 * 60 * 1000;

/** `antes` e `depois` no relógio do aparelho; `servidor` é a hora que veio na resposta. */
export const medir = (antes: number, servidor: number, depois: number): Amostra =>
  ({ diferenca: servidor - (antes + depois) / 2, demora: depois - antes, em: depois });

export class Relogio {
  private amostras: Amostra[] = [];

  /** Sem medida nenhuma, vale a hora do próprio aparelho. */
  constructor(private readonly local: () => number, private diferenca: number) {}

  guardar(a: Amostra) {
    const novas = this.amostras.filter((x) => a.em - x.em < VALE_MS);
    this.amostras = [...novas, a];
    this.diferenca = this.amostras.reduce((m, x) => (x.demora < m.demora ? x : m)).diferenca;
  }

  /** O aparelho dormiu: o relógio dele pode ter parado, e as medidas de antes não servem. */
  esquecer() { this.amostras = []; }

  agora() { return this.local() + this.diferenca; }
  /** Hora do servidor no relógio deste aparelho. */
  noAparelho(servidor: number) { return servidor - this.diferenca; }
  /** O maior erro possível, em ms. Nulo sem medida. */
  erro(): number | null {
    return this.amostras.length ? Math.min(...this.amostras.map((a) => a.demora)) / 2 : null;
  }
}
