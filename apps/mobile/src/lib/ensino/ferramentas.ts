/* Contas do afinador e do metrônomo avulsos, sem React, para poder testar. */

export const TOLERANCIA_CENTS = 5;
export const BPM_MINIMO = 40;
export const BPM_MAXIMO = 220;

/** A nota mais perto da frequência e quanto falta em cents (negativo: baixa). Com `cordas`, só valem elas. */
export function lerAfinacao(hz: number, cordas: number[] | null): { nota: number; cents: number } {
  const midi = 69 + 12 * Math.log2(hz / 440);
  const nota = cordas ? cordas.reduce((m, c) => (Math.abs(c - midi) < Math.abs(m - midi) ? c : m)) : Math.round(midi);
  return { nota, cents: (midi - nota) * 100 };
}

const LEITURAS = 5;
const SEGURAR_MS = 1000;

/** Mediana das últimas leituras: tira os saltos soltos de oitava e segura a nota enquanto a corda some. */
export function criarSuavizador() {
  let ultimas: number[] = [];
  let ouvidaEm = -Infinity;
  return (t: number, hz: number | null): number | null => {
    if (t - ouvidaEm > SEGURAR_MS) ultimas = [];
    if (hz !== null) { ultimas = [...ultimas, hz].slice(-LEITURAS); ouvidaEm = t; }
    return ultimas.length ? [...ultimas].sort((a, b) => a - b)[Math.floor(ultimas.length / 2)]! : null;
  };
}

export const limitarBpm = (bpm: number) => Math.max(BPM_MINIMO, Math.min(BPM_MAXIMO, Math.round(bpm)));

/** Intervalo maior que isto (mais lento que 40) é outra tentativa. */
const PAUSA_MS = 2000;
const TOQUES = 8;

/** Andamento de quem bate o tempo na tela, pelos últimos toques seguidos. Nulo com menos de dois. */
export function batidasDosToques(instantes: number[]): number | null {
  const corte = instantes.findLastIndex((t, i) => i > 0 && t - instantes[i - 1]! > PAUSA_MS);
  const valem = instantes.slice(Math.max(corte, 0)).slice(-TOQUES);
  if (valem.length < 2) return null;
  return limitarBpm((60_000 * (valem.length - 1)) / (valem.at(-1)! - valem[0]!));
}
